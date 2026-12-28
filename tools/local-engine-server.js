#!/usr/bin/env node
/**
 * ROOKAXIS v4.0 — Local PC Hardware & NVIDIA GeForce MX350 Multi-Engine Resource Hub
 *
 * Capabilities:
 *   1. Live Hardware Telemetry (`/status` JSON + CORS):
 *      - Queries `nvidia-smi` for discrete NVIDIA GPU name (e.g. GeForce MX350), VRAM used/total, and GPU load %
 *      - Queries `os.cpus()` for all logical CPU threads (e.g. 8-thread 11th Gen Intel Core i5-1135G7) & RAM
 *   2. Native Multi-Engine UCI WebSocket Server (`ws://127.0.0.1:8765`):
 *      - Auto-discovers or accepts `--lc0="C:\path\to\lc0.exe"` and `--sf="C:\path\to\stockfish.exe"`
 *      - When native binaries are not installed yet, seamlessly falls back to embedded Node Multi-Thread
 *        Lc0 v0.34 WASM (`--threads=N`) so `ws://127.0.0.1:8765` works out-of-the-box on any PC!
 *
 * Usage:
 *   node tools/local-engine-server.js                     # Start multi-thread Local PC Hub on port 8765
 *   node tools/local-engine-server.js --status-once       # Print live GPU/CPU telemetry JSON and exit
 *   node tools/local-engine-server.js --lc0 "C:\lc0\lc0.exe" --weights "engine/lc0/weights/maia-1900.pb.gz"
 *   node tools/local-engine-server.js --sf "C:\stockfish\stockfish.exe" --port 8765
 */

const http = require("http");
const os = require("os");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn, execFileSync } = require("child_process");
const { pathToFileURL } = require("url");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);

let port = Number(process.env.UCI_PORT) || 8765;
let lc0Bin = process.env.LC0_BIN || null;
let sfBin = process.env.SF_BIN || null;
let weightsPath = path.join(ROOT, "engine", "lc0", "weights", "maia-1900.pb.gz");
let statusOnce = false;
const extraArgs = [];

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--status-once") {
    statusOnce = true;
  } else if (a === "--port" && args[i + 1]) {
    port = Number(args[++i]) || 8765;
  } else if (a.startsWith("--lc0=")) {
    lc0Bin = a.slice(6);
  } else if (a === "--lc0" && args[i + 1]) {
    lc0Bin = args[++i];
  } else if (a.startsWith("--sf=")) {
    sfBin = a.slice(5);
  } else if (a === "--sf" && args[i + 1]) {
    sfBin = args[++i];
  } else if (a.startsWith("--weights=")) {
    weightsPath = a.slice(10);
  } else if (a === "--weights" && args[i + 1]) {
    weightsPath = args[++i];
  } else if (i === 0 && !a.startsWith("-") && fs.existsSync(a)) {
    if (/stockfish/i.test(a)) sfBin = a;
    else lc0Bin = a;
  } else {
    extraArgs.push(a);
  }
}

function findInPath(exeNames) {
  const cmd = process.platform === "win32" ? "where.exe" : "which";
  for (const name of exeNames) {
    try {
      const out = execFileSync(cmd, [name], { stdio: ["ignore", "pipe", "ignore"], timeout: 1800 })
        .toString("utf8")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (out.length && fs.existsSync(out[0])) return out[0];
    } catch (e) {}
  }
  return null;
}

if (!lc0Bin) lc0Bin = findInPath(["lc0.exe", "lc0"]);
if (!sfBin) sfBin = findInPath(["stockfish.exe", "stockfish"]);

function queryNvidiaGpu() {
  const candidates = [
    "nvidia-smi",
    "C:\\Windows\\System32\\nvidia-smi.exe",
    "/usr/bin/nvidia-smi"
  ];
  let smiWarning = "";
  for (const bin of candidates) {
    try {
      if (bin.includes(path.sep) && !fs.existsSync(bin)) continue;
      const raw = execFileSync(
        bin,
        [
          "--query-gpu=name,memory.used,memory.total,utilization.gpu,driver_version",
          "--format=csv,noheader,nounits"
        ],
        { stdio: ["ignore", "pipe", "pipe"], timeout: 2200 }
      )
        .toString("utf8")
        .trim();
      if (!raw) continue;
      const firstLine = raw.split(/\r?\n/)[0];
      const parts = firstLine.split(",").map((p) => p.trim());
      return {
        detected: true,
        name: parts[0] || "NVIDIA GPU",
        vramUsedMb: Number(parts[1]) || 0,
        vramTotalMb: Number(parts[2]) || 0,
        utilizationPct: Number(parts[3]) || 0,
        driverVersion: parts[4] || "",
        status: "active"
      };
    } catch (e) {
      const outMsg = [e && e.stdout ? e.stdout.toString() : "", e && e.stderr ? e.stderr.toString() : ""]
        .join(" ")
        .trim();
      if (/GPU is lost/i.test(outMsg)) {
        smiWarning = "nvidia-smi: GPU asleep/lost (reboot Windows to wake CUDA; WebGPU active)";
      }
    }
  }

  // Windows WMI / CIM fallback so Optimus discrete GPUs (e.g. NVIDIA GeForce MX350) are always identified
  if (process.platform === "win32") {
    try {
      const psOut = execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion | ConvertTo-Json -Compress"
        ],
        { stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }
      )
        .toString("utf8")
        .trim();
      if (psOut) {
        const parsed = JSON.parse(psOut);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const nvidia = list.find((g) => g && /NVIDIA|GeForce|RTX|GTX|MX/i.test(g.Name || ""));
        const best = nvidia || list[0];
        if (best && best.Name) {
          return {
            detected: true,
            name: best.Name,
            vramUsedMb: 0,
            vramTotalMb: best.AdapterRAM ? Math.round(Number(best.AdapterRAM) / 1048576) : 0,
            utilizationPct: 0,
            driverVersion: best.DriverVersion || "",
            status: smiWarning || "webgpu-ready"
          };
        }
      }
    } catch (e) {}
  }

  return {
    detected: false,
    name: null,
    vramUsedMb: 0,
    vramTotalMb: 0,
    utilizationPct: 0,
    driverVersion: "",
    status: smiWarning || "cpu-only"
  };
}

function getHardwareTelemetry() {
  const cpus = os.cpus() || [];
  const gpu = queryNvidiaGpu();
  const logicalThreads = cpus.length || 4;
  const recommendedThreads = Math.max(2, Math.min(8, logicalThreads - 1));
  return {
    service: "ROOKAXIS v4.0 Local PC Hardware & GPU Hub",
    version: "4.0.0",
    port,
    wsUrl: "ws://127.0.0.1:" + port,
    cpu: {
      model: (cpus[0] && cpus[0].model ? cpus[0].model.trim() : "Multi-Core CPU"),
      logicalThreads,
      recommendedEngineThreads: recommendedThreads,
      freeRamMb: Math.round(os.freemem() / 1048576),
      totalRamMb: Math.round(os.totalmem() / 1048576)
    },
    gpu,
    engines: {
      nativeLc0: lc0Bin || null,
      nativeStockfish: sfBin || null,
      embeddedNodeLc0Threads: recommendedThreads,
      activeBackend: lc0Bin
        ? "native-lc0-gpu"
        : sfBin
        ? "native-stockfish-avx2"
        : "node-multithread-lc0 (" + recommendedThreads + " threads)"
    }
  };
}

if (statusOnce) {
  console.log(JSON.stringify(getHardwareTelemetry(), null, 2));
  process.exit(0);
}

// ---------------- Zero-Dependency RFC 6455 WebSocket Framing ----------------
function encodeWsTextFrame(str) {
  const payload = Buffer.from(str, "utf8");
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function createFrameReader(onText, onClose) {
  let buf = Buffer.alloc(0);
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + len) return;
      const mask = masked ? buf.subarray(offset, offset + 4) : null;
      const data = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + len));
      buf = buf.subarray(offset + maskLen + len);

      if (masked && mask) {
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      }
      if (opcode === 0x8) {
        onClose();
        return;
      }
      if (opcode === 0x1) {
        onText(data.toString("utf8"));
      }
    }
  };
}

// Spawn either native GPU/AVX2 binary OR multi-thread Node Lc0 v0.34 worker host!
async function createUciSession(requestedEngine, sendLine, onExit) {
  const tele = getHardwareTelemetry();
  const threads = tele.cpu.recommendedEngineThreads;
  const chosenNative =
    requestedEngine === "sf" ? sfBin || lc0Bin : requestedEngine === "lc0" ? lc0Bin || sfBin : lc0Bin || sfBin;

  if (chosenNative) {
    const spawnArgs = [...extraArgs];
    if (/lc0/i.test(path.basename(chosenNative)) && fs.existsSync(weightsPath)) {
      if (!spawnArgs.some((a) => a.startsWith("--weights"))) {
        spawnArgs.push("--weights=" + weightsPath);
      }
    }
    const proc = spawn(chosenNative, spawnArgs, { stdio: ["pipe", "pipe", "pipe"] });
    let carry = "";
    proc.stdout.on("data", (chunk) => {
      carry += chunk.toString("utf8");
      const lines = carry.split(/\r?\n/);
      carry = lines.pop() || "";
      for (const l of lines) {
        if (l.trim()) sendLine(l.trim());
      }
    });
    proc.on("close", () => onExit && onExit());
    proc.on("error", (err) => {
      sendLine("info string Native engine error: " + err.message);
      if (onExit) onExit();
    });
    return {
      send: (cmd) => {
        if (proc && !proc.killed) proc.stdin.write(cmd + "\n");
      },
      close: () => {
        if (proc && !proc.killed) {
          try {
            proc.stdin.write("quit\n");
          } catch (e) {}
          setTimeout(() => {
            try {
              proc.kill();
            } catch (e) {}
          }, 250);
        }
      }
    };
  }

  // Fallback: Run bundled multi-thread Lc0 v0.34 across all PC CPU threads in Node!
  const lc0ModUrl = pathToFileURL(path.join(ROOT, "engine", "lc0", "engine.js")).href;
  const { Lc0Engine } = await import(lc0ModUrl);
  const netUrl = fs.existsSync(weightsPath) ? pathToFileURL(weightsPath).href : undefined;
  const eng = await Lc0Engine.create({
    arguments: ["--threads=" + threads],
    networkUrl: netUrl
  });
  eng.onoutput = (line) => {
    if (line && line.trim()) sendLine(line.trim());
  };
  return {
    send: (cmd) => eng.send(cmd),
    close: () => {
      try {
        eng.send("quit");
      } catch (e) {}
    }
  };
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(getHardwareTelemetry()));
});

server.on("upgrade", async (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
    .digest("base64");

  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      "Sec-WebSocket-Accept: " + accept,
      "\r\n"
    ].join("\r\n")
  );

  const reqUrl = new URL(req.url || "/", "http://127.0.0.1:" + port);
  const wantEngine = reqUrl.searchParams.get("engine") || "auto";
  const pendingCmds = [];
  let session = null;
  let closed = false;

  const sendToClient = (line) => {
    if (!closed && !socket.destroyed) {
      socket.write(encodeWsTextFrame(line));
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (session) {
      try {
        session.close();
      } catch (e) {}
      session = null;
    }
  };

  const reader = createFrameReader(
    (msg) => {
      const cmds = msg.split(/\r?\n/).map((c) => c.trim()).filter(Boolean);
      for (const cmd of cmds) {
        if (session) session.send(cmd);
        else pendingCmds.push(cmd);
      }
    },
    () => {
      cleanup();
      socket.end();
    }
  );

  socket.on("data", reader);
  socket.on("close", cleanup);
  socket.on("error", cleanup);

  try {
    session = await createUciSession(wantEngine, sendToClient, () => {
      if (!socket.destroyed) socket.end();
    });
    while (pendingCmds.length > 0 && session && !closed) {
      session.send(pendingCmds.shift());
    }
  } catch (err) {
    sendToClient("info string Local PC Hub failed to start session: " + err.message);
    socket.end();
  }
});

server.listen(port, "127.0.0.1", () => {
  const tele = getHardwareTelemetry();
  console.log("=================================================================");
  console.log(" ROOKAXIS v4.0 — Local PC Hardware & GPU Multi-Engine Hub");
  console.log(" WebSocket UCI : " + tele.wsUrl);
  console.log(" Status JSON   : http://127.0.0.1:" + port + "/status");
  console.log(" CPU Detected  : " + tele.cpu.model + " (" + tele.cpu.logicalThreads + " threads)");
  console.log(
    " GPU Detected  : " +
      (tele.gpu.detected
        ? tele.gpu.name + " (" + tele.gpu.vramTotalMb + " MB VRAM, Driver " + tele.gpu.driverVersion + ")"
        : "Browser WebGPU Active")
  );
  console.log(" Active Engine : " + tele.engines.activeBackend);
  console.log("=================================================================");
});

#!/usr/bin/env node
/**
 * ROOKAXIS — Zero-Dependency Local Native GPU UCI WebSocket Bridge
 *
 * Connects native desktop Leela Chess Zero (lc0.exe CUDA / DirectML / Metal)
 * or native Stockfish (AVX2 / BMI2) directly to ROOKAXIS at 50,000+ NPS!
 *
 * Usage:
 *   node tools/local-uci-bridge.js "C:\path\to\lc0.exe" --port 8765
 *   node tools/local-uci-bridge.js "/usr/local/bin/lc0" --weights="/path/to/BT4.pb.gz"
 */

const http = require("http");
const crypto = require("crypto");
const { spawn } = require("child_process");

const args = process.argv.slice(2);
let engineBin = process.env.UCI_ENGINE || "lc0";
let port = Number(process.env.UCI_PORT) || 8765;
const engineArgs = [];

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--port" && args[i + 1]) {
    port = Number(args[++i]) || 8765;
  } else if (i === 0 && !args[i].startsWith("-")) {
    engineBin = args[i];
  } else {
    engineArgs.push(args[i]);
  }
}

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

const server = http.createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ service: "ROOKAXIS Local UCI Bridge", engine: engineBin, port }));
});

server.on("upgrade", (req, socket) => {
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

  console.log("[Bridge] Client connected — spawning:", engineBin, engineArgs.join(" "));
  let proc;
  try {
    proc = spawn(engineBin, engineArgs, { stdio: ["pipe", "pipe", "pipe"] });
  } catch (err) {
    socket.write(encodeWsTextFrame("info string Spawn failed: " + err.message));
    socket.end();
    return;
  }

  let outCarry = "";
  proc.stdout.on("data", (chunk) => {
    outCarry += chunk.toString("utf8");
    const lines = outCarry.split(/\r?\n/);
    outCarry = lines.pop() || "";
    for (const line of lines) {
      if (line.trim() && !socket.destroyed) {
        socket.write(encodeWsTextFrame(line.trim()));
      }
    }
  });

  proc.stderr.on("data", (chunk) => {
    const text = chunk.toString("utf8").trim();
    if (text) console.log("[Engine stderr]", text);
  });

  proc.on("error", (err) => {
    console.error("[Bridge] Engine error:", err.message);
    if (!socket.destroyed) {
      socket.write(encodeWsTextFrame("info string Engine error: " + err.message));
      socket.end();
    }
  });

  const cleanup = () => {
    if (proc && !proc.killed) {
      try {
        proc.stdin.write("quit\n");
      } catch (e) {}
      setTimeout(() => {
        try {
          proc.kill();
        } catch (e) {}
      }, 300);
    }
  };

  const feed = createFrameReader(
    (msg) => {
      const cmds = msg.split(/\r?\n/);
      for (const cmd of cmds) {
        if (cmd.trim() && proc && !proc.killed) {
          proc.stdin.write(cmd.trim() + "\n");
        }
      }
    },
    () => {
      cleanup();
      socket.end();
    }
  );

  socket.on("data", feed);
  socket.on("close", cleanup);
  socket.on("error", cleanup);
});

server.listen(port, "127.0.0.1", () => {
  console.log("=========================================================");
  console.log(" ROOKAXIS — Local Native GPU UCI Bridge Active");
  console.log(" WebSocket URL : ws://127.0.0.1:" + port);
  console.log(" Engine Binary : " + engineBin);
  console.log("=========================================================");
});

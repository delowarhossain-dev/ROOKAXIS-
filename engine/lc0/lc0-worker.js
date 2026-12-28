// Enhanced Leela Chess Zero (Lc0 v0.34 WASM) Worker for ROOKAXIS
// Supports standard UCI string commands AND dynamic hot-swapping of bundled or user-uploaded .pb.gz neural networks.

import { Lc0Engine } from "./engine.js";

const EMBEDDED_WEIGHTS_PATH = "/lc0-network.pb.gz";
const pending = [];
let engine = null;
let currentNetworkId = "embedded";

function post(payload) {
  self.postMessage(payload);
}

async function applyWeights(msg) {
  if (!engine) return;
  try {
    if (msg.networkId === "embedded" || (!msg.url && !msg.buffer)) {
      engine.send("setoption name WeightsFile value " + EMBEDDED_WEIGHTS_PATH);
      currentNetworkId = "embedded";
      post({ type: "weightsLoaded", networkId: "embedded" });
      return;
    }
    if (msg.buffer) {
      const safeName = "/custom-" + String(msg.networkId || "user").replace(/[^a-zA-Z0-9._-]/g, "_") + ".pb.gz";
      engine.writeFile(safeName, new Uint8Array(msg.buffer));
      engine.send("setoption name WeightsFile value " + safeName);
      currentNetworkId = msg.networkId || "custom";
      post({ type: "weightsLoaded", networkId: currentNetworkId });
      return;
    }
    if (msg.url) {
      const res = await fetch(msg.url);
      if (!res.ok) throw new Error("Failed to fetch weights HTTP " + res.status);
      const buf = await res.arrayBuffer();
      const safeName = "/net-" + String(msg.networkId || "net").replace(/[^a-zA-Z0-9._-]/g, "_") + ".pb.gz";
      engine.writeFile(safeName, new Uint8Array(buf));
      engine.send("setoption name WeightsFile value " + safeName);
      currentNetworkId = msg.networkId || msg.url;
      post({ type: "weightsLoaded", networkId: currentNetworkId });
    }
  } catch (err) {
    post({
      type: "error",
      message: "Lc0 weights load error: " + String((err && err.message) || err)
    });
  }
}

async function dispatch(data) {
  if (typeof data === "string") {
    engine.send(data);
    return;
  }
  if (data && typeof data === "object") {
    if (data.type === "uci" && typeof data.cmd === "string") {
      engine.send(data.cmd);
    } else if (data.type === "loadWeights") {
      await applyWeights(data);
    }
  }
}

self.onmessage = (event) => {
  const data = event.data;
  if (engine) {
    dispatch(data);
  } else {
    pending.push(data);
  }
};

(async () => {
  try {
    if (typeof SharedArrayBuffer === "undefined") {
      throw new Error(
        "SharedArrayBuffer unavailable in worker context. ROOKAXIS offscreen COOP/COEP isolation is required."
      );
    }
    const params = new URLSearchParams(self.location.search);
    const threads = Math.max(1, Math.min(8, Number(params.get("threads")) || 2));
    const initialNetUrl = params.get("network") || undefined;

    engine = await Lc0Engine.create({
      arguments: ["--threads=" + threads],
      networkUrl: initialNetUrl
    });

    engine.onoutput = (line) => {
      post(line);
    };

    post({ type: "workerReady", threads, crossOriginIsolated: !!self.crossOriginIsolated });

    while (pending.length > 0) {
      const item = pending.shift();
      await dispatch(item);
    }
  } catch (err) {
    post({
      type: "error",
      fatal: true,
      message: String((err && err.message) || err)
    });
  }
})();

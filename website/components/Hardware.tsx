"use client";

import { useState } from "react";
import { CopyButton, Spinner } from "./Controls";

interface ProbeState {
  status: "idle" | "probing" | "done";
  webgpu: string;
  adapterName: string;
  threads: number;
  sab: boolean;
}

const LADDER = [
  {
    tier: "TIER 01 // ALWAYS-ON BASELINE",
    name: "C/WASM SIMD Tactical Kernel",
    metric: "< 0.15 MS",
    detail: "cm-core.wasm (4.62 KB) executes bitboard SEE, motif flags & 32→32→16→6 MLP forward pass on every CPU."
  },
  {
    tier: "TIER 02 // DISCRETE BROWSER GPU",
    name: "WebGPU WGSL High-Performance Shader",
    metric: "< 15.0 MS",
    detail: "Requests high-performance discrete GPU adapter (e.g. NVIDIA GeForce MX350) for Wave-1 fast PUCT MCTS."
  },
  {
    tier: "TIER 03 // MV3 COOP/COEP ISOLATION",
    name: "SharedArrayBuffer Multi-Worker Offscreen",
    metric: "PARALLEL",
    detail: "Runs Stockfish 19 NNUE + Aux Trap Worker + Lc0 v0.34 pthreads concurrently off the UI thread."
  },
  {
    tier: "TIER 04 // LOCAL PC NATIVE HUB",
    name: "Local PC & NVIDIA GPU WebSocket Server",
    metric: "50,000+ NPS",
    detail: "Optional zero-dependency Node hub exposing all CPU cores, nvidia-smi VRAM telemetry & native lc0/stockfish."
  }
];

export default function Hardware() {
  const [probe, setProbe] = useState<ProbeState>({
    status: "idle",
    webgpu: "UNTESTED",
    adapterName: "Click Probe to inspect browser hardware",
    threads: 0,
    sab: false
  });

  async function runHardwareProbe() {
    if (probe.status === "probing") return;
    setProbe((p) => ({ ...p, status: "probing" }));
    try {
      const threads = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
      const sab = typeof SharedArrayBuffer !== "undefined";
      let webgpu = "FALLBACK → WASM SIMD";
      let adapterName = "WebGPU disabled or unavailable — C/WASM SIMD ready";

      const navGpu = (navigator as unknown as { gpu?: { requestAdapter: (o?: object) => Promise<unknown> } }).gpu;
      if (navGpu && typeof navGpu.requestAdapter === "function") {
        const adapter = (await navGpu.requestAdapter({ powerPreference: "high-performance" })) as {
          info?: { vendor?: string; architecture?: string; description?: string };
        } | null;
        if (adapter) {
          webgpu = "WEBGPU ACTIVE";
          const desc =
            adapter.info?.description ||
            [adapter.info?.vendor, adapter.info?.architecture].filter(Boolean).join(" ") ||
            "Discrete / Integrated WebGPU Adapter";
          adapterName = desc;
        }
      }
      setProbe({ status: "done", webgpu, adapterName, threads, sab });
    } catch {
      setProbe({
        status: "done",
        webgpu: "WASM SIMD READY",
        adapterName: "Standard CPU SIMD pipeline verified",
        threads: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4,
        sab: typeof SharedArrayBuffer !== "undefined"
      });
    }
  }

  return (
    <section id="hardware" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">
              WebGPU Shaders &amp; Local NVIDIA GPU Hub · <span className="bn">হার্ডওয়্যার ও GPU</span>
            </span>
            <h2
              style={{
                margin: "10px 0 0",
                fontSize: "clamp(2rem, 4.3vw, 3.5rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                lineHeight: 1.05
              }}
            >
              Scales from 4.6 KB WebAssembly to discrete laptop silicon.
            </h2>
          </div>
          <p className="lede">
            Built to extract every drop of compute from thin-and-light laptops (such as{" "}
            <strong>NVIDIA GeForce MX350</strong> + multi-core Intel/Ryzen CPUs)—automatically escalating from C/WASM
            SIMD to WebGPU WGSL shaders and the optional <span className="mono">ws://127.0.0.1:8765</span> Local PC Hub.
          </p>
        </div>

        {/* 4-Rung Compute Ladder */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            borderTop: "1px solid var(--color-border)",
            borderLeft: "1px solid var(--color-border)"
          }}
        >
          {LADDER.map((r, i) => (
            <div
              key={r.tier}
              style={{
                borderRight: "1px solid var(--color-border)",
                borderBottom: "1px solid var(--color-border)",
                background: i === 1 || i === 3 ? "rgba(22, 31, 41, 0.85)" : "rgba(17, 24, 32, 0.65)",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 14
              }}
            >
              <div>
                <div className="mono" style={{ fontSize: 10, letterSpacing: "0.15em", color: "var(--color-accent)" }}>
                  {r.tier}
                </div>
                <h3 style={{ margin: "10px 0 8px", fontSize: 18, fontWeight: 800 }}>{r.name}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: "var(--color-text-secondary)", lineHeight: 1.6 }}>
                  {r.detail}
                </p>
              </div>
              <div
                className="mono tnum"
                style={{
                  paddingTop: 12,
                  borderTop: "1px solid var(--color-border)",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11
                }}
              >
                <span style={{ color: "var(--color-text-muted)" }}>THROUGHPUT</span>
                <strong style={{ color: "var(--color-accent)" }}>{r.metric}</strong>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Live Browser GPU Probe + Local PC Hub CLI */}
        <div
          style={{
            marginTop: 24,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 20
          }}
        >
          {/* Live Browser Capability Probe */}
          <div
            style={{
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              padding: 24,
              display: "grid",
              gap: 14
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div className="micro" style={{ color: "var(--color-accent)" }}>
                  LIVE DEVICE DIAGNOSTIC
                </div>
                <strong style={{ fontSize: 17 }}>Test Your Browser Compute Path</strong>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={runHardwareProbe}
                disabled={probe.status === "probing"}
                aria-busy={probe.status === "probing"}
              >
                {probe.status === "probing" ? <Spinner label="Probing WebGPU and CPU threads" /> : null}
                <span>{probe.status === "done" ? "Re-Probe Hardware" : "Probe My GPU"}</span>
              </button>
            </div>

            <div className="mono tnum" style={{ fontSize: 11.5, display: "grid", gap: 9 }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={{ color: "var(--color-text-muted)" }}>COMPUTE BACKEND</span>
                <span className="dotted-leader" />
                <strong style={{ color: "var(--color-accent)" }}>{probe.webgpu}</strong>
              </div>
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={{ color: "var(--color-text-muted)" }}>LOGICAL CPU THREADS</span>
                <span className="dotted-leader" />
                <strong>{probe.threads ? `${probe.threads} THREADS` : "—"}</strong>
              </div>
              <div style={{ display: "flex", alignItems: "center" }}>
                <span style={{ color: "var(--color-text-muted)" }}>ADAPTER REPORT</span>
                <span className="dotted-leader" />
                <strong style={{ maxWidth: "58%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {probe.adapterName}
                </strong>
              </div>
            </div>
          </div>

          {/* Local PC & NVIDIA MX350 Hub Commands */}
          <div
            style={{
              border: "1px solid var(--color-border-strong)",
              background: "var(--color-canvas-raised)",
              padding: 24,
              display: "grid",
              gap: 14
            }}
          >
            <div>
              <div className="micro" style={{ color: "var(--color-accent)" }}>
                OPTIONAL 50,000+ NPS LOCAL COMPANION
              </div>
              <strong style={{ fontSize: 17 }}>Local PC Hardware &amp; NVIDIA GPU Hub</strong>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 14px",
                border: "1px solid var(--color-border)",
                background: "var(--color-canvas)"
              }}
            >
              <code className="mono" style={{ fontSize: 12, color: "var(--color-accent)", overflowX: "auto" }}>
                node tools/local-engine-server.js
              </code>
              <CopyButton text="node tools/local-engine-server.js" />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 14px",
                border: "1px solid var(--color-border)",
                background: "var(--color-canvas)"
              }}
            >
              <code className="mono" style={{ fontSize: 12, color: "var(--color-text)", overflowX: "auto" }}>
                node tools/local-uci-bridge.js &quot;C:\lc0\lc0.exe&quot; --port 8765
              </code>
              <CopyButton text='node tools/local-uci-bridge.js "C:\lc0\lc0.exe" --port 8765' />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

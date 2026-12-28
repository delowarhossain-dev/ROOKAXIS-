"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const FAQS = [
  {
    q: "How does ROOKAXIS utilize my laptop's NVIDIA GeForce MX350 GPU?",
    a: "In two ways: inside Chrome, content/webgpu-mcts.js requests a high-performance WebGPU adapter to run a WGSL neural scorer for <15ms Wave-1 PUCT MCTS (with instant SIMD fallback). For full native CUDA/DirectML speed (50,000+ NPS) and live nvidia-smi VRAM/load telemetry, run `node tools/local-engine-server.js` and switch the HUD to PC Hub (ws://127.0.0.1:8765)."
  },
  {
    q: "Can I load custom Leela Chess Zero (.pb.gz) or extra Maia neural networks?",
    a: "Yes. Three Maia networks (1100, 1500, 1900) and Lc0 T1-256x10 are bundled out of the box. From the Pro Studio Engine drawer, you can download Maia 1200–2200 in one click or upload any custom Lc0 .pb.gz weights file into persistent IndexedDB storage for instant hot-swapping."
  },
  {
    q: "Were the Lc0 put_char spam and Extension context invalidated errors resolved?",
    a: "Yes. ROOKAXIS includes content/runtime-guard.js for clean MV3 reload self-healing with zero orphaned content-script crashes, plus a hard multi-engine watchdog in offscreen.js that prevents Lc0 stdout buffer stalls or spinner deadlocks."
  },
  {
    q: "Does ROOKAXIS send my games, FENs, or settings to any external server?",
    a: "All engines (cm-core.wasm, Stockfish 19 WASM, Lc0 WASM, Maia weights, RL Q-tables, and Opening Passport progress) run 100% locally on your machine. Optional Cloud Intel queries public Lichess Masters/Syzygy endpoints by position FEN only when enabled, and can be toggled off anytime."
  },
  {
    q: "How are Stockfish and Leela Chess Zero licensed?",
    a: "Stockfish 19 and Leela Chess Zero (Lc0) are free software distributed under the GNU General Public License v3.0 (GPL-3.0). Full license notices ship inside engine/lc0/LICENSE."
  },
  {
    q: "How do automated GitHub Releases and GitHub Pages updates work?",
    a: "Pushing to main runs .github/workflows/ci.yml (24 automated C/WASM, DOM runtime, and 48-ply GM suites), deploys the static Next.js site and fresh rookaxis-extension.zip via deploy-pages.yml, and automatically tags and publishes a new SHA-256 GitHub Release via release.yml whenever manifest.json advances."
  }
];

export default function Faq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Technical Specifications &amp; Engineering Q&amp;A</span>
            <h2
              style={{
                margin: "10px 0 0",
                fontSize: "clamp(2rem, 4.3vw, 3.4rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                lineHeight: 1.06
              }}
            >
              Direct architectural answers.
            </h2>
          </div>
          <p className="lede">
            Details on discrete GPU acceleration, custom neural weights, Manifest V3 isolation, automated CI/CD
            releases, and open-source licensing.
          </p>
        </div>

        <div style={{ borderTop: "1px solid var(--color-border)" }}>
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} style={{ borderBottom: "1px solid var(--color-border)" }}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  style={{
                    width: "100%",
                    minHeight: 56,
                    padding: "18px 4px",
                    border: 0,
                    background: "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    textAlign: "left",
                    cursor: "pointer"
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "baseline", gap: 14 }}>
                    <span className="mono" style={{ fontSize: 11, color: "var(--color-accent)" }}>
                      0{idx + 1}
                    </span>
                    <strong style={{ fontSize: "clamp(1rem, 1.35vw, 1.18rem)" }}>{item.q}</strong>
                  </span>
                  <span
                    className="mono"
                    aria-hidden="true"
                    style={{
                      fontSize: 18,
                      color: isOpen ? "var(--color-accent)" : "var(--color-text-muted)",
                      flex: "none"
                    }}
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
                      style={{ overflow: "hidden" }}
                    >
                      <p
                        style={{
                          margin: "0 0 20px 30px",
                          maxWidth: "74ch",
                          fontSize: 14.5,
                          lineHeight: 1.7,
                          color: "var(--color-text-secondary)"
                        }}
                      >
                        {item.a}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

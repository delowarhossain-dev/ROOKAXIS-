"use client";

const ITEMS = [
  "STOCKFISH 19 LITE NNUE",
  "LEELA CHESS ZERO v0.34 WASM",
  "CM-CORE.WASM 4.6KB (<0.15MS)",
  "WEBGPU WGSL <15MS PUCT MCTS",
  "CRAZY TAL !! SACRIFICE ENGINE",
  "2-PLY VENOMOUS TRAP CLIFF !?",
  "3400+ ELO 0-CPL ARBITER LOCK",
  "<1MS SPECULATIVE PONDER TREE",
  "7-PIECE SYZYGY WDL50 / DTZ50",
  "TD-LAMBDA PERSISTENT RL",
  "DYNAMIC ELO PEER SCALER",
  "26 ECO OPENING PASSPORT BOOKS",
  "NVIDIA MX350 LOCAL PC HUB",
  "BILINGUAL বাংলা / EN AI COACH"
];

export default function Marquee() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div
      aria-label="ROOKAXIS technical capabilities ticker"
      style={{
        position: "relative",
        overflow: "hidden",
        borderBottom: "1px solid var(--color-border)",
        background: "var(--color-canvas-raised)",
        padding: "14px 0"
      }}
    >
      <style>{`
        @keyframes rxMarquee {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(-50%, 0, 0); }
        }
        .rx-marquee-track {
          display: flex;
          width: max-content;
          animation: rxMarquee 42s linear infinite;
        }
        .rx-marquee-track:hover {
          animation-play-state: paused;
        }
      `}</style>
      <div className="rx-marquee-track mono tnum">
        {row.map((item, idx) => (
          <span
            key={idx}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 18,
              paddingRight: 18,
              fontSize: 11,
              letterSpacing: "0.16em",
              color: idx % 3 === 0 ? "var(--color-text)" : "var(--color-text-muted)"
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 5,
                height: 5,
                background: idx % 3 === 0 ? "var(--color-accent)" : "var(--color-border-strong)"
              }}
            />
            <span>{item}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

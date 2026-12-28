"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const STATEMENT =
  "Chess intelligence belongs on your own silicon—compiled to bit-exact C and WebAssembly, accelerated by local WebGPU and NVIDIA cores, narrated in your own language, with zero cloud lag and zero telemetry.";

export default function Manifesto() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const words = el.querySelectorAll("[data-word]");
    if (reduced) {
      words.forEach((w) => ((w as HTMLElement).style.opacity = "1"));
      return;
    }

    const tween = gsap.fromTo(
      words,
      { opacity: 0.2 },
      {
        opacity: 1,
        stagger: 0.05,
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: "top 75%",
          end: "bottom 55%",
          scrub: true
        }
      }
    );

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, []);

  const tokens = STATEMENT.split(" ");

  return (
    <section ref={ref} className="section" style={{ background: "rgba(17, 24, 32, 0.55)" }}>
      <div className="container">
        <span className="eyebrow">Local-First Silicon Philosophy</span>
        <p
          style={{
            margin: "24px 0 0",
            fontSize: "clamp(1.75rem, 4.1vw, 3.6rem)",
            fontWeight: 800,
            lineHeight: 1.14,
            letterSpacing: "-0.035em",
            maxWidth: "24ch"
          }}
        >
          {tokens.map((w, idx) => (
            <span
              key={idx}
              data-word
              style={{
                display: "inline-block",
                marginRight: "0.26em",
                color: w.includes("WebAssembly,") || w.includes("WebGPU") ? "var(--color-accent)" : "var(--color-text)"
              }}
            >
              {w}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";

/** Fine-pointer-only ring cursor that swells over interactive elements. */
export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) {
      el.style.display = "none";
      return;
    }
    const xTo = gsap.quickTo(el, "x", { duration: 0.35, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.35, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      el.style.opacity = "1";
      xTo(e.clientX);
      yTo(e.clientY);
      const hot = (e.target as HTMLElement | null)?.closest?.("a, button, [data-cursor]");
      el.dataset.hot = hot ? "1" : "0";
    };
    const leave = () => (el.style.opacity = "0");
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="rx-cursor"
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        zIndex: 130,
        pointerEvents: "none",
        opacity: 0,
        mixBlendMode: "difference"
      }}
    >
      <style>{`
        .rx-cursor::before{content:"";position:absolute;left:-7px;top:-7px;width:14px;height:14px;border:1px solid #f4f6f3;border-radius:50%;
          transition:transform 220ms cubic-bezier(.2,.8,.2,1), background-color 220ms cubic-bezier(.2,.8,.2,1);}
        .rx-cursor[data-hot="1"]::before{transform:scale(2.6);background:rgba(244,246,243,.9);}
      `}</style>
    </div>
  );
}

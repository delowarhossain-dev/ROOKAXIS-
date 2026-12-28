"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import styles from "./Preloader.module.css";

/** Tabular counter + emblem mask reveal, then a curtain wipe. Fires "rx:ready". */
export default function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = sessionStorage.getItem("rx-preloaded") === "1";
    const finish = () => {
      sessionStorage.setItem("rx-preloaded", "1");
      document.documentElement.dataset.ready = "1";
      window.dispatchEvent(new Event("rx:ready"));
      setDone(true);
    };
    if (reduced || seen || !root.current) {
      finish();
      return;
    }
    document.documentElement.style.overflow = "hidden";
    const counter = { v: 0 };
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          document.documentElement.style.overflow = "";
          finish();
        }
      });
      tl.to(counter, {
        v: 100,
        duration: 1.7,
        ease: "power2.inOut",
        onUpdate: () => setCount(Math.round(counter.v))
      })
        .fromTo(`.${styles.emblem}`, { clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)", duration: 1.5, ease: "expo.inOut" }, 0)
        .to(`.${styles.rule}`, { scaleX: 1, duration: 1.7, ease: "power2.inOut" }, 0)
        .to(`.${styles.inner}`, { opacity: 0, y: -24, duration: 0.45, ease: "power2.in" }, "+=0.1")
        .to(root.current, { clipPath: "inset(0 0 100% 0)", duration: 0.9, ease: "expo.inOut" }, "-=0.15");
    }, root);
    return () => {
      document.documentElement.style.overflow = "";
      ctx.revert();
    };
  }, []);

  if (done) return null;

  return (
    <div ref={root} className={styles.root} aria-hidden="true">
      <div className={styles.inner}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.emblem} src="/brand/knight-emblem-transparent.png" alt="" width={160} height={160} />
        <div className={styles.meta}>
          <span className="micro">ROOKAXIS · Loading engine desk</span>
          <span className={`${styles.count} tnum mono`}>{String(count).padStart(3, "0")}</span>
        </div>
        <span className={styles.rule} />
      </div>
    </div>
  );
}

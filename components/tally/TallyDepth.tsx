"use client";

import { useEffect } from "react";

/**
 * One shared, rAF-throttled depth driver for the Tally House.
 * It only writes three capped CSS variables on <html>, never layout.
 * Pointer parallax is skipped on coarse pointers; reduced motion skips all.
 */
export default function TallyDepth() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(pointer: fine)");
    let tx = 0;
    let ty = 0;
    let px = 0;
    let py = 0;
    let raf = 0;
    let alive = true;

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      tx = 0;
      ty = 0;
      px = 0;
      py = 0;
      root.style.setProperty("--tally-px", "0");
      root.style.setProperty("--tally-py", "0");
      root.style.setProperty("--tally-scroll", "0");
    }

    function frame() {
      raf = 0;
      if (!alive) return;
      px += (tx - px) * 0.14;
      py += (ty - py) * 0.14;
      root.style.setProperty("--tally-px", px.toFixed(3));
      root.style.setProperty("--tally-py", py.toFixed(3));
      if (Math.abs(tx - px) > 0.002 || Math.abs(ty - py) > 0.002) {
        raf = requestAnimationFrame(frame);
      }
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    function onPointer(e: PointerEvent) {
      if (reduce.matches || !fine.matches) return;
      tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2));
      ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2));
      schedule();
    }

    function onScroll() {
      if (reduce.matches) return;
      const max = Math.max(1, window.innerHeight * 1.4);
      root.style.setProperty("--tally-scroll", Math.min(1, Math.max(0, window.scrollY / max)).toFixed(3));
    }

    function onMotionChange() {
      if (reduce.matches) stop();
      else onScroll();
    }

    onScroll();
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    reduce.addEventListener?.("change", onMotionChange);

    return () => {
      alive = false;
      stop();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      reduce.removeEventListener?.("change", onMotionChange);
    };
  }, []);

  return null;
}

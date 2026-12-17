"use client";

import { useEffect, useState, type RefObject } from "react";

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Progress through a pinned section, 0 to 1: 0 when its top reaches the top of the viewport, 1 when its bottom
 *  reaches the bottom (the sticky stage inside has then shown everything). */
export function progressOf(top: number, height: number, viewport: number): number {
  const travel = height - viewport;
  return travel <= 0 ? 1 : clamp01(-top / travel);
}

/** Which of `steps` stages a progress value falls in: 0 to steps - 1. */
export const stepOf = (progress: number, steps: number): number => Math.min(steps - 1, Math.floor(progress * steps));

const reducedMotion = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Drives a pinned chapter from the scroll: writes its progress to the --p CSS variable once per frame (CSS turns
 * that into continuous motion) and returns the current step, which only changes a few times. Under reduced motion
 * the chapter sits at its end state.
 */
export function useScrollSteps(ref: RefObject<HTMLElement | null>, steps: number): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = reducedMotion();
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const p = still ? 1 : progressOf(rect.top, rect.height, window.innerHeight);
        el.style.setProperty("--p", p.toFixed(4));
        setStep(stepOf(p, steps));
      });
    };
    update();
    if (still) return () => cancelAnimationFrame(frame);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref, steps]);
  return step;
}

/** The hero's lens: follows the pointer over the glass (--lx / --ly, in %). With no hover (touch) or reduced
 *  motion it is left to CSS, which drifts it slowly or keeps it centred. */
export function usePointerLens(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--lx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
        el.style.setProperty("--ly", `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
        el.dataset.lens = "pointer";
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      delete el.dataset.lens;
      el.style.removeProperty("--lx");
      el.style.removeProperty("--ly");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [ref]);
}

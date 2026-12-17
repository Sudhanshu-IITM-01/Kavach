"use client";

import { useEffect, useState } from "react";

/** Gap below the pinned top bar at which a section counts as the one being read. */
const READ_LINE_GAP = 48;

/** Which section the reader is on: the last one whose top has scrolled up to just under the pinned top bar.
 *  At the very bottom of the page the last section wins, since short closing sections never reach that line. */
export function activeTopic(ids: readonly string[]): string {
  const bar = document.querySelector("[data-topbar]");
  const line = (bar ? bar.getBoundingClientRect().bottom : 0) + READ_LINE_GAP;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  if (atBottom && window.scrollY > 0) return ids[ids.length - 1];
  let current = ids[0];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top <= line) current = id;
  }
  return current;
}

/** Scroll-spy for the Info topics: re-reads the active section on scroll and resize, once per frame. */
export function useActiveTopic(ids: readonly string[], ready: boolean): string {
  const [active, setActive] = useState<string>(ids[0]);
  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setActive(activeTopic(ids)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ids, ready]);
  return active;
}

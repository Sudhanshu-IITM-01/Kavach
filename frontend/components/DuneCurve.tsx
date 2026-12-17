/** The dune silhouette at the foot of the hero: the hero's gradient fades into the page's ink ground. */
export function DuneCurve() {
  return (
    <svg aria-hidden viewBox="0 0 1200 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-8 w-full">
      <path d="M0 60 L0 34 C220 6 420 4 640 26 C840 46 1010 40 1200 18 L1200 60 Z" className="fill-ink-950" />
    </svg>
  );
}

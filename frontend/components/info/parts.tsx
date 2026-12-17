import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/shell/icons";

/** One documentation topic: an anchored glass card with an icon badge. */
export function Section({ id, icon, title, lead, children }: {
  id: string; icon: IconName; title: string; lead: string; children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="dash-card info-section flex scroll-mt-6 flex-col gap-5 p-6 md:p-8">
      <header className="flex items-start gap-4">
        <span aria-hidden className="quote-peril h-11 w-11"><Icon name={icon} className="h-5 w-5" /></span>
        <div>
          <h2 id={`${id}-title`} className="text-xl font-semibold text-text-100">{title}</h2>
          <p className="mt-1 text-sm text-text-300">{lead}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

/** A numbered "how to" list. */
export function Steps({ title = "How to use it", items }: { title?: string; items: ReactNode[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-text-100">{title}</h3>
      <ol className="flex flex-col gap-3">
        {items.map((item, i) => (
          <li key={i} className="flex gap-3 text-sm text-text-300">
            <span className="shield-step" aria-hidden>{i + 1}</span>
            <span className="pt-1">{item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Term → meaning pairs, e.g. what each badge or number denotes. */
export function Terms({ title, items }: { title: string; items: { term: ReactNode; meaning: ReactNode }[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-text-100">{title}</h3>
      <dl className="grid gap-2">
        {items.map((item, i) => (
          <div key={i} className="info-term grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt className="text-sm text-text-100">{item.term}</dt>
            <dd className="text-sm text-text-300">{item.meaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A highlighted tip or note. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="info-note text-sm text-text-300">{children}</p>;
}

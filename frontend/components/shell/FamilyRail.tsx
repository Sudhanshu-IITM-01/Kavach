import Link from "next/link";

import { Icon } from "@/components/shell/icons";
import type { Member } from "@/types/api";

export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");

/** The family at a glance on very wide screens: one avatar per member, coloured by role. */
export function FamilyRail({ members }: { members: Member[] }) {
  return (
    <aside aria-label="Family" className="dash-glass fixed inset-y-4 right-4 z-30 hidden w-16 flex-col items-center gap-3 rounded-3xl py-4 2xl:flex">
      <Icon name="family" className="h-5 w-5 text-text-300" />
      <ul className="flex flex-col items-center gap-3">
        {members.map((m) => (
          <li key={m.id} className="group relative">
            <span className={`dash-avatar ${m.role === "elder" ? "dash-avatar-elder" : "dash-avatar-earner"}`}>{initials(m.name)}</span>
            <span className="dash-tip">{m.name} · {m.role}{m.occupation ? `, ${m.occupation}` : ""}</span>
          </li>
        ))}
      </ul>
      <Link href="/family" aria-label="Add a family member" className="dash-rail-item group relative mt-auto">
        <Icon name="plus" />
        <span className="dash-tip">Add member</span>
      </Link>
    </aside>
  );
}

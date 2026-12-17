"use client";

import { initials } from "@/components/shell/FamilyRail";
import { MemberSelect } from "@/components/MemberSelect";
import type { Member } from "@/types/api";

/** Who the call was for, as avatar chips (a radio group). With no members it points to the Family page. */
export function MemberPicker({ members, value, onChange }: {
  members: Member[]; value: number | null; onChange: (id: number) => void;
}) {
  if (members.length === 0) return <MemberSelect members={members} value={value} onChange={onChange} />;
  return (
    <div role="radiogroup" aria-label="Family member" className="flex flex-wrap gap-2">
      {members.map((m) => {
        const on = m.id === value;
        return (
          <button key={m.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(m.id)}
            className={`shield-member ${on ? "shield-member-on" : ""}`}>
            <span className={`dash-avatar h-8 w-8 text-xs ${m.role === "elder" ? "dash-avatar-elder" : "dash-avatar-earner"}`}>{initials(m.name)}</span>
            <span className="text-left">
              <span className="block text-sm text-text-100">{m.name}</span>
              <span className="block text-xs capitalize text-text-500">{m.occupation ?? m.role}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

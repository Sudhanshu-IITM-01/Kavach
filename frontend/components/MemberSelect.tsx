"use client";

import Link from "next/link";

import { fieldClass, labelClass, linkClass } from "@/components/ui";
import type { Member } from "@/types/api";

/** Picks which family member this is for. With no members yet, points to the Family page. */
export function MemberSelect({
  members,
  value,
  onChange,
}: {
  members: Member[];
  value: number | null;
  onChange: (id: number) => void;
}) {
  if (members.length === 0) {
    return (
      <p className="text-sm text-text-300">
        Add a family member first on the{" "}
        <Link href="/family" className={linkClass}>
          Family page
        </Link>
        .
      </p>
    );
  }
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>Family member</span>
      <select className={fieldClass} value={value ?? ""} onChange={(e) => onChange(Number(e.target.value))}>
        <option value="" disabled>
          Choose a member
        </option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
            {m.occupation ? ` · ${m.occupation}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Paginator } from "@/components/Paginator";
import { usePaged } from "@/components/usePaged";
import { order } from "@/components/dash/parts";
import { initials } from "@/components/shell/FamilyRail";
import { Icon, type IconName } from "@/components/shell/icons";
import { fieldClass, labelClass, mutedClass, primaryButtonClass } from "@/components/ui";
import { useServices } from "@/lib/apiContext";
import { useUiStore } from "@/store/uiStore";
import type { Member, MemberCreate, MemberRole } from "@/types/api";

const ROLE_LABEL: Record<MemberRole, string> = { elder: "Elder", earner: "Earner" };
/** What Raksha does for each role, shown on the role tiles and under each member. */
const ROLE_INFO: Record<MemberRole, { icon: IconName; help: string }> = {
  earner: { icon: "cover", help: "Earns for the family. Weather cover protects their income." },
  elder: { icon: "shield", help: "Scam Shield checks the calls they get." },
};
const avatarClass = (role: MemberRole) => (role === "elder" ? "dash-avatar-elder" : "dash-avatar-earner");

/** One card for the family: the add-a-member panel (with a live avatar preview) on top, the members below,
 *  and shortcuts to what Raksha does for them. Occupation affects weather prices. */
export function FamilyScreen() {
  const { api, useFamily } = useServices();
  const family = useFamily((s) => s.family);
  const refresh = useFamily((s) => s.refresh);
  const notify = useUiStore((s) => s.notify);
  const notifyError = useUiStore((s) => s.notifyError);
  const members = usePaged<Member>(family ? `/families/${family.id}/members` : null);
  const [form, setForm] = useState<MemberCreate>({ name: "", role: "earner", phone: null, occupation: null });
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post<Member>("/members", form);
      notify("success", `${form.name} added.`);
      setForm({ name: "", role: "earner", phone: null, occupation: null });
      members.reload();
      await refresh();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  const list = members.data;
  return (
    <section className="dash-card dash-in mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 md:p-8" style={order(1)} aria-label="Your family">
      <header className="flex items-center gap-4">
        <span aria-hidden className="family-badge"><Icon name="family" className="h-7 w-7" /></span>
        <div className="flex-1">
          <h2 className="text-xl font-semibold text-text-100">Your family</h2>
          <p className={mutedClass}>The people Kavach protects: scam calls checked, income covered.</p>
        </div>
        {list && <span className="dash-chip">{list.total} {list.total === 1 ? "member" : "members"}</span>}
      </header>
      <hr className="family-divider" />

      <form onSubmit={onSubmit} className="family-inset flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className={`dash-avatar family-preview ${avatarClass(form.role)}`}>
            {form.name.trim() ? initials(form.name) : <Icon name="plus" className="h-5 w-5" />}
          </span>
          <div className="flex-1">
            <h3 className="font-semibold text-text-100">Add a member</h3>
            <p className="text-xs text-text-500">{ROLE_INFO[form.role].help}</p>
          </div>
          <div role="radiogroup" aria-label="Role" className="inline-flex gap-1 rounded-full border border-line-700 bg-ink-850 p-1">
            {(["earner", "elder"] as const).map((role) => (
              <button key={role} type="button" role="radio" aria-checked={form.role === role} onClick={() => setForm({ ...form, role })}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors ${form.role === role ? "bg-ember-500 font-semibold text-ink-900" : "text-text-300 hover:text-text-100"}`}>
                <Icon name={ROLE_INFO[role].icon} className="h-3.5 w-3.5" />{ROLE_LABEL[role]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Name</span>
            <input className={fieldClass} required maxLength={120} value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Occupation</span>
            <input className={fieldClass} maxLength={80} placeholder="fisherman, farmer…" value={form.occupation ?? ""}
              onChange={(e) => setForm({ ...form, occupation: e.target.value || null })} />
          </label>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1.5">
            <span className={labelClass}>Phone (optional, with country code)</span>
            <input className={fieldClass} type="tel" pattern="^\+[1-9]\d{7,14}$" placeholder="+91…" value={form.phone ?? ""}
              onChange={(e) => setForm({ ...form, phone: e.target.value || null })} />
          </label>
          <button type="submit" disabled={busy || !form.name.trim()} className={`${primaryButtonClass} rounded-xl sm:w-auto sm:px-6`}>
            {busy ? "Adding…" : "Add member"}
          </button>
        </div>
        <p className="text-xs text-text-500">Occupation is optional; outdoor and sea-going work pays a little more for weather cover.</p>
      </form>

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold text-text-100">Family members</h3>
        {members.error && <p className="text-sm text-danger-500">{members.error}</p>}
        {!members.error && !list && <p className="text-sm text-text-500">Loading…</p>}
        {list && list.items.length === 0 && <p className="text-sm text-text-500">No members yet. Add the people you want to protect.</p>}
        {list && list.items.length > 0 && (
          <ul className="flex flex-col gap-1">
            {list.items.map((m) => (
              <li key={m.id} className="family-row flex items-center gap-4">
                <span className={`dash-avatar h-12 w-12 text-sm ${avatarClass(m.role)}`}>{initials(m.name)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-text-100">{m.name}</p>
                  <p className={mutedClass}>{[m.occupation, m.phone].filter(Boolean).join(" · ") || "—"}</p>
                </div>
                <span className="dash-chip" title={ROLE_INFO[m.role].help}>
                  <Icon name={ROLE_INFO[m.role].icon} className="h-3.5 w-3.5" />{ROLE_LABEL[m.role]}
                </span>
              </li>
            ))}
          </ul>
        )}
        {list && <Paginator page={members.page} totalPages={list.total_pages} onPage={members.setPage} />}
      </div>

      <footer className="flex flex-wrap gap-5 border-t border-line-700/60 pt-4 text-sm text-text-300">
        <Link href="/shield" className="flex items-center gap-2 hover:text-ember-300"><Icon name="shield" className="h-4 w-4" />Check a call for them</Link>
        <Link href="/cover" className="flex items-center gap-2 hover:text-ember-300"><Icon name="cover" className="h-4 w-4" />Get weather cover</Link>
      </footer>
    </section>
  );
}

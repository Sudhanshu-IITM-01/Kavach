"use client";

import { useState, type FormEvent } from "react";

import { AudioPlayer } from "@/components/AudioPlayer";
import { PagedList } from "@/components/PagedList";
import { StatusBadge, TX_TONE } from "@/components/StatusBadge";
import { usePaged } from "@/components/usePaged";
import { order } from "@/components/dash/parts";
import { Icon, type IconName } from "@/components/shell/icons";
import { mutedClass, primaryButtonClass, rupees, shortDate } from "@/components/ui";
import { useServices } from "@/lib/apiContext";
import { useUiStore } from "@/store/uiStore";
import type { Balance, Payout, WalletTx } from "@/types/api";

const TX_LABEL = { topup: "Top-up", premium: "Premium", payout: "Payout" } as const;
const TX_ICON: Record<WalletTx["type"], IconName> = { topup: "plus", premium: "cover", payout: "wallet" };
const PRESET_AMOUNTS = [500, 1000, 2500, 5000] as const;

/** The simulated wallet: dark obsidian-teal fintech card, quick top-up presets, ledger transactions and spoken payout notices. */
export function WalletScreen() {
  const { api, useFamily } = useServices();
  const family = useFamily((s) => s.family);
  const refresh = useFamily((s) => s.refresh);
  const notify = useUiStore((s) => s.notify);
  const notifyError = useUiStore((s) => s.notifyError);
  const transactions = usePaged<WalletTx>(family ? `/wallet/${family.id}/transactions` : null);
  const payouts = usePaged<Payout>("/payouts");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  async function onTopup(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await api.post<Balance>("/wallet/topup", { amount: Number(amount) });
      notify("success", `Added ${rupees(Number(amount))}. Balance ${rupees(result.balance)}.`);
      setAmount("");
      transactions.reload();
      await refresh();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  const valid = Number.isInteger(Number(amount)) && Number(amount) > 0;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="wallet-card dash-in flex flex-col justify-between gap-8 p-6 md:p-7" style={order(1)} aria-label="Balance">
        <div aria-hidden className="wallet-waves" />
        <header className="relative flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-ink-900/12">
              <Icon name="wallet" className="h-4 w-4 text-ember-300" />
            </span>
            Kavach wallet
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-900/20 bg-ink-900/10 px-3 py-1 text-xs font-medium text-ink-900/90">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ember-300" />
            Simulated
          </span>
        </header>

        <div className="relative flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-ink-900/65">Available balance</p>
            <p className="font-display mt-1 text-5xl tracking-tight tabular-nums text-ink-900">
              {family ? rupees(family.wallet_balance) : "–"}
            </p>
          </div>
          <div aria-hidden className="hidden h-8 w-11 rounded-lg border border-ink-900/20 bg-ink-900/10 sm:block" />
        </div>

        <footer className="relative flex flex-wrap items-center justify-between gap-2 border-t border-ink-900/15 pt-4 text-sm text-ink-900/80">
          <span className="font-medium text-ink-900">{family?.name}</span>
          <span>{family?.district} · Auto-payout enabled</span>
        </footer>
      </section>

      <form onSubmit={onTopup} className="dash-card dash-in shield-studio flex flex-col justify-between gap-4 p-6" style={order(2)}>
        <header>
          <h2 className="font-display text-xl font-semibold text-text-100">Add money</h2>
          <p className={`${mutedClass} mt-1`}>
            Premiums come out of this wallet and weather payouts land here automatically. This is a demo wallet, so no real money moves.
          </p>
        </header>

        <div className="flex flex-col gap-3">
          <label className="wallet-amount">
            <span className="sr-only">Top up (₹)</span>
            <span aria-hidden className="font-display text-3xl text-text-300">₹</span>
            <input
              aria-label="Top up (₹)"
              className="w-full bg-transparent font-display text-3xl tabular-nums text-text-100 placeholder:text-text-500 focus:outline-none"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {PRESET_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`dash-chip tabular-nums ${amount === String(preset) ? "cover-filter-on" : ""}`}
              >
                +{rupees(preset)}
              </button>
            ))}
          </div>
        </div>

        <button type="submit" className={`${primaryButtonClass} rounded-full`} disabled={busy || !valid}>
          {busy ? "Adding…" : "Add money"}
        </button>
      </form>

      <div className="dash-in" style={order(3)}>
        <PagedList
          title="Transactions"
          paged={transactions}
          empty="No transactions yet."
          render={(t) => (
            <div className="shield-row flex items-center gap-3">
              <span className={`wallet-tx ${t.amount < 0 ? "wallet-tx-out" : "wallet-tx-in"}`}>
                <Icon name={TX_ICON[t.type]} className="h-4 w-4" />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-medium text-text-100">{TX_LABEL[t.type]}</span>
                <span className={mutedClass}>{shortDate(t.created_at)}</span>
              </span>
              <span className={`font-display font-semibold tabular-nums ${t.amount < 0 ? "text-text-300" : "text-safe-500"}`}>
                {t.amount < 0 ? "−" : "+"}
                {rupees(Math.abs(t.amount))}
              </span>
              <StatusBadge tone={TX_TONE[t.type]} label={t.type} />
            </div>
          )}
        />
      </div>

      <div className="dash-in" style={order(4)}>
        <PagedList
          title="Payouts"
          paged={payouts}
          empty="No payouts yet. They arrive here automatically when a trigger is met."
          render={(p) => (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="wallet-tx wallet-tx-in"><Icon name="wallet" className="h-4 w-4" /></span>
                <span className="flex-1">
                  <span className="block font-display font-semibold tabular-nums text-safe-500">+{rupees(p.amount)}</span>
                  <span className={mutedClass}>Policy #{p.policy_id} · {shortDate(p.created_at)}</span>
                </span>
              </div>
              {p.audio_file && <AudioPlayer file={p.audio_file} label="Payout notice" />}
            </div>
          )}
        />
      </div>
    </div>
  );
}

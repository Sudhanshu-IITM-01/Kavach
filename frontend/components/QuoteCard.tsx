import { AudioPlayer } from "@/components/AudioPlayer";
import { perilIcon } from "@/components/cover/perils";
import { RegionalText } from "@/components/RegionalText";
import { Icon } from "@/components/shell/icons";
import { POLICY_TONE, StatusBadge } from "@/components/StatusBadge";
import { rupees } from "@/components/ui";
import type { Policy, RefusalReason } from "@/types/api";

export const REFUSAL_TEXT: Record<RefusalReason, string> = {
  REGION_NOT_SERVED: "We don't offer cover in this district yet.",
  PERIL_NOT_COVERED: "We don't cover this risk.",
  DUPLICATE_ACTIVE_POLICY: "This member already has active cover for this risk.",
  OVER_INSURED: "The cover asked for is more than the most allowed for this weekly income.",
  UNAFFORDABLE: "The premium would be too large a share of weekly income.",
  EVENT_IMMINENT: "The forecast already shows this event coming, so it can't be insured now.",
};

export const PERIL_LABEL: Record<string, string> = {
  severe_aqi: "Severe AQI",
  cyclone: "Cyclone",
  heavy_rain: "Heavy rain",
  heatwave: "Heatwave",
  scam: "Scam loss",
};

/** A quote (premium, discount, cover, trigger) or a refusal in plain words, with the message in the family's language. */
export function QuoteCard({ policy, playAudio = true }: { policy: Policy; playAudio?: boolean }) {
  const refused = policy.status === "refused";
  const trigger = policy.trigger_threshold;
  return (
    <article data-testid="quote" className={`dash-card dash-in quote-card flex flex-col gap-5 p-6 ${refused ? "quote-refused" : ""}`}>
      <header className="flex items-center gap-3">
        <span className="quote-peril"><Icon name={perilIcon(policy.peril)} className="h-6 w-6" /></span>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-text-100">{PERIL_LABEL[policy.peril] ?? policy.peril} cover</h3>
          <p className="text-xs text-text-500">{policy.district}</p>
        </div>
        <StatusBadge tone={POLICY_TONE[policy.status]} label={policy.status} />
      </header>
      {refused ? (
        <p className="rounded-2xl bg-danger-500/10 px-4 py-3 text-danger-500">
          {policy.refusal_reason ? REFUSAL_TEXT[policy.refusal_reason] : "This cover can't be offered."}
        </p>
      ) : (
        <>
          <p>
            <span className="font-display text-4xl font-bold tabular-nums text-ember-600">{rupees(policy.weekly_premium)}</span>
            <span className="ml-2 text-sm text-text-300">a week · Weekly premium</span>
          </p>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Fact label="Cover" value={rupees(policy.coverage_amount)} />
            <Fact label="Safety discount" value={`${policy.discount_pct}%`} />
            <Fact label="Pays when"
              value={trigger.threshold !== undefined ? `≥ ${trigger.threshold} ${trigger.unit ?? ""}` : "Scam loss"} />
          </dl>
        </>
      )}
      <RegionalText className="text-text-300">{policy.quote_text}</RegionalText>
      {playAudio && policy.audio_file && <AudioPlayer file={policy.audio_file} label="Spoken quote" />}
    </article>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="quote-fact">
      <dt className="text-xs text-text-500">{label}</dt>
      <dd className="mt-1 font-semibold text-text-100">{value}</dd>
    </div>
  );
}

import type { InfoProps } from "@/components/info/basics";
import { Note, Section, Steps, Terms } from "@/components/info/parts";
import { discountFor, familyLanguage, num, rupeesOf, scamsToMax } from "@/components/info/rules";
import { REFUSAL_TEXT } from "@/components/QuoteCard";
import { POLICY_TONE, StatusBadge, TX_TONE } from "@/components/StatusBadge";
import type { PolicyStatus, RefusalReason } from "@/types/api";

const STATUS_MEANING: Record<PolicyStatus, string> = {
  quoted: "A price was given. Nothing is paid and nothing is covered until you press Pay.",
  active: "Paid and protecting income now.",
  paid: "The weather reading was hit and the cover amount went into the wallet.",
  expired: "The cover period ended without a payout.",
  refused: "Kavach could not offer this cover. The reason is shown on the card.",
};

/** Cover, Wallet and Family. */
export function MoneySections({ rules }: InfoProps) {
  const refusals = Object.entries(REFUSAL_TEXT) as [RefusalReason, string][];
  return (
    <>
      <Section id="cover" icon="cover" title="Cover" lead="Weekly weather insurance that pays by itself when the weather turns bad.">
        <Steps items={[
          "Choose who the cover is for. Weather cover protects an earner's income.",
          <>Tap a risk (Severe AQI, Heatwave, Heavy rain or Scam loss) or just type or say it, with the cover amount and the weekly income, for example: <i>&quot;10000 heatwave cover, I earn 4000 a week&quot;</i>.</>,
          <>Press <b>Get a quote</b>. The price is worked out for your district, the season, the job and your safety score, and is read out in your language.</>,
          <>Press <b>Pay … and start {rules.policy_term_days}-day cover</b>. The weekly premium comes out of the wallet and the cover starts.</>,
        ]} />
        <Terms title="On a quote" items={[
          { term: "Weekly premium", meaning: "What the cover costs for the week, after the safety discount." },
          { term: "Cover", meaning: `The amount paid into the wallet if the weather reading is hit. It can be at most ${num(rules.max_cover_weeks_of_income)} weeks of the stated income.` },
          { term: "Safety discount", meaning: "How much the family's safety score took off the premium." },
          { term: "Pays when", meaning: "The weather reading that triggers the payout, e.g. wind speed in km/h or rain in mm in a day, for your district." },
        ]} />
        <Terms title="Policy status" items={(Object.keys(STATUS_MEANING) as PolicyStatus[]).map((s) => ({
          term: <StatusBadge tone={POLICY_TONE[s]} label={s} />, meaning: STATUS_MEANING[s],
        }))} />
        <Terms title="Why a quote can be refused" items={refusals.map(([code, text]) => ({
          term: code.replaceAll("_", " ").toLowerCase(),
          meaning: code === "OVER_INSURED" ? `${text} (At most ${num(rules.max_cover_weeks_of_income)} weeks of income.)` : text,
        }))} />
        <Terms title="Payouts" items={[
          { term: "Real weather", meaning: "Kavach compares the live Open-Meteo reading for each district that has active cover with the Pays when level whenever a weather check is run. If it is reached, every active policy for that risk pays at once." },
          { term: "Weather lab (demo)", meaning: "Pretends the reading was hit in your district today, so a payout can be shown live. It is only there for demos." },
          { term: "Scam loss cover", meaning: "Can be quoted and bought. It is not paid by a weather reading, and this version does not pay scam-loss claims automatically." },
        ]} />
      </Section>

      <Section id="wallet" icon="wallet" title="Wallet" lead="The family's demo wallet. No real money moves.">
        <Steps items={[
          <>Type an amount and press <b>Add money</b> (up to {rupeesOf(rules.wallet_topup_max)} at a time).</>,
          "Premiums are taken from it when you start cover; payouts are added to it automatically.",
          "Play a payout's notice to hear the payment announced in the family's language.",
        ]} />
        <Terms title="Transaction types" items={[
          { term: <StatusBadge tone={TX_TONE.topup} label="topup" />, meaning: "Money you added (green +)." },
          { term: <StatusBadge tone={TX_TONE.premium} label="premium" />, meaning: "A weekly premium paid for cover (−)." },
          { term: <StatusBadge tone={TX_TONE.payout} label="payout" />, meaning: "Money paid in because a policy's weather reading was hit (green +)." },
        ]} />
      </Section>

      <Section id="family" icon="family" title="Family" lead="The people Kavach protects. Every call check and every policy belongs to one member.">
        <Steps items={[
          "Type a name. The avatar at the top fills in as you type.",
          "Choose Earner or Elder with the switch.",
          "Add an occupation (optional) and a phone number with the country code (optional), then press Add member.",
        ]} />
        <Terms title="Roles and details" items={[
          { term: <span className="flex items-center gap-2"><span className="dash-dot dash-avatar-earner" />Earner</span>, meaning: "Brings in income. Weather cover protects their earnings." },
          { term: <span className="flex items-center gap-2"><span className="dash-dot dash-avatar-elder" />Elder</span>, meaning: "Often the target of scam calls. Scam Shield checks the calls they get." },
          { term: "Occupation", meaning: "Outdoor work (delivery partner, driver, construction) is more exposed to heat and AQI, so it costs a little more to cover." },
          { term: "Phone", meaning: "Optional. Written with the country code, e.g. +91 followed by the number." },
        ]} />
      </Section>
    </>
  );
}

/** Safety score, languages, privacy and the glossary. */
export function RulesSections({ rules, family }: InfoProps) {
  const mine = discountFor(family.safety_score, rules);
  return (
    <>
      <Section id="safety" icon="shield" title="Safety score" lead="A reward for being careful: the more scams the family catches, the cheaper its cover.">
        <Terms title="How it works" items={[
          { term: "Goes up", meaning: `By ${num(rules.safety_score_per_scam)} points each time Scam Shield gives a scam verdict, up to ${num(rules.safety_score_max)}. It never goes down.` },
          { term: "Lowers premiums", meaning: `Each point takes ${num(rules.safety_discount_pct_per_point)}% off new quotes, up to ${num(rules.safety_discount_max_pct)}% off.` },
          { term: "Existing quotes", meaning: "Keep the discount they were given. A higher score only helps the next quote." },
          { term: "Nothing else", meaning: "It does not change cover amounts, payouts or what you can use." },
        ]} />
        <Note>
          The {family.name} has a score of {num(family.safety_score)}, so new quotes get {num(mine)}% off.
          {mine < rules.safety_discount_max_pct && ` ${scamsToMax(family.safety_score, rules)} more scams caught would take the score to the maximum.`}
        </Note>
      </Section>

      <Section id="languages" icon="phone" title="Languages and voice" lead="Made for people who would rather listen than read.">
        <Terms title="What is spoken and in which language" items={[
          { term: "Your language", meaning: `Explanations, warnings, quotes and payout notices come in the family's language: ${familyLanguage(family.preferred_language)}.` },
          { term: "Spoken audio", meaning: "The warning after a call check, each quote and each payout notice can be played aloud." },
          { term: "Speaking to Kavach", meaning: "Use Speak on Cover to ask for cover by voice, and record calls on Scam Shield." },
        ]} />
      </Section>

      <Section id="privacy" icon="shield" title="Privacy and safety" lead="What Kavach keeps and who can see it.">
        <Terms title="Your data" items={[
          { term: "Your family only", meaning: "Calls, recordings, policies and the wallet can only be opened by your signed-in family." },
          { term: "Recordings", meaning: "Played only after you sign in. They are never written to the app's logs, and neither are transcripts." },
          { term: "Your PIN", meaning: "Never shown and never sent anywhere except to sign in. Kavach will never ask for it on a call." },
          { term: "Demo money", meaning: "The wallet and payouts are simulated. No bank account is touched." },
        ]} />
      </Section>

      <Section id="glossary" icon="info" title="Glossary" lead="Short meanings of the words used across the app.">
        <Terms title="Words" items={[
          { term: "Premium", meaning: "The weekly price of cover." },
          { term: "Cover", meaning: "The amount paid out if the weather reading is hit." },
          { term: "Trigger", meaning: "The weather reading (Pays when) that sets off a payout." },
          { term: "Payout", meaning: "Money paid into the wallet when a trigger is hit." },
          { term: "Quote", meaning: "A price offer. It covers nothing until it is paid." },
          { term: "Verdict", meaning: "Scam Shield's answer for a call: scam, suspicious or safe." },
          { term: "Scam risk", meaning: "How likely the call is a scam, as a percentage." },
          { term: "Red flag", meaning: "A phrase from the call that is a known scam sign." },
          { term: "Safety discount", meaning: "The part of the premium removed because of the safety score." },
        ]} />
      </Section>
    </>
  );
}

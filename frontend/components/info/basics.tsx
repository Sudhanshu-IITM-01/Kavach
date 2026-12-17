import { Note, Section, Steps, Terms } from "@/components/info/parts";
import { familyLanguage, languageName, listWords, num, type Rules } from "@/components/info/rules";
import { StatusBadge, VERDICT_TONE } from "@/components/StatusBadge";
import type { FamilyWithWallet } from "@/types/api";

export interface InfoProps {
  rules: Rules;
  family: FamilyWithWallet;
  recordMaxSeconds: number;
}

/** What Kavach is, how to start, the Home dashboard and Scam Shield. */
export function BasicsSections({ rules, family, recordMaxSeconds }: InfoProps) {
  const heard = listWords(rules.languages.map(languageName));
  return (
    <>
      <Section id="about" icon="info" title="What Kavach is"
        lead="A voice-first safety net for families and gig earners in Delhi-NCR: it catches scam calls and protects income from severe AQI, heatwaves, and heavy rain.">
        <Terms title="The two things it does" items={[
          { term: "Scam Shield", meaning: "Listens to a suspicious call, says whether it is a scam, shows the caller's words that gave them away, and warns the family out loud." },
          { term: "Weather & AQI cover", meaning: "Small weekly insurance for severe AQI smog, heatwave, or heavy rain. When the reading in your district crosses the agreed level, the money goes into the family wallet by itself, with no claim form." },
        ]} />
        <Note>Everything is explained in the family&apos;s language ({familyLanguage(family.preferred_language)} for the {family.name}), and the important parts are spoken aloud.</Note>
      </Section>

      <Section id="start" icon="home" title="Getting started" lead="Five steps from a new account to a protected family.">
        <Steps title="First time" items={[
          "Sign up with your mobile number, the one-time code and a PIN. Log in later with the number and PIN.",
          <>Open <b>Family</b> and add each person: earners (who bring in income) and elders (who are most often targeted by scam calls).</>,
          <>When a strange call comes, open <b>Scam Shield</b> (or press <b>Check a call</b> at the top) and record or upload it.</>,
          <>On <b>Wallet</b>, add money. Premiums are paid from here and payouts land here.</>,
          <>On <b>Cover</b>, ask for weather cover in your own words, check the price and pay to start it.</>,
        ]} />
        <Terms title="Around the screen" items={[
          { term: "Side rail", meaning: "The icons on the left. Point at it (or press Tab) and it opens to show the names. On a phone it is the dock at the bottom." },
          { term: "Top bar", meaning: "A greeting, the page name, today's date and district, the family's safety score and wallet balance, and the Check a call button." },
          { term: "Log out", meaning: "The last icon in the rail." },
        ]} />
      </Section>

      <Section id="home" icon="home" title="Home" lead="The family at a glance. This is the only page with totals and charts.">
        <Terms title="What each card shows" items={[
          { term: "Safety score", meaning: <>Goes up each time a scam is caught, and lowers premiums. See <a className="font-medium text-ember-600 underline-offset-4 hover:underline" href="#safety">Safety score</a>.</> },
          { term: "Wallet", meaning: "The current balance. The arrow opens the wallet." },
          { term: "Members", meaning: "How many people the family protects." },
          { term: "Active cover", meaning: "Policies protecting income right now, with how many have paid out and how many quotes are waiting to be paid." },
          { term: "Recent call risk", meaning: "One bar per recent call, oldest on the left. A taller bar means a higher scam risk. The line under it counts every scam caught across all checks." },
          { term: "Got a strange call?", meaning: "A shortcut to Scam Shield." },
          { term: "Latest payouts, Family, Active cover, Latest calls", meaning: "The newest few of each; See all opens the full list." },
        ]} />
        <Terms title="Bar colours" items={[
          { term: <span className="flex items-center gap-2"><span className="dash-dot dash-bar-scam" />Ember</span>, meaning: "Scam." },
          { term: <span className="flex items-center gap-2"><span className="dash-dot dash-bar-warn" />Amber</span>, meaning: "Suspicious." },
          { term: <span className="flex items-center gap-2"><span className="dash-dot dash-bar-safe" />Striped</span>, meaning: "Safe." },
        ]} />
      </Section>

      <Section id="shield" icon="shield" title="Scam Shield" lead="Check any call that asks for money, an OTP, a PIN or bank details.">
        <Steps items={[
          "Choose who was called.",
          <>Put the caller on speaker and press the big round button to record (up to {recordMaxSeconds} seconds), or upload a recording. The bars move with the voice while recording.</>,
          <>Press <b>Check this call</b>. Kavach turns the speech into text, scores it with its scam-risk model, then explains what it found.</>,
          "Read the verdict and red flags, play the spoken warning to the family, and for a scam, draft a cybercrime complaint.",
        ]} />
        <Terms title="Verdicts" items={[
          { term: <StatusBadge tone={VERDICT_TONE.scam} label="scam" />, meaning: "Clear scam signs. Do not share money, OTPs, PINs or card details. Hang up." },
          { term: <StatusBadge tone={VERDICT_TONE.suspicious} label="suspicious" />, meaning: "Some warning signs. Check with the bank or a family member before doing anything." },
          { term: <StatusBadge tone={VERDICT_TONE.safe} label="safe" />, meaning: "No scam signs heard. Still never share an OTP." },
        ]} />
        <Terms title="On the result" items={[
          { term: "Scam risk %", meaning: "How sure the model is that the call is a scam, from 0 to 100. The ring fills to the same amount." },
          { term: "Looks like", meaning: "The kind of scam, such as fake KYC or digital arrest, when one is recognised." },
          { term: "What we heard", meaning: "A short explanation in the family's language, with a spoken warning you can play." },
          { term: "Red flags", meaning: "The caller's own words that gave them away, highlighted, each with the reason." },
          { term: "Report it", meaning: "For scam or suspicious calls: drafts a cybercrime complaint to copy. File it at cybercrime.gov.in or call 1930." },
          { term: "Past checks", meaning: "Every call the family checked, newest first, with its risk and verdict. Open one to see the full result again." },
        ]} />
        <Note>Calls are understood in {heard}. Each scam caught raises the family&apos;s safety score by {num(rules.safety_score_per_scam)} points.</Note>
      </Section>
    </>
  );
}

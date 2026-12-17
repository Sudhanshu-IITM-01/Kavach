import {
  DIGITAL_ARREST_PARCEL_RULES,
  DIGITAL_ARREST_PHRASE_RULES,
  DIGITAL_ARREST_THREAT_RULES,
  SHARED_POLICE,
} from "./rulesData";
import type { RedFlagId, RedFlagMatch } from "./types";

const NOT_LETTER = "(?![\\p{L}\\p{M}])";
const BOUNDARY_BEFORE = "(?:^|[^\\p{L}\\p{M}])";
const CONJUNCTION = `(?:but|lekin|kintu|ମାତ୍ର|କିନ୍ତୁ|लेकिन|पर)${NOT_LETTER}`;
const WORD = `(?!${CONJUNCTION})[^\\s,;:.!?।]+`;

const NEGATION_BEFORE = new RegExp(
  `${BOUNDARY_BEFORE}(never|not|don'?t|dont|mat|kabhi|nahin?|नहीं|मत|कभी\\s+नहीं|न)(\\s+${WORD}){0,3}\\s*$`,
  "iu",
);
const NEGATION_AFTER = new RegExp(
  `^[^\\s,;:.!?।]*(\\s+${WORD}){0,3}?\\s+(ନାହିଁ|ନାହି|nahin?|mat|न\\s+करें|न\\s+बता(?:एं|ए|ओ|इए)|न\\s+भेजें|न\\s+शेयर\\s+करें)${NOT_LETTER}`,
  "iu",
);

const NUKTA_MAP: Record<string, string> = {
  "\u0958": "क",
  "\u0959": "ख",
  "\u095A": "ग",
  "\u095B": "ज",
  "\u095C": "ड",
  "\u095D": "ढ",
  "\u095E": "फ",
  "\u095F": "य",
};

interface NormalizedText {
  normalized: string;
  mapSpan: (start: number, end: number) => [number, number];
}

/**
 * Normalizes Devanagari nukta variants, zero-width chars, and repeated spaces
 * while preserving exact character-span mapping back to the original string.
 */
export function normalizeForMatching(text: string): NormalizedText {
  let normalized = "";
  const normToOrig: number[] = [];
  let prevSpace = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (
      ch === "\u093C" ||
      ch === "\u200B" ||
      ch === "\u200C" ||
      ch === "\u200D" ||
      ch === "\uFEFF"
    ) {
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\u00A0") {
      if (prevSpace) continue;
      normalized += " ";
      normToOrig.push(i);
      prevSpace = true;
      continue;
    }
    prevSpace = false;
    normalized += NUKTA_MAP[ch] ?? ch;
    normToOrig.push(i);
  }
  normToOrig.push(text.length);

  return {
    normalized,
    mapSpan: (start: number, end: number): [number, number] => [
      normToOrig[start] ?? 0,
      normToOrig[end] ?? text.length,
    ],
  };
}

const WINDOW = 32;

export function isNegated(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - WINDOW), start);
  const after = text.slice(end, end + WINDOW);
  return NEGATION_BEFORE.test(before) || NEGATION_AFTER.test(after);
}

const NEVER_SAFE_PATTERNS: ReadonlyArray<{
  id: RedFlagId;
  negatable: boolean;
  regexes: readonly RegExp[];
}> = [
  {
    id: "asks_otp_pin_password",
    negatable: true,
    regexes: [
      /\b(?:share|send|give|tell|enter|provide|verify|confirm|kahantu|batayein|batao|diantu|dijiye|kuhantu)\b[^.!?\n।]{0,36}(?:\b(?:otp|pin|cvv|password|passcode|mpin|6[\s-]*digit\s+code|verification\s+code)\b|ओटीपी|पिन|पासवर्ड)/giu,
      /\b(?:otp|pin|cvv|password|mpin|6[\s-]*digit\s+code|verification\s+code)\b[^.!?\n।]{0,36}\b(?:share|send|give|tell|enter|kahantu|batao|diantu|kuhantu|debe|dijiye)\b/giu,
      /(?:OTP|PIN|ପାସୱାର୍ଡ|ଓଟିପି)[^.!?\n।]{0,36}(?:ଦିଅନ୍ତୁ|କୁହନ୍ତୁ|ପଠାନ୍ତୁ|ଲେଖନ୍ତୁ|କହନ୍ତୁ)/giu,
      /(?:ओटीपी|पिन|पासवर्ड|OTP|PIN)[^.!?\n।]{0,36}(?:बताओ|बताइए|बताएं|दीजिए|दो|भेजो|भेजें|शेयर|डालें|डालो)/giu,
    ],
  },
  {
    id: "asks_remote_access_app",
    negatable: true,
    regexes: [
      /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*shar(?:e|ing)|remote\s*access)\b/giu,
      /(?:ଏନିଡେସ୍କ|ସ୍କ୍ରିନ\s*ସେୟାର|ରିମୋଟ\s*ଆକ୍ସେସ)/giu,
    ],
  },
  {
    id: "asks_money_to_verify",
    negatable: false,
    regexes: [
      /\b(?:verification\s+account|safe\s+account|supervision\s+account|security\s+deposit|refundable\s+deposit|processing\s+fee|clearance\s+fee)\b/giu,
      /\b(?:transfer|send|pay|deposit)\b[^.!?\n।]{0,60}\b(?:to\s+(?:verify|clear\s+your\s+name|close\s+the\s+case|settle|claim|unlock|keep\s+(?:your\s+)?(?:bank\s+|savings\s+|credit\s+card\s+)?(?:kyc|account|card|sim)\s+active|activate|reactivate|unblock|update\s+(?:your\s+)?(?:kyc|account))|will\s+be\s+(?:returned|refunded))\b/giu,
      /(?:ଯାଞ୍ଚ\s*ପାଇଁ|ନିର୍ଦ୍ଦୋଷ\s*ପ୍ରମାଣ\s*ପାଇଁ|ସୁପରଭିଜନ\s*ଖାତା|ସୁରକ୍ଷା\s*ଖାତା|ଫେରସ୍ତ\s*ହେବ|ଫେରସ୍ତ\s*ମିଳିବ)/giu,
    ],
  },
  {
    id: "threatens_arrest",
    negatable: true,
    regexes: DIGITAL_ARREST_PHRASE_RULES,
  },
];

const GLOBAL_RE_CACHE = new WeakMap<RegExp, RegExp>();

function toGlobalRegex(re: RegExp): RegExp {
  if (re.global) return re;
  let cached = GLOBAL_RE_CACHE.get(re);
  if (!cached) {
    cached = new RegExp(re.source, `${re.flags}g`);
    GLOBAL_RE_CACHE.set(re, cached);
  }
  return cached;
}

export function findFirstSpan(
  text: string,
  regexes: readonly RegExp[],
  negatable: boolean,
  preNormalized?: NormalizedText,
): [number, number] | null {
  const { normalized, mapSpan } = preNormalized ?? normalizeForMatching(text);
  let best: [number, number] | null = null;
  for (const re of regexes) {
    const globalRe = toGlobalRegex(re);
    globalRe.lastIndex = 0;
    let match = globalRe.exec(normalized);
    while (match !== null) {
      const span: [number, number] = [
        match.index,
        match.index + match[0].length,
      ];
      if (!negatable || !isNegated(normalized, span[0], span[1])) {
        const origSpan = mapSpan(span[0], span[1]);
        if (best === null || origSpan[0] < best[0]) best = origSpan;
        break;
      }
      if (match[0].length === 0) globalRe.lastIndex++;
      match = globalRe.exec(normalized);
    }
  }
  return best;
}

function addMatchIfMissing(
  matches: RedFlagMatch[],
  text: string,
  id: RedFlagId,
  span: [number, number],
): void {
  if (matches.some((m) => m.id === id)) return;
  matches.push({ id, span, text: text.slice(span[0], span[1]) });
}

/**
 * Never-safe rules always trigger a suspicious verdict and override any model output.
 */
export function checkNeverSafe(text: string): RedFlagMatch[] {
  const norm = normalizeForMatching(text);
  const matches: RedFlagMatch[] = [];
  for (const rule of NEVER_SAFE_PATTERNS) {
    const span = findFirstSpan(text, rule.regexes, rule.negatable, norm);
    if (span !== null) {
      matches.push({
        id: rule.id,
        span,
        text: text.slice(span[0], span[1]),
      });
    }
  }

  // Digital arrest is never-safe on (agency + arrest threat) or (agency + parcel/illegal items).
  const agencySpan = findFirstSpan(text, SHARED_POLICE, false, norm);
  if (agencySpan !== null) {
    const arrestSpan = findFirstSpan(
      text,
      DIGITAL_ARREST_THREAT_RULES,
      true,
      norm,
    );
    if (arrestSpan !== null) {
      addMatchIfMissing(matches, text, "claims_police_or_agency", agencySpan);
      addMatchIfMissing(matches, text, "threatens_arrest", arrestSpan);
    }
    const parcelSpan = findFirstSpan(
      text,
      DIGITAL_ARREST_PARCEL_RULES,
      false,
      norm,
    );
    if (parcelSpan !== null) {
      addMatchIfMissing(matches, text, "claims_police_or_agency", agencySpan);
      addMatchIfMissing(matches, text, "parcel_illegal_items", parcelSpan);
    }
  }

  return matches.sort((a, b) => a.span[0] - b.span[1]);
}

import {
  checkNeverSafe,
  findFirstSpan,
  normalizeForMatching,
} from "./neverSafe";
import {
  COURIER_CONTEXT_GUARD,
  DIGITAL_ARREST_PHRASE_RULES,
  PATTERN_RULES,
  SIGNATURE_FLAGS,
} from "./rulesData";
import {
  type EngineResult,
  type LlmOpinion,
  PATTERN_IDS,
  type PatternId,
  type RedFlagId,
  type RedFlagMatch,
  type Verdict,
} from "./types";

const GENUINE_LINK_ALLOW_CONTEXT =
  /\b(?:track\s+it\s+at|e-?statement|net\s+banking|official\s+app|pay\.example|track\.example)\b/iu;

function isBenignLinkOnly(
  text: string,
  patternFlags: Map<RedFlagId, RedFlagMatch>,
): boolean {
  if (patternFlags.size !== 1 || !patternFlags.has("suspicious_link")) {
    return false;
  }
  return GENUINE_LINK_ALLOW_CONTEXT.test(text);
}

const PATTERN_RULE_ENTRIES = new Map<
  PatternId,
  Array<[RedFlagId, readonly RegExp[]]>
>(
  PATTERN_IDS.map((id) => [
    id,
    Object.entries(PATTERN_RULES[id]).filter(
      (entry): entry is [RedFlagId, readonly RegExp[]] => Boolean(entry[1]),
    ),
  ]),
);

const SIGNATURE_FLAG_SETS = new Map<PatternId, ReadonlySet<RedFlagId>>(
  PATTERN_IDS.map((id) => [id, new Set(SIGNATURE_FLAGS[id])]),
);

export function analyzeMessage(text: string): EngineResult {
  const norm = normalizeForMatching(text);
  const neverSafe = checkNeverSafe(text);
  const found = new Map<RedFlagId, RedFlagMatch>();
  const neverSafeIds = new Set<RedFlagId>();
  for (const match of neverSafe) {
    found.set(match.id, match);
    neverSafeIds.add(match.id);
  }

  const spanCache = new Map<readonly RegExp[], [number, number] | null>();
  let bestPattern: PatternId | null = null;
  let bestCount = 0;
  let courierHasSignature = false;

  for (const id of PATTERN_IDS) {
    const entries = PATTERN_RULE_ENTRIES.get(id) ?? [];
    const sigSet = SIGNATURE_FLAG_SETS.get(id);
    let count = 0;
    let hasSignature = false;

    for (const [flag, regexes] of entries) {
      let span = spanCache.get(regexes);
      if (span === undefined) {
        span = findFirstSpan(text, regexes, false, norm);
        spanCache.set(regexes, span);
      }
      if (span === null) continue;
      count++;
      if (sigSet?.has(flag)) {
        hasSignature = true;
      }
      if (!found.has(flag)) {
        found.set(flag, {
          id: flag,
          span,
          text: text.slice(span[0], span[1]),
        });
      }
    }

    // Also credit never-safe signature flags if present
    for (const sig of SIGNATURE_FLAGS[id]) {
      if (neverSafeIds.has(sig)) {
        hasSignature = true;
        count++;
      }
    }

    // Agency claim + parcel/illegal items is a digital arrest signature
    if (
      id === "digital_arrest" &&
      found.has("claims_police_or_agency") &&
      found.has("parcel_illegal_items")
    ) {
      hasSignature = true;
    }

    if (id === "courier_parcel" && hasSignature) {
      courierHasSignature = true;
    }

    if (hasSignature && count > bestCount) {
      bestCount = count;
      bestPattern = id;
    }
  }

  // Keep explicit courier/IVR parcel scams as courier_parcel unless digital arrest or video call is invoked.
  if (
    bestPattern === "digital_arrest" &&
    courierHasSignature &&
    (COURIER_CONTEXT_GUARD.test(norm.normalized) ||
      found.has("suspicious_link")) &&
    !found.has("stay_on_video_call") &&
    findFirstSpan(text, DIGITAL_ARREST_PHRASE_RULES, true, norm) === null
  ) {
    bestPattern = "courier_parcel";
  }

  if (bestPattern === null && isBenignLinkOnly(text, found)) {
    found.clear();
  }

  const flags = [...found.values()].sort((a, b) => a.span[0] - b.span[0]);
  return {
    pattern: bestPattern,
    flags,
    neverSafeTriggered: neverSafe.length > 0,
    score: flags.length,
  };
}

function mergeFlags(
  found: RedFlagMatch[],
  llmFlags: RedFlagId[],
): RedFlagMatch[] {
  const seen = new Set(found.map((f) => f.id));
  const extra = [...new Set(llmFlags)]
    .filter((id) => !seen.has(id))
    .map((id): RedFlagMatch => ({ id, span: [0, 0], text: "" }));
  return [...found, ...extra];
}

export function decideVerdict(
  text: string,
  llm: LlmOpinion | null,
  precomputedEngine?: EngineResult,
): Verdict {
  const engine = precomputedEngine ?? analyzeMessage(text);
  const flags = mergeFlags(engine.flags, llm?.flags ?? []);
  const pattern = engine.pattern ?? llm?.pattern ?? null;

  if (engine.neverSafeTriggered) {
    return {
      kind: "suspicious",
      pattern,
      flags,
      confident: true,
      neverSafeTriggered: true,
    };
  }

  if (flags.length === 0 && pattern === null) {
    return {
      kind: "no_known_pattern",
      flags: [],
      neverSafeTriggered: false,
    };
  }

  return {
    kind: "suspicious",
    pattern,
    flags,
    confident: engine.pattern !== null && engine.pattern === llm?.pattern,
    neverSafeTriggered: false,
  };
}

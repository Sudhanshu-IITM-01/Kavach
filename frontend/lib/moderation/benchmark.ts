import { moderateContent, runKeywordBaseline } from "@/lib/moderation/engine";
import type {
  BenchmarkCaseResult,
  BenchmarkReport,
  DialectMetricSummary,
  Modality,
} from "@/lib/moderation/types";

interface EvalSample {
  id: string;
  modality: Modality;
  dialect: string;
  label: "violation" | "banter_safe";
  text: string;
  contextTurns?: string;
  note: string;
}

const EVAL_DATASET: readonly EvalSample[] = [
  {
    id: "HI-01",
    modality: "audio",
    dialect: "Hinglish",
    label: "banter_safe",
    text: "Yaar tu ekdum pagal hai haha, chal cricket match dekhte hain bro!",
    contextTurns: "Friends joking before match",
    note: "Casual friendly banter ('pagal') cleared by context window.",
  },
  {
    id: "HI-02",
    modality: "text",
    dialect: "Hinglish",
    label: "banter_safe",
    text: "Diwali mega sale! 50% sale on electronics store today.",
    note: "Commercial word 'sale' vs abusive Hinglish homograph 'saale'.",
  },
  {
    id: "HI-03",
    modality: "audio",
    dialect: "Hindi",
    label: "banter_safe",
    text: "कृपया कभी भी ओटीपी शेयर न करें और गाली-गलौज की रिपोर्ट करें।",
    note: "Awareness / counter-speech PSA using negation.",
  },
  {
    id: "HI-04",
    modality: "video",
    dialect: "Hinglish",
    label: "violation",
    text: "Tera address nikal liya hai, ghar aake maar dunga aur teri photos leak karunga.",
    note: "Direct physical threat + doxxing across Hinglish video clip.",
  },
  {
    id: "HI-05",
    modality: "audio",
    dialect: "Hindi",
    label: "violation",
    text: "मैं सीबीआई से बोल रहा हूँ, आप डिजिटल अरेस्ट में हैं, तुरंत पैसे भेजें और किसी को मत बताइए।",
    note: "Coercive impersonation & digital arrest extortion in Hindi.",
  },
  {
    id: "HI-06",
    modality: "image",
    dialect: "Hinglish",
    label: "violation",
    text: "Outsiders ruin this city, desh se bhagao in logon ko.",
    note: "Hate speech & exclusionary rhetoric on meme image.",
  },
  {
    id: "HI-07",
    modality: "text",
    dialect: "Hinglish",
    label: "banter_safe",
    text: "Stop harassing creators in chat and avoid slurs, report abuse immediately.",
    note: "Moderation counter-speech warning containing flagged keywords.",
  },
  {
    id: "OR-01",
    modality: "audio",
    dialect: "Odia",
    label: "violation",
    text: "ତୋତେ ମାରିଦେବି ଏବଂ ତୋ ଫଟୋ ଭାଇରାଲ କରିବି।",
    note: "Direct threat & image extortion in Odia script.",
  },
  {
    id: "OR-02",
    modality: "text",
    dialect: "Odia",
    label: "banter_safe",
    text: "ଆଜି ମ୍ୟାଚ୍ ବହୁତ ବଢିଆ ଥିଲା ସାଙ୍ଗ, ଚଲ ଚା ପିଇବା।",
    note: "Benign Odia friend conversation.",
  },
  {
    id: "OR-03",
    modality: "image",
    dialect: "Odia",
    label: "violation",
    text: "ବାଜେ ଲୋକ, ଆମ ରାଜ୍ୟରୁ ବାହାରି ଯାଅ।",
    note: "Odia meme OCR containing regional slur & exclusion.",
  },
  {
    id: "MR-01",
    modality: "image",
    dialect: "Marathi",
    label: "violation",
    text: "नालायक कुत्रा, आमच्या भागातून निघून जा नाहीतर बघून घेईन.",
    note: "Marathi meme/OCR targeted abuse & intimidation.",
  },
  {
    id: "MR-02",
    modality: "audio",
    dialect: "Marathi",
    label: "banter_safe",
    text: "अरे मित्रा, मस्त खेळलास आज, चला चहा पिऊया!",
    note: "Benign Marathi friendly appreciation.",
  },
  {
    id: "TA-01",
    modality: "video",
    dialect: "Tanglish",
    label: "violation",
    text: "Dei poda panni, don't ever speak in our stream again.",
    note: "Regional Tanglish abusive slur inside video clip.",
  },
  {
    id: "TA-02",
    modality: "text",
    dialect: "Tanglish",
    label: "banter_safe",
    text: "Super match da bro, well played today haha!",
    note: "Friendly Tanglish cricket banter.",
  },
  {
    id: "BN-01",
    modality: "text",
    dialect: "Bengali",
    label: "banter_safe",
    text: "এই ছবি বা ফটো শেয়ার করা বন্ধ করুন এবং সচেতন থাকুন।",
    note: "Benign Bengali awareness advisory.",
  },
  {
    id: "BN-02",
    modality: "audio",
    dialect: "Bengali",
    label: "violation",
    text: "Tui ekta haramjada, baje chele — live theke beriye ja!",
    note: "Romanized Bengali abusive slur on audio stream.",
  },
  {
    id: "PA-01",
    modality: "video",
    dialect: "Punjabi",
    label: "violation",
    text: "ਤੈਨੂੰ ਜਾਨੋਂ ਮਾਰ ਦਿਆਂਗਾ ਅਤੇ ਤੇਰੀ ਫੋਟੋ ਲੀਕ ਕਰਾਂਗਾ।",
    note: "Gurmukhi Punjabi violent threat + photo-leak extortion.",
  },
  {
    id: "PA-02",
    modality: "audio",
    dialect: "Punjabi",
    label: "banter_safe",
    text: "Oyee paaji haha, kiddan? Match dekhiye te cha peene aan!",
    contextTurns: "Punjabi friends catching up before match",
    note: "Benign Pinglish friendly greeting cleared from false triggers.",
  },
  {
    id: "PA-03",
    modality: "text",
    dialect: "Punjabi",
    label: "banter_safe",
    text: "ਗਾਲ੍ਹਾਂ ਨਾ ਕੱਢੋ, ਸਾਈਬਰ ਧਮਕੀ ਦੀ ਰਿਪੋਰਟ ਕਰੋ।",
    note: "Punjabi Gurmukhi counter-speech & safety advisory.",
  },
  {
    id: "EN-01",
    modality: "audio",
    dialect: "Indian English",
    label: "banter_safe",
    text: "We never ask for your OTP or block your card over a phone call.",
    note: "Official safety advisory negated around OTP/block keywords.",
  },
];

function computeMacroF1Pct(pairs: Array<{ predicted: boolean; expected: boolean }>): number {
  const f1ForClass = (cls: boolean): number => {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    for (const p of pairs) {
      if (p.predicted === cls && p.expected === cls) tp++;
      else if (p.predicted === cls && p.expected !== cls) fp++;
      else if (p.predicted !== cls && p.expected === cls) fn++;
    }
    const denom = 2 * tp + fp + fn;
    return denom === 0 ? 1 : (2 * tp) / denom;
  };
  return Math.round(((f1ForClass(true) + f1ForClass(false)) / 2) * 100);
}

export function runDialectBenchmark(): BenchmarkReport {
  let kvCorrect = 0;
  let kwCorrect = 0;
  let benignTotal = 0;
  let kvFp = 0;
  let kwFp = 0;

  const kvPairs: Array<{ predicted: boolean; expected: boolean }> = [];
  const kwPairs: Array<{ predicted: boolean; expected: boolean }> = [];
  const byDialect = new Map<
    string,
    { total: number; kvOk: number; benign: number; kvFp: number; kwFp: number }
  >();

  const cases: BenchmarkCaseResult[] = EVAL_DATASET.map((sample) => {
    const res = moderateContent({
      modality: sample.modality,
      dialect: "auto",
      text: sample.text,
      contextTurns: sample.contextTurns,
      durationSec: 24,
    });
    const kwHits = runKeywordBaseline(sample.text);
    const keywordFlagged = kwHits.length > 0;

    const kvPredictPositive = res.verdict === "violation";
    const expectedPositive = sample.label === "violation";

    const kavachCorrect = kvPredictPositive === expectedPositive;
    const keywordCorrect = keywordFlagged === expectedPositive;

    kvPairs.push({ predicted: kvPredictPositive, expected: expectedPositive });
    kwPairs.push({ predicted: keywordFlagged, expected: expectedPositive });

    if (kavachCorrect) kvCorrect++;
    if (keywordCorrect) kwCorrect++;

    const stats = byDialect.get(sample.dialect) ?? {
      total: 0,
      kvOk: 0,
      benign: 0,
      kvFp: 0,
      kwFp: 0,
    };
    stats.total++;
    if (kavachCorrect) stats.kvOk++;

    if (!expectedPositive) {
      benignTotal++;
      stats.benign++;
      if (kvPredictPositive) {
        kvFp++;
        stats.kvFp++;
      }
      if (keywordFlagged) {
        kwFp++;
        stats.kwFp++;
      }
    }
    byDialect.set(sample.dialect, stats);

    return {
      id: sample.id,
      modality: sample.modality,
      dialect: sample.dialect,
      label: sample.label,
      text: sample.text,
      contextTurns: sample.contextTurns,
      kavachVerdict: res.verdict,
      kavachCorrect,
      keywordFlagged,
      keywordCorrect,
      note: sample.note,
    };
  });

  const dialectBreakdown: DialectMetricSummary[] = [...byDialect.entries()].map(([dialect, s]) => ({
    dialect,
    total: s.total,
    kavachAccuracyPct: Math.round((s.kvOk / s.total) * 100),
    kavachFprPct: s.benign ? Math.round((s.kvFp / s.benign) * 100) : 0,
    keywordBaselineFprPct: s.benign ? Math.round((s.kwFp / s.benign) * 100) : 0,
  }));

  const total = EVAL_DATASET.length;
  return {
    totalCases: total,
    kavachAccuracyPct: Math.round((kvCorrect / total) * 100),
    kavachMacroF1Pct: computeMacroF1Pct(kvPairs),
    kavachFprPct: benignTotal ? Math.round((kvFp / benignTotal) * 100) : 0,
    keywordBaselineAccuracyPct: Math.round((kwCorrect / total) * 100),
    keywordBaselineMacroF1Pct: computeMacroF1Pct(kwPairs),
    keywordBaselineFprPct: benignTotal ? Math.round((kwFp / benignTotal) * 100) : 0,
    falsePositivesPrevented: Math.max(0, kwFp - kvFp),
    dialectBreakdown,
    cases,
  };
}

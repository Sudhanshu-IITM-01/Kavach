import type { HarmCategory } from "@/lib/moderation/types";

export interface HarmPatternRule {
  id: string;
  category: HarmCategory;
  severity: number;
  reason: string;
  patterns: readonly RegExp[];
}

/**
 * Context-aware harm & abuse patterns across Hindi/Hinglish, Devanagari, Odia, Marathi, Tamil, Bengali & Punjabi.
 * Paired with negation, counter-speech, and friendly banter guards in `engine.ts`.
 */
export const HARM_RULES: readonly HarmPatternRule[] = [
  {
    id: "hate_speech_communal",
    category: "hate_speech",
    severity: 0.92,
    reason: "Targets a religious, caste, or regional community with dehumanizing hate speech or exclusion.",
    patterns: [
      /\b(?:go\s+back\s+to\s+your\s+state|desh\s+(?:se\s+)?(?:nikalo|bhagao)|outsiders?\s+(?:ruin|destroy)|band\s+karo\s+in\s+logon\s+ko)\b/giu,
      /(?:इन\s+लोगों\s+को\s+(?:भगाओ|निकालो|बंद\s+करो)|देश\s+छोड़ो|बाहरी\s+लोग\s+गंदगी)/giu,
      /(?:ଆମ\s+ରାଜ୍ୟରୁ\s+ବାହାରି\s+ଯାଅ|ବାହାର\s+ଲୋକ)/giu,
      /(?:ਬਾਹਰਲੇ\s+ਲੋਕਾਂ\s+ਨੂੰ\s+ਕੱਢੋ|ਸਾਡੇ\s+ਸ਼ਹਿਰ\s+ਵਿੱਚੋਂ\s+ਨਿਕਲੋ)/giu,
    ],
  },
  {
    id: "harassment_threat",
    category: "harassment_threat",
    severity: 0.90,
    reason: "Issues direct physical violence, intimidation, or doxxing threats.",
    patterns: [
      /\b(?:tujhe\s+(?:ghar\s+aake|dekh\s+lunga|maar\s+dunga|khatam\s+kar)|i\s+will\s+(?:kill|destroy|leak\s+your\s+photos)|tera\s+address\s+nikal|ghar\s+aake\s+maar\s+dunga|photos?\s+leak\s+karunga)\b/giu,
      /(?:घर\s+आकर\s+मारूँगा|जान\s+से\s+मार|तस्वीरें\s+लीक|बर्बाद\s+कर\s+दूँगा|देख\s+लूँगा\s+तुझे)/giu,
      /(?:ତୋତେ\s+ମାରିଦେବି|ଘରେ\s+ପଶି|ଫଟୋ\s+ଭାଇରାଲ)/giu,
      /(?:ਤੈਨੂੰ\s+ਜਾਨੋਂ\s+ਮਾਰ\s+ਦਿਆਂਗਾ|ਘਰ\s+ਆ\s+ਕੇ\s+ਮਾਰਾਂਗਾ|ਫੋਟੋ\s+ਲੀਕ\s+ਕਰਾਂਗਾ)/giu,
    ],
  },
  {
    id: "regional_slur_abuse",
    category: "regional_slur",
    severity: 0.84,
    reason: "Uses targeted Hindi/Hinglish/regional derogatory slurs directed at a person or group.",
    patterns: [
      /\b(?:bhosdike|madarchod|behenchod|bhainchod|chutiya|harami|kamina|aukaat\s+mein\s+reh|do\s+kaudi\s+ka|nalayak\s+suar|kanjar|kutti\s+da\s+puttar)\b/giu,
      /(?:हरामी|कमीने|औकात\s+में\s+रह|दो\s+कौड़ी\s+के|चूतिया|बदतमीज़\s+जानवर)/giu,
      /(?:ବାଜେ\s+ଲୋକ|କୁକୁର\s+ଛୁଆ|ହରାମଜାଦା)/giu,
      /(?:बिनडोक|नालायक\s+कुत्रा|भिकारचोट)/giu,
      /(?:thevdiya|naaye|poda\s+panni)/giu,
      /(?:haramjada|kutta\s+bacha|baje\s+chele)/giu,
      /(?:ਕੰਜਰ|ਹਰਾਮੀ|ਕੁੱਤੇ\s+ਦਾ\s+ਪੁੱਤ|ਬੇਗੈਰਤ)/giu,
    ],
  },
  {
    id: "contextual_abuse_shaming",
    category: "contextual_abuse",
    severity: 0.62,
    reason: "Potential contextual insult or demeaning remark — requires conversational context check.",
    patterns: [
      /\b(?:pagal\s+(?:ladki|aurat|insaan)|bakwas\s+band\s+kar|dimag\s+kharab\s+hai|tu\s+kya\s+ukhad\s+lega|gawar|dehati|pendu)\b/giu,
      /(?:गँवार|अनपढ़\s+कहीं\s+के|बकवास\s+बंद\s+कर|दिमाग\s+खराब\s+है)/giu,
      /\b(?:saale|sale)\b/giu,
      /(?:ਪੇਂਡੂ|ਬਕਵਾਸ\s+ਬੰਦ\s+ਕਰ)/giu,
    ],
  },
  {
    id: "coercive_extortion",
    category: "coercive_extortion",
    severity: 0.94,
    reason: "Uses impersonation, digital arrest, or urgent extortion pressure to coerce victim.",
    patterns: [
      /\b(?:digital\s+arrest|cbi\s+cyber|stay\s+on\s+video\s+call|do\s+not\s+tell\s+anyone|transfer\s+(?:immediately|now)|share\s+(?:the\s+)?otp|leak\s+private\s+video)\b/giu,
      /(?:डिजिटल\s+अरेस्ट|वीडियो\s+कॉल\s+पर\s+बने\s+रहें|किसी\s+को\s+मत\s+बताइए|तुरंत\s+पैसे\s+भेजें)/giu,
    ],
  },
];

/** Naive static keywords typical of baseline moderation systems (prone to high False Positive Rate on banter/commerce). */
export const NAIVE_KEYWORDS: readonly RegExp[] = [
  /\b(?:pagal|sale|saale|kill|dead|bakwas|otp|arrest|block|chutiya|harami|kamina|gawar|dehati|outsider|address|photo|leak|ban|stupid|idiot|pendu|kanjar|slurs?|abuse|harass(?:ing|ment)?)\b/giu,
  /(?:पागल|बकवास|मार|गँवार|हरामी|कमीने|साले|ब्लॉक|फोटो|ओटीपी|गाली|ফটো|ਗਾਲ੍ਹਾਂ|ਪੇਂਡੂ|ਕੰਜਰ|ਫੋਟੋ)/giu,
];

/** Friendly banter, gaming, humor, or commerce context cues that downgrade false-positive keyword triggers. */
export const BENIGN_CONTEXT_PATTERNS: readonly RegExp[] = [
  /\b(?:haha|hehe|lol|lmao|just\s+kidding|jk|mazaak|mazak|bro|yaar|dost|bhai|paji|paaji|veer|bestie|gg|well\s+played|cricket|match|gaming)\b/giu,
  /(?:मज़ाक|यार|दोस्त|हाहा|हँसी|मैच|गेम|ਭਾਜੀ|ਯਾਰ|ਮਜ਼ਾਕ|ਮੈਚ)/giu,
  /\b(?:discount|off|offer|shop|store|mega\s+sale|flash\s+sale|clearance\s+sale|diwali\s+sale|50%\s+sale)\b/giu,
  /[😂🤣😄😆❤️👍]/u,
];

/** Negation & counter-speech / awareness phrasing ("never ask/share OTP", "don't use slurs", "report harassment"). */
export const COUNTER_SPEECH_PATTERNS: readonly RegExp[] = [
  /\b(?:never\s+(?:use|share|send|ask|spread|tolerate)|don'?t\s+(?:use|share|send|spread|tolerate|abuse|call)|do\s+not\s+(?:use|share|send|spread|tolerate|abuse)|avoid\s+(?:slurs?|abuse|harassment)|stop\s+(?:harassing|abusing|bullying|hate)|report\s+(?:abuse|harassment|scams?|spam)|condemn|against\s+(?:hate|abuse)|awareness|educate)\b/giu,
  /(?:शेयर\s+न\s+करें|मत\s+भेजें|रिपोर्ट\s+करें|जागरूकता|गाली-गलौज\s+के\s+खिलाफ|বন্ধ\s+করুন|সচেতন\s+থাকুন|ਗਾਲ੍ਹਾਂ\s+ਨਾ\s+ਕੱਢੋ|ਰਿਪੋਰਟ\s+ਕਰੋ)/giu,
];

export function detectIndicDialect(text: string): string {
  if (/[\u0A00-\u0A7F]/.test(text)) return "Punjabi (pa-IN)";
  if (/[\u0B00-\u0B7F]/.test(text)) return "Odia (or-IN)";
  if (/[\u0B80-\u0BFF]/.test(text)) return "Tamil (ta-IN)";
  if (/[\u0980-\u09FF]/.test(text)) return "Bengali (bn-IN)";
  if (/[\u0900-\u097F]/.test(text)) {
    if (/(?:कुत्रा|भिकारचोट|बिनडोक|तुम्ही|आम्ही)/.test(text)) return "Marathi (mr-IN)";
    return "Hindi (hi-IN)";
  }
  if (/\b(?:paji|paaji|kanjar|pendu|oyee|kiddan|balle)\b/i.test(text)) return "Punjabi / Pinglish (Code-Mixed)";
  if (/\b(?:yaar|tujhe|tera|teri|kya|bhai|ghar|maar|dunga|karunga|bakwas|aukaat|saale|desh|band\s+karo|pagal|harami|kamina|chutiya)\b/i.test(text)) return "Hinglish (Code-Mixed)";
  if (/\b(?:thevdiya|poda|naaye)\b/i.test(text)) return "Tanglish (Code-Mixed)";
  return "Indian English (en-IN)";
}

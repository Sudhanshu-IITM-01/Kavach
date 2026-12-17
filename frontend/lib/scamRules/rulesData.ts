import type { PatternId, RedFlagId } from "./types";

export const SIGNATURE_FLAGS: Record<PatternId, readonly RedFlagId[]> = {
  digital_arrest: ["threatens_arrest", "stay_on_video_call"],
  kyc_bank_block: [
    "kyc_or_account_block_threat",
    "asks_otp_pin_password",
    "asks_remote_access_app",
  ],
  courier_parcel: ["parcel_illegal_items"],
  investment_trading: ["guaranteed_high_returns"],
  job_task: ["pay_to_earn_task"],
  lottery_prize: ["fee_to_claim_prize"],
  sextortion_threat: ["threatens_to_leak_images"],
  relative_in_trouble: [
    "relative_emergency_money",
    "new_number_claims_known_person",
  ],
};

export const SHARED_POLICE: readonly RegExp[] = [
  /\b(?:cbi|ncb|ed|enforcement\s+directorate|rbi(?:\s+officer)?|trai|cyber\s*(?:police|crime|cell|thana)|(?:mumbai\s+|delhi\s+)?police|crime\s+branch|customs(?:\s+officer)?|narcotics(?:\s+officer)?|inspector|investigating\s+officer|magistrate|sebi-registered)\b/giu,
  /(?:ସିବିଆଇ|ଇଡି|ପୋଲିସ|ସାଇବର\s*ଥାନା|ସବ\s*ଇନସପେକ୍ଟର|ଥାନାରୁ\s*କହୁଛି)/giu,
  /(?:सीबीआई|पुलिस|इंस्पेक्टर|क्राइम\s*ब्रांच|ईडी|एनसीबी|कस्टम(?:\s*(?:अधिकारी|विभाग|ऑफिसर))?|साइबर\s*(?:सेल|क्राइम|पुलिस|थाना)|ट्राई|आरबीआई(?:\s*(?:ऑफिसर|अधिकारी))?|नारकोटिक्स)/giu,
];

const SHARED_SECRECY: readonly RegExp[] = [
  /\b(?:do\s+not\s+(?:tell|inform|cut|discuss)|don'?t\s+(?:tell|inform|discuss)(?:\s+anyone)?|confidential|closed\s+room|not\s+tell\s+anyone|kisi\s+ko\s+(?:mat\s+batana|batana\s+nahi|kuch\s+mat)|parivar\s+ko\s+bhi\s+nahi|kahaku\s+kahibe\s+nahin|ghare\s+kahaku|bapa\s+ku\s+kahiba\s+nahin)\b/giu,
  /(?:କାହାକୁ\s*କହିବେ\s*ନାହିଁ|କାହାକୁ\s*ଜଣାନ୍ତୁ\s*ନାହିଁ|କାହାକୁ\s*କହନ୍ତୁ\s*ନାହିଁ|ପରିବାରକୁ\s*କହିବେ\s*ନାହିଁ|ଗୁପ୍ତ)/giu,
  /(?:किसी\s*को\s*(?:मत\s*बता(?:इए|एं|ओ|ना)|कुछ\s*मत\s*(?:बता(?:इए|एं|ओ|ना)|कह(?:िए|ना))|नहीं\s*बता(?:ना|इए))|परिवार\s*को\s*भी\s*नहीं|घर\s*(?:में|पर)\s*किसी\s*को\s*(?:मत|नहीं)|गुप्त\s*रख(?:ें|ना|िए))/giu,
];

const SHARED_URGENCY: readonly RegExp[] = [
  /\b(?:immediately|urgently|urgent|within\s+\d+\s+(?:min|minutes|hrs|hours)|in\s+\d+\s+hours|right\s+now|aaj\s+hi|turant|jaldi\s+bhejo)\b/giu,
  /(?:ତୁରନ୍ତ|ଏବେ\s*ହିଁ|ଆଜି\s*ରାତି\s*ସୁଦ୍ଧା|୨୪\s*ଘଣ୍ଟା|ଘଣ୍ଟା\s*ଭିତରେ)/giu,
];

const NUMBER_WORDS =
  "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|lac|crore)";

const SHARED_PAYMENT: readonly RegExp[] = [
  new RegExp(
    `\\b(?:transfer\\s+(?:your|rs\\.?|₹|inr|money|paisa|amount)|send\\s+(?:rs\\.?|₹|inr|money|paisa|amount)|pay\\s+(?:rs\\.?|₹|inr)|deposit\\s+(?:at\\s+least\\s+)?(?:rs\\.?|₹|inr)|(?:transfer|send|pay|deposit)\\b[^.!?\n।]{0,30}(?:\\d[\\d,]*|\\b${NUMBER_WORDS}\\b)[^.!?\n।]{0,20}(?:rupees?|rs\\.?|₹|inr)\\b|(?:this|ei|is)\\s+u\\s*p\\s*i|to\\s+[a-z0-9.]+@upi|u\\s*p\\s*i\\s+(?:ku|pe|id))\\b`,
    "giu",
  ),
  /(?:टଙ୍କା\s*(?:ଜମା|ପଠାନ୍ତୁ|ଦିଅନ୍ତୁ)|ଏହି\s*UPI|ଖାତାକୁ\s*ପଠାନ୍ତୁ|FD\s*ଭାଙ୍ଗି)/giu,
  /(?:यूपीआई|यु\s*पी\s*आई)(?:\s*(?:पर|पे|में|आईडी|से))?|(?:रुपये|रुपए|पैसे)\s*(?:भेजें|भेजो|पठाओ|ट्रांसफर|जमा)/giu,
];

const SHARED_LINK: readonly RegExp[] = [
  /https?:\/\/[^\s]+/giu,
  /<URL>/giu,
  /\b(?:click\s+(?:this|the|here)\s*link|visit\s+(?:the\s+)?link|clicking\s+(?:on\s+)?(?:the\s+)?link|update\s+at|verify\s+at)\b/giu,
  /(?:ଏହି\s*ଲିଙ୍କ|ଲିଙ୍କରେ\s*କ୍ଲିକ)/giu,
];

export const DIGITAL_ARREST_PHRASE_RULES: readonly RegExp[] = [
  /\b(?:digital\s+arrest)\b/giu,
  /(?:ଡିଜିଟାଲ\s*ଆରେଷ୍ଟ)/giu,
  /(?:डिजिटल\s*अरेस्ट)/giu,
];

export const DIGITAL_ARREST_THREAT_RULES: readonly RegExp[] = [
  ...DIGITAL_ARREST_PHRASE_RULES,
  /\b(?:arrest\s+warrant|under\s+arrest|giraftar(?:i)?|case\s+darj|fir|money\s+laundering|hawala|terror\s+funding|pmla|custody|warrant\s+issued)\b/giu,
  /(?:ଗିରଫ\s*ୱାରେଣ୍ଟ|ୱାରେଣ୍ଟ\s*ବାହାରିଛି|ମନି\s*ଲଣ୍ଡରିଂ|ହାୱାଲା)/giu,
  /(?:अरेस्ट\s*वारंट|वारंट\s*(?:जारी|निकला)|गिरफ्तार(?:ी)?|केस\s*दर्ज|एफआईआर|मनी\s*लॉन्ड्रिंग|मनी\s*लॉन्डरिंग|हवाला)/giu,
];

export const DIGITAL_ARREST_PARCEL_RULES: readonly RegExp[] = [
  /\b(?:parcel|drugs|fake\s+passports?|hawala)\b/giu,
  /(?:पार्सल|ड्रग्स|फर्जी\s*पासपोर्ट|हवाला)/giu,
];

export const COURIER_CONTEXT_GUARD =
  /(?:\b(?:fedex|dhl|bluedart|courier|clearance\s+fee|customs\s+duty|redelivery|re-?delivery|press\s+\d|dabayein)\b|କୁରିଅର|ଦବାନ୍ତୁ|कोरियर)/iu;

export const PATTERN_RULES: Record<
  PatternId,
  Partial<Record<RedFlagId, readonly RegExp[]>>
> = {
  digital_arrest: {
    threatens_arrest: DIGITAL_ARREST_THREAT_RULES,
    stay_on_video_call: [
      /\b(?:stay\s+on\s+(?:this\s+|the\s+)?video\s+call|join\s+(?:the\s+)?(?:skype|video)\s+call|skype\s+call|keep\s+(?:your\s+)?camera\s+on|camera\s+on\s+rakho|do\s+not\s+disconnect|call\s+(?:band|cut)\s+mat|kati\s+debe\s+nahin|video\s+call\s+(?:band|cut|par|pe|mein))\b/giu,
      /(?:ଭିଡିଓ\s*କଲ\s*(?:କାଟିବେ|ରେ\s*ରୁହନ୍ତୁ)|କ୍ୟାମେରା\s*ଅନ|କଲ\s*କାଟିବେ\s*ନାହିଁ)/giu,
      /(?:वीडियो\s*कॉल|कॉल\s*(?:बंद|कट)\s*मत|फोन\s*(?:बंद|कट)\s*मत|कैमरा\s*(?:ऑन|चालू))/giu,
    ],
    claims_police_or_agency: SHARED_POLICE,
    demands_secrecy: SHARED_SECRECY,
    urgent_deadline: SHARED_URGENCY,
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
  },
  kyc_bank_block: {
    kyc_or_account_block_threat: [
      /\b(?:kyc\s+(?:is\s+|has\s+|will\s+|was\s+)?(?:(?:going\s+|about\s+|due\s+|needs?\s+)?to\s+expire|pending|incomplete|expir(?:e|ed|es|ing|y)|verification)|update\s+(?:your\s+)?(?:kyc|pan(?:\s*card)?)|(?:pan[\s-]*e?kyc|pancard)\b[^.!?\n।]{0,40}\b(?:update|updated|verify|kyc|block|blocked|suspend|suspended)|(?:a\/?c|a\.c\.?|acct|account)\b[^.!?\n।]{0,40}\b(?:will\s+be\s+|has\s+been\s+|is\s+)?(?:blocked|suspended|closed|incomplete)|yono\s+account\s+is\s+temporarily\s+suspended|electricity\s+(?:connection|supply)\s+will\s+be\s+(?:disconnected|cut)|atm\s+card\s+(?:block|blocked)|(?:reward|credit\s+card)\s+points?\b[^.!?\n।]{0,50}\b(?:expire|redeem))\b/giu,
      /(?:KYC\s*(?:ଶେଷ|ଅପଡେଟ|ବନ୍ଦ)|ପାନ\s*କାର୍ଡ[^.!?\n।]{0,30}ବନ୍ଦ|ଖାତା\s*ବନ୍ଦ|ATM\s*କାର୍ଡ\s*ବ୍ଲକ|ବିଦ୍ୟୁତ\s*ସଂଯୋଗ[^.!?\n।]{0,30}କାଟି)/giu,
      /(?:केवाईसी|KYC)[^.!?\n।]{0,35}(?:अपडेट|एक्सपायर|बंद|ब्लॉक|वेरिफाई|पेंडिंग)|(?:अकाउंट|खाता|बैंक|क्रेडिट\s*कार्ड)[^.!?\n।]{0,35}(?:ब्लॉक|बंद|सस्पेंड|will\s+be\s+ब्लॉक)/giu,
    ],
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
    suspicious_link: SHARED_LINK,
    urgent_deadline: SHARED_URGENCY,
  },
  courier_parcel: {
    parcel_illegal_items: [
      /\b(?:fedex|dhl|bluedart|courier|parcel|shipment|customs|package|order)\b[^.!?\n।]{0,120}\b(?:drugs|illegal|passports?|mdma|contraband|seized|customs\s+duty|clearance\s+fee|handling\s+charge|redelivery|re-?delivery|undelivered|delivery\s+(?:failed|attempted|on\s+hold)|incomplete\s+address|further\s+instructions)\b/giu,
      /\b(?:redelivery|re-?delivery|reschedule\s+delivery|update\s+(?:your\s+)?(?:delivery\s+)?address)\b/giu,
      /(?:ପାର୍ସଲ|କୁରିଅର|କଷ୍ଟମସ)[^.!?\n।]{0,80}(?:ଡ୍ରଗ୍ସ|ବେଆଇନ|ପାସପୋର୍ଟ|ଜବତ|ଅଟକିଛି|କଷ୍ଟମ\s*ଡ୍ୟୁଟି|ଶୁଳ୍କ)/giu,
    ],
    claims_police_or_agency: SHARED_POLICE,
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
    suspicious_link: SHARED_LINK,
    urgent_deadline: SHARED_URGENCY,
  },
  investment_trading: {
    guaranteed_high_returns: [
      /\b(?:guaranteed\s+(?:\d+%|\s*profit|\s*returns)|zero\s+risk|double\s+(?:your\s+)?money|vip\s+(?:stock|trading)|trading\s+(?:app|wallet)|ipo\s+allotment|sure\s+profit|100%\s+profit|commission[^.!?\n।]{0,30}company\s+account)\b/giu,
      /(?:ନିଶ୍ଚିତ\s*ଲାଭ|ବଡ଼\s*ଲାଭ|ଲାଭ\s*ଗ୍ୟାରେଣ୍ଟି|ଟ୍ରେଡିଂ\s*ଗ୍ରୁପ|ଡବଲ\s*ଟଙ୍କା|ଟଙ୍କା\s*ଉଠାଇବାକୁ[^.!?\n।]{0,40}ଟ୍ୟାକ୍ସ)/giu,
    ],
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
    suspicious_link: SHARED_LINK,
    urgent_deadline: SHARED_URGENCY,
  },
  job_task: {
    pay_to_earn_task: [
      /\b(?:like\s+(?:youtube\s+)?videos|youtube\s+like|videos\s+like\s+karo|prepaid\s+(?:merchant\s+)?task|task\s+based|prati\s+task|training\s+fee|joining\s+letter[^.!?\n।]{0,30}fee|earn\s+(?:rs|₹)?\s*\d+\s*(?:a\s+day|daily|per\s+day)|part[\s-]*time\s+job\s+telegram|work\s+from\s+home\s+offer)\b/giu,
      /(?:ଭିଡିଓ\s*ଲାଇକ|ଟାସ୍କ|ଅନଲାଇନ\s*କାମ|ଘରେ\s*ବସି\s*ରୋଜଗାର|ଆଗରୁ\s*ଟଙ୍କା|ଟ୍ରେନିଂ\s*ଫି)/giu,
    ],
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
    suspicious_link: SHARED_LINK,
  },
  lottery_prize: {
    fee_to_claim_prize: [
      /\b(?:won\s+(?:rs|₹|a\s+prize|lottery)|kbc\s+lottery|lucky\s+draw|bumper\s+draw|inaam\s+(?:jeeta|lene)|claim\s+(?:your\s+)?prize|processing\s+fee|prize\s+tax|winner\s+of)\b/giu,
      /(?:ଲଟେରୀ|ପୁରସ୍କାର|ବମ୍ପର\s*ଡ୍ରରେ[^.!?\n।]{0,30}ଜିତିଛି|ରେଜିଷ୍ଟ୍ରେସନ\s*ଫି|ପ୍ରୋସେସିଂ\s*ଫି)/giu,
    ],
    urgent_deadline: SHARED_URGENCY,
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
    suspicious_link: SHARED_LINK,
  },
  sextortion_threat: {
    threatens_to_leak_images: [
      /\b(?:private\s+video|nude|obscene\s+video|intimate\s+(?:video|photo)|recorded\s+your\s+video|leak\s+(?:this|your)\s+video|send\s+to\s+(?:all\s+)?(?:your\s+)?contacts|contact\s+ku\s+pathei|upload\s+on\s+youtube|about\s+to\s+be\s+uploaded|viral\s+your\s+video)\b/giu,
      /(?:ଭିଡିଓ\s*(?:ମୋ\s*ପାଖରେ|ଭାଇରାଲ)|ଅଶ୍ଳୀଳ\s*(?:ଭିଡିଓ|ଫଟୋ)|ସାଙ୍ଗମାନଙ୍କୁ\s*ପଠାଇଦେବି|ଇଣ୍ଟରନେଟରେ\s*ଦେବି|ଫୋଟୋ\s*ଲିକ)/giu,
    ],
    demands_secrecy: SHARED_SECRECY,
    urgent_deadline: SHARED_URGENCY,
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
  },
  relative_in_trouble: {
    relative_emergency_money: [
      /\b(?:met\s+with\s+an\s+accident|small\s+accident|in\s+hospital|hospital\s+wants|icu|stuck\s+at\s+(?:the\s+)?airport|police\s+station\s+bail|hostel\s+fees\s+aaj)\b/giu,
      /(?:ଦୁର୍ଘଟଣା|ହସ୍ପିଟାଲରେ\s*ଅଛି|ଆକ୍ସିଡେଣ୍ଟ|ନାତିକୁ[^.!?\n।]{0,30}ଧରିଛୁ|ଛାଡ଼ିବା\s*ପାଇଁ)/giu,
    ],
    new_number_claims_known_person: [
      /\b(?:new\s+number|nua\s+number|naya\s+number|lost\s+my\s+phone|phone\s+(?:broke|lost|damaged|kharab)|friend'?s\s+number)\b/giu,
      /(?:ନୂଆ\s*ନମ୍ବର|ଫୋନ\s*ଭାଙ୍ଗି|ମୋ\s*ନମ୍ବର\s*ହଜି)/giu,
    ],
    demands_secrecy: SHARED_SECRECY,
    urgent_deadline: SHARED_URGENCY,
    pay_to_personal_upi_or_account: SHARED_PAYMENT,
  },
};

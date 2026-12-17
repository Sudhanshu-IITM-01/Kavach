"""Fixed quote, refusal and payout wording in Odia, Hindi and English. Every number comes from pricing, never from
the AI. Odia families read Odia and hear Hindi (Gnani has no Odia voice), as in Scam Shield."""
import re
from dataclasses import dataclass

from app.models.enums import RefusalReason

PERILS = {
    "severe_aqi": {"or": "ଅତ୍ୟଧିକ ପ୍ରଦୂଷଣ (AQI)", "hi": "गंभीर प्रदूषण (AQI)", "en": "severe AQI"},
    "cyclone": {"or": "ବାତ୍ୟା", "hi": "चक्रवात", "en": "cyclone"},
    "heavy_rain": {"or": "ପ୍ରବଳ ବର୍ଷା", "hi": "भारी बारिश", "en": "heavy rain"},
    "heatwave": {"or": "ଗ୍ରୀଷ୍ମ ପ୍ରବାହ", "hi": "लू", "en": "heatwave"},
    "scam": {"or": "ଠକେଇ କ୍ଷତି", "hi": "ठगी से नुकसान", "en": "scam loss"},
}
MEASURES = {
    "aqi": {"or": "ବାୟୁ ଗୁଣବତ୍ତା ସୂଚକାଙ୍କ (AQI)", "hi": "वायु गुणवत्ता (AQI)", "en": "air quality (AQI)"},
    "wind_speed_10m_max": {"or": "ପବନର ବେଗ", "hi": "हवा की रफ़्तार", "en": "wind speed"},
    "wind_gusts_10m_max": {"or": "ଦମକା ପବନର ବେଗ", "hi": "हवा के झोंकों की रफ़्तार", "en": "wind gust speed"},
    "precipitation_sum": {"or": "ଦିନର ବର୍ଷା", "hi": "एक दिन की बारिश", "en": "daily rainfall"},
    "temperature_2m_max": {"or": "ତାପମାତ୍ରା", "hi": "तापमान", "en": "temperature"},
}
SPOKEN = {"or": "hi", "hi": "hi", "en": "en"}

_QUOTE = {
    "or": "ଆପଣଙ୍କ ₹{coverage} {peril} ସୁରକ୍ଷା ପାଇଁ ସପ୍ତାହକୁ ₹{premium} ଲାଗିବ{discount}।",
    "hi": "आपके ₹{coverage} के {peril} कवर का प्रीमियम ₹{premium} प्रति सप्ताह है{discount}।",
    "en": "Your ₹{coverage} {peril} cover costs ₹{premium} a week{discount}.",
}
_DISCOUNT = {"or": " (ଆପଣଙ୍କ {pct}% ସୁରକ୍ଷା ରିହାତି ପରେ)", "hi": " (आपकी {pct}% सुरक्षा छूट के बाद)",
             "en": " after your {pct}% safety discount"}
_TRIGGER = {
    "or": " {district}ରେ {measure} {threshold} {unit} କିମ୍ବା ଅଧିକ ହେଲେ ଆପଣ ସ୍ୱତଃ ₹{coverage} ପାଇବେ।",
    "hi": " {district} में {measure} {threshold} {unit} या उससे ज़्यादा होने पर आपको अपने आप ₹{coverage} मिलेंगे।",
    "en": " If the {measure} in {district} reaches {threshold} {unit} or more, you get ₹{coverage} automatically.",
}
_ACTIVATE = {"or": " {days} ଦିନର ସୁରକ୍ଷା ଆରମ୍ଭ କରିବାକୁ ଏହାକୁ ସକ୍ରିୟ କରନ୍ତୁ।",
             "hi": " {days} दिन का कवर शुरू करने के लिए इसे चालू करें।",
             "en": " Activate it to start your {days}-day cover."}
_REFUSALS = {
    RefusalReason.REGION_NOT_SERVED: {
        "or": "କ୍ଷମା କରନ୍ତୁ, ରକ୍ଷା ଏବେ {district}ରେ ସୁରକ୍ଷା ଦେଉନାହିଁ।",
        "hi": "माफ़ कीजिए, रक्षा अभी {district} में कवर नहीं देता।",
        "en": "Sorry, Raksha does not cover {district} yet."},
    RefusalReason.PERIL_NOT_COVERED: {
        "or": "କ୍ଷମା କରନ୍ତୁ, ଏହି ବିପଦ ପାଇଁ ସୁରକ୍ଷା ନାହିଁ। ଆମେ {perils} ପାଇଁ ସୁରକ୍ଷା ଦେଉ।",
        "hi": "माफ़ कीजिए, यह जोखिम कवर नहीं होता। हम {perils} के लिए कवर देते हैं।",
        "en": "Sorry, this risk is not covered. We cover {perils}."},
    RefusalReason.DUPLICATE_ACTIVE_POLICY: {
        "or": "ଆପଣଙ୍କର ପୂର୍ବରୁ {peril} ସୁରକ୍ଷା ଚାଲୁ ଅଛି। ଏହା ଶେଷ ହେବା ପରେ ପୁଣି ନିଅନ୍ତୁ।",
        "hi": "आपके पास पहले से {peril} का चालू कवर है। उसके ख़त्म होने के बाद फिर से लें।",
        "en": "You already have active {peril} cover. You can buy again after it ends."},
    RefusalReason.OVER_INSURED: {
        "or": "ସପ୍ତାହକୁ ₹{income} ରୋଜଗାରରେ ₹{coverage} ସୁରକ୍ଷା ଦିଆଯାଇପାରିବ "
              "ନାହିଁ। ସର୍ବାଧିକ ₹{max_coverage} ସୁରକ୍ଷା ନେଇପାରିବେ।",
        "hi": "₹{income} की साप्ताहिक कमाई पर ₹{coverage} का कवर नहीं दे सकते। "
              "ज़्यादा से ज़्यादा ₹{max_coverage} का कवर ले सकते हैं।",
        "en": "₹{coverage} is more than we can cover on a weekly income of ₹{income}. "
              "The most is ₹{max_coverage}."},
    RefusalReason.UNAFFORDABLE: {
        "or": "ଏହି ସୁରକ୍ଷା ପାଇଁ ସପ୍ତାହକୁ ₹{premium} ଲାଗିବ, ଯାହା ₹{income} ସାପ୍ତାହିକ "
              "ରୋଜଗାର ପାଇଁ ବହୁତ ଅଧିକ। କମ୍ ରାଶିର ସୁରକ୍ଷା ନିଅନ୍ତୁ।",
        "hi": "इस कवर का प्रीमियम ₹{premium} प्रति सप्ताह होगा, जो ₹{income} की "
              "साप्ताहिक कमाई के लिए बहुत ज़्यादा है। कम राशि का कवर लें।",
        "en": "This cover would cost ₹{premium} a week, too much for a weekly income of ₹{income}. "
              "Try a smaller cover."},
    RefusalReason.EVENT_IMMINENT: {
        "or": "{district}ରେ ଆଗାମୀ କିଛି ଦିନରେ {peril}ର ପୂର୍ବାନୁମାନ ଅଛି, ତେଣୁ ଏବେ ନୂଆ "
              "ସୁରକ୍ଷା ଆରମ୍ଭ ହୋଇପାରିବ ନାହିଁ। ଦୟାକରି ସୁରକ୍ଷିତ ରୁହନ୍ତୁ।",
        "hi": "{district} में अगले कुछ दिनों में {peril} का पूर्वानुमान है, इसलिए "
              "अभी नया कवर शुरू नहीं हो सकता। कृपया सुरक्षित रहें।",
        "en": "{peril} is forecast for {district} in the next few days, so new cover cannot start now. "
              "Please stay safe."},
}
_PAYOUT = {
    "or": "{district}ରେ {peril} ସୀମା ଅତିକ୍ରମ କଲା। ଆପଣଙ୍କ ରକ୍ଷା ୱାଲେଟରେ ₹{amount} ଜମା କରାଯାଇଛି।",
    "hi": "{district} में {peril} की सीमा पार हो गई। आपके रक्षा वॉलेट में ₹{amount} जमा कर दिए गए हैं।",
    "en": "{peril} crossed the limit in {district}. ₹{amount} has been added to your Raksha wallet.",
}
_SPOKEN_RUPEES = {"hi": r"\1 रुपये", "en": r"\1 rupees"}
_AMOUNT = re.compile(r"₹(\d+)")


@dataclass(frozen=True)
class Message:
    text: str  # in the family's language
    spoken: str  # Hindi or English, for Gnani TTS


def _number(value: object) -> str:
    return f"{value:g}" if isinstance(value, float) else str(value)


def _both(templates: dict[str, str], language: str, values: dict[str, object]) -> Message:
    def fill(lang: str) -> str:
        localised = {k: (v[lang] if isinstance(v, dict) else _number(v)) for k, v in values.items()}
        text = templates[lang].format(**localised)
        return text[:1].upper() + text[1:]

    text_lang = language if language in templates else "en"
    spoken_lang = SPOKEN.get(language, "hi")
    spoken = _AMOUNT.sub(_SPOKEN_RUPEES[spoken_lang], fill(spoken_lang))
    return Message(text=fill(text_lang), spoken=spoken)


def quote(language: str, peril: str, coverage: int, premium: int, discount_pct: float, days: int,
          trigger: dict | None, district: str) -> Message:
    templates = {lang: _QUOTE[lang] + (_TRIGGER[lang] if trigger else "") + _ACTIVATE[lang] for lang in _QUOTE}
    discount = {lang: _DISCOUNT[lang].format(pct=_number(discount_pct)) if discount_pct else "" for lang in _QUOTE}
    values: dict[str, object] = {"peril": PERILS[peril], "coverage": coverage, "premium": premium,
                                 "discount": discount, "days": days, "district": district}
    if trigger:
        values |= {"measure": MEASURES[trigger["field"]], "threshold": trigger["threshold"], "unit": trigger["unit"]}
    return _both(templates, language, values)


def refusal(language: str, reason: RefusalReason, *, peril: str, district: str, coverage: int, income: int,
            premium: int, max_coverage: int, covered_perils: list[str]) -> Message:
    perils = {lang: ", ".join(PERILS[p][lang] for p in covered_perils) for lang in _QUOTE}
    return _both(_REFUSALS[reason], language, {
        "peril": PERILS.get(peril, dict.fromkeys(_QUOTE, peril)),
        "perils": perils, "district": district, "coverage": coverage, "income": income, "premium": premium,
        "max_coverage": max_coverage})


def payout(language: str, peril: str, district: str, amount: int) -> Message:
    return _both(_PAYOUT, language, {"peril": PERILS[peril], "district": district, "amount": amount})

"""Prompts for the Prune LLM. Replies are JSON only; quotes must be copied exactly from the transcript."""
import json

LANGUAGE_NAMES = {
    "hi": "Hindi (in Devanagari script)",
    "en": "simple English",
}
SPOKEN_LANGUAGE_NAMES = {"hi-IN": "Hindi (in Devanagari script)", "en-IN": "simple English"}

EXPLAIN_SYSTEM = """You help elderly people in India understand whether a phone call was a fraud.
You get a call transcript (Hindi, Hinglish or English) and the final verdict (scam, suspicious or safe).
Describe the call to match that verdict: for "suspicious", say it may be fraud and to be careful.
Reply with one JSON object and nothing else, with exactly these keys:
  "red_flags": a list of at most 5 objects {"quote": ..., "reason": ...}. "quote" MUST be copied word for word
     from the transcript (a short phrase the caller said). "reason" explains in one short sentence why it is a
     warning sign. Use an empty list when the verdict is safe.
  "explanation": 2-3 short, calm sentences for the family: what kind of call this was and what to do.
  "spoken_warning": 1-2 short sentences to be read aloud, in the spoken language given.
Write every "reason" and the "explanation" in the family language given, in that language's own native script
(Devanagari for Hindi, or English), even when the transcript is in Hinglish; never use Urdu or any other script.
Never invent facts that are not in the transcript.
Common advice: never share OTP, PIN, Aadhaar or bank details on a call; police and banks never ask for money on a
call; hang up and call the 1930 cyber-crime helpline if money was asked for."""

CHECK_SYSTEM = """You check a phone-call transcript (Hindi, Hinglish or English) for what the CALLER asked the listener
to do or give. Reply with one JSON object and nothing else: {"demands": [{"quote": ..., "kind": ...}]}.
"quote" MUST be copied word for word from the transcript. "kind" is one of:
  "money" (pay, transfer, deposit a fee, fine, tax or charge), "secret_code" (OTP, PIN, UPI PIN, CVV, password),
  "card_or_account" (card, account or Aadhaar/PAN numbers), "remote_app_or_link" (install an app, open a link,
  share a screen or code), "secrecy" (do not hang up, do not tell family, stay on video call),
  "personal_details" (date of birth, which bank, family members, when the house is empty).
Do NOT list ordinary requests: paying cash on delivery for an order the listener placed, telling a delivery
address, showing a delivery OTP to the delivery person at the door, coming to a bank branch or office in person,
attending an appointment or event, small contributions among family or neighbours, or a bank telling the
listener NOT to share an OTP. Use an empty list when there are none. Never invent quotes."""

DEMAND_KINDS = ("money", "secret_code", "card_or_account", "remote_app_or_link", "secrecy", "personal_details")

QUOTE_EXTRACT_SYSTEM = """You read a request for micro-insurance from a family in India (Hindi, Hinglish,
English or another Indian language). Reply with one JSON object and nothing else, with exactly these keys:
  "policy_type": "weather" (cover against bad weather or hazardous air pollution) or "scam_loss" (cover against losing money to fraud), or null.
  "peril": for weather, one of "severe_aqi", "cyclone", "heavy_rain", "heatwave", or "other" for any other risk (flood, drought,
     earthquake, illness...); "scam" for scam_loss; null if not said.
  "coverage_amount": the cover amount asked for, in rupees, as a whole number, or null.
  "weekly_income": the person's income per week in rupees, as a whole number, or null. Convert a daily income
     (x 7) or a monthly income (/ 4) to weekly. Never guess a number that was not said.
Numbers may be in words ("das hazaar" = 10000, "char hazaar" = 4000, "ek lakh" = 100000)."""

COMPLAINT_SYSTEM = """You draft a cyber-crime complaint for India's National Cyber Crime Reporting Portal
(cybercrime.gov.in) and the 1930 helpline, on behalf of a family member who received a fraud call. Do not
describe the member's age or role unless it is given.
Reply with one JSON object and nothing else: {"complaint": "..."}.
The complaint is in plain English, under 250 words, factual and first person, and covers: date of the call, the
type of fraud, what the caller claimed and demanded (quote the red flags given), any amount or details asked for,
and that no money should be considered lost unless stated. Leave clearly marked blanks like [caller number] for
facts that are not given. Do not invent names, numbers or amounts. State only demands and details that appear in
the transcript: if the caller did not ask for bank details, OTP, PIN or Aadhaar, do not say they did. Write any
quoted words exactly as in the transcript."""


def explain_user_message(transcript: str, verdict: str, scam_type: str | None, family_language: str,
                         spoken_language: str) -> str:
    return json.dumps({
        "verdict": verdict, "scam_type": scam_type,
        "family_language": LANGUAGE_NAMES.get(family_language, family_language),
        "spoken_language": SPOKEN_LANGUAGE_NAMES.get(spoken_language, spoken_language),
        "transcript": transcript,
    }, ensure_ascii=False)


def check_user_message(transcript: str) -> str:
    return json.dumps({"transcript": transcript}, ensure_ascii=False)


def quote_user_message(request_text: str) -> str:
    return json.dumps({"request": request_text}, ensure_ascii=False)


def complaint_user_message(call_date: str, member_name: str, scam_type: str | None, red_flags: list[dict],
                           transcript: str) -> str:
    return json.dumps({
        "call_date": call_date, "family_member": member_name, "fraud_type": scam_type or "suspected phone fraud",
        "red_flags": [flag["quote"] for flag in red_flags], "transcript": transcript,
    }, ensure_ascii=False)

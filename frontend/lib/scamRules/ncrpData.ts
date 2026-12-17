/** NCRP / 1930 complaint metadata adapted from MIT-licensed Phrouros (./LICENSE.MIT). */
import type { PatternId } from "@/lib/scamRules/types";

export const NCRP_DATA = {
  portal: "https://cybercrime.gov.in",
  helpline: "1930",
  complaintPath: {
    category: "Financial Fraud",
  },
  subCategoriesUsed: {
    digital_arrest: "Impersonation / extortion by persons posing as police or government officials",
    kyc_bank_block: "UPI, internet banking, debit or credit card fraud (as applicable to how money left the account)",
    courier_parcel: "Impersonation / extortion by persons posing as police or government officials",
    investment_trading: "Investment scam / trading app fraud",
    job_task: "Online job fraud / task based fraud",
    lottery_prize: "Lottery or prize fraud",
    sextortion_threat: "Sextortion (Other Cybercrime) or extortion with payment (Financial Fraud)",
    relative_in_trouble: "Impersonation of a known person / UPI fraud",
  } satisfies Record<PatternId, string>,
  subCategoryNoPattern: "UPI, internet banking, debit or credit card fraud (as applicable to how money left the account)",
  evidenceChecklist: [
    "Screenshot of the message, chat or call log with the scammer's number",
    "Screenshot of the payment showing amount, date, time and UTR or transaction ID",
    "The scammer's UPI ID, account number or website link",
    "Bank statement page showing the debit",
    "Any app name or link you were asked to install or open",
  ],
} as const;

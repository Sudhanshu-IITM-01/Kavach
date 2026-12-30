import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { EscalationItem, EscalationStatus } from "@/lib/moderation/types";

const DB_PATH = path.join(process.cwd(), ".kavach-escalations.json");

function seedEscalations(): EscalationItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: "ESC-101",
      createdAt: now,
      modality: "audio",
      dialect: "Hinglish (Code-Mixed)",
      maskedTranscript: "Arey yaar tu pagal hai kya, itna bakwas band kar bro!",
      riskScore: 0.50,
      verdict: "ambiguous",
      timestamps: ["00:04 – 00:09"],
      explanation: "Borderline / conflicting context in Hinglish (50% risk): aggressive phrase + friendly address 'yaar/bro'. Routed to Kavach Trust & Safety review.",
      status: "pending_review",
      reviewerNote: null,
    },
    {
      id: "ESC-102",
      createdAt: now,
      modality: "video",
      dialect: "Odia (or-IN)",
      maskedTranscript: "ତୋତେ ମାରିଦେବି ଏବଂ ତୋ ଫଟୋ ଭାଇରାଲ କରିବି।",
      riskScore: 0.90,
      verdict: "violation",
      timestamps: ["00:00 – 00:04"],
      explanation: "Confirmed physical threat & photo-leak extortion in Odia.",
      status: "pending_review",
      reviewerNote: null,
    },
  ];
}

export function readEscalations(): EscalationItem[] {
  try {
    if (!existsSync(DB_PATH)) {
      const initial = seedEscalations();
      writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    const parsed = JSON.parse(readFileSync(DB_PATH, "utf8")) as EscalationItem[];
    return Array.isArray(parsed) ? parsed : seedEscalations();
  } catch {
    return seedEscalations();
  }
}

export function saveEscalation(item: EscalationItem): EscalationItem[] {
  const list = readEscalations();
  const next = [item, ...list].slice(0, 50);
  writeFileSync(DB_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}

export function resolveEscalation(id: string, status: EscalationStatus, reviewerNote: string | null): EscalationItem[] {
  const list = readEscalations();
  const next = list.map((item) => (item.id === id ? { ...item, status, reviewerNote } : item));
  writeFileSync(DB_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}

import { NextResponse } from "next/server";

import { readEscalations, resolveEscalation } from "@/lib/moderation/store";
import type { EscalationStatus } from "@/lib/moderation/types";

export async function GET() {
  return NextResponse.json({ items: readEscalations() });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    id?: string;
    status?: EscalationStatus;
    reviewerNote?: string;
  };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: "id and status are required" }, { status: 400 });
  }
  const items = resolveEscalation(body.id, body.status, body.reviewerNote?.trim() || null);
  return NextResponse.json({ items });
}

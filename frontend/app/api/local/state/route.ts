import { NextResponse } from "next/server";

import type { LocalDbState } from "@/lib/demoTypes";
import { readServerDb, resetServerDb, writeServerDb } from "@/lib/serverDb";

export async function GET() {
  return NextResponse.json(readServerDb());
}

export async function POST(request: Request) {
  const body = (await request.json()) as LocalDbState;
  return NextResponse.json(writeServerDb(body));
}

export async function DELETE() {
  return NextResponse.json(resetServerDb());
}

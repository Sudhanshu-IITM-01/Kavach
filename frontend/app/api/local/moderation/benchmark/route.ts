import { NextResponse } from "next/server";

import { runDialectBenchmark } from "@/lib/moderation/benchmark";

export async function GET() {
  return NextResponse.json(runDialectBenchmark());
}

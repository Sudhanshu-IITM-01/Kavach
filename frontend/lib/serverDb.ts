/** File-backed JSON persistence for local mode (`frontend/.kavach-db.json`). */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { createInitialLocalDb, type LocalDbState } from "@/lib/demoTypes";

const DB_PATH = join(process.cwd(), ".kavach-db.json");

export function readServerDb(): LocalDbState {
  if (!existsSync(DB_PATH)) {
    const initial = createInitialLocalDb();
    writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const parsed = JSON.parse(readFileSync(DB_PATH, "utf8")) as LocalDbState;
    if (parsed && parsed.family && Array.isArray(parsed.members)) return parsed;
  } catch {
    // Fall back to fresh DB if corrupted.
  }
  const initial = createInitialLocalDb();
  writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
  return initial;
}

export function writeServerDb(state: LocalDbState): LocalDbState {
  writeFileSync(DB_PATH, JSON.stringify(state, null, 2), "utf8");
  return state;
}

export function resetServerDb(): LocalDbState {
  const initial = createInitialLocalDb();
  writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
  return initial;
}

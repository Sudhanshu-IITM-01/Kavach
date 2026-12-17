/**
 * Persistent local demo backend for Kavach (`NEXT_PUBLIC_LOCAL_DEMO=true`).
 * Persists to `localStorage` + `frontend/.kavach-db.json` (via `/api/local/state`),
 * runs the MIT Phrouros scam-detection rules, parses NL cover quotes, and checks live Open-Meteo weather/AQI.
 */
import type { Rules } from "@/components/info/rules";
import { ApiError, type ApiClient } from "@/lib/apiClient";
import type { AuthApi } from "@/lib/authApi";
import { createInitialLocalDb, type LocalDbState } from "@/lib/demoTypes";
import type { ConfirmOtp } from "@/lib/firebase";
import { analyzeCallText } from "@/lib/scamRules/analyze";
import { buildLocalQuote } from "@/lib/scamRules/quoteParser";
import type {
  CallDetail,
  CallSummary,
  Member,
  MemberCreate,
  Page,
  Payout,
  Policy,
  RegisterRequest,
  Report,
  TriggerResult,
} from "@/types/api";

const DEMO_TOKEN = "local-demo-token";
const STORAGE_KEY = "kavach_local_db_v1";
export const DEMO_OTP_CODE = "123456";

const DEMO_RULES: Rules = {
  safety_score_per_scam: 5,
  safety_score_max: 100,
  safety_discount_pct_per_point: 0.2,
  safety_discount_max_pct: 20,
  max_cover_weeks_of_income: 4,
  policy_term_days: 7,
  wallet_topup_max: 50000,
  languages: ["hi", "en"],
};

function paginate<T>(items: T[], query: URLSearchParams): Page<T> {
  const page = Math.max(1, Number(query.get("page") ?? 1));
  const pageSize = Math.max(1, Number(query.get("page_size") ?? 10));
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    page_size: pageSize,
    total: items.length,
    total_pages: Math.max(1, Math.ceil(items.length / pageSize)),
  };
}

function loadClientSnapshot(): LocalDbState {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalDbState;
        if (parsed && parsed.family && Array.isArray(parsed.members)) return parsed;
      }
    } catch {
      // Ignore storage failures and use initial state.
    }
  }
  return createInitialLocalDb();
}

export function createLocalDemoServices(): { authApi: AuthApi; api: ApiClient; sendOtp: () => Promise<ConfirmOtp> } {
  let db: LocalDbState = loadClientSnapshot();
  let hydratedFromServer = false;

  function persist(state: LocalDbState) {
    db = state;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore quota errors.
      }
      void fetch("/api/local/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      }).catch(() => undefined);
    }
  }

  async function ensureSynced(): Promise<void> {
    if (hydratedFromServer || typeof window === "undefined") return;
    hydratedFromServer = true;
    try {
      const res = await fetch("/api/local/state", { cache: "no-store" });
      if (!res.ok) return;
      const serverDb = (await res.json()) as LocalDbState;
      if (serverDb && serverDb.family && Array.isArray(serverDb.members)) {
        db = serverDb;
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serverDb));
        } catch {
          // Ignore storage errors.
        }
      }
    } catch {
      // Keep local snapshot if server route is unavailable (e.g. unit tests).
    }
  }

  const authApi: AuthApi = {
    register: async (body: RegisterRequest) => {
      await ensureSynced();
      const next: LocalDbState = {
        ...db,
        signedIn: true,
        user: { ...db.user, name: body.name, phone: db.user.phone },
        family: {
          ...db.family,
          name: body.family.name,
          district: body.family.district,
          preferred_language: body.family.preferred_language,
        },
        members: db.members.map((m, i) => (i === 0 ? { ...m, name: body.name } : m)),
      };
      persist(next);
      return { access_token: DEMO_TOKEN, token_type: "bearer", user: { ...next.user } };
    },
    login: async () => {
      await ensureSynced();
      persist({ ...db, signedIn: true });
      return { access_token: DEMO_TOKEN, token_type: "bearer", user: { ...db.user } };
    },
    refresh: async () => {
      await ensureSynced();
      if (!db.signedIn) throw new ApiError("AUTH_UNAUTHENTICATED", 401, null);
      return { access_token: DEMO_TOKEN, token_type: "bearer" };
    },
    logout: async () => {
      persist({ ...db, signedIn: false });
    },
    me: async () => {
      await ensureSynced();
      return { user: { ...db.user }, family: { ...db.family } };
    },
  };

  async function sendOtp(): Promise<ConfirmOtp> {
    return async (code: string) => {
      if (code.trim() !== DEMO_OTP_CODE) {
        throw Object.assign(new Error("Invalid demo OTP"), { code: "auth/invalid-verification-code" });
      }
      return "demo-firebase-id-token";
    };
  }

  async function get<T>(rawPath: string): Promise<T> {
    await ensureSynced();
    const [path, search = ""] = rawPath.split("?");
    const query = new URLSearchParams(search);

    if (path === `/families/${db.family.id}`) return { ...db.family } as T;
    if (path === `/families/${db.family.id}/members`) return paginate(db.members, query) as T;
    if (path === "/info/rules") return DEMO_RULES as T;
    if (path === "/payouts") return paginate(db.payouts, query) as T;
    if (path === `/wallet/${db.family.id}/transactions`) return paginate(db.transactions, query) as T;

    if (path === "/calls") {
      const verdict = query.get("verdict");
      const filtered = verdict ? db.calls.filter((c) => c.verdict === verdict) : db.calls;
      const summaries: CallSummary[] = filtered.map(({ id, member_id, verdict: v, scam_type, scam_probability, created_at }) => ({
        id, member_id, verdict: v, scam_type, scam_probability, created_at,
      }));
      return paginate(summaries, query) as T;
    }
    if (path.startsWith("/calls/")) {
      const id = Number(path.slice("/calls/".length));
      const found = db.calls.find((c) => c.id === id);
      if (!found) throw new ApiError("NOT_FOUND", 404, null);
      return found as T;
    }
    if (path === "/policies") {
      const status = query.get("status");
      const filtered = status ? db.policies.filter((p) => p.status === status) : db.policies;
      return paginate(filtered, query) as T;
    }
    if (path.startsWith("/policies/")) {
      const id = Number(path.slice("/policies/".length));
      const found = db.policies.find((p) => p.id === id);
      if (!found) throw new ApiError("NOT_FOUND", 404, null);
      return found as T;
    }
    throw new ApiError("NOT_FOUND", 404, null);
  }

  function applyTrigger(district: string, peril: string, value: number, threshold: number, unit: string, source: "simulated" | "open_meteo"): TriggerResult {
    const met = value >= threshold;
    const newPayouts: Payout[] = [];
    let balance = db.family.wallet_balance;
    let nextId = db.nextId;

    const updatedPolicies = db.policies.map((p) => {
      if (!met || p.status !== "active" || p.peril !== peril || p.district !== district) return p;
      balance += p.coverage_amount;
      const nowIso = new Date().toISOString();
      const payout: Payout = {
        id: ++nextId,
        policy_id: p.id,
        trigger_event_id: nextId,
        amount: p.coverage_amount,
        audio_file: `tts:₹${p.coverage_amount} has been added to your Kavach wallet because ${peril.replaceAll("_", " ")} in ${district} reached ${value} ${unit}.`,
        created_at: nowIso,
      };
      newPayouts.push(payout);
      db.transactions.unshift({ id: ++nextId, type: "payout", amount: p.coverage_amount, reference_id: p.id, created_at: nowIso });
      return { ...p, status: "paid" as const };
    });

    const next: LocalDbState = {
      ...db,
      nextId,
      family: { ...db.family, wallet_balance: balance },
      policies: updatedPolicies,
      payouts: [...newPayouts, ...db.payouts],
    };
    persist(next);

    return { district, peril, source, value, threshold, unit, met, event_id: nextId, payouts: newPayouts };
  }

  async function post<T>(path: string, payload?: unknown): Promise<T> {
    await ensureSynced();
    let nextId = db.nextId;

    if (path === "/members") {
      const body = payload as MemberCreate;
      const created: Member = { id: ++nextId, family_id: db.family.id, ...body, created_at: new Date().toISOString() };
      persist({ ...db, nextId, members: [created, ...db.members] });
      return created as T;
    }
    if (path === "/wallet/topup") {
      const amount = Number((payload as { amount?: number })?.amount ?? 0);
      const balance = db.family.wallet_balance + amount;
      const tx = { id: ++nextId, type: "topup" as const, amount, reference_id: null, created_at: new Date().toISOString() };
      persist({ ...db, nextId, family: { ...db.family, wallet_balance: balance }, transactions: [tx, ...db.transactions] });
      return { family_id: db.family.id, balance } as T;
    }
    if (path.startsWith("/policies/") && path.endsWith("/activate")) {
      const id = Number(path.split("/")[2]);
      const policy = db.policies.find((p) => p.id === id);
      if (!policy) throw new ApiError("NOT_FOUND", 404, null);
      if (db.family.wallet_balance < policy.weekly_premium) throw new ApiError("INSUFFICIENT_WALLET_BALANCE", 400, null);
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + 7 * 86_400_000).toISOString();
      const updated = { ...policy, status: "active" as const, activated_at: nowIso, expires_at: expiresIso };
      const tx = { id: ++nextId, type: "premium" as const, amount: -policy.weekly_premium, reference_id: policy.id, created_at: nowIso };
      persist({
        ...db,
        nextId,
        family: { ...db.family, wallet_balance: db.family.wallet_balance - policy.weekly_premium },
        policies: db.policies.map((p) => (p.id === id ? updated : p)),
        transactions: [tx, ...db.transactions],
      });
      return updated as T;
    }
    if (path.startsWith("/calls/") && path.endsWith("/report")) {
      const id = Number(path.split("/")[2]);
      const found = db.calls.find((c) => c.id === id);
      if (!found) throw new ApiError("NOT_FOUND", 404, null);
      const member = db.members.find((m) => m.id === found.member_id);
      const flags = found.red_flags.map((f) => `- "${f.quote}" (${f.reason})`).join("\n") || "- Suspicious request";
      const report: Report = {
        id: ++nextId,
        call_analysis_id: found.id,
        complaint_text:
          `Subject: Reporting suspected ${found.scam_type ?? "fraud"} call (${db.family.district})\n\n` +
          `I am reporting a suspicious call received by ${member?.name ?? "a family member"} on ${found.created_at.slice(0, 10)}.\n` +
          `Caller number: [caller number]\n\n` +
          `Observed red flags:\n${flags}\n\n` +
          `Masked transcript summary:\n${found.transcript}\n\n` +
          `No money should be considered lost unless separately reported. Filed via Kavach for 1930 / cybercrime.gov.in.`,
        status: "draft",
        created_at: new Date().toISOString(),
      };
      persist({ ...db, nextId });
      return report as T;
    }
    if (path === "/triggers/simulate") {
      const { district, peril } = payload as { district: string; peril: string };
      const value = peril === "severe_aqi" ? 448 : peril === "heavy_rain" ? 92 : 45;
      const threshold = peril === "severe_aqi" ? 400 : peril === "heavy_rain" ? 65 : 43;
      const unit = peril === "severe_aqi" ? "AQI" : peril === "heavy_rain" ? "mm" : "°C";
      return applyTrigger(district, peril, value, threshold, unit, "simulated") as T;
    }
    if (path === "/triggers/check") {
      const { district, peril } = payload as { district: string; peril: string };
      const res = await fetch(`/api/local/weather?district=${encodeURIComponent(district)}`, { cache: "no-store" });
      if (!res.ok) throw new ApiError("WEATHER_PROVIDER_ERROR", 502, null);
      const live = (await res.json()) as { aqi: number; temperature_c: number | null; precipitation_mm: number };
      const value = peril === "severe_aqi" ? live.aqi : peril === "heavy_rain" ? live.precipitation_mm : (live.temperature_c ?? 0);
      const threshold = peril === "severe_aqi" ? 400 : peril === "heavy_rain" ? 65 : 43;
      const unit = peril === "severe_aqi" ? "AQI" : peril === "heavy_rain" ? "mm" : "°C";
      return applyTrigger(district, peril, value, threshold, unit, "open_meteo") as T;
    }
    if (path === "/demo/reset") {
      const fresh = createInitialLocalDb();
      if (typeof window !== "undefined") {
        await fetch("/api/local/state", { method: "DELETE" }).catch(() => undefined);
      }
      persist(fresh);
      return { ok: true } as T;
    }
    throw new ApiError("NOT_FOUND", 404, null);
  }

  async function transcribeViaGnani(audio: Blob): Promise<{ transcript: string; language: string | null } | null> {
    if (typeof window === "undefined") return null;
    try {
      const outbound = new FormData();
      const filename = audio instanceof File && audio.name ? audio.name : "recording.wav";
      outbound.append("audio", audio, filename);
      const res = await fetch("/api/local/gnani/stt", { method: "POST", body: outbound });
      if (!res.ok) return null;
      const data = (await res.json()) as { transcript?: string; language?: string | null };
      const clean = data.transcript?.trim();
      return clean ? { transcript: clean, language: data.language ?? null } : null;
    } catch {
      return null;
    }
  }

  async function postForm<T>(path: string, form: FormData): Promise<T> {
    await ensureSynced();
    let nextId = db.nextId;

    if (path === "/calls/analyze") {
      const memberId = Number(form.get("member_id") ?? 1);
      const textInput = form.get("text");
      const audioEntry = form.get("audio");
      const fileName = audioEntry instanceof File ? audioEntry.name.toLowerCase() : "";
      const gnaniStt = audioEntry instanceof Blob ? await transcribeViaGnani(audioEntry) : null;
      const sampleFromAudio = fileName.includes("genuine")
        ? "Hello, your parcel from India Post is at the gate. Please collect it."
        : fileName.includes("digital_arrest")
          ? "I am calling from CBI Mumbai. Your Aadhaar parcel has drugs and you are under digital arrest. Stay on video call and do not tell your family."
          : "Your bank account will be blocked today unless you complete KYC. Please share the OTP you received.";
      const transcriptInput =
        gnaniStt?.transcript ??
        (typeof textInput === "string" && textInput.trim().length > 0 ? textInput : sampleFromAudio);
      const analysis = analyzeCallText(transcriptInput);
      const created: CallDetail = {
        id: ++nextId,
        member_id: memberId,
        verdict: analysis.verdict,
        scam_type: analysis.scam_type,
        scam_probability: analysis.scam_probability,
        transcript: analysis.transcript,
        language: gnaniStt?.language?.startsWith("hi") ? "hi" : db.family.preferred_language,
        red_flags: analysis.red_flags,
        explanation: analysis.explanation,
        audio_file: null,
        warning_audio_file: `tts:${analysis.explanation}`,
        created_at: new Date().toISOString(),
      };
      const newScore = analysis.verdict === "scam" ? Math.min(100, db.family.safety_score + 5) : db.family.safety_score;
      persist({ ...db, nextId, family: { ...db.family, safety_score: newScore }, calls: [created, ...db.calls] });
      return created as T;
    }
    if (path === "/policies/quote") {
      const memberId = Number(form.get("member_id") ?? 1);
      const member = db.members.find((m) => m.id === memberId) ?? null;
      const textInput = form.get("text");
      const audioEntry = form.get("audio");
      const gnaniStt = audioEntry instanceof Blob ? await transcribeViaGnani(audioEntry) : null;
      const text =
        gnaniStt?.transcript ??
        (typeof textInput === "string" && textInput.trim().length > 0 ? textInput : "10000 severe AQI cover, I earn 4000 a week");
      const parsed = buildLocalQuote(text, db.family.district, db.family.safety_score, member?.occupation ?? null);
      const created: Policy = {
        id: ++nextId,
        member_id: memberId,
        type: parsed.policyType,
        peril: parsed.peril,
        district: db.family.district,
        coverage_amount: parsed.coverageAmount,
        weekly_premium: parsed.weeklyPremium,
        discount_pct: parsed.discountPct,
        weekly_income: parsed.weeklyIncome,
        trigger_threshold: parsed.triggerThreshold,
        status: parsed.refusalReason ? "refused" : "quoted",
        refusal_reason: parsed.refusalReason,
        quote_text: parsed.quoteText,
        audio_file: parsed.refusalReason ? null : `tts:${parsed.quoteText}`,
        activated_at: null,
        expires_at: null,
        created_at: new Date().toISOString(),
      };
      persist({ ...db, nextId, policies: [created, ...db.policies] });
      return created as T;
    }
    throw new ApiError("NOT_FOUND", 404, null);
  }

  return {
    authApi,
    sendOtp,
    api: {
      get,
      post,
      postForm,
      getBlob: async () => new Blob(),
    },
  };
}

// ═══════════════════════════════════════════════════════════
// AI GATEWAY SERVICE — job-aware fallback across every reachable model
//
// DEVELOPER NOTES:
//   - Every call declares a job (jobs.ts); rank.ts orders the admin pool
//     for it; callWithFallback walks that order: hop models before keys,
//     never retry a 503 in place, one 5 s second pass over busy-only models.
//   - Update CURRENT_MODELS when providers release better models.
//     Surveyors never need to touch model names.
// ═══════════════════════════════════════════════════════════

import { getFirebaseApp } from '../firebase/config';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { classifyGatewayError, gatewayErrorMessage } from './gateway-errors';
import { assertWithinImageCap } from './image-cap';
import { parseGeminiError, classifyGemini429, isThinkingRejected, isModalityRejected } from './gemini-errors';
import { rankModels, type PoolEntry } from './rank';
import { getHealth, keyHash } from './health';
import { type AIJob, JOB_TIMEOUT_MS } from './jobs';
import { tierOf, OLLAMA_REST_MS } from './quota';
import { useProfileStore } from '@/stores/profile-store';
import { useUIStore } from '@/stores/ui-store';
import { toast } from 'sonner';
import { ModelEntry, PROVIDER_IMAGE_CAPS, type ProviderConfig, type ProviderId, DEPRECATED_GEMINI_MODELS, DEPRECATED_GROQ_MODELS } from './models-config';
import { useAIConfigStore } from '@/stores/ai-config-store';
import { useProbesStore } from '@/stores/probes-store';
import { poolFromProbes, limitOfFor } from './pool';
import { beforeCall, parseRateLimit, usageOf, recordCall, type CallRecord, type RateLimitInfo } from './call-meter';

export { DEPRECATED_GEMINI_MODELS, DEPRECATED_GROQ_MODELS };
export { callWithKey } from './call-with-key';
import { callWithKey } from './call-with-key';


/** Returns the saved model if still enabled, else the provider's configured default. */
export function resolveEnabledModel(saved: string | undefined, providerCfg: ProviderConfig): string {
  const trimmed = saved?.trim();
  if (trimmed && (providerCfg.models ?? []).some(m => m.id === trimmed)) return trimmed;
  return providerCfg.defaultModel ?? '';
}

// ─── Admin test override ──────────────────────────────────────────────────────
// When set, callAIGateway routes a single extraction to one specific
// provider+model+key (no profile, no fallback chain). Used by the Admin
// "Test with estimate PDF" tool. Always cleared in runModelTest's finally.
export interface AITestOverride { provider: 'gemini' | 'groq' | 'nvidia' | 'ollama'; model: string; key: string;
  /** Bench-only (extraction bench): force pages per call, doc mode, API image scale; raw skips auto-split, gap fill, duplicate drop and second opinion. */
  pagesPerCall?: number; method?: 'text' | 'vision' | 'parser'; imageScale?: 1 | 1.25 | 1.5; raw?: boolean; }
let _testOverride: AITestOverride | null = null;
export function setAITestOverride(o: AITestOverride | null): void { _testOverride = o; }
export function getAITestOverride(): AITestOverride | null { return _testOverride; }

// ─── Developer-controlled model defaults ─────────────────────────────────────
// Live-checked 2026-11-01 with real keys. The Admin probe list overrides these when it has run.
export const CURRENT_MODELS = {
  gemini: 'gemini-3.5-flash-lite',   // extraction bench winner (2026-10-31)
  // Text-only: Groq's only vision model is qwen/qwen3.8-27b, whose 8000 TPM
  // free-tier ceiling is below a single rendered estimate page (~10600 tokens).
  groq:   'openai/gpt-oss-120b',   // llama-3.3-70b: 404 since 2026-11
  nvidia: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
};

export interface ModelOption {
  id: string;
  label: string;
  note: string;
}

/**
 * Static fallback model list — used when live fetch hasn't completed yet.
 * Only lists models confirmed functional on the free tier (April 2026).
 * The app auto-fetches the live list from the Gemini API when a key is available.
 */
export const PROVIDER_MODELS: Record<'gemini' | 'groq' | 'nvidia' | 'ollama', ModelOption[]> = {
  gemini: [
    { id: 'gemini-3.5-flash-lite',   label: '3.5 Flash-Lite ✓', note: 'Bench winner · fastest · vision + text' },
    { id: 'gemini-3.1-flash-lite',   label: '3.1 Flash-Lite',   note: 'Fast · vision + text' },
    { id: 'gemini-3.5-flash',        label: '3.5 Flash',     note: 'Newer · ~15s/page · vision + text' },
    // gemini-2.5-pro is deliberately absent: it 429s on the free tier.
  ],
  groq: [
    { id: 'qwen/qwen3.8-27b',        label: 'Qwen 3.8 27B',    note: 'Only vision model · 8K TPM limits scans' },
    { id: 'openai/gpt-oss-120b',     label: 'GPT-OSS 120B',    note: 'Text only · 131K ctx' },
    { id: 'openai/gpt-oss-20b',      label: 'GPT-OSS 20B',     note: 'Fast · text only' },
  ],
  nvidia: [
    { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b', label: 'Nemotron 3.5 Super VL', note: 'Default · vision · may truncate long pages' },
  ],
  ollama: [
    { id: 'gemma4:31b', label: 'Gemma 4 31B', note: 'Free · vision · via proxy' },
  ],
};

export interface AIProvider {
  name: 'groq' | 'gemini' | 'openai' | 'nvidia' | 'ollama';
  endpoint: string;
  model: string;
  keys: string[];
  /** Max images per request. Groq is limited to 5; undefined = unlimited. */
  maxImages?: number;
  /** Max output tokens. Groq Llama 4 Scout is capped at 8192; undefined = 16384. */
  maxOutputTokens?: number;
}

/** Builds a one-off provider from a test override (no profile, no fallback chain). */
function buildOverrideProvider(o: AITestOverride): AIProvider {
  if (o.provider === 'gemini') {
    return { name: 'gemini', endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${o.model}:generateContent`, model: o.model, keys: [o.key] };
  }
  if (o.provider === 'nvidia') {
    return { name: 'nvidia', endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', model: o.model, keys: [o.key], maxImages: PROVIDER_IMAGE_CAPS.nvidia ?? undefined };
  }
  return { name: 'groq', endpoint: 'https://api.groq.com/openai/v1/chat/completions', model: o.model, keys: [o.key], maxImages: 5, maxOutputTokens: 8192 };
}

// ─── Read profile from Zustand ────────────────────────────────────────────────
function getProfileFromStorage() {
  try {
    return useProfileStore.getState().profile ?? null;
  } catch {
    return null;
  }
}

/** Collect all non-empty keys for a provider (new array + legacy single key). */
function resolveGeminiKeys(profile: ReturnType<typeof getProfileFromStorage>): string[] {
  const keys: string[] = [];
  if (Array.isArray(profile?.geminiApiKeys)) {
    keys.push(...profile.geminiApiKeys.filter(k => k?.trim()));
  }
  // Legacy field as fallback if arrays empty
  if (keys.length === 0 && profile?.geminiApiKey?.trim()) {
    keys.push(profile.geminiApiKey.trim());
  }
  return keys;
}

function resolveGroqKeys(profile: ReturnType<typeof getProfileFromStorage>): string[] {
  const keys: string[] = [];
  if (Array.isArray(profile?.groqApiKeys)) {
    keys.push(...profile.groqApiKeys.filter(k => k?.trim()));
  }
  if (keys.length === 0 && profile?.groqApiKey?.trim()) {
    keys.push(profile.groqApiKey.trim());
  }
  return keys;
}

function resolveNvidiaKeys(profile: ReturnType<typeof getProfileFromStorage>): string[] {
  if (!Array.isArray(profile?.nvidiaApiKeys)) return [];
  return profile.nvidiaApiKeys.filter(k => k?.trim());
}

/**
 * Surveyor's pick first (provider, then model), then rotate to lastGood. Shared by
 * callAIGateway and firstEntry so the processor's guess matches the real walk.
 */
export function orderChain<T extends { provider: ProviderId; model: { id: string } }>(chain: T[], session?: GatewaySession): T[] {
  const prefer = session?.prefer, preferModel = session?.preferModel;
  if (prefer) chain = [...chain.filter(e => e.provider === prefer), ...chain.filter(e => e.provider !== prefer)];
  if (preferModel) chain = [...chain.filter(e => e.model.id === preferModel), ...chain.filter(e => e.model.id !== preferModel)];
  if (session?.lastGood) {
    const i = chain.findIndex(e => e.model.id === session.lastGood!.model);
    if (i > 0) chain = [...chain.slice(i), ...chain.slice(0, i)];
  }
  return chain;
}

/** The entry callAIGateway would try first. Without a session: the ranker's first (no reorder). */
function firstEntry(job: AIJob, session?: GatewaySession): PoolEntry | undefined {
  const pool = buildPool(getProfileFromStorage());
  const limitOf = limitOfFor(useAIConfigStore.getState().config);
  const pagesNeeded = job === 'heavy' ? session?.pagesTotal ?? 1 : 1;
  try {
    return orderChain(rankModels(job, ['x'], pool, { health: getHealth(), avoid: session?.avoid, pagesNeeded, limitOf }), session)[0];
  } catch { return undefined; }
}

/** Model the next call for this document would go to; undefined under a bench override. */
export function firstModel(session: GatewaySession, job: AIJob): string | undefined {
  return getAITestOverride() ? undefined : firstEntry(job, session)?.model.id;
}

/** Image cap of the model the ranker would try first for this job — the processor sizes chunks from it. */
export function getActiveImageCap(job: AIJob = 'heavy'): number | null {
  const override = getAITestOverride();
  if (override) return buildOverrideProvider(override).maxImages ?? null;
  return firstEntry(job)?.model.imageCap ?? null;
}

/**
 * Firestore master config (admin-managed keys) — the "nothing configured"
 * path. callAIGateway consults it last, only when the surveyor has no keys.
 */
export async function getAIProvider(): Promise<AIProvider> {
  try {
    const db = getFirestore(getFirebaseApp());
    const configDoc = await getDoc(doc(db, 'ai_config', 'routing'));
    if (configDoc.exists()) {
      const data = configDoc.data();
      const masterProvider = (data.providers || []).find((p: any) => p.enabled);
      if (masterProvider) {
        return {
          ...masterProvider,
          keys: masterProvider.keys ?? (masterProvider.key ? [masterProvider.key] : []),
        };
      }
    }
  } catch (err) {
    console.warn('[AI Service] Master config unreachable:', err);
  }

  throw new Error(
    'No AI provider configured. Go to Profile → AI & Documents Intelligence and enter your Gemini or Groq API key.'
  );
}

/** Strip data URL prefix if present — APIs need raw base64 only */
export function toRawBase64(img: string): string {
  const idx = img.indexOf(',');
  return idx !== -1 ? img.slice(idx + 1) : img;
}

/** Detect MIME type from data URL prefix; falls back to image/jpeg */
export function getMimeType(img: string): string {
  const match = img.match(/^data:([^;]+);base64,/);
  return match ? match[1] : 'image/jpeg';
}

/** Returns true when the error indicates the model is unavailable/not-found on this account tier. */
/**
 * Gemini auth. AI Studio keys used to start with "AIza"; since mid-2026 new
 * ones start with "AQ." and legacy AIza keys are being rejected. Both are
 * plain API keys and belong in the x-goog-api-key header (Google's documented
 * method) — never in ?key= or a Bearer header. Only ya29. OAuth access tokens
 * use Authorization: Bearer.
 */
export function geminiAuthHeaders(key: string): Record<string, string> {
  return key.startsWith('ya29.')
    ? { Authorization: `Bearer ${key}` }
    : { 'x-goog-api-key': key };
}

export type Finish = 'STOP' | 'MAX_TOKENS' | 'SAFETY' | 'OTHER';
export interface CallResult { text: string; finish: Finish; usage?: { tokensIn: number | null; tokensOut: number | null } }
export interface CallOptions { timeoutMs: number; thinkingOff: boolean }

/** One provider's HTTP failure, with enough attached for the loop to classify it. */
export class ProviderError extends Error {
  status: number;
  details: unknown[];
  provider: string;
  constructor(provider: string, status: number, message: string, details: unknown[] = []) {
    super(`${provider} API Error: ${message}`);
    this.provider = provider; this.status = status; this.details = details;
  }
}

export function timeoutError(provider: string, ms: number): ProviderError {
  const e = new ProviderError(provider, 0, `no response within ${Math.round(ms / 1000)}s`);
  e.name = 'TimeoutError';
  return e;
}

/** fetch with an AbortController deadline; a timeout rejects with ProviderError name 'TimeoutError'. */
export async function fetchWithTimeout(provider: string, url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw timeoutError(provider, ms);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function geminiFinish(reason: unknown): Finish {
  return reason === 'STOP' ? 'STOP' : reason === 'MAX_TOKENS' ? 'MAX_TOKENS' : reason === 'SAFETY' ? 'SAFETY' : 'OTHER';
}

/** Parses JSON, returning null instead of throwing (upstream errors may return HTML). */
export function safeJsonParse(text: string): any | null {
  try { return JSON.parse(text); } catch { return null; }
}

/**
 * Returns true when the request was rejected because the prompt is too large
 * (HTTP 413 or Groq's "tokens per minute" / "Request too large" messages).
 * Rotating keys will NOT help — the payload itself must shrink.
 */
function isPayloadTooLarge(err: any): boolean {
  if (err?.status === 413) return true;
  const msg: string = (err?.message ?? '').toLowerCase();
  return (
    msg.includes('request too large') ||
    msg.includes('tokens per minute') ||
    msg.includes('reduce your message size') ||
    msg.includes('context_length_exceeded')
  );
}

const PROVIDER_LABELS: Record<string, string> = {
  gemini: 'Gemini',
  groq: 'Groq',
  nvidia: 'NVIDIA NIM',
  ollama: 'Ollama Cloud',
};

// ponytail: module-level, so two calls in flight at once can swap labels; read it right after your own await.
let lastUsed = '';
/** "Gemini gemini-3.5-flash-lite" — the model that answered the most recent AI call, for a small "done by" note in the UI. */
export function lastUsedModelLabel(): string { return lastUsed; }

// ─── Fallback loop ────────────────────────────────────────────────────────────

export interface GatewaySession {
  id: string;
  lastGood?: { provider: ProviderId; model: string };
  /** Models this document must not use again (math second opinion). */
  avoid: Set<string>;
  /** Hops already announced for this document — one toast per distinct hop. */
  announced: Set<string>;
  /** Calls this document still needs (updated per chunk) — a key that cannot cover them is skipped. */
  pagesTotal?: number;
  /** Surveyor's AI toggle pick — tried first, normal order after. Read once so a mid-scan click can't split a document. */
  prefer?: ProviderId;
  /** Surveyor's model dropdown pick within `prefer` — tried before that provider's other models. */
  preferModel?: string;
}
export function newSession(id: string): GatewaySession {
  const p = getProfileFromStorage();
  const prefer = p?.preferredAI && p.preferredAI !== 'auto' ? p.preferredAI : undefined;
  return { id, avoid: new Set(), announced: new Set(), prefer, preferModel: (prefer && p?.preferredModel) || undefined };
}

export class AllProvidersBusyError extends Error {
  tried: string[];
  constructor(job: AIJob, tried: string[]) { super(`All AI models are busy (${job}: tried ${tried.join(', ') || 'none'})`); this.tried = tried; }
}
export class OfflineError extends Error { constructor() { super("You're offline — AI extraction needs a connection."); } }

const PROXIED: ReadonlySet<ProviderId> = new Set(['nvidia', 'ollama']);
const ENDPOINTS: Record<ProviderId, (model: string) => string> = {
  gemini: m => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,
  groq: () => 'https://api.groq.com/openai/v1/chat/completions',
  nvidia: () => 'https://integrate.api.nvidia.com/v1/chat/completions',
  ollama: () => 'https://ollama.com/api/chat',
};
const KEY_FIELDS: Record<ProviderId, (p: NonNullable<ReturnType<typeof getProfileFromStorage>>) => string[]> = {
  gemini: resolveGeminiKeys, groq: resolveGroqKeys, nvidia: resolveNvidiaKeys,
  ollama: p => (Array.isArray(p.ollamaApiKeys) ? p.ollamaApiKeys.filter(k => k?.trim()) : []),
};

/** Every admin-enabled model on every provider the surveyor has a key for. */
export function buildPool(profile: ReturnType<typeof getProfileFromStorage>): PoolEntry[] {
  if (!profile) return [];
  const keys = Object.fromEntries((['gemini', 'groq', 'nvidia', 'ollama'] as ProviderId[]).map(p => [p, KEY_FIELDS[p](profile)]));
  return poolFromProbes(useAIConfigStore.getState().config, useProbesStore.getState().probes, keys);
}

function toProvider(e: PoolEntry): AIProvider {
  return {
    name: e.provider, model: e.model.id, keys: e.keys, endpoint: ENDPOINTS[e.provider](e.model.id),
    maxImages: e.model.imageCap ?? undefined,
    maxOutputTokens: e.provider === 'groq' ? 8192 : undefined,
  };
}

/** A browser fetch that never reached the server (not any TypeError from our own code). */
function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError && /fetch|network|load failed/i.test(err.message);
}

type Step = 'next-model' | 'next-key' | 'next-provider' | 'retry-no-thinking';

/** Models that rejected thinkingBudget:0 this page-load — never pay that 400 twice (measured: once per chunk, 5× per estimate). */
const noThinking = new Set<string>();
/** Tests only. */
export function _resetNoThinkingForTests(): void { noThinking.clear(); }

/** Decides what the loop does after one failed call. Pure; the loop applies side effects. */
function stepFor(err: any, provider: ProviderId): { step: Step; busy?: boolean; deadModel?: boolean; deadProvider?: boolean; notFound?: boolean; reprobe?: boolean; rest?: boolean } | { throw: Error } {
  const kind = classifyGatewayError(err);
  if (kind === 'subscription' || kind === 'unauthenticated') return { step: 'next-provider' };
  if (kind === 'timeout' || err?.name === 'TimeoutError') return { step: 'next-model', busy: true };
  if (isNetworkError(err)) return { step: 'next-provider' };
  if (isPayloadTooLarge(err)) return { throw: Object.assign(new Error(`PAYLOAD_TOO_LARGE: ${err.message}`), { status: 413 }) };
  const status: number = err?.status ?? 0;
  if (status === 503 || status === 500 || status === 502 || status === 504) return { step: 'next-model', busy: true };
  if (status === 429) {
    const q = provider === 'gemini' ? classifyGemini429({ status, message: err.message, details: err.details ?? [] }) : null;
    if (q === 'zero') return { step: 'next-model', notFound: true };
    if (q?.scope === 'model') return q.period === 'day' ? { step: 'next-model', deadModel: true } : { step: 'next-model', busy: true };
    if (q?.scope === 'project' && q.period === 'day') return { step: 'next-key', deadProvider: true };
    // Gemini minute/project limits rotate keys; any other provider's 429 is an
    // unpublished usage window — park this key:model for one window and move on.
    return provider === 'gemini' ? { step: 'next-key' } : { step: 'next-model', rest: true };
  }
  if (status === 404) return { step: 'next-model', notFound: true };
  if (status === 402) return { step: 'next-model', reprobe: true };
  if (status === 400 && provider === 'gemini' && isThinkingRejected({ status, message: err.message, details: [] })) return { step: 'retry-no-thinking' };
  if (status === 400 && isModalityRejected(err.message ?? '')) return { step: 'next-model', reprobe: true };
  if (status === 401 || status === 403) return { step: 'next-key' };
  if (status === 0 && kind === 'other') return { step: 'next-provider' };   // proxy transport
  return { throw: err };
}

function announce(session: GatewaySession | undefined, key: string, text: string, kind: 'info' | 'error' = 'info'): void {
  if (session) { if (session.announced.has(key)) return; session.announced.add(key); }
  toast[kind](text, { duration: kind === 'info' ? 4000 : 10000 });
}

async function callWithFallback(
  job: AIJob, prompt: string, images: string[], responseFormat: 'json' | 'text',
  session: GatewaySession | undefined, signal: AbortSignal | undefined, pool: PoolEntry[],
): Promise<string> {
  const health = getHealth();
  const timeoutMs = JOB_TIMEOUT_MS[job];
  const tried: string[] = [];
  let networkErrors = 0, calls = 0;

  const walk = async (chain: PoolEntry[], allowSecondPass: boolean): Promise<string> => {
    const busyOnly: PoolEntry[] = [];
    const skipped = new Set<ProviderId>();

    for (const entry of chain) {
      if (signal?.aborted) throw Object.assign(new Error('Extraction cancelled'), { name: 'AbortError' });
      if (skipped.has(entry.provider)) continue;
      const provider = toProvider(entry);
      const label = `${PROVIDER_LABELS[entry.provider] ?? entry.provider} ${entry.model.label || entry.model.id}`;
      if (!tried.includes(entry.model.id)) tried.push(entry.model.id);
      let thinkingOff = !noThinking.has(entry.model.id), lastBusy = false;

      keys: for (let i = 0; i < entry.keys.length; i++) {
        const key = entry.keys[i];
        try {
          calls++;
          health.recordSpend(keyHash(key), entry.model.id);
          const res = await callWithKey(provider, key, prompt, images, responseFormat, { timeoutMs, thinkingOff });
          if (res.finish === 'STOP' || res.finish === 'OTHER') {
            health.recordCall(entry.model.id, 'ok');
            if (session) session.lastGood = { provider: entry.provider, model: entry.model.id };
            lastUsed = label;
            return res.text;
          }
          health.recordCall(entry.model.id, 'other');
          if (res.finish === 'SAFETY') { skipped.add(entry.provider); break keys; }
          break keys;                                   // MAX_TOKENS → next model
        } catch (err: any) {
          if (err?.name === 'AbortError' && signal?.aborted) throw err;
          // Live 2026-09-16: gemini-3.5-flash-lite answers thinkingBudget:0 with a
          // bare "Request contains an invalid argument" — no word "thinking" —
          // so any Gemini 400 gets one retry with thinking on before it is judged.
          // Not for audio: a 400 there is the recording (size, format), and noThinking would stick for later estimate reads.
          if (err?.status === 400 && entry.provider === 'gemini' && thinkingOff && job !== 'audio') {
            console.info(`[ai-fallback] ${entry.provider}/${entry.model.id} key#${i + 1} → 400: retry-no-thinking`);
            noThinking.add(entry.model.id); thinkingOff = false; i--; continue;
          }
          const d = stepFor(err, entry.provider);
          if ('throw' in d) throw d.throw;
          health.recordCall(entry.model.id, d.busy ? 'busy' : 'other');
          if (isNetworkError(err)) networkErrors++;
          if (d.deadModel) { health.markDeadToday(keyHash(key), entry.model.id); announce(session, `dead:${entry.model.id}`, `${label} has hit today's free limit (resets ${health.deadUntilLabel()}) — trying the next model.`); }
          if (d.deadProvider) health.markDeadToday(keyHash(key), '*');
          if (d.rest) health.rest(keyHash(key), entry.model.id, OLLAMA_REST_MS);
          if (d.notFound) health.markNotFound(entry.model.id);
          if (d.reprobe) console.warn(`[ai-fallback] ${entry.model.id} rejected the request (${err.status}) — admin should re-probe.`);
          lastBusy = !!d.busy;
          if (d.busy) busyOnly.push(entry);
          console.info(`[ai-fallback] ${entry.provider}/${entry.model.id} key#${i + 1} → ${err.status ?? err.name}: ${d.step} — ${String(err?.message ?? '').slice(0, 160)}`);

          // Same key once more with thinking left on; a second 400 is not a thinking problem → next model.
          if (d.step === 'retry-no-thinking' && thinkingOff) { noThinking.add(entry.model.id); thinkingOff = false; i--; continue; }
          if (d.step === 'next-key') {
            if (i + 1 < entry.keys.length) continue;
            const kind = classifyGatewayError(err);
            if (kind === 'auth') announce(session, `auth:${entry.provider}`, `${PROVIDER_LABELS[entry.provider]} key is invalid — check Profile → AI & Documents Intelligence.`, 'error');
            skipped.add(entry.provider); break keys;
          }
          if (d.step === 'next-provider') {
            const msg = gatewayErrorMessage(classifyGatewayError(err), PROVIDER_LABELS[entry.provider] ?? entry.provider);
            if (msg) announce(session, `provider:${entry.provider}`, msg, 'error');
            skipped.add(entry.provider); break keys;
          }
          break keys;                                   // next-model
        }
      }
      const next = chain[chain.indexOf(entry) + 1];
      if (lastBusy && next && !skipped.has(next.provider)) announce(session, `hop:${entry.model.id}`, `${label} busy — trying ${next.model.label || next.model.id}.`);
    }

    if (allowSecondPass && busyOnly.length > 0) {
      await new Promise(r => setTimeout(r, 5_000));
      return walk(busyOnly, false);
    }
    throw new AllProvidersBusyError(job, tried);
  };

  const pagesNeeded = job === 'heavy' ? session?.pagesTotal ?? 1 : 1;
  const limitOf = limitOfFor(useAIConfigStore.getState().config);
  let chain = rankModels(job, images, pool, { health, avoid: session?.avoid, pagesNeeded, limitOf });
  // Before lastGood: once the picked provider fails mid-document, lastGood rotates past it.
  // A model the ranker dropped (can't do this job, dead today) stays dropped — the pick is skipped, not forced.
  chain = orderChain(chain, session);
  // "Spent out" (truly at zero) is a stronger claim than "can't cover this
  // document" — a fresh 20/day key with 5 pages left is not spent, so the
  // day-limit / Flash-nudge toasts must not fire on it. The ranker still uses
  // pagesNeeded to decide eligibility; only the messaging predicate differs.
  const spentOut = (e: PoolEntry, k: string) =>
    health.remaining(keyHash(k), e.model.id, limitOf(e.provider, e.model.id)) === 0;

  if (chain.length === 0 && pool.some(e => e.keys.some(k =>
      health.isDeadToday(keyHash(k), e.model.id) || spentOut(e, k)))) {
    // Nothing left to walk today — say so instead of "busy, try again in a minute".
    toast.error(`Today's free limit is used up on every model (resets ${health.deadUntilLabel()}). Add a backup key in Profile → AI & Documents Intelligence.`, { duration: 10000 });
    throw new AllProvidersBusyError(job, []);
  }
  // Heavy fell off the Flash tier because no Flash key can cover this document.
  // Tell the surveyor once a day — unless Ollama is there, which handles it fine.
  if (job === 'heavy' && chain[0] && tierOf(chain[0].provider, chain[0].model.id) !== 'flash'
      && pool.some(e => tierOf(e.provider, e.model.id) === 'flash' && limitOf(e.provider, e.model.id) > 0
          && e.keys.some(k => spentOut(e, k)))
      && !pool.some(e => e.provider === 'ollama')) {
    try {
      const k = 'surveyos.ai.nudge.flash';
      if (Date.now() - Number(localStorage.getItem(k) ?? 0) > 86_400_000) {
        toast.info("Today's Flash quota is used up — reading with Flash-Lite", { duration: 8000 });
        localStorage.setItem(k, String(Date.now()));
      }
    } catch { /* no nudge memory */ }
  }

  try {
    return await walk(chain, true);
  } catch (err) {
    if (err instanceof AllProvidersBusyError) {
      if (calls > 0 && networkErrors === calls) throw new OfflineError();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new OfflineError();
      // Audio is Gemini-only: an Ollama key would not help, so no nudge for it.
      const onlyGemini = job !== 'audio' && pool.every(e => e.provider === 'gemini');
      const nudgeKey = 'surveyos.ai.nudge.ollama';
      let nudge = '';
      try {
        const last = Number(localStorage.getItem(nudgeKey) ?? 0);
        if (onlyGemini && Date.now() - last > 86_400_000) { nudge = ' — or add a free Ollama backup key in Profile → AI & Documents Intelligence'; localStorage.setItem(nudgeKey, String(Date.now())); }
      } catch { /* no nudge memory */ }
      toast.error(`All AI models are busy. Try again in a minute${nudge}.`, { duration: 10000 });
    }
    throw err;
  }
}

/**
 * Main entry point. Ranks every reachable model for the job and walks the
 * chain: hop models before keys, never retry a 503 in place.
 */
export async function callAIGateway(
  prompt: string, images: string[] = [], responseFormat: 'json' | 'text' = 'json',
  job: AIJob = 'light', session?: GatewaySession, signal?: AbortSignal,
): Promise<string> {
  // Admin test override: one explicit provider/model/key, no ranking, no fallback.
  if (_testOverride) {
    const p = buildOverrideProvider(_testOverride);
    const res = await callWithKey(p, p.keys[0], prompt, images, responseFormat, { timeoutMs: JOB_TIMEOUT_MS[job], thinkingOff: true });
    lastUsed = `${PROVIDER_LABELS[p.name] ?? p.name} ${p.model}`;
    return res.text;
  }
  const profile = getProfileFromStorage();
  let pool = buildPool(profile);
  if (pool.length === 0) {
    // Nothing configured — Firestore master config (admin-provided keys), as before.
    const master = await getAIProvider();
    pool = [{ provider: master.name as ProviderId, proxied: PROXIED.has(master.name as ProviderId), keys: master.keys,
      model: { id: master.model, label: master.model, note: '', ctxWindow: null, vision: true, imageCap: master.maxImages ?? null } }];
  }
  // A caller with no session (rephrase, bill match, insured report, bank statement) still honours the surveyor's provider/model pick.
  return callWithFallback(job, prompt, images, responseFormat, session ?? newSession(`adhoc-${job}-${Date.now()}`), signal, pool);
}


/**
 * Fetches available Gemini models live from the API using the first configured key.
 * Filters to only models that support generateContent (i.e. can do extraction).
 * Returns null if the fetch fails — caller should fall back to PROVIDER_MODELS.gemini.
 */
export async function fetchAvailableGeminiModels(apiKey: string): Promise<ModelOption[] | null> {
  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',
      { headers: geminiAuthHeaders(apiKey) }
    );
    if (!res.ok) return null;

    const data = await res.json();
    const raw: Array<{ name: string; displayName: string; supportedGenerationMethods?: string[] }> =
      data.models ?? [];

    const vision = raw.filter(m => {
      const n = m.name;
      return (
        m.supportedGenerationMethods?.includes('generateContent') &&
        // Only text/vision multimodal Gemini models — skip everything else
        n.startsWith('models/gemini-') &&
        !n.includes('embedding') &&
        !n.includes('aqa') &&
        !n.includes('-tts') &&       // text-to-speech
        !n.includes('-image') &&     // image generation (Nano Banana variants)
        !n.includes('-live') &&      // live/streaming audio
        !n.includes('robotics') &&   // embodied reasoning
        !n.includes('computer-use') &&
        !n.includes('deep-research') &&
        !n.includes('-exp')          // experimental / unstable
      );
    });

    if (vision.length === 0) return null;

    return vision.map(m => {
      const id = m.name.replace('models/', '');
      // Match against static list to get the human note; fallback to display name
      const staticMatch = PROVIDER_MODELS.gemini.find(s => s.id === id);
      return {
        id,
        label: m.displayName ?? id,
        note: staticMatch?.note ?? 'Available on your account',
      };
    });
  } catch {
    return null;
  }
}

/** Like fetchAvailableGeminiModels but returns full ModelEntry rows (ctx, vision, capacity). */
export async function fetchGeminiModelEntries(apiKey: string): Promise<ModelEntry[] | null> {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', { headers: geminiAuthHeaders(apiKey) });
    if (!res.ok) return null;
    const data = await res.json();
    const raw: Array<{ name: string; displayName?: string; inputTokenLimit?: number; supportedGenerationMethods?: string[] }> = data.models ?? [];
    const imageCap = PROVIDER_IMAGE_CAPS.gemini;
    const rows = raw
      .filter(m => {
        const n = m.name;
        return m.supportedGenerationMethods?.includes('generateContent') &&
          n.startsWith('models/gemini-') &&
          !/embedding|aqa|-tts|-image|-live|robotics|computer-use|deep-research|-exp/.test(n);
      })
      .map(m => {
        const id = m.name.replace('models/', '');
        const ctxWindow = m.inputTokenLimit ?? null;
        // Vision is left false here — the probe measures it. Assuming every
        // gemini-* model is multimodal is the same class of guess that
        // computeEstimateCapacity used to make.
        return { id, label: m.displayName ?? id, note: '', ctxWindow, vision: false, imageCap };
      });
    return rows.length > 0 ? rows : null;
  } catch {
    return null;
  }
}

export interface ModelTestResult { ok: boolean; ms: number; data: unknown | null; error?: string; }

/** Runs a sample document through the extraction pipeline forced to one provider+model+key. */
export async function runModelTest(
  override: AITestOverride,
  docKey: string,
  file: File,
  onProgress: (msg: string) => void,
): Promise<ModelTestResult> {
  const started = Date.now();
  if (override.method === 'parser') {   // bench: the row parser alone, no model call, no override set
    try {
      const { fileToTokens } = await import('./processor');
      const { safeParse } = await import('./parser-first');
      const parsed = safeParse(await fileToTokens(file));
      return parsed.ok ? { ok: true, ms: Date.now() - started, data: parsed.data } : { ok: false, ms: Date.now() - started, data: null, error: `parser declined: ${parsed.reason}` };
    } catch (e: unknown) {
      return { ok: false, ms: Date.now() - started, data: null, error: e instanceof Error ? e.message : 'unknown error' };
    }
  }
  setAITestOverride(override);
  try {
    // Lazy import avoids a circular dependency (processor imports callAIGateway from here).
    const { extractDocument } = await import('./processor');
    const { data } = await extractDocument(docKey, file, onProgress);
    return { ok: true, ms: Date.now() - started, data };
  } catch (e: unknown) {
    return { ok: false, ms: Date.now() - started, data: null, error: e instanceof Error ? e.message : 'unknown error' };
  } finally {
    setAITestOverride(null);
  }
}
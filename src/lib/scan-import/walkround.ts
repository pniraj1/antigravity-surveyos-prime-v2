/**
 * Voice walk-round: the prompt Gemini gets with the surveyor's recording, and the tolerant
 * parser that checks every answer against Prime's allow-list. Pure; no network.
 * AI never makes the assessment: anything that fails a check goes to `unmapped`, never written.
 */
import { NOTES_ALLOW_LIST, planNotes, type NotesPlan } from './notes';
import type { ClaimData } from '@/types';

/** Same 19 strings, same order, as the datalist in SpotTab.tsx (a test keeps them equal; Scan's drift test reads SpotTab). */
export const SPOT_COMPONENTS: readonly string[] = [
  'FRONT END STRUCTURE / DRIVERS CABIN', 'INSTRUMENTS', 'COOLING SYSTEM', 'ENGINE & TRANSMISSION', 'CHASSIS ASSY',
  'LOAD BODY', 'STEERING SYSTEM', 'FRONT SUSPENSION', 'REAR SUSPENSION', 'WHEEL DISCS & TYRES', 'FRONT AXLE ASSY',
  'REAR AXLE ASSY', 'BRAKING SYSTEM', 'ELECTRICAL SYSTEM', 'FUEL SYSTEM', 'EXHAUST SYSTEM', 'BODY PANELS',
  'WINDSHIELD & GLASS', 'INTERIOR',
];

// ponytail: copies of ValuationTab's PART_PRESETS / CONDITION_OPTIONS (not exported there); the prompt only suggests them.
export const VALUATION_PARTS: readonly string[] = [
  'Bodyshell', 'Headlamps', 'Fuel Tank', 'Axles', 'Bumpers', 'Hydraulic Jack',
  'Cowl / Dashboard Assy', 'Cabin Steel Structure', 'Trailer Steel Load Body', 'Cooling System',
];
export const VALUATION_CONDITIONS: readonly string[] = ['Good', 'Satisfactory', 'Average / Serviceable', 'Damaged', 'N/A'];

export interface SpokenField { path: string; value: string | { status: string; detail: string }; evidence: string; at: string }
export interface SpokenDamage { component: string; candidates: string[]; damage: string; evidence: string; at: string }
export interface SpokenPart { component: string; condition: string; evidence: string; at: string }
export interface Unplaced { text: string; at: string }
export interface Walkround { transcript: string; fields: SpokenField[]; damageRows: SpokenDamage[]; partRows: SpokenPart[]; unmapped: Unplaced[] }

/**
 * Prompt-engineering techniques used (owner's dair-ai guide): role (surveyor's spoken walk-round),
 * explicit constraints + allowed values (allow-list, 19 components, conditions), grounding (evidence = exact words, at = mm:ss),
 * escape hatch (unmapped, empty component + candidates), fixed output schema (JSON shape below).
 */
export function buildWalkroundPrompt(): string {
  const fieldLines = Object.entries(NOTES_ALLOW_LIST)
    .map(([path, f]) => {
      const how = f.kind === 'doc' ? ' - value is {"status":"YES|NO|N.A.","detail":"..."}'
        : f.values ? ` - one of: ${f.values.join(', ')}`
        : f.kind === 'number' ? ' - digits only'
        : f.kind === 'boolean' ? ' - yes or no'
        : /(Datetime|dateAndTime)$/.test(path) ? ' - format YYYY-MM-DDTHH:mm'
        : /Date$/.test(path) ? ' - format YYYY-MM-DD' : '';
      return `- ${path} (${f.label})${how}`;
    })
    .join('\n');
  return `You are listening to a motor insurance surveyor's spoken walk-round of a vehicle. They mix English, Hindi and Marathi, and may speak numbers as words.

Extract ONLY what the surveyor actually said. Never guess, never infer, never add advice. You do not make the assessment; you only note what was said.

Allowed fields (use these paths only):
${fieldLines}

Damage components (the "component" of a damage row must be exactly one of these):
${SPOT_COMPONENTS.map((c) => `- ${c}`).join('\n')}

Valuation parts (for "partRows" only, by name) with a condition of one of: ${VALUATION_CONDITIONS.join(', ')}:
${VALUATION_PARTS.map((c) => `- ${c}`).join('\n')}

Return JSON exactly in this shape and nothing else:
{"transcript":"<plain text of everything said>","fields":[{"path":"<allowed path>","value":"<value>","evidence":"<the exact words heard>","at":"<mm:ss>"}],"damageRows":[{"component":"<one of the damage components, or empty string>","candidates":["<up to 2 damage components when unsure>"],"damage":"<damage and job, e.g. cracked - replace>","evidence":"<exact words heard>","at":"<mm:ss>"}],"partRows":[{"component":"<valuation part>","condition":"<condition>","evidence":"<exact words heard>","at":"<mm:ss>"}],"unmapped":[{"text":"<words you could not place>","at":"<mm:ss>"}]}

Rules:
- Use only the allowed paths. Leave a field out if it was not said.
- Fields with a fixed list: use one of the listed values exactly.
- Numbers spoken as words become digits (e.g. "forty five thousand three twenty" -> "45320").
- Document fields take {"status":"YES|NO|N.A.","detail":"..."} as the value.
- If you are not sure which damage component a damage belongs to, set "component" to "" and put up to 2 likely components in "candidates".
- "partRows" only for the valuation parts above.
- Amounts are allowed only in the feeBill.* fields. Never output other amounts or prices.
- Never output names or phone numbers of any person (insured, driver, third party, police) in fields, damageRows, partRows or unmapped; put such phrases in "unmapped" without the name or number. The "transcript" is the exact record of what was said and stays verbatim.
- "at" is the time in the recording where it was said, as mm:ss.
- Anything said that fits nowhere above goes in "unmapped".`;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const arr = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [];
const canon = (c: unknown): string | undefined => SPOT_COMPONENTS.find((k) => k.toLowerCase() === str(c).toLowerCase());

/** Throws only when `raw` is not JSON at all. Every other problem is repaired or moved to `unmapped`. */
export function parseWalkround(raw: string): Walkround {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const j: unknown = JSON.parse(text); // throws on prose; the caller shows "couldn't read"
  const root = (j && typeof j === 'object' ? j : {}) as Record<string, unknown>;
  const fields: SpokenField[] = [];
  const unmapped: Unplaced[] = arr(root.unmapped).map((u) => ({ text: str(u.text), at: str(u.at) })).filter((u) => u.text);

  for (const f of arr(root.fields)) {
    const path = str(f.path);
    const v = f.value;
    const value = v && typeof v === 'object'
      ? { status: str((v as Record<string, unknown>).status), detail: str((v as Record<string, unknown>).detail) }
      : str(v);
    const evidence = str(f.evidence);
    const at = str(f.at);
    const spec = Object.hasOwn(NOTES_ALLOW_LIST, path) ? NOTES_ALLOW_LIST[path] : undefined;
    const isDoc = spec?.kind === 'doc';
    if (spec && isDoc && typeof value === 'string') fields.push({ path, value: { status: '', detail: value }, evidence, at });
    else if (spec && isDoc === (typeof value === 'object')) fields.push({ path, value, evidence, at });
    else unmapped.push({ text: evidence || (typeof value === 'string' ? value : JSON.stringify(value)), at });
  }

  const damageRows: SpokenDamage[] = [];
  for (const d of arr(root.damageRows)) {
    const damage = str(d.damage);
    if (!damage) {
      const text = str(d.evidence);
      if (text) unmapped.push({ text, at: str(d.at) });
      continue;
    }
    const given = str(d.component);
    const hit = canon(given);
    const cands = (Array.isArray(d.candidates) ? d.candidates : []).map(canon).filter((c): c is string => !!c);
    // an unknown spoken component is not in the list, so it is only worth keeping if it maps to a list entry
    const candidates = hit ? [] : [...new Set(cands)].slice(0, 2);
    damageRows.push({ component: hit ?? '', candidates, damage, evidence: str(d.evidence), at: str(d.at) });
  }

  const partRows = arr(root.partRows)
    .map((p) => ({ component: str(p.component), condition: str(p.condition), evidence: str(p.evidence), at: str(p.at) }))
    .filter((p) => p.component && p.condition);

  return { transcript: str(root.transcript), fields, damageRows, partRows, unmapped };
}

/** The `notes` shape planNotes reads, plus the words heard per path (and per sub-key for document fields). */
export function walkroundAsNotes(w: Walkround): { notes: Record<string, unknown>; evidence: Record<string, { evidence: string; at: string }> } {
  const bucket = { spot: {} as Record<string, unknown>, valuation: {} as Record<string, unknown>, feeBill: {} as Record<string, unknown> };
  const evidence: Record<string, { evidence: string; at: string }> = {};
  for (const f of w.fields) {
    bucket[NOTES_ALLOW_LIST[f.path].section][f.path] = f.value;
    const e = { evidence: f.evidence, at: f.at };
    evidence[f.path] = e;
    if (typeof f.value === 'object') { evidence[`${f.path}.status`] = e; evidence[`${f.path}.detail`] = e; }
  }
  return { notes: { ...bucket, valuationPartRows: w.partRows.map((p) => ({ component: p.component, condition: p.condition })) }, evidence };
}

export interface DamagePlan {
  add: SpokenDamage[]; // component has no row yet
  merge: Array<{ rowId: string; current: string; spoken: SpokenDamage }>; // component already has a row
  pick: SpokenDamage[]; // component === ''
}
export type MergeChoice = 'merge' | 'new' | 'skip';
type DamageRow = ClaimData['spotDamageRows'][number];

const norm = (s: string): string => s.trim().toLowerCase();
const firstRow = (rows: readonly DamageRow[], component: string): DamageRow | undefined =>
  rows.find((r) => norm(r.component) === norm(component));

/** Sorts spoken damage by what the claim already has. An exact repeat (existing or earlier spoken) is dropped. */
export function planSpokenDamage(claim: ClaimData, rows: SpokenDamage[]): DamagePlan {
  const existing = claim.spotDamageRows ?? [];
  const seen = new Set(existing.map((r) => `${norm(r.component)}|${norm(r.damage)}`));
  const plan: DamagePlan = { add: [], merge: [], pick: [] };
  for (const spoken of rows) {
    if (!spoken.component) { plan.pick.push(spoken); continue; }
    const key = `${norm(spoken.component)}|${norm(spoken.damage)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const row = firstRow(existing, spoken.component);
    if (row) plan.merge.push({ rowId: row.id, current: row.damage, spoken });
    else plan.add.push(spoken);
  }
  return plan;
}

/**
 * Applies the surveyor's choices. Never mutates `claim`; returns `{}` when nothing changes.
 * `choices.merge` is keyed by the index in `plan.merge` (default 'merge'). No spoken text is added to a row that already
 * contains it; added or picked rows join the row of their component (even one created earlier in this call).
 */
export function applySpokenDamage(
  claim: ClaimData,
  plan: DamagePlan,
  choices: { merge?: Record<number, MergeChoice>; pick?: Record<number, string> },
  makeId: (i: number) => string = () => crypto.randomUUID(),
): Pick<ClaimData, 'spotDamageRows'> | Record<string, never> {
  let out: DamageRow[] = [...(claim.spotDamageRows ?? [])];
  let created = 0;
  let changed = false;
  const key = (component: string, text: string) => `${norm(component)}|${norm(text)}`;
  const seen = new Set(out.flatMap((r) => r.damage.split(';').map((p) => key(r.component, p))));
  const addRow = (component: string, damage: string) => {
    out = [...out, { id: makeId(created++), component, damage }];
    seen.add(key(component, damage));
    changed = true;
  };
  const join = (row: DamageRow, damage: string) => {
    if (seen.has(key(row.component, damage))) return;
    out = out.map((r) => (r.id === row.id ? { ...r, damage: r.damage.trim() ? `${r.damage}; ${damage}` : damage } : r));
    seen.add(key(row.component, damage));
    changed = true;
  };
  const joinOrAdd = (component: string, damage: string) => {
    const row = firstRow(out, component);
    if (row) join(row, damage);
    else addRow(component, damage);
  };

  plan.merge.forEach((m, i) => {
    const choice = choices.merge?.[i] ?? 'merge';
    const damage = m.spoken.damage.trim();
    if (!damage || choice === 'skip') return;
    const row = out.find((r) => r.id === m.rowId);
    if (choice === 'new' || !row) addRow(m.spoken.component, damage);
    else join(row, damage);
  });
  for (const a of plan.add) if (a.damage.trim()) joinOrAdd(a.component, a.damage.trim());
  plan.pick.forEach((spoken, i) => {
    const component = choices.pick?.[i]?.trim();
    if (component && spoken.damage.trim()) joinOrAdd(component, spoken.damage.trim());
  });
  return changed ? { spotDamageRows: out } : {};
}

/** Adds one walk-round's words to the notes text under a dated heading. */
export function appendTranscript(existing: string | undefined, n: number, date: string, transcript: string): string {
  const block = `Walk-round ${n} · ${date}\n${transcript}`;
  return existing?.trim() ? `${existing}\n\n${block}` : block;
}

export interface RecordingPlan { notes: NotesPlan; damage: DamagePlan; evidence: Record<string, { evidence: string; at: string }>; unmapped: Unplaced[] }

/** One recording's review. Pass the claim after the typed notes were applied, so typed values win (a spoken clash is a differ). */
export function planRecording(claim: ClaimData, w: Walkround): RecordingPlan {
  const { notes, evidence } = walkroundAsNotes(w);
  return { notes: planNotes(claim, notes, claim.scanImport?.decided), damage: planSpokenDamage(claim, w.damageRows), evidence, unmapped: w.unmapped };
}

/** Gemini's `at` is unchecked text: "m:ss", "mm:ss" or "h:mm:ss" → seconds; anything else → null (no ▶). */
export function secondsAt(at: string): number | null {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(at.trim());
  if (!m || Number(m[3]) > 59 || (m[1] !== undefined && Number(m[2]) > 59)) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

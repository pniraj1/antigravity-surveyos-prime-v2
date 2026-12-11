import type { ReportSection } from '@/types/non-motor';
import type { Doubt, Fact, Suggestion } from './types';

const lines = (text: string): string[] => (text ?? '').split(/\r?\n/);

/** Drop bold, backticks and a leading markdown bullet. */
const clean = (line: string): string =>
  line.replace(/\*\*/g, '').replace(/`/g, '').replace(/^\s*[*\-•]\s+/, '').trim();

export function parseFacts(text: string): Fact[] {
  const facts: Fact[] = [];
  for (const raw of lines(text)) {
    const parts = clean(raw).split('|').map((p) => p.trim());
    if (parts.length < 2 || !/^F\d+$/.test(parts[0])) continue;
    facts.push({
      id: parts[0],
      what: parts[1] ?? '',
      value: parts[2] ?? '',
      source: parts.slice(3).join(' | '),
    });
  }
  return facts;
}

const PART_RE = /^\W*PART\s+([A-D])\b/i;

/** Lines of one "PART x" block; whole text if there are no PART headings. */
function partLines(text: string, letter: string): string[] {
  const all = lines(text);
  if (!all.some((l) => PART_RE.test(clean(l)))) return all;
  const out: string[] = [];
  let inside = false;
  for (const l of all) {
    const m = PART_RE.exec(clean(l));
    if (m) inside = m[1].toUpperCase() === letter;
    else if (inside) out.push(l);
  }
  return out;
}

interface Item {
  n: number;
  text: string;
}

/** Numbered list items; indented/bulleted lines continue the previous item. */
function numberedItems(block: string[], joinPlainLines = false): Item[] {
  const items: Item[] = [];
  for (const raw of block) {
    const stripped = raw.replace(/\*\*/g, '').replace(/`/g, '');
    const m = /^\s*(?:[*\-•]\s+)?(\d+)[.)]\s+(.*)$/.exec(stripped);
    if (m) {
      items.push({ n: Number(m[1]), text: m[2].trim() });
      continue;
    }
    const t = clean(raw);
    const isContinuation =
      joinPlainLines || /^\s+\S/.test(raw) || /^\s*[*\-•]\s+/.test(raw);
    if (items.length && t && isContinuation && (joinPlainLines || !t.endsWith(':'))) {
      const last = items[items.length - 1];
      items[items.length - 1] = { ...last, text: `${last.text} ${t}` };
    }
  }
  return items;
}

export function parseDoubts(text: string): Doubt[] {
  return numberedItems(partLines(text, 'B'), true).map(({ n, text: t }) => ({
    n,
    text: t,
    factIds: Array.from(new Set(t.match(/\bF\d+\b/g) ?? [])),
    done: false,
    note: '',
  }));
}

export function parseQuestions(text: string): string[] {
  return numberedItems(partLines(text, 'C')).map((i) => i.text);
}

const ORIGINS = ['Domestic', 'Import'] as const;
const LOSSES = ['Damage', 'Shortage', 'Non-delivery'] as const;
const OUTCOMES = ['Settled', 'Withdrawn'] as const;

const pick = <T extends string>(options: readonly T[], v: string): T | undefined =>
  options.find((o) => o.toLowerCase() === v.trim().toLowerCase());

export function parseSuggestion(text: string): Suggestion | null {
  const found: Record<string, string> = {};
  for (const raw of lines(text)) {
    const m = /^(ORIGIN|LOSS|OUTCOME|EVIDENCE)\s*:\s*(.*)$/i.exec(clean(raw));
    if (m) found[m[1].toUpperCase()] = m[2].trim();
  }
  if (Object.keys(found).length === 0) return null;
  return {
    origin: pick(ORIGINS, found.ORIGIN ?? ''),
    loss: pick(LOSSES, found.LOSS ?? ''),
    outcome: pick(OUTCOMES, found.OUTCOME ?? ''),
    evidence: found.EVIDENCE ?? '',
  };
}

export function parseSectionBlocks(
  text: string,
  sections: Pick<ReportSection, 'key' | 'title'>[],
  allSections: Pick<ReportSection, 'key' | 'title'>[] = sections,
): Record<string, string> {
  const byName = new Map<string, string>();
  for (const s of sections) {
    byName.set(s.key.toLowerCase(), s.key);
    byName.set(s.title.toLowerCase(), s.key);
  }
  // Any section's name (locked ones too) on a line of its own ends the block.
  const anyName = new Set(allSections.flatMap((s) => [s.key.toLowerCase(), s.title.toLowerCase()]));
  const endsBlock = (raw: string): boolean =>
    /^\s{0,3}#{1,6}\s/.test(raw) ||
    /^\s*\*\*[^*]+\*\*\s*:?\s*$/.test(raw) ||
    anyName.has(clean(raw).replace(/:\s*$/, '').trim().toLowerCase());
  const result: Record<string, string> = {};
  let current: string | null = null;
  let body: string[] = [];
  const flush = (): void => {
    if (current) result[current] = body.join('\n').trim();
  };
  for (const raw of lines(text)) {
    const h = /^=+\s*(.+?)\s*=+$/.exec(clean(raw));
    if (h) {
      flush();
      current = byName.get(h[1].toLowerCase()) ?? null;
      body = [];
    } else if (endsBlock(raw)) {
      flush();
      current = null;
      body = [];
    } else if (current) body.push(raw);
  }
  flush();
  return result;
}

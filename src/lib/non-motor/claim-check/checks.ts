import type { NonMotorClaim, SiteNotes } from '@/types/non-motor';
import type { DraftSentence, Fact } from './types';

interface CheckSectionContext {
  sectionKey: string;
  claimedTotal: number | null;
}

const CITATION_GROUP_RE = /\[([^\]]*)\]/g;
const FACT_ID_RE = /F\d+/g;
const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/g;
const WE_OBSERVED_RE = /\bwe\s+(observed|found|saw|noticed|noted|inspected|examined|witnessed)\b/i;
const NUMBER_WORD_RE = /\b(lakhs?|lacs?|crores?|thousand|hundred|million|billion|percent|per\s+cent)\b/gi;
const TRAILING_CITATIONS_RE = /^(?:[ \t]*\[[^\]]*\])*(?=\s|$)/;

function isNonBreakingPeriod(text: string, index: number): boolean {
  if (text[index] !== '.') return false;
  const prev = index > 0 ? text[index - 1] : '';
  const next = index + 1 < text.length ? text[index + 1] : '';
  if (/\d/.test(prev) && /\d/.test(next)) return true;
  return /\bRs$/i.test(text.slice(0, index));
}

function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  let inBracket = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '[') {
      inBracket = true;
      continue;
    }
    if (ch === ']') {
      inBracket = false;
      continue;
    }
    if (inBracket || (ch !== '.' && ch !== '?' && ch !== '!')) continue;
    if (isNonBreakingPeriod(text, i)) continue;

    const match = TRAILING_CITATIONS_RE.exec(text.slice(i + 1));
    if (!match) continue;

    const end = i + 1 + match[0].length;
    const chunk = text.slice(start, end).trim();
    if (chunk) sentences.push(chunk);
    start = end;
    i = end - 1;
  }

  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

function extractCitations(sentence: string): { factIds: string[]; strippedText: string } {
  const seen = new Set<string>();
  const factIds: string[] = [];
  const strippedText = sentence.replace(CITATION_GROUP_RE, (_full, inner: string) => {
    const ids = inner.match(FACT_ID_RE);
    if (ids) {
      for (const id of ids) {
        if (!seen.has(id)) {
          seen.add(id);
          factIds.push(id);
        }
      }
    }
    // only fact-ID tokens vanish; any figure or % inside the brackets stays visible to the checks
    return inner.replace(FACT_ID_RE, '');
  });
  return { factIds, strippedText };
}

function extractNumbers(text: string): string[] {
  const matches = text.match(NUMBER_RE);
  if (!matches) return [];
  return matches.map((raw) => raw.replace(/,/g, '').replace(/\.$/, ''));
}

function buildAllowedNumbers(
  factIds: readonly string[],
  factMap: ReadonlyMap<string, Fact>,
): ReadonlySet<string> {
  const allowed = new Set<string>();
  for (const id of factIds) {
    const fact = factMap.get(id);
    if (!fact) continue;
    for (const num of extractNumbers(fact.value ?? '')) {
      allowed.add(num);
    }
  }
  return allowed;
}

function isAllowedClaimedTotal(numStr: string, ctx: CheckSectionContext): boolean {
  if (ctx.sectionKey !== 'insuredsClaim' || ctx.claimedTotal === null) return false;
  const parsed = Number(numStr);
  return Number.isFinite(parsed) && parsed === ctx.claimedTotal;
}

function numberWords(text: string): string[] {
  const found = (text.match(NUMBER_WORD_RE) ?? []).map((w) => w.toLowerCase().replace(/\s+/g, ' '));
  return [...new Set(found)];
}

function collectFlagReasons(
  strippedText: string,
  allowedNumbers: ReadonlySet<string>,
  factText: string,
  notes: SiteNotes | undefined,
  ctx: CheckSectionContext,
): string[] {
  const reasons: string[] = [];
  if (strippedText.includes('%')) {
    reasons.push('percentage: surveyor to decide');
  }

  const seenInvalid = new Set<string>();
  for (const num of extractNumbers(strippedText)) {
    if (allowedNumbers.has(num) || isAllowedClaimedTotal(num, ctx)) continue;
    if (!seenInvalid.has(num)) {
      seenInvalid.add(num);
      reasons.push(`number ${num} not in cited facts`);
    }
  }

  const allowedWords = new Set(numberWords(factText));
  for (const word of numberWords(strippedText)) {
    if (!allowedWords.has(word)) reasons.push(`figure in words: ${word}`);
  }

  if (WE_OBSERVED_RE.test(strippedText) && !notes?.seen?.trim()) {
    reasons.push('we observed: no Seen note recorded');
  }
  return reasons;
}

function checkSentence(
  text: string,
  factMap: ReadonlyMap<string, Fact>,
  notes: SiteNotes | undefined,
  ctx: CheckSectionContext,
): DraftSentence {
  const { factIds, strippedText } = extractCitations(text);
  if (factIds.length === 0) {
    return { text, factIds: [], status: 'dropped', reason: 'no citation' };
  }

  const missingIds = factIds.filter((id) => !factMap.has(id));
  if (missingIds.length > 0) {
    return {
      text,
      factIds,
      status: 'dropped',
      reason: `unknown fact ${missingIds.join(', ')}`,
    };
  }

  const allowedNumbers = buildAllowedNumbers(factIds, factMap);
  const factText = factIds.map((id) => factMap.get(id)?.value ?? '').join(' ');
  const reasons = collectFlagReasons(strippedText, allowedNumbers, factText, notes, ctx);
  if (reasons.length > 0) {
    return { text, factIds, status: 'flagged', reason: reasons.join('; ') };
  }
  return { text, factIds, status: 'ok' };
}

export function checkSection(
  body: string,
  facts: Fact[],
  notes: SiteNotes | undefined,
  ctx: { sectionKey: string; claimedTotal: number | null },
): DraftSentence[] {
  if (!body || typeof body !== 'string') return [];
  const trimmed = body.trim();
  if (!trimmed || /^NO FACTS\b/i.test(trimmed)) return [];

  const safeFacts = Array.isArray(facts) ? facts : [];
  const factMap = new Map<string, Fact>(safeFacts.map((fact) => [fact.id, fact]));
  const safeCtx: CheckSectionContext = {
    sectionKey: ctx?.sectionKey ?? '',
    claimedTotal: ctx?.claimedTotal ?? null,
  };

  return splitSentences(trimmed).map((sentence) =>
    checkSentence(sentence, factMap, notes, safeCtx),
  );
}

export function claimedTotal(claim: NonMotorClaim): number | null {
  const items = claim?.lineItems;
  if (!Array.isArray(items) || items.length === 0) return null;
  return items.reduce(
    (sum, item) => sum + (item.claimedAmount ?? item.claimedQty * item.claimedRate),
    0,
  );
}

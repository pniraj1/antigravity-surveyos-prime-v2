import type { NonMotorClaim, SiteNotes } from '@/types/non-motor';
import type { DraftSentence, Fact } from './types';

interface CheckSectionContext {
  sectionKey: string;
  claimedTotal: number | null;
}

const CITATION_GROUP_RE = /\[([^\]]*)\]/g;
const FACT_ID_RE = /F\d+/g;
const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/g;
const SEEN_VERBS = 'observed|found|saw|noticed|noted|inspected|examined|witnessed|verified|checked|counted|opened';
// "we (also) observed", impersonal "it was observed", "our inspection revealed", "on inspection"
const WE_OBSERVED_RE = new RegExp(
  `\\bwe\\s+(?:\\w+\\s+){0,2}?(?:${SEEN_VERBS})\\b` +
    '|\\b(?:was|were)\\s+(?:observed|found|noticed|noted)\\b' +
    '|\\bour\\s+inspection\\s+(?:revealed|showed|found)\\b|\\bon\\s+inspection\\b',
  'i',
);
const SENTENCE_END_RE = /[.?!]["'\u201d\u2019)\s]*(?:\[[^\]]*\]\s*)*$/;
// An abbreviation stop right before the last citation ("No. [F7]") is not a sentence end when the text goes on in lower-case, a comma or a digit.
const ABBREV_CITED_RE = /\b(?:nos?|m\/s|ltd|pvt|co|dr|st|mr|mrs|ms|rs|inc|dt|ref|sr)\.[ \t]*(?:\[[^\]]*\][ \t]*)+$/i;
const CONTINUES_RE = /^[a-z,;\d]/;
const NUMBER_WORD_RE = /\b(lakhs?|lacs?|crores?|thousand|hundred|million|billion|percent|per\s+cent)\b/gi;
const CITATION_END_RE = /(?:\[[^\]]*\][ \t]*)+[.?!]?/g;

// A sentence ends at its citation group(s) plus an optional closing . ? ! (abbreviation full stops don't split).
function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  for (const m of text.matchAll(CITATION_END_RE)) {
    const end = (m.index ?? 0) + m[0].length;
    const chunk = text.slice(start, end).trim();
    if (chunk) sentences.push(chunk);
    start = end;
  }
  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  // A piece with no final punctuation continues into the next one: one sentence, judged as a whole.
  const joined: string[] = [];
  let open = '';
  for (const [i, piece] of sentences.entries()) {
    open = open ? `${open}${/^[,;.]/.test(piece) ? '' : ' '}${piece}` : piece;
    const next = sentences[i + 1];
    const abbrevContinues = next !== undefined && ABBREV_CITED_RE.test(open) && CONTINUES_RE.test(next);
    if (SENTENCE_END_RE.test(open) && !abbrevContinues) {
      joined.push(open);
      open = '';
    }
  }
  if (open) joined.push(open);
  return joined;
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

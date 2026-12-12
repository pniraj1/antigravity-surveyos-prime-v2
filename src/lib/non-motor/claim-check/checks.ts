import type { NonMotorClaim, SiteNotes } from '@/types/non-motor';
import type { DraftSentence, Fact } from './types';
import { computeChain } from '../money-chain';

interface CheckSectionContext {
  sectionKey: string;
  claimedTotal: number | null;
}

const CITATION_GROUP_RE = /\[([^\]]*)\]/g;
const FACT_ID_RE = /F\d+/g;
const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/g;
// Whole dates. A draft's is dd/mm/yyyy (or - .); a fact may drop the leading zero or write the month in words.
const DRAFT_DATE_RE = /(?<![\w/.-])(\d{2})([/.-])(\d{2})\2(\d{4})(?![\w/-]|\.\d)/g;
const FACT_DATE_RE = /(?<![\w/.-])(\d{1,2})([/.-])(\d{1,2})\2(\d{4})(?![\w/-]|\.\d)/g;
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const DAY_MONTH_RE = new RegExp(`\\b${DAY}[\\s-]+${MONTH}\\b[.,]?[\\s-]*(\\d{4})\\b`, 'gi');
const MONTH_DAY_RE = new RegExp(`\\b${MONTH}\\b\\.?\\s+${DAY}\\b,?\\s*(\\d{4})\\b`, 'gi');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const SEEN_VERBS = 'observed|found|saw|noticed|noted|inspected|examined|witnessed|verified|checked|counted|opened|seen|see|observe|notice|find';
// "we (also) observed", impersonal "it was observed", "our inspection revealed", "on inspection"
const WE_OBSERVED_RE = new RegExp(
  `\\bwe\\s+(?:\\w+\\s+){0,2}?(?:${SEEN_VERBS})\\b` +
    '|\\b(?:was|were)\\s+(?:observed|found|noticed|noted|seen)\\b' +
    '|\\bour\\s+inspection\\s+(?:revealed|showed|found)\\b|\\b(?:up)?on\\s+inspection\\b',
  'i',
);
const NUMBER_WORD_RE = /\b(lakhs?|lacs?|crores?|thousand|hundred|million|billion)\b/gi;
const PERCENT_RE = /%|\bper[\s-]*cent(?:ages?)?\b/i;
const CURRENCY_BEFORE_RE = /(?:\bRs\.?|\bINR\.?|\u20B9|\bUSD|\bUS\$|\$)\s*$/i;
const COMMA_GROUPED_RE = /^\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)/;
// glued to a word or code (M3363, 2101/00), or named as a number ("Policy No. 2101002126"): an identifier, not money
const IDENTIFIER_BEFORE_RE = /(?:[a-z]|[a-z0-9][/-]|\bno\.?\s*:?\s*|\bnumber\s*:?\s*)$/i;
const IDENTIFIER_AFTER_RE = /^(?:[a-z]|[/-]\d)/i;
// Only a stop AFTER a citation ends a sentence. A stop before one ("M/s. [F3]", "Rs. [F10]/-") may be an abbreviation,
// so the text stays joined and is judged as a whole: a flagged sentence can never leave an "ok" fragment behind.
const CITED_END_RE = /(?:\[[^\]]*\][ \t]*)+[.?!]["'”’)]*(?=$|\s(?!\s*[a-z]))/g;

function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  for (const m of text.matchAll(CITED_END_RE)) {
    const end = (m.index ?? 0) + m[0].length;
    sentences.push(text.slice(start, end).trim());
    start = end;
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

// ".00" is dropped from money only (3+ digits or a currency mark): "11.00 hrs" must not become a count of 11
function toFigure(text: string, start: number, raw: string): string {
  const num = raw.replace(/,/g, '').replace(/\.$/, '');
  const money = /^\d{3}/.test(num) || CURRENCY_BEFORE_RE.test(text.slice(Math.max(0, start - 24), start));
  return money ? num.replace(/\.0+$/, '') : num;
}

function extractNumbers(text: string): string[] {
  return Array.from(text.matchAll(NUMBER_RE), (m) => toFigure(text, m.index ?? 0, m[0]));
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

const dateKey = (d: string, m: number, y: string): string => `${Number(d)}/${m}/${y}`;
const monthNumber = (word: string): number => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;

function factDates(factIds: readonly string[], factMap: ReadonlyMap<string, Fact>): ReadonlySet<string> {
  const dates = new Set<string>();
  for (const id of factIds) {
    const value = factMap.get(id)?.value ?? '';
    for (const [, d, , m, y] of value.matchAll(FACT_DATE_RE)) dates.add(dateKey(d, Number(m), y));
    // a small-letter "may" is the verb, not the month
    for (const [, d, m, y] of value.matchAll(DAY_MONTH_RE)) if (m !== 'may') dates.add(dateKey(d, monthNumber(m), y));
    for (const [, m, d, y] of value.matchAll(MONTH_DAY_RE)) if (m !== 'may') dates.add(dateKey(d, monthNumber(m), y));
  }
  return dates;
}

function isAllowedClaimedTotal(numStr: string, ctx: CheckSectionContext): boolean {
  if (ctx.sectionKey !== 'insuredsClaim' || ctx.claimedTotal === null) return false;
  const parsed = Number(numStr);
  return Number.isFinite(parsed) && parsed === ctx.claimedTotal;
}

function isMoney(text: string, start: number, raw: string): boolean {
  const before = text.slice(Math.max(0, start - 24), start); // the `$` patterns only need the tail
  const after = text.slice(start + raw.length);
  if (CURRENCY_BEFORE_RE.test(before) || /^\s*\/-/.test(after) || COMMA_GROUPED_RE.test(raw)) return true;
  return /^\d{5}/.test(raw.replace(/,/g, '')) && !IDENTIFIER_BEFORE_RE.test(before) && !IDENTIFIER_AFTER_RE.test(after);
}

function numberWords(text: string): string[] {
  const found = (text.match(NUMBER_WORD_RE) ?? []).map((w) => w.toLowerCase().replace(/\s+/g, ' '));
  return [...new Set(found)];
}

// Figures are checked against the citation that follows them, so one sentence's facts can't vouch for another's.
function figureReasons(
  text: string,
  factMap: ReadonlyMap<string, Fact>,
  ctx: CheckSectionContext,
): string[] {
  const reasons = new Set<string>();
  let ids: string[] = [];
  for (const segment of text.split(/((?:\[[^\]]*F\d+[^\]]*\][ \t]*)+)/).reduce<string[]>(
    // split() alternates text and citation group: glue each group to the text before it
    (out, part, i) => (i % 2 ? [...out.slice(0, -1), out[out.length - 1] + part] : [...out, part]),
    [],
  )) {
    const { factIds, strippedText } = extractCitations(segment);
    if (factIds.length > 0) ids = factIds; // trailing words with no citation belong to the one before
    const allowed = buildAllowedNumbers(ids, factMap);
    const dates = factDates(ids, factMap);
    // a date the cited facts hold is settled as a whole; its parts are not judged one by one
    const figures = strippedText.replace(DRAFT_DATE_RE, (token, d: string, _sep, m: string, y: string) =>
      dates.has(dateKey(d, Number(m), y)) ? 'date' : token,
    );
    for (const match of figures.matchAll(NUMBER_RE)) {
      const num = toFigure(figures, match.index ?? 0, match[0]);
      // in the Insured's claim a cited fact cannot vouch for money: only the claimed total may appear
      if (ctx.sectionKey === 'insuredsClaim' && isMoney(figures, match.index ?? 0, match[0])) {
        if (Number(num) !== ctx.claimedTotal) reasons.add(`amount ${num} is not the claimed total`);
      } else if (ctx.sectionKey.startsWith('custom-') && isMoney(figures, match.index ?? 0, match[0])) {
        reasons.add(`amount ${num}: no money in an added section`);
      } else if (!allowed.has(num) && !isAllowedClaimedTotal(num, ctx)) {
        reasons.add(`number ${num} not in cited facts`);
      }
    }
    const allowedWords = new Set(numberWords(ids.map((id) => factMap.get(id)?.value ?? '').join(' ')));
    for (const word of numberWords(strippedText)) {
      if (!allowedWords.has(word)) reasons.add(`figure in words: ${word}`);
    }
  }
  return [...reasons];
}

function collectFlagReasons(
  strippedText: string,
  figures: readonly string[],
  notes: SiteNotes | undefined,
): string[] {
  const reasons: string[] = [];
  if (PERCENT_RE.test(strippedText)) {
    reasons.push('percentage: surveyor to decide');
  }

  reasons.push(...figures);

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

  const reasons = collectFlagReasons(strippedText, figureReasons(text, factMap, ctx), notes);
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
  const items = Array.isArray(claim?.lineItems) ? claim.lineItems : [];
  const totals = claim?.totalOverrides;
  // a typed figure counts even when there are no line items
  if (items.length === 0 && totals?.claimed == null) return null;
  return computeChain(items, [], null, { sumInsured: 0, totals }).claimedLinesTotal;
}

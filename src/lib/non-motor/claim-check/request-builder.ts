import type { NonMotorClaim } from '@/types/non-motor';
import { draftableSections } from './locks';

const MESSAGE_1 = `You are helping a licensed marine cargo surveyor in India prepare a survey report.
Use ONLY the sources in this notebook. Follow the writing-rules source in this notebook.
The finished reports and the writing rules are examples of style from other claims. Take no facts from them.
The surveyor's own site notes (Seen / Told / Done) are in a source. A fact taken from them must say so in the source column, for example "Surveyor's site notes — Seen".
No assessment, excess amount or net figure exists yet. Do not compute one.

Do four things.

PART A — FACT SHEET
List every fact a Marine report needs, one per line, grouped under these headings:
Parties, Policy, Goods, Transit, Dates, Quantities, Amounts, Damage, Carrier, Surveyor's notes.
Each line must look exactly like this:
F<n> | what | value | source
That is: fact ID (F1, F2 …) | what it is | value exactly as printed | source file name and page.
If two sources give different values for the same thing, list both as separate lines.
If a fact a Marine report needs is not in any source, write it under "Not found" at the end.

PART B — DOUBTS
A numbered list (1., 2., 3. …). Each numbered item must start on its own new line (never put two numbered items on one line). List anything that does not agree across sources or does not make sense: dates out of order,
quantities that change between invoice, transit document, delivery and claim, amounts that do not match,
names or numbers spelled differently, a basis of valuation applied the wrong way, freight claimed on top
of a +10% basis. For each: what differs, the fact IDs, and why it matters.
Do not decide anything. Just point at it.

PART C — QUESTIONS
A numbered list (continue the numbers across groups). Each numbered item must start on its own new line (never put two numbered items on one line). Questions the surveyor should ask before finishing,
each tied to fact IDs, grouped under these headings:
To the Insured
To the Carrier
To the Insurer

PART D — REPORT TYPE
Give exactly these four lines, nothing else:
ORIGIN: domestic, import or not clear
LOSS: damage, shortage, non-delivery or not clear
OUTCOME: settled, withdrawn or not clear
EVIDENCE: one line saying what in the documents shows this

Rules: do not calculate any loss, excess or net figure. Do not guess values. Quote numbers exactly as printed.`;

const MESSAGE_2_RULES = `Rules:
- Write the report as the surveyor's final view. Sections must be SHORT and plain: most 1 to 3 sentences. Supposed Cause is ONE line.
- Do NOT put doubts, mismatches or questions inside the sections. They stay in your PART B and PART C answer.
- No rupee or dollar figures anywhere except in Insured's Claim, where the claimed amount is quoted exactly as printed. Calculate nothing. Only money amounts (any currency), percentages and calculated values are banned elsewhere; quantities, counts, weights and dates are fine.
- Write only the sections listed above; add no other section.
- Do not write an Assessment of Loss section.
- After each sentence put the fact IDs it rests on in square brackets, e.g. [F12, F20].
  Write it like this: The outer box was torn [F12]. (IDs first, then the full stop.)
- Use only facts from the fact sheet. If a section has no facts, keep its === key === header and put the line below it, written exactly: NO FACTS — surveyor to write. Then go on; never leave a block out.
- Keep "seen by us", "told to us" and "from a document" apart. Use "we observed" ONLY for things in the surveyor's Seen notes.
- No text outside the blocks.`;

export function buildMessage1(): string {
  return MESSAGE_1;
}

export function buildMessage2(claim: NonMotorClaim): string {
  const sections = draftableSections(claim.sections);
  const titles = sections.map((s) => `${s.key} = ${s.title}`).join('\n');
  const blocks = sections.map((s) => `=== ${s.key} ===`).join('\n');
  return [
    'Now draft the text sections of the report, using the fact sheet and the writing rules. Use this in the SAME chat as your first answer: use the fact IDs (F1, F2 ...) from your previous answer in this chat.',
    '',
    'Answer ONLY in blocks, one block per section, in this order. Each block header is the key between === marks, written exactly as below. The title is only for the surveyor to read.',
    '',
    titles,
    '',
    blocks,
    '',
    MESSAGE_2_RULES,
  ].join('\n');
}

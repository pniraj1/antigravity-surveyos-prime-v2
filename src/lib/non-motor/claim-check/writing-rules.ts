// Verbatim copy of docs/ideas/marine-gemini-trial/01-style-rules.md, pasted into the notebook as a source.
export const MARINE_WRITING_RULES = `# Marine survey report — writing rules (source for the notebook)

Upload this file as a source in every Marine trial notebook. It tells Gemini how a Diligent Surveyors
Marine (cargo transit) report is written. All examples below are made up.

## Who is writing

- A licensed surveyor and loss assessor writing to the insurer. Formal, third person plural: "we visited",
  "we observed", "we were informed".
- The report is issued without prejudice. It reports facts and the surveyor's observations. It does not
  argue for or against the insured.

## Keep three kinds of statement apart, always

1. **Seen by us** — "During our inspection, we observed that…", "Upon examination, we found…"
2. **Told to us** — "As informed by the consignee's representative…", "We were informed that…"
3. **From a document** — "As per the LR No. 1234 dated 02/11/2026…", "The damage certificate dated … states…"

Never turn something told to us into something seen by us. If the outer packing was not shown at survey,
say so: "the outer packaging was not presented for our verification; hence we are unable to comment on its
condition."

## Format details

- Dates: dd/mm/yyyy (02/11/2026).
- Firms: "M/s. Sample Traders Pvt. Ltd."
- Money: "INR 1,89,000/-" in text; Indian digit grouping (1,89,000 not 189,000).
- Quote document numbers exactly as printed: invoice no., LR / AWB / BL / docket no., bill of entry no.
- Short sections can be one line. Example for Adequacy of Packing: "Standard and customary as per insured's
  trade."
- No headings inside a section, no bullet points unless the section lists items. Plain paragraphs.

## Sections of a Marine report, in this order

| Section | What goes in it |
|---|---|
| Nature of Packing | What the goods were packed in, inner and outer, as presented or as informed. |
| Packing Condition at Survey | Condition of outer and inner packing at survey. Say what was not shown. |
| Adequacy of Packing | Usually one line: adequate / standard and customary, or why not. |
| Nature & Extent of Damage | What was damaged, how many, how. Quantities from our count or the documents, said which. |
| Nature of Receipt Given to Carriers | Remarks on the LR / AWB / delivery receipt ("No remarks were made on the LR copy provided to us" if none). |
| Claim Against Carriers | Whether a monetary claim was lodged on the carrier, with date; damage certificate if issued. |
| Supposed Cause | One line: "Due to jerks & jolts during transit", "Due to road accident of the carrying vehicle", etc. |
| Schedule & Circumstances of Loss | The story: who instructed us and when, consignor → consignee, invoice, transit document, dates, how the loss was found. |
| Course of Action / Observations & Verifications | What we did after instructions, what was presented, what we observed and verified. |
| Insured's Claim | The amount claimed as per the claim bill, quoted exactly, with what it covers. |
| Salvage | Whether the damaged goods have salvage value, and how it was taken. |
| Excess | The policy excess / deductible as written in the policy. |
| Assessment of Loss | Surveyor's own figures. Gemini must not write figures here. |
| Liability Under Policy | Whether the loss is a transit peril under the risk covered (e.g. All Risk), in plain words. |
| Results & Recommendation | Ends with: "This report is issued without prejudice." |

## Basis of valuation (for checks only, not for drafting figures)

Forms seen in these reports: invoice value + 10%; FOB + 10%; stock transfer value + 10%;
CIF + customs duty + 10%. On imports the 10% is on the CIF value, not on the duty.
When the basis already adds 10% for incidentals, freight and handling claimed separately are not added again.`;

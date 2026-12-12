# Editable Marine report and editable fee bill — design

Date: 2026-12-12 · Status: draft, waiting for owner approval

## Why
Marine reports differ from claim to claim, and the surveyor must be able to verify and correct the whole page
inside Prime before printing, without keeping a second copy in Word. The printout must not come out skewed.
Separately, values carried to the fee bill cannot be corrected there, and with the invoice series off a blank
"Our Ref" prints a bill with no number.

## Goals
- One report per claim, edited where it sits. Nothing is rebuilt over the surveyor's work.
- The program keeps adding up; a figure the surveyor types wins and stays until they remove it.
- Text in sections can be formatted, including lists and tables.
- Sensible page breaks, and a way to see them before printing.
- Every value carried to the fee bill can be corrected on the fee bill.

## Not in this design
Track changes and comments; floating pictures (photos stay in the photo sheet); Word or Google Docs export;
saving a layout for the next claim; new money step kinds; foreign-currency columns (show the working in a table
inside a section); motor reports; other departments; reading a sample report to learn its format.

## Approaches
1. **Edit the structured page in place (chosen).** One copy. Sections stay blocks, so Claim Check still knows
   where to insert, and sums still run.
2. Freeze a free "final copy" after drafting. Rejected by the owner: two copies, hand edits lost on rebuild.
3. Download as Word. Rejected: edits never come back to Prime.

This replaces rule R5's "locked" labels in `2026-11-22-non-motor-departments-design.md`: locked rows still
cannot be deleted, but their labels can be reworded.

## Parts (build and ship in this order; each works alone)

### A. Fee bill
Non-motor (`FeeBillPage`):
| Value on the bill | Edit behaviour |
|---|---|
| Bill / Invoice No (series off), Bill Ref (series on) | Same value as the report's **Our Ref**: typing on either changes both |
| Bill date (series off) | This bill only (`fee.billDate`); blank = report date |
| Claim No, Policy No, Date of Loss, Date of Survey, Insured name | This bill only; blank = follows the report |
| Amounts | Inputs as today |
| Invoice No (series on, invoice issued) | Not editable: it is the firm's record. Cancel and re-issue |
| Invoice issue date (series on) | Editable in the invoice list, as today |
| Basis / gross assessed loss | Not editable here: change it in the report and the bill follows |
| Sub total, tax, total, amount in words | Calculated, not editable |

- Bill-only corrections are stored in `fee.overrides`; each box shows the report's value as its placeholder.
  They are bill-only so that correcting a bill never silently changes a finished report.
- Blank Bill / Invoice No: an on-screen hint "Add your number"; printing is never blocked.
- These corrections change the printed bill only. The invoice record keeps the insured name from the report;
  amounts and Invoice To update on print as today.

Motor (Fees tab): one "Report / Invoice No." box that reads and writes `claim.reportNo`, the same value the
report uses. For spot claims it also writes `spotDetails.reportNo`, as the Details tab does, or a cleared box would
print the old number. Other motor values are already edited in the claim's own tabs and stay there.

### B. Type over a figure
- Allowed on: each money-step amount, the item table's two totals (claimed and assessed), Gross Assessed Loss
  and Net Assessed Loss. Line amounts already allow it.
- A typed value is used by everything after it. Stored as `override` on the step and `totalOverrides` on the
  claim. One function works out every total: the item table (which adds up on its own today), the money table,
  fee bill, invoice and Claim Check all read from it, and it takes the overrides as a required input.
- A typed assessed total feeds the money steps. A typed Gross restarts the running total from that row. With
  no step chosen as the gross point, Gross and "Total of items" are one figure with one box. Removing the gross
  point step clears the typed Gross.
- A typed claimed total is what Claim Check compares the Insured's Claim against.
- On a step the surveyor types a positive amount; the step's kind decides add or subtract. A "Less" row can
  never turn into an addition by a stray minus sign (the sign is dropped). Totals are taken as typed.
- A typed step prints without the automatic "@ 10%" or "@ 5% of …" suffix, which could contradict the figure.
- On screen a dot marks the figure, with "program says X" and a button to take the program's figure back.
  Neither is ever printed. Line amounts get the same mark.
- A typed step does not change the claimed column.

Example (made up): goods 1,00,000 + duty 6,000; surveyor types 10,000 on the "10%" row. Gross = 1,16,000
(program would say 1,16,600).

### C. Reword anything
Editable and printed as typed: main heading, locked header labels, item table column headings, "Total of line
items", "Gross Assessed Loss", "Net Assessed Loss". Stored on the claim only where changed; old claims print as
before.

### D. Page breaks
- Table rows are not cut; table headings repeat; a section heading is not left alone at the foot of a page; the
  signature block stays together.
- Remove "keep the whole section together", which can leave large blank gaps.
- The 720px minimum width of the item table applies on screen only, so print cannot clip it.
- "Start new page before this section" tick on each section.

### E. Formatting inside sections
- Bold, italic, underline, font, size, alignment, bulleted and numbered lists, tables. Fonts and sizes apply to
  selected text in sections; there is no separate report-wide setting.
- Stored in `body` with a `format: 'html'` marker. No marker = plain text, shown and printed as today.
- A plain section is converted only when the surveyor actually changes it (opening it saves nothing), keeping
  its line breaks and any `<` characters.
- Print renders the stored HTML; the editor is never loaded for printing. HTML is cleaned with `dompurify`
  (already installed) when pasted and again when shown, because firm members open each other's claims.
- No pictures: they are stripped, so a claim stays within the database size limit.
- List and table styles are added for screen and print, limited to report sections: the shared print wrapper
  zeroes margins and is also used by motor reports, which must not change.
- An empty editor saves as an empty string. Claim Check inserts plain text and clears the marker.
- Editor: a free library. Candidate Tiptap (MIT, supports React 19, has tables), confirmed by the first task.

### F. Claim Check: drafts for added sections
- A tick "Let Claim Check draft this" on an added section, off by default. Ticked sections are asked for like
  any other, under the same rules (cited facts, no money). Built-in locked sections stay locked.
- Not built: suggesting "NIL / not admissible". That is a view on liability, which stays the surveyor's; NIL is
  already one choice in the Outcome list.

Also (added at planning, to be confirmed by the owner): the Claim Check writing rules stop naming "Diligent
Surveyors", and a date written with the month in words, or a figure with ".00", is no longer flagged as wrong.

### G. Page view (dropped if the trial fails)
A button showing the report as real A4 pages. Candidate: `pagedjs` (MIT).
**Trial pass mark:** on three made-up reports (short, long with tables, one with "new page" ticks) its pages
match the browser's print preview page for page, footer included. If it fails, it is not built; print preview
remains, with parts D's rules.

## Constraints
- No new running cost. No database rule or function changes.
- SurveyOS Scan: no impact (no motor paths, doc types or folder names change; `reportNo` keeps its path).
- Claims saved before this change open with the same content. Page breaks may move, because of part D.
- The separate invoice series switch (`2026-12-12-invoice-series-switch-design.md`) is built and not deployed;
  it goes out with this. Firms already using the series must switch it on after that deploy.

## Testing
Unit and component tests with made-up data. Required: typed-figure sums and signs; an old claim's printed
content unchanged; a pasted script or picture never reaches print; fee bill corrections reach the printed bill;
Scan's unit tests after part A; Claim Check insert over formatted text.
Page layout cannot be unit tested: the owner checks print preview after deploy, or asks Claude to open a browser.

## Left to the builder
Toolbar layout, how the dot looks, field names beyond those above.

## H. Word download (added by the owner during the build, 2026-12-12)

The owner: "let there be a word export too for files too". Taken as: the Marine report and its fee bill.

- A **Word** button next to **Print** saves a `.doc` of whichever of the two is on screen, built from the same
  print markup, through the motor side's `downloadAsWord` (HTML that Word opens; no new dependency).
- Edits made in Word do not come back into Prime. The owner raised this earlier; the screen says so next to the button.
- The fee bill's Word download follows the same access rule and invoice-record update as its Print.
- Must look like the printout in structure: bordered tables, money right-aligned, headings bold, the
  section's own formatting, ticked page breaks, typed line breaks kept. Exact Word layout is checked by the owner opening a file.

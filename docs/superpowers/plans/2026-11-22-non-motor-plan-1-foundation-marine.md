# Non-motor Plan 1 — Foundation + Marine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A surveyor can turn on Marine, open its own workspace, create a Marine claim, write the
FSR on a page shaped like the printed report, print it, and print its fee bill.

**Architecture:** Non-motor claims are their own type in their own Firestore collection
(`users/{uid}/nonMotorClaims`), read and written directly. Pure TS modules hold the money chain,
the fee bill and the Marine template; React screens live under a new static route `/w/[dept]/`.
One report component renders in `edit` or `print` mode; print mode goes through
`renderToStaticMarkup` → the existing `buildPrintShell` → `openPrintWindow`.

**Tech Stack:** Next.js 16 (static export), TypeScript, Zustand profile store, Firestore web SDK,
Vitest, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-11-22-non-motor-departments-design.md` (approved 2026-11-22).

**Scope of this plan (one of several):** Plan 1 = shared foundation + Marine. Not here and each a
later plan: Drive folder + documents + photos for non-motor (folder naming §12 item 2 lives
there), Engineering MB/EEI, Misc burglary, Fire, the EAR/all-risk templates, under-insurance step.

## Global Constraints

- Motor is untouched: no change to `ClaimData`, `AppTab`, `useRouteSync`, `users/{uid}/claims`,
  `claims-count.ts`, `src/types/documents.ts`, `folderNameFor()` (spec anti-goals, R11, R13).
- The only motor files this plan edits: `src/types/vehicle.ts` (two optional profile fields),
  `src/components/tabs/ProfileTab.tsx` (mount one section), `src/components/layout/sidebar.tsx`
  (mount the switch). Each edit is additive.
- No AI calls (R10). No deduction, percentage or recommendation is applied automatically; every
  deduction step has a typed reason (R7).
- Numbers keep full precision through the chain; round to the rupee only for display and on fee
  bill lines (verified: Automotive prints 4,91,539 / 3,37,297 / 1,83,297 only with end rounding).
- Icons: `lucide-react` only, always beside a text label, screen only, never in print (R14).
  Department icons: Marine `Ship`, Engineering `Cog`, Fire `Flame`, Misc `ShieldCheck`, Motor `Car`.
- Before each screen task (Tasks 6, 7, 8, 10), run the `ui-ux-pro-max` skill to design that screen,
  then build it (R15). Not for Tasks 1–5, 9.
- Indian digit grouping in display (`fa()` from `src/lib/reports/report-utils.ts`).
- Firestore rules: no change. The existing wildcard `match /users/{userId}/{collectionId}/{document=**}`
  (firestore.rules ~line 222) already covers `nonMotorClaims` with owner/team read and active-access
  write. Task 5 adds a comment there, nothing else.
- Commit straight to `main`, conventional messages, ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push or deploy.

## Review Focus

1. **Blank or pasted numbers in tables** ("3,06,633", "", "abc") → treated as the number they show,
   or 0; never `NaN` in any total. Test in Task 2 (`toNumber`).
2. **Gross-assessed marker pointing at a deleted step** → falls back to "after line items", never
   throws or reads 0. Test in Task 2.
3. **Salvage/excess bigger than the assessed amount** → net shows the true negative figure and
   `negative: true`; the UI flags it red; nothing is clamped silently. Tests in Task 2 and Task 8.
4. **Save fails (offline / rules)** → edits stay on screen, an error shows, retry works; no data
   loss. Test in Task 8.
5. **Motor-only surveyor** (`enabledDepartments` empty/absent) → sees no switch, no new UI.
   Test in Task 7.

---

### Task 1: Department registry and non-motor claim types

**Files:**
- Create: `src/types/non-motor.ts`
- Create: `src/lib/non-motor/departments.ts`
- Test: `src/lib/non-motor/__tests__/departments.test.ts`

**Interfaces:**
- Produces (types, `src/types/non-motor.ts`):
  ```ts
  export type Department = 'engineering' | 'fire' | 'marine' | 'misc';
  export type ClaimEnding = 'open' | 'settled' | 'nil' | 'withdrawn';
  export interface HeaderField { key: string; label: string; value: string; locked: boolean }
  export interface ReportSection { key: string; title: string; body: string; included: boolean; money: boolean }
  export interface LineItem {
    id: string; particulars: string; uom: string;
    claimedQty: number; claimedRate: number; claimedAmount: number | null;   // amount overrides qty×rate
    assessedQty: number; assessedRate: number; assessedAmount: number | null;
    remarks: string;
  }
  export type ChainStep =
    | { id: string; kind: 'add-pct'; label: string; pct: number; reason: string }
    | { id: string; kind: 'deduct-pct'; label: string; pct: number; reason: string }
    | { id: string; kind: 'deduct-amount'; label: string; amount: number; reason: string }
    | { id: string; kind: 'excess'; label: string; reason: string;
        flat: number | null; pct: number | null; of: 'running' | 'sumInsured' | 'base';
        base: number | null; min: number | null };
  export interface FeeBillInput {
    visits: number; conveyancePerVisit: number; travelKm: number; travelRatePerKm: number;
    daDays: number; daPerDay: number; photos: number; photoRate: number; misc: number;
    gst: 'igst' | 'cgst-sgst'; feeOverride: number | null;
  }
  export interface NonMotorClaim {
    id: string; department: Department; ownerId: string;
    createdAt: number; updatedAt: number; ending: ClaimEnding;
    insuredName: string; insurerName: string; ourRef: string; reportDate: string;
    header: HeaderField[]; sections: ReportSection[];
    lineItems: LineItem[]; gstNote: string;          // GST include/exclude reason (spec §6)
    chain: ChainStep[]; grossAfterStepId: string | null;   // null = right after line items
    sumInsured: number;
    fee: FeeBillInput;
  }
  ```
- Produces (`departments.ts`): `DEPARTMENTS: Record<Department, { label: string; icon: LucideIcon; available: boolean }>`
  — labels `Engineering`, `Fire`, `Marine`, `Misc`; `available` true only for `marine` in this plan.
  `isDepartment(x: unknown): x is Department`. `availableDepartments(enabled: Department[] | undefined): Department[]`
  = enabled ∩ available, in the order engineering, fire, marine, misc.

- [ ] **Step 1: Write the failing test** `departments.test.ts`:
  `isDepartment('marine') === true`, `isDepartment('motor') === false`, `isDepartment(undefined) === false`;
  `availableDepartments(undefined)` → `[]`; `availableDepartments(['fire','marine'])` → `['marine']`;
  `DEPARTMENTS.marine.label === 'Marine'`.
- [ ] **Step 2: Run** `npx vitest run src/lib/non-motor/__tests__/departments.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the types file and `departments.ts` as specified (icons imported from `lucide-react`).
- [ ] **Step 4: Run** the same command — Expected: PASS. Also `npx tsc --noEmit` — Expected: no new errors.
- [ ] **Step 5: Commit** `feat(non-motor): department registry and claim types`.

---

### Task 2: Money chain engine

**Files:**
- Create: `src/lib/non-motor/money-chain.ts`
- Test: `src/lib/non-motor/__tests__/money-chain.test.ts`

**Interfaces:**
- Consumes: `LineItem`, `ChainStep` (Task 1).
- Produces:
  ```ts
  export function toNumber(raw: unknown): number;              // "3,06,633"→306633, ""/"abc"/NaN→0
  export function lineAmount(qty: number, rate: number, override: number | null): number;
  export interface ChainRow { stepId: string; label: string; reason: string; amount: number; running: number }
  export interface ChainResult {
    claimedTotal: number; assessedLinesTotal: number;
    rows: ChainRow[]; grossAssessed: number; net: number; negative: boolean;
  }
  export function computeChain(
    lines: LineItem[], steps: ChainStep[], grossAfterStepId: string | null,
    ctx: { sumInsured: number },
  ): ChainResult;
  ```
- Rules the implementation must follow (not determined by the signature):
  - Running total starts at `assessedLinesTotal`. `add-pct` adds pct% of running; `deduct-pct`
    subtracts pct% of running; `deduct-amount` subtracts amount; `excess` subtracts
    `flat ?? max(min ?? 0, pct% × base)` where base = running (`of:'running'`), `ctx.sumInsured`,
    or `step.base` (`of:'base'`). Row `amount` is signed (+ for add, − for deductions).
  - `grossAssessed` = running after step `grossAfterStepId`; if null or not found → `assessedLinesTotal`.
  - `claimedTotal` = claimed lines total with every `add-pct` step positioned before/at the marker
    also applied (Automotive applies the 10% BOV loading to both columns).
  - No rounding inside; `negative = net < 0`.

- [ ] **Step 1: Write the failing tests** (`money-chain.test.ts`), values from the Automotive
  Stamping Marine FSR:
  ```ts
  const lines = [
    { id:'1', particulars:'CRCA Sheet', uom:'MT', claimedQty:4.8, claimedRate:63881.95, claimedAmount:null,
      assessedQty:4.8, assessedRate:63881.95, assessedAmount:null, remarks:'' },
    { id:'2', particulars:'IGST @18%', uom:'', claimedQty:0, claimedRate:0, claimedAmount:55194,
      assessedQty:0, assessedRate:0, assessedAmount:0, remarks:'ITC' },
    { id:'3', particulars:'Freight', uom:'', claimedQty:0, claimedRate:0, claimedAmount:75000, assessedQty:0, assessedRate:0, assessedAmount:0, remarks:'' },
    { id:'4', particulars:'Insurance', uom:'', claimedQty:0, claimedRate:0, claimedAmount:26, assessedQty:0, assessedRate:0, assessedAmount:0, remarks:'' },
    { id:'5', particulars:'Other', uom:'', claimedQty:0, claimedRate:0, claimedAmount:10000, assessedQty:0, assessedRate:0, assessedAmount:0, remarks:'' },
  ];
  const steps = [
    { id:'bov', kind:'add-pct', label:'Add: 10%', pct:10, reason:'Basis of valuation' },
    { id:'salv', kind:'deduct-amount', label:'Less: Salvage', amount:144000, reason:'4,800 kg @ 30' },
    { id:'xs', kind:'excess', label:'Less: Excess', reason:'Policy', flat:10000, pct:null, of:'running', base:null, min:null },
  ];
  // test 'automotive marine chain matches the printed report'
  const r = computeChain(lines, steps, 'bov', { sumInsured: 0 });
  expect(Math.round(r.claimedTotal)).toBe(491539);
  expect(Math.round(r.grossAssessed)).toBe(337297);
  expect(Math.round(r.net)).toBe(183297);
  expect(r.negative).toBe(false);
  ```
  Plus:
  - `'excess pct with minimum uses the minimum'`: running 50,000, `pct:0.5, min:5000, of:'running'` → excess 5,000.
  - `'excess pct of sum insured'`: `pct:1, of:'sumInsured'`, `ctx.sumInsured: 2000000` → excess 20,000.
  - `'marker on deleted step falls back to line items'`: `grossAfterStepId:'gone'` → `grossAssessed === assessedLinesTotal`.
  - `'salvage above assessed gives negative net'`: assessed 1,000, deduct-amount 5,000 → `net === -4000`, `negative === true`.
  - `toNumber`: `'3,06,633'`→306633, `''`→0, `'abc'`→0, `NaN`→0, `12.5`→12.5.
- [ ] **Step 2: Run** `npx vitest run src/lib/non-motor/__tests__/money-chain.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `money-chain.ts` per the rules above.
- [ ] **Step 4: Run** the same — Expected: PASS.
- [ ] **Step 5: Commit** `feat(non-motor): ordered money chain with movable gross-assessed marker`.

---

### Task 3: GIPSA fee and fee bill

**Files:**
- Create: `src/lib/non-motor/fee-bill.ts`
- Test: `src/lib/non-motor/__tests__/fee-bill.test.ts`

**Interfaces:**
- Consumes: `FeeSchedule`, `FeeSlab` from `src/lib/config/fee-schedule.ts`; `computeProfessionalFee`
  from `src/lib/calculations/professional-fee.ts` (call with `idv = 0`); `Department`, `FeeBillInput` (Task 1).
- Produces:
  ```ts
  export interface NonMotorFeeSchedule extends FeeSchedule { minFee: number; marinePerVisit: number }
  export const GIPSA_FALLBACK_SCHEDULE: NonMotorFeeSchedule;
  export function computeGipsaFee(basis: number, schedule: NonMotorFeeSchedule): number;
  export const DEFAULT_FEE_INPUT: FeeBillInput;
  export interface FeeLine { label: string; amount: number }
  export interface FeeBill { lines: FeeLine[]; subTotal: number; taxLines: FeeLine[]; total: number }
  export function buildFeeBill(dept: Department, grossAssessed: number, input: FeeBillInput,
                               schedule: NonMotorFeeSchedule): FeeBill;
  ```
- Pinned values: `GIPSA_FALLBACK_SCHEDULE` = version `'GIPSA'`, slabs
  `{upTo:50000, base:0, marginalFrom:0, marginalRatePct:15}`,
  `{upTo:100000, base:7500, marginalFrom:50000, marginalRatePct:3}`,
  `{upTo:1000000, base:9000, marginalFrom:100000, marginalRatePct:2.25}`,
  `{upTo:null, base:29250, marginalFrom:1000000, marginalRatePct:1.75}` (all `maxFee:null`),
  `minFee: 3000`, `marinePerVisit: 9000`.
  `computeGipsaFee`: 0 when basis ≤ 0, else `max(minFee, computeProfessionalFee(basis, 0, schedule))`.
  `DEFAULT_FEE_INPUT`: visits 1, conveyancePerVisit 1200, travelKm 0, travelRatePerKm 17, daDays 0,
  daPerDay 1200, photos 0, photoRate 10, misc 300, gst `'igst'`, feeOverride null.
  `buildFeeBill`: professional fee = `feeOverride ?? (marine ? marinePerVisit × visits : computeGipsaFee(grossAssessed))`;
  then conveyance (visits × per visit), travel (km × rate), DA (days × per day), photographs
  (n × rate), misc; zero lines omitted; each line rounded to the rupee; tax IGST 18% or CGST 9% +
  SGST 9%, each tax line rounded; total = subTotal + taxes. Line labels: `Professional fees`,
  `Local conveyance (N visit(s))`, `Outstation travel (N km @ ₹R)`, `Daily allowance (N day(s))`,
  `Photographs (N nos. @ ₹R)`, `Misc. charges`, `IGST @ 18%` / `CGST @ 9%` / `SGST @ 9%`.

- [ ] **Step 1: Write the failing tests**, all values from the sample fee bills:
  - `computeGipsaFee(10600)` → 3000 (Light Micro, minimum applies).
  - `computeGipsaFee(865000)` → 26213 (Bholaram, 26,212.50 rounds up).
  - `computeGipsaFee(2205049)` → 50338 (Kunj).
  - `computeGipsaFee(32041)` → 4806 (Madhu).
  - `computeGipsaFee(0)` → 0.
  - Automotive (marine, CGST+SGST): visits 1, conveyance 1200, photos 20 @ 10, misc 300 →
    `subTotal 10700`, taxLines `[963, 963]`, `total 12626`.
  - Chetan (marine, IGST): visits 1, conveyance 1200, photos 8 @ 10, misc 300 →
    `subTotal 10580`, taxLines `[1904]`, `total 12484`.
  - `feeOverride: 5000` replaces the computed fee.
- [ ] **Step 2: Run** `npx vitest run src/lib/non-motor/__tests__/fee-bill.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `fee-bill.ts`.
- [ ] **Step 4: Run** — Expected: PASS. Also run `npx vitest run src/lib/calculations` — motor fee tests still PASS.
- [ ] **Step 5: Commit** `feat(non-motor): GIPSA fee schedule and fee bill`.

---

### Task 4: Marine template

**Files:**
- Create: `src/lib/non-motor/templates/marine.ts`
- Create: `src/lib/non-motor/templates/index.ts`
- Test: `src/lib/non-motor/__tests__/marine-template.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `DEFAULT_FEE_INPUT` (Task 3).
- Produces:
  ```ts
  export interface DepartmentTemplate {
    header: HeaderField[]; sections: ReportSection[]; chain: ChainStep[];
    grossAfterStepId: string | null; checklist: string[];
  }
  export const MARINE_TEMPLATE: DepartmentTemplate;
  // index.ts
  export function templateFor(dept: Department): DepartmentTemplate;   // throws for non-available depts in Plan 1
  export function newClaimFromTemplate(dept: Department, init: {
    id: string; ownerId: string; insuredName: string; insurerName: string; ourRef: string; now: number;
  }): NonMotorClaim;   // deep copy of the template; ending 'open'; fee = DEFAULT_FEE_INPUT; sumInsured 0
  ```
- Pinned content (spec §7.3), labels exactly as below, values empty:
  - Locked header (`locked:true`), in order: Claim No · Instructions · Certificate / Policy No ·
    Policy Period · Insurers · Insured · Consignor · Consignee · Mode of Transit / Conveyance ·
    Packing Details · Sum Insured · Deductibles · Basis of Valuation · Risk Covered · Invoice
    Particulars · Incoterms · Invoice Value · Transportation Details · Goods Consigned · Date of
    Dispatch · Date of Delivery · Date of Loss · Date & Place of Survey.
  - Optional header (`locked:false`): Relevant Section (R4) · Per Sending / Per Location Limit ·
    Voyage · Location of Loss.
  - Sections, in order (`money:true` marked *): Nature of Packing · Packing Condition at Survey ·
    Adequacy of Packing · Nature & Extent of Damage · Nature of Receipt Given to Carriers · Claim
    Against Carriers · Supposed Cause · Schedule & Circumstances of Loss · Course of Action /
    Observations & Verifications · Insured's Claim* · Salvage* · Excess* · Assessment of Loss* ·
    Liability Under Policy* · Results & Recommendation · Enclosures (16 sections). All
    `included:true`, `body:''`, except Results & Recommendation, whose body starts as
    `This report is issued without prejudice.` (§7.5: in every report; editable).
  - Chain: `add-pct` id `bov` label `Add: 10% (basis of valuation)` pct 10 reason `As per basis of valuation`;
    `deduct-amount` id `salvage` label `Less: Salvage` amount 0 reason `''`;
    `excess` id `excess` label `Less: Excess` flat null pct null of `'running'` base null min null reason `''`.
    `grossAfterStepId: 'bov'`.
  - Checklist: Purchase invoice · Transit documents (LR / BL / AWB / BOE / e-way bill / damage
    certificate) · Consent letter · Monetary claim / claim bill · Technical / QC report.

- [ ] **Step 1: Write the failing tests**: locked labels equal the pinned list in order; no header
  label matches `/hypothecation|occupancy|risk location/i`; no section title matches
  `/adequacy of sum insured|depreciation/i`; `grossAfterStepId` is the id of a step in `chain`;
  `newClaimFromTemplate('marine', …)` returns `department:'marine'`, `ending:'open'`, and mutating
  its `header[0].value` leaves `MARINE_TEMPLATE.header[0].value === ''`; `templateFor('fire')` throws.
- [ ] **Step 2: Run** `npx vitest run src/lib/non-motor/__tests__/marine-template.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** both files (`structuredClone` for the copy).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(non-motor): Marine report template`.

---

### Task 5: Non-motor claim storage

**Files:**
- Create: `src/lib/non-motor/repo.ts`
- Test: `src/lib/non-motor/__tests__/repo.test.ts`
- Modify: `firestore.rules` (comment only, above the `/{collectionId}/{document=**}` match)

**Interfaces:**
- Consumes: `db` from `src/lib/firebase/config.ts`; Task 1 types; `newClaimFromTemplate` (Task 4).
- Produces:
  ```ts
  export async function listNonMotorClaims(uid: string, dept: Department): Promise<NonMotorClaim[]>;
  export async function getNonMotorClaim(uid: string, id: string): Promise<NonMotorClaim | null>;
  export async function saveNonMotorClaim(uid: string, claim: NonMotorClaim): Promise<NonMotorClaim>; // returns copy with updatedAt=Date.now()
  export async function createNonMotorClaim(uid: string, dept: Department,
    init: { insuredName: string; insurerName: string; ourRef: string }): Promise<NonMotorClaim>;
  ```
- Path `users/{uid}/nonMotorClaims/{id}`; `ownerId = uid`; id from `doc(collection(...)).id`.
  `listNonMotorClaims` queries `where('department','==',dept)` only and sorts by `updatedAt` desc
  in TS (`// ponytail: client sort avoids a composite index; add one if lists pass ~500`).
  Rules comment: `// nonMotorClaims (non-motor departments) is covered by this wildcard on purpose.`
  The uid callers pass is `useAuthStore().user.uid`, same as motor's `pushClaimToCloud`.

- [ ] **Step 1: Write the failing test** with `vi.mock('firebase/firestore', …)` in the style of
  `src/hooks/__tests__/useAuth.test.ts`: `listNonMotorClaims('u1','marine')` calls `collection(db,'users','u1','nonMotorClaims')`
  and `where('department','==','marine')`, and returns docs sorted newest `updatedAt` first;
  `saveNonMotorClaim` calls `setDoc` with the claim and a fresh `updatedAt`; a `setDoc` rejection
  propagates (no swallowing); `getNonMotorClaim` returns null for a missing doc.
- [ ] **Step 2: Run** `npx vitest run src/lib/non-motor/__tests__/repo.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `repo.ts` and add the rules comment.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(non-motor): Firestore storage for non-motor claims`.

---

### Task 6: Turn departments on (profile setting)

**Files:**
- Modify: `src/types/vehicle.ts` (`SurveyorProfile`, near `feeSchedule?` line ~183)
- Create: `src/components/profile/DepartmentsSection.tsx`
- Modify: `src/components/tabs/ProfileTab.tsx:485` (mount below `<FeeScheduleSection />`)
- Test: `src/components/profile/__tests__/DepartmentsSection.test.tsx`

**Interfaces:**
- Produces on `SurveyorProfile`: `enabledDepartments?: Department[]`;
  `nonMotorFeeSchedule?: NonMotorFeeSchedule` (personal override, read in Task 10 as
  `profile.nonMotorFeeSchedule ?? GIPSA_FALLBACK_SCHEDULE`).
- `DepartmentsSection` shows one toggle per department with its icon and label; non-available
  departments show the toggle disabled with "Coming soon". Toggling calls
  `useProfileStore().updateProfile({ enabledDepartments })`.

- [ ] **Step 1: Run the `ui-ux-pro-max` skill** for this section (match the existing
  `FeeScheduleSection` look); note the chosen layout in the commit body.
- [ ] **Step 2: Write the failing test**: renders four rows with labels Engineering/Fire/Marine/Misc;
  Marine toggle enabled, the other three disabled with "Coming soon"; clicking Marine sets
  `enabledDepartments` to `['marine']`, clicking again sets `[]`.
- [ ] **Step 3: Run** `npx vitest run src/components/profile/__tests__/DepartmentsSection.test.tsx` — Expected: FAIL.
- [ ] **Step 4: Implement** the type fields, the component and the mount.
- [ ] **Step 5: Run** — Expected: PASS.
- [ ] **Step 6: Commit** `feat(non-motor): turn departments on in profile`.

---

### Task 7: Department switch and Marine workspace

**Files:**
- Create: `src/components/non-motor/DepartmentSwitch.tsx`
- Modify: `src/components/layout/sidebar.tsx` (mount `<DepartmentSwitch current="motor" />` at the top of `Sidebar`)
- Create: `src/app/w/[dept]/page.tsx` (`generateStaticParams` → the four departments; renders `<Workspace />`)
- Create: `src/components/non-motor/Workspace.tsx`
- Create: `src/components/non-motor/NewNonMotorClaimDialog.tsx`
- Test: `src/components/non-motor/__tests__/DepartmentSwitch.test.tsx`, `src/components/non-motor/__tests__/Workspace.test.tsx`

**Interfaces:**
- Consumes: `availableDepartments`, `DEPARTMENTS` (Task 1); `listNonMotorClaims`,
  `createNonMotorClaim` (Task 5); `useAuthStore`, `useProfileStore`.
- Produces: `DepartmentSwitch({ current }: { current: 'motor' | Department })` — returns `null` when
  `availableDepartments(profile.enabledDepartments)` is empty; else Motor + each available
  department as links (`/` for Motor, `/w/<dept>/` for others), icon + label, current marked
  `aria-current="page"`.
  `Workspace({ dept }: { dept: Department })` — not signed in → `router.replace('/')`; department
  not enabled → message with a link to Profile; else: header with the switch, claim list
  (insured, insurer, our ref, ending, updated date), "New claim" button, click a row →
  `/w/<dept>/?claim=<id>` which renders the report page (Task 8) instead of the list.
  `NewNonMotorClaimDialog` asks insured name (required), insurer (existing insurer list used by motor),
  our ref (optional), then `createNonMotorClaim` and opens the claim.

- [ ] **Step 1: Run the `ui-ux-pro-max` skill** for the switch and the workspace dashboard.
- [ ] **Step 2: Write the failing tests**: switch renders nothing for `enabledDepartments` `undefined`
  and `[]` (Review Focus 5); with `['marine']` renders Motor and Marine links with hrefs `/` and
  `/w/marine/`; `Workspace` lists only claims returned for its department, newest first, and
  shows an empty state when none; submitting the dialog with an empty insured name shows an error
  and does not call `createNonMotorClaim`.
- [ ] **Step 3: Run** `npx vitest run src/components/non-motor` — Expected: FAIL.
- [ ] **Step 4: Implement** the components, route and sidebar mount.
- [ ] **Step 5: Run** — Expected: PASS. Run `npm run build` — Expected: `out/w/marine/index.html` exists.
- [ ] **Step 6: Commit** `feat(non-motor): department switch and Marine workspace`.

---

### Task 8: Report page (edit mode)

**Files:**
- Create: `src/components/non-motor/report/ReportPage.tsx`
- Create: `src/components/non-motor/report/HeaderTable.tsx`
- Create: `src/components/non-motor/report/SectionBlock.tsx`
- Create: `src/components/non-motor/report/LineItemsTable.tsx`
- Create: `src/components/non-motor/report/ChainTable.tsx`
- Create: `src/hooks/useNonMotorClaim.ts`
- Test: `src/components/non-motor/report/__tests__/ReportPage.test.tsx`

**Interfaces:**
- Consumes: Tasks 1, 2, 5.
- Produces:
  `ReportPage({ claim, mode, onChange }: { claim: NonMotorClaim; mode: 'edit' | 'print'; onChange?: (c: NonMotorClaim) => void })`
  — the single report component (R12). Order on the page: letterhead line (`getSurveyorHeader`
  output) · title "Final Survey Report" · report date, our ref · header table · sections in their
  order · within "Assessment of Loss": GST note, line-items table (claimed vs assessed), chain
  table with the "Gross Assessed Loss" row placed at the marker, net row · signature block
  (`getSigBlock` from `src/lib/reports/report-utils.ts`) at the end. Edit mode: header values
  are inputs (locked rows can't be removed, optional rows can; "Add field" adds a free row);
  section titles and bodies are editable, sections can be reordered, excluded, added; chain steps
  can be added, removed, reordered, and the marker moved; every deduction step requires a reason
  (empty reason shows inline "Reason needed"); ending picker (settled/NIL/withdrawn) — withdrawn hides
  `money:true` sections. Below tablet width: one column, tables scroll sideways. Print mode: plain
  text, no inputs, no icons, no buttons.
  `useNonMotorClaim(uid, id)` → `{ claim, setClaim, saveState: 'idle'|'saving'|'saved'|'error', error, retry }`;
  debounced save (1 s) via `saveNonMotorClaim`; on error keeps the local claim and sets `error`.

- [ ] **Step 1: Run the `ui-ux-pro-max` skill** for the report page (A4-like page on desktop,
  one column on phone, Word/Excel feel).
- [ ] **Step 2: Write the failing tests**:
  - edit mode renders the 23 locked header labels and 16 section titles in template order;
  - changing the excess step's flat amount updates the net row (Automotive figures → `1,83,297`);
  - moving the marker changes the "Gross Assessed Loss" row figure;
  - a net below zero renders the net row with `data-negative="true"` (Review Focus 3);
  - ending `withdrawn` hides "Assessment of Loss" and "Salvage";
  - print mode contains no `input`, `textarea`, `button` or `svg` elements;
  - `useNonMotorClaim`: when `saveNonMotorClaim` rejects, `saveState === 'error'`, the edited
    value is still in `claim`, and `retry()` calls save again (Review Focus 4).
- [ ] **Step 3: Run** `npx vitest run src/components/non-motor/report` — Expected: FAIL.
- [ ] **Step 4: Implement** the components and hook; wire `Workspace` (`?claim=`) to render
  `ReportPage` in edit mode with a save-status line.
- [ ] **Step 5: Run** — Expected: PASS.
- [ ] **Step 6: Commit** `feat(non-motor): Marine report page edited in print shape`.

---

### Task 9: Print the report

**Files:**
- Create: `src/lib/non-motor/print-report.ts`
- Test: `src/lib/non-motor/__tests__/print-report.test.ts`

**Interfaces:**
- Consumes: `ReportPage` (Task 8); `buildPrintShell`, `footerFromProfile`, `openPrintWindow` from
  `src/lib/reports/print-shell.ts`.
- Produces: `export function reportHtml(claim: NonMotorClaim, profile: SurveyorProfile): string`
  (= `buildPrintShell(renderToStaticMarkup(<ReportPage claim mode="print" />), …)`) and
  `export function printReport(claim, profile): void` (= `openPrintWindow(reportHtml(...))`).
  Wire a "Print" button (Printer icon + label) on the report page.

- [ ] **Step 1: Write the failing test**: `reportHtml` for a filled Automotive-like claim contains
  "Final Survey Report", the insured name, "Gross Assessed Loss", "3,37,297", "1,83,297", every
  included section title, and no `<input`, `<button` or `<svg`; a section with `included:false`
  is absent.
- [ ] **Step 2: Run** `npx vitest run src/lib/non-motor/__tests__/print-report.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(non-motor): print the report through the shared print shell`.

---

### Task 10: Fee bill page and print

**Files:**
- Create: `src/components/non-motor/FeeBillPage.tsx`
- Create: `src/lib/non-motor/print-fee-bill.ts`
- Test: `src/components/non-motor/__tests__/FeeBillPage.test.tsx`

**Interfaces:**
- Consumes: `buildFeeBill`, `GIPSA_FALLBACK_SCHEDULE` (Task 3); `computeChain` (Task 2, for
  `grossAssessed`); print shell as in Task 9; schedule = `profile.nonMotorFeeSchedule ?? GIPSA_FALLBACK_SCHEDULE`.
- Produces: `FeeBillPage({ claim, mode, onChange })` — same edit/print pattern as `ReportPage`:
  inputs for every `FeeBillInput` field, IGST vs CGST+SGST choice, optional fee override, live
  lines/subtotal/tax/total; heading "Professional Fee Bill", SAC 997162 printed.
  `printFeeBill(claim, profile): void`. Reached from a "Fee bill" tab/button on the claim screen.

- [ ] **Step 1: Run the `ui-ux-pro-max` skill** for the fee bill page.
- [ ] **Step 2: Write the failing tests**: a Marine claim with Automotive inputs shows
  `10,700`, two `963` lines, total `12,626`; switching to IGST shows one `1,926` line; a fee
  override of 5,000 replaces 9,000; print mode has no inputs and contains "SAC 997162".
- [ ] **Step 3: Run** `npx vitest run src/components/non-motor/__tests__/FeeBillPage.test.tsx` — Expected: FAIL.
- [ ] **Step 4: Implement**.
- [ ] **Step 5: Run** — Expected: PASS.
- [ ] **Step 6: Commit** `feat(non-motor): Marine fee bill page and print`.

---

### Task 11: Whole-branch check

- [ ] **Step 1:** `npx tsc --noEmit` — Expected: no errors.
- [ ] **Step 2:** `npm test` — Expected: all motor and non-motor tests PASS.
- [ ] **Step 3:** `npm run build` — Expected: success; `out/w/marine/index.html` present.
- [ ] **Step 4:** Scan drift check (R11): in Git Bash, `cd "../SurveyOS Scan" && ./gradlew :app:testDebugUnitTest`
  with `JAVA_HOME` = Android Studio jbr — Expected: PASS (nothing Scan reads was changed).
- [ ] **Step 5:** `git diff --stat <plan-start>..HEAD -- src/types/claim.ts src/types/documents.ts src/stores/ui-store.ts src/hooks/useRouteSync.ts src/lib/firebase/claims-count.ts src/lib/documents/naming.ts`
  — Expected: empty (motor untouched).
- [ ] **Step 6:** Update vault `Tasks.md`, `Changelog.md`, a session log (AGENT_PROTOCOL), and
  commit `docs: non-motor plan 1 built`. No deploy, no push — owner checks first.

# Voice Walk-round Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The surveyor records one spoken walk-round per claim in SurveyOS Scan; Prime has Gemini listen to it on From Phone and offers each value, damage row and transcript in a review the surveyor approves.

**Architecture:** Scan only records (cue-card screen, foreground service, `Recordings/Walk-round N.m4a`, manifest `recordings` key, sent by the existing Drive/zip export). Prime turns each unread recording into a cached `Walkround` result with one Gemini audio call, feeds the spoken fields through the existing `planNotes`, plans damage rows with a new "add to existing row" merge, and reviews it as a second step after the typed phone notes.

**Tech Stack:** Scan: Kotlin, Jetpack Compose, MediaRecorder, Room, JUnit (minSdk 24, targetSdk 36). Prime: Next.js 16, TypeScript, Zustand, Vitest, Gemini via `callAIGateway`.

**Spec:** `docs/superpowers/specs/2026-11-27-voice-walkround-design.md` (read it first; this plan argues from it).

## Global Constraints

- Prime↔Scan rule: both sides in this one piece of work; Scan's drift tests (`./gradlew :app:testDebugUnitTest`) must pass.
- Nothing from the recording is written without the surveyor's Apply. Never assessment rows, never insured/policy/driver identity; only `NOTES_ALLOW_LIST` paths, damage rows, valuation part rows, and `siteNotes`.
- Typed notes win: the recording step is planned against the claim *after* the typed step was applied.
- Audio: AAC in `.m4a`, mono, 16 kHz, 32 kbps. Mime `audio/mp4`. One Gemini call per recording, inline data URL (no File API).
- Only Gemini Flash / Flash-Lite models for audio; never Gemma, Groq, NVIDIA or Ollama.
- Manifest key order: `files`, `notes`, `chase`, `recordings`, `claimId`. `recordings` only when at least one recording exists; recordings are never listed in `files`.
- Recording file names: `Recordings/Walk-round 1.m4a`, `Walk-round 2.m4a`, … (numbers never reused after a delete).
- Damage merge (owner, 2026-11-27): a spoken damage for a component that already has a row defaults to **Add to existing row**, text joined as `<current>; <spoken>`; other choices **New row**, **Skip**.
- Transcript goes to `claim.siteNotes`, appended under `Walk-round N · <YYYY-MM-DD>`.
- Prime commands (PowerShell, repo root): `npx vitest run <file>`, `npx tsc --noEmit`. Scan commands (Git Bash, `../SurveyOS Scan`): `JAVA_HOME="/c/Program Files/Android/Android Studio/jbr" ./gradlew :app:testDebugUnitTest --tests '<class>'`.
- Work on `main`, commit per task, do not push or deploy (owner's call).

## Review Focus

1. **`applyNotes` drops `scanImport.recordings`.** Today it returns `scanImport: { at, decided }`, so applying typed notes would wipe the cached recording results and force a new paid call. Expect: cache survives. Test in Task P4.
2. **Same recording From Phone twice.** Expect: no second Gemini call (cached by sha256) and no review when nothing is new. Test in Task P4 (`unreadRecordings`).
3. **Gemini returns a path outside the allow-list, an invented component, or not JSON.** Expect: path → "Couldn't place", unknown component → "Pick a section", non-JSON → one clear error with Retry, nothing written. Tests in Task P2.
4. **Spoken damage repeats a row exactly, or names a component with two existing rows.** Expect: exact repeat skipped; merge targets the first matching row only. Tests in Task P3.
5. **Screen locks / app backgrounded mid-recording, or the mic is refused.** Expect: recording keeps going under the foreground notification; refused mic shows one line and records nothing. Manual phone check in Task S4.

---

## SCAN (repo `../SurveyOS Scan`)

### Task S1: Walk-round cue list

**Files:**
- Create: `app/src/main/java/surveyos/scan/notes/WalkroundCues.kt`
- Test: `app/src/test/java/surveyos/scan/notes/WalkroundCuesTest.kt`

**Interfaces:**
- Consumes: `SPOT_FIELDS`, `VALUATION_FIELDS`, `FEE_BILL_FIELDS`, `exportedValues` (existing).
- Produces: `data class Cue(val id: String, val title: String, val hint: String, val keys: List<String>, val needsRows: Boolean = false)`; `enum class WalkroundStart { SPOT, VALUATION, FEE_BILL }`; `val SPOT_CUES`, `VALUATION_CUES`, `FEE_BILL_CUES: List<Cue>`; `fun walkroundCues(start: WalkroundStart, survey: Map<String, String>, surveyRows: Int, fee: Map<String, String>): List<Cue>`.

Cue table (exact copy; `keys` are Prime paths as Scan stores them):

| id | title | hint | keys |
|---|---|---|---|
| spot.vehicle | Odometer & condition | Odometer reading · pre-accident condition | vehicle.odometer, vehicle.preAccidentCondition |
| spot.driver | Driving licence | Original seen or photocopy | driver.verificationStatus |
| spot.accident | Accident | When · where · place of survey · police · panchanama · third party | accident.dateAndTime, accident.placeOfAccident, accident.placeOfSurvey, spotDetails.policeReported, spotDetails.panchanama |
| spot.docs | Documents seen | RC · permit · fitness · load challan · FIR | documentVerification.rc.status, documentVerification.permit.status, documentVerification.fitness.status |
| spot.load | Load | What was carried · weight · from → to | spotDetails.actualLoad, spotDetails.loadDesc, spotDetails.loadOrigin, spotDetails.loadDest |
| spot.cause | How it happened | In your own words | accident.causeOfAccident |
| spot.observations | Spot observations | Anything else you noticed | spotDetails.comments |
| spot.damage | Damages, part by part | front · sides · rear · under · then severity, airbags, drivable | spotDetails.damageSeverity, spotDetails.airbags, spotDetails.drivable (needsRows = true) |
| spot.repairs | Further repairs | Which garage | spotDetails.repairWorkshop |
| val.vehicle | Kilometerage & place | Reading · where inspected | valuationDetails.odometer, valuationDetails.inspectionPlace |
| val.condition | Condition, part by part | chassis · engine · brakes · battery · tyres · glass · seats · electricals | valuationDetails.chassis, valuationDetails.engineTransmission, valuationDetails.suspension, valuationDetails.batteryCondition, valuationDetails.tyreCondition, valuationDetails.glassCondition, valuationDetails.seats, valuationDetails.electricals |
| val.end | Insurable? Remarks | Your view on insurability | valuationDetails.isInsurable, valuationDetails.remarks |
| fee.travel | Travel | km to & fro · toll paid | feeBill.distanceKm, feeBill.tollCharges |
| fee.photos | Photos | How many photos | feeBill.photosCount |
| fee.fees | Fees & expenses | Professional fee · postal · haltage | feeBill.professionalFee, feeBill.postalCharges, feeBill.haltageCharges |

Rule: a cue is dropped when every key is non-blank in its map (and, if `needsRows`, `surveyRows > 0`). Order: survey cues (SPOT or VALUATION) then fee cues; `FEE_BILL` start gives fee cues only.

- [ ] **Step 1: Write the failing tests**

```kotlin
@Test fun spotStartsWithSurveyThenFeeBill() {
    val ids = walkroundCues(WalkroundStart.SPOT, emptyMap(), 0, emptyMap()).map { it.id }
    assertEquals(SPOT_CUES.map { it.id } + FEE_BILL_CUES.map { it.id }, ids)
}
@Test fun feeBillStartHasOnlyFeeCues() =
    assertEquals(FEE_BILL_CUES.map { it.id }, walkroundCues(WalkroundStart.FEE_BILL, emptyMap(), 0, emptyMap()).map { it.id })
@Test fun filledCueIsDropped() {
    val ids = walkroundCues(WalkroundStart.SPOT, mapOf("spotDetails.repairWorkshop" to "Om Motors"), 0, emptyMap()).map { it.id }
    assertFalse("spot.repairs" in ids)
}
@Test fun partlyFilledCueStays() {
    val ids = walkroundCues(WalkroundStart.SPOT, mapOf("vehicle.odometer" to "45210"), 0, emptyMap()).map { it.id }
    assertTrue("spot.vehicle" in ids)
}
@Test fun damageStaysWithoutRowsEvenWhenPillsSet() {
    val pills = mapOf("spotDetails.damageSeverity" to "minor", "spotDetails.airbags" to "no", "spotDetails.drivable" to "yes")
    assertTrue("spot.damage" in walkroundCues(WalkroundStart.SPOT, pills, 0, emptyMap()).map { it.id })
    assertFalse("spot.damage" in walkroundCues(WalkroundStart.SPOT, pills, 1, emptyMap()).map { it.id })
}
@Test fun everyCueKeyIsARealField() {  // drift guard: keys must exist in the field lists
    val known = (SPOT_FIELDS + VALUATION_FIELDS + FEE_BILL_FIELDS).map { it.key }.toSet()
    (SPOT_CUES + VALUATION_CUES + FEE_BILL_CUES).flatMap { it.keys }.forEach { assertTrue(it, it in known) }
}
```

- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests 'surveyos.scan.notes.WalkroundCuesTest'` — Expected: FAIL (unresolved reference `walkroundCues`).
- [ ] **Step 3: Implement** `WalkroundCues.kt` with the table and rule above.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `git add app/src/main/java/surveyos/scan/notes/WalkroundCues.kt app/src/test/java/surveyos/scan/notes/WalkroundCuesTest.kt && git commit -m "feat(walkround): cue list for spoken notes"`

### Task S2: Recordings on disk, in the export and the manifest

**Files:**
- Modify: `app/src/main/java/surveyos/scan/data/ClaimFiles.kt` (add `recordingsDir`)
- Create: `app/src/main/java/surveyos/scan/data/Recordings.kt`
- Modify: `app/src/main/java/surveyos/scan/export/Manifest.kt:41-48`, `export/Exporter.kt:22,54-76`, `export/ClaimExport.kt:50-82`, `drive/FileSync.kt:34-38`
- Test: `app/src/test/java/surveyos/scan/export/ManifestTest.kt`, `ExporterTest.kt`, `app/src/test/java/surveyos/scan/data/RecordingsTest.kt`

**Interfaces:**
- Produces:
  - `ClaimFiles.recordingsDir(claimId: String): File` → `claims/<id>/recordings` (mkdirs).
  - `fun nextRecordingName(existing: List<String>): String` → `"Walk-round ${max+1}.m4a"` (max of the numbers in existing names, 0 when none).
  - `class Recordings(files: ClaimFiles, db: ScanDb)` with `fun list(claimId): List<File>` (sorted by number), `suspend fun newFile(claimId): File` (does not create it), `suspend fun added(claimId)` and `suspend fun delete(claimId, file)` — both call `dao.touchClaim(claimId, now)` in one transaction so export caches refresh.
  - `data class RecordingFile(val file: File, val seconds: Int, val recordedAt: String)`; `ExportMeta.recordings: List<RecordingFile> = emptyList()`.
  - `manifestJson(..., recordingsJson: String? = null)` placed after `chase`, before `claimId`; each item `{"path":"Recordings/<name>","seconds":N,"recordedAt":"<ist iso>","sha256":"<hex>"}`.
  - `ClaimExport(files, base, pageSize, durationOf: (File) -> Int = ::mediaSeconds)`; `meta()` fills recordings from `files.recordingsDir` (recordedAt = `istIso(file.lastModified())`); `zip()` and `stageFolder()` no longer return null when the claim has recordings.
  - `FileSync.mimeOf("…m4a") == "audio/mp4"`.

- [ ] **Step 1: Write the failing tests**

```kotlin
// RecordingsTest
@Test fun firstName() = assertEquals("Walk-round 1.m4a", nextRecordingName(emptyList()))
@Test fun numbersNeverReused() = assertEquals("Walk-round 4.m4a", nextRecordingName(listOf("Walk-round 1.m4a", "Walk-round 3.m4a")))

// ManifestTest
@Test fun recordingsSitAfterChaseBeforeClaimId() {
    val j = manifestJson("KA01", "NIA", null, "t", emptyList(), "c1", null, "{}", "[{\"path\":\"Recordings/Walk-round 1.m4a\"}]")
    assertTrue(j.indexOf("\"chase\"") < j.indexOf("\"recordings\"") && j.indexOf("\"recordings\"") < j.indexOf("\"claimId\""))
}
@Test fun manifestUnchangedWithoutRecordings() =
    assertEquals(manifestJson("KA01", "NIA", null, "t", emptyList()), manifestJson("KA01", "NIA", null, "t", emptyList(), recordingsJson = null))

// ExporterTest (temp dir): a RecordingFile is copied to <folder>/Recordings/Walk-round 1.m4a,
// is NOT in manifest "files", and the manifest "recordings" entry has seconds, recordedAt and the file's sha256Hex.
```

- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests 'surveyos.scan.data.RecordingsTest' --tests 'surveyos.scan.export.*'` — Expected: FAIL.
- [ ] **Step 3: Implement** the interfaces above. `mediaSeconds(file)` uses `MediaMetadataRetriever` (Android-only; tests inject `durationOf`). Exporter copies with a `DigestOutputStream` like the docs.
- [ ] **Step 4: Run** the same command — Expected: PASS, and the full `testDebugUnitTest` still passes.
- [ ] **Step 5: Commit** `git commit -am "feat(walkround): export recordings and manifest recordings key"` (add the new files).

### Task S3: Recorder engine (foreground service)

**Files:**
- Create: `app/src/main/java/surveyos/scan/walkround/WalkroundService.kt`, `walkround/WalkroundState.kt`
- Modify: `app/src/main/AndroidManifest.xml`
- Test: `app/src/test/java/surveyos/scan/walkround/SilenceWatchTest.kt`

**Interfaces:**
- Produces:
  - `sealed interface WalkroundState { object Idle; data class Live(val claimId: String, val file: File, val startedAt: Long, val elapsedMs: Long, val paused: Boolean, val level: Float /*0..1*/, val silent: Boolean) }`
  - `object Walkround { val state: StateFlow<WalkroundState>; fun start(ctx, claimId: String, file: File); fun pause(ctx); fun resume(ctx); fun finish(ctx) }` — each sends an intent to `WalkroundService`.
  - `class SilenceWatch(private val threshold: Int = 1500, private val afterMs: Long = 15_000) { fun onLevel(amplitude: Int, nowMs: Long): Boolean }` → true once amplitude stayed below `threshold` for `afterMs`; any loud sample resets.
- Service: `MediaRecorder` (MIC, MPEG_4, AAC, 1 channel, 16 000 Hz, 32 000 bps), `pause()`/`resume()`, polls `maxAmplitude` every 100 ms into `level` (= amp / 32767f) and `SilenceWatch`; `startForeground` with type `FOREGROUND_SERVICE_TYPE_MICROPHONE` and an ongoing notification "Recording walk-round · tap to open". On finish: `stop()`, `release()`, `Recordings.added(claimId)`, state → Idle, `stopSelf()`. On a MediaRecorder error: delete the partial file, state → Idle, toast-able error in state.
- Manifest: remove the `tools:node="remove"` line for `FOREGROUND_SERVICE` and add `RECORD_AUDIO`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`; declare `<service android:name=".walkround.WalkroundService" android:foregroundServiceType="microphone" android:exported="false" />`.

- [ ] **Step 1: Write the failing test**

```kotlin
@Test fun silentAfterFifteenSeconds() {
    val w = SilenceWatch()
    assertFalse(w.onLevel(100, 0)); assertFalse(w.onLevel(100, 14_999)); assertTrue(w.onLevel(100, 15_000))
}
@Test fun loudSampleResets() {
    val w = SilenceWatch()
    w.onLevel(100, 0); w.onLevel(5000, 10_000)
    assertFalse(w.onLevel(100, 20_000)); assertTrue(w.onLevel(100, 25_000))
}
```

- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests 'surveyos.scan.walkround.SilenceWatchTest'` — Expected: FAIL.
- [ ] **Step 3: Implement** `SilenceWatch`, `WalkroundState`, `Walkround`, `WalkroundService`, manifest changes.
- [ ] **Step 4: Run** the test — PASS; `./gradlew :app:assembleDebug` — BUILD SUCCESSFUL.
- [ ] **Step 5: Commit** `git commit -m "feat(walkround): foreground recorder service"` (add the new files and the manifest).

Owner action (not code): Play Console → App content → Foreground service declaration → Microphone, with a short video of the walk-round. Note it in the release notes.

### Task S4: Cue-card screen, mic button and recording line

**Files:**
- Create: `app/src/main/java/surveyos/scan/ui/claim/WalkroundScreen.kt`, `ui/claim/RecordingLine.kt`
- Modify: `ui/claim/NotesTab.kt` (SpotNotes), `ui/claim/ValuationNotes.kt`, `ui/claim/FeeBillNotes.kt`, `ui/claim/NoteFields.kt` (`NotesCountLine` gets an optional trailing mic)

**Interfaces:**
- Consumes: `walkroundCues` (S1), `Recordings` (S2), `Walkround`/`WalkroundState` (S3).
- Produces: `@Composable fun WalkroundScreen(claimId: String, title: String, cues: List<Cue>, onClose: () -> Unit)`; `@Composable fun RecordingLine(claimId: String, onContinue: () -> Unit)`.

Behaviour (spec "Cue-card recorder"):
- Mic `IconButton` (48 dp, content description "Speak notes") at the end of `NotesCountLine` on all three tabs; start = the tab (`WalkroundStart`). First tap asks `RECORD_AUDIO` with rationale "Scan records your walk-round so Prime can fill the notes. Audio stays in this claim's folder." Refused → snackbar, nothing recorded.
- Opens a full-screen `Dialog(properties = DialogProperties(usePlatformDefaultWidth = false))`, entering with `scaleIn(transformOrigin = <mic button position>) + fadeIn` on `spring(dampingRatio = 1f, stiffness = Spring.StiffnessMediumLow)`; exits back into the same origin. Reduced motion (`Settings.Global.ANIMATOR_DURATION_SCALE == 0`) → fade only.
- Layout top→bottom: `"<Spot|Valuation|Fee bill> · <vehicle>"` + `mm:ss`; "NOW" card (title `headlineMedium`, hint `bodyLarge`); "NEXT" up to 3 titles; covered ✓ chips (tap = bring back); 96 dp ring button with a scale/alpha pulse driven by `level`; caption "tap: pause   hold: finish"; when `silent` → "Can't hear you" under the timer.
- Swipe the NOW card up (> 25 % of its height, or a fling) or tap it → moves to chips, `HapticFeedbackType.TextHandleMove`. Covered ids live in `rememberSaveable` only (not exported).
- Ring: tap = pause/resume; long-press 600 ms with a filling arc = finish (`HapticFeedbackType.LongPress`), then the screen collapses. `FLAG_KEEP_SCREEN_ON` while open.
- `RecordingLine` at the top of each tab when the claim has recordings: `🎙 Walk-round · <total mm:ss> · Prime will read this`, ▶ Play (`MediaPlayer`, plays the files in order), **+ Continue** (opens `WalkroundScreen` on a new file), 🗑 (AlertDialog "Delete the recordings? This is the only copy." → deletes all files via `Recordings.delete`).

- [ ] **Step 1: Implement** the composables and wiring above.
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest` and `./gradlew :app:assembleDebug` — Expected: PASS / BUILD SUCCESSFUL.
- [ ] **Step 3: Phone check (owner or implementer with a device)** — record 1 min on Spot; lock the screen for 20 s mid-way (timer keeps counting); pause/resume; hold to finish; RecordingLine shows; ▶ plays; Continue makes `Walk-round 2.m4a`; share zip contains `Recordings/` and the manifest `recordings` entries; refuse the mic once → snackbar, no file.
- [ ] **Step 4: Commit** `git commit -m "feat(walkround): cue-card recording screen"` (add the new files).

### Task S5: Handover contract

**Files:**
- Create: `docs/handover/prime-voice-walkround.md`
- Modify: `docs/handover/prime-notes-import.md` (one Changelog line pointing to the new file)

Content: purpose; `Recordings/` folder and naming; manifest `recordings` item shape and key order; "not in `files`; Prime must not file `Recordings/*` as documents"; audio format; Drive send uploads them like other files (documents-only mode included); Prime's side (Gemini reads, review, never writes without Apply); Changelog `2026-11-27: Voice walk-round v1`.

- [ ] **Step 1: Write the doc.** **Step 2: Commit** `git commit -m "docs(handover): voice walk-round recordings contract"`.

### Task S6: Edit a claim's vehicle number, insurer and claim number (owner request 2026-11-27, added mid-plan)

Today a typo in the vehicle number (or insurer / claim number) is permanent: `Repository.createClaim` sets `vehicleNo`, `insurer`, `claimNo` and `folderName` once and nothing updates them.

**Files:**
- Modify: `app/src/main/java/surveyos/scan/data/Dao.kt` (one `UPDATE claims SET vehicleNo, insurer, claimNo, folderName, updatedAt` query), `data/Repository.kt` (`editClaim`), `drive/DriveApi.kt` + `drive/TextSync.kt` (rename the claim's Drive folder when its name differs), `ui/claim/ClaimScreen.kt` (an "Edit claim details" menu item + dialog, reusing the vehicle / insurer / claim-no inputs and validation from `NewClaimScreen.kt` / `NewClaimViewModel.kt`)
- Create: `app/src/main/java/surveyos/scan/data/ClaimEdit.kt` (pure helpers)
- Test: `app/src/test/java/surveyos/scan/data/ClaimEditTest.kt`

**Interfaces:**
- `fun renamedFolder(vehicleNorm: String, insurerShort: String, ownName: String, taken: Set<String>): String` — `folderNameFor` with the claim's own current name removed from `taken` (so a claim whose base name is unchanged keeps its name, and a fixed typo never collides with itself).
- `data class SlotChanges(val add: List<DocType>, val removeIds: List<String>)`; `fun slotChanges(newInsurerShort: String, docs: List<DocWithPages>): SlotChanges` — adds the new insurer's mandatory non-photo slots that the claim lacks; removes only docs that were auto-created slots (a slot type), have **no pages**, are not mandatory for the new insurer, and are not trashed. Docs with pages are never removed.
- `suspend fun Repository.editClaim(claimId: String, vehicleRaw: String, insurer: String, claimNo: String?)` — one transaction: `normaliseVehicle`, `insurerShortForm`, `renamedFolder`, the UPDATE, `slotChanges` applied, `touchClaim`. Same validation as creating a claim (blank vehicle refused).
- Drive: `TextSync` already finds the folder by `claimId` appProperty; when the found folder's name differs from `folderName`, PATCH its name (`DriveApi.renameFile(id, name)`). Never creates a second folder.

Effects to keep (not bugs): old Save-to-folder copies, Gallery safe copies and local backups stay under the old name; new ones use the new name. Prime links by `claimId`, so a renamed vehicle reaches Prime through the manifest `vehicle` on the next From Phone (Prime's vehicle check then compares the corrected number).

- [ ] **Step 1: Write the failing tests**

```kotlin
@Test fun fixedTypoGetsNewName() =
    assertEquals("KA01AB1234 - NIA", renamedFolder("KA01AB1234", "NIA", "KA01AB1243 - NIA", setOf("KA01AB1243 - NIA")))
@Test fun unchangedNameIsKept() =
    assertEquals("KA01AB1234 - NIA - 2", renamedFolder("KA01AB1234", "NIA", "KA01AB1234 - NIA - 2", setOf("KA01AB1234 - NIA", "KA01AB1234 - NIA - 2")))
@Test fun collisionWithAnotherClaimGetsSuffix() =
    assertEquals("KA01AB1234 - NIA - 2", renamedFolder("KA01AB1234", "NIA", "OLD - NIA", setOf("OLD - NIA", "KA01AB1234 - NIA")))
// slotChanges: an empty slot doc not mandatory for the new insurer is removed; the same doc with a page is kept;
// a mandatory slot of the new insurer that is missing is added; a trashed doc is ignored.
```

- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests 'surveyos.scan.data.ClaimEditTest'` — FAIL.
- [ ] **Step 3: Implement** helpers, `editClaim`, Drive rename, and the dialog (prefilled, Save disabled until something changed and the vehicle is valid; after Save the claim title and folder name update).
- [ ] **Step 4: Run** `./gradlew :app:testDebugUnitTest :app:assembleDebug` — PASS / BUILD SUCCESSFUL.
- [ ] **Step 5: Commit** `git commit -m "feat(claim): edit vehicle number, insurer and claim number"` (add new files).
- [ ] **Step 6: Phone check** — create `KA01AB1243` / NIA, edit to `KA01AB1234`, title and share-zip name change; Drive folder renamed after the next send; change insurer → checklist slots follow, a slot with a scanned page stays.
- [ ] **Step 7: Handover** — one Changelog line in `docs/handover/prime-notes-import.md`: "Claim details can be edited in Scan; manifest `vehicle`/`insurer`/`claimNo` may change for the same `claimId`. Prime change: none."

---

## PRIME (this repo)

### Task P1: `audio` AI job

**Files:**
- Modify: `src/lib/ai/jobs.ts`, `src/lib/ai/rank.ts:65-122`, plus any `Record<AIJob, …>` the compiler flags (e.g. `admin-rank.ts`)
- Test: `src/lib/ai/__tests__/rank.test.ts` (existing file; add cases)

**Interfaces:**
- Produces: `AIJob = 'heavy' | 'light' | 'text' | 'audio'`; `JOB_TIMEOUT_MS.audio = 120_000`; `JOB_NEEDS_VISION.audio = false`. In `rankModels`, `audio` keeps only `provider === 'gemini'` entries whose `tierOf` is `flash` or `lite`, ordered `flash` before `lite`, then budget, then busy.

- [ ] **Step 1: Write the failing tests** — `rankModels('audio', ['data:audio/mp4;base64,AA'], pool, opts)` on a pool of gemini flash, gemini flash-lite, gemma, groq: returns `[flash, flash-lite]` ids in that order; a pool with only gemma/groq returns `[]`.
- [ ] **Step 2: Run** `npx vitest run src/lib/ai/__tests__/rank.test.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the test — PASS; `npx tsc --noEmit` — no errors.
- [ ] **Step 5: Commit** `git commit -am "feat(ai): audio job for Gemini flash models"`

### Task P2: Walk-round prompt and parser

**Files:**
- Create: `src/lib/scan-import/walkround.ts`
- Modify: `src/components/tabs/SpotTab.tsx:144-165` (datalist reads `SPOT_COMPONENTS` from the new file)
- Test: `src/lib/scan-import/__tests__/walkround.test.ts`

**Interfaces:**
- Consumes: `NOTES_ALLOW_LIST` (notes.ts).
- Produces:

```ts
export const SPOT_COMPONENTS: readonly string[]; // the 19 strings now in SpotTab's datalist, same order
export interface SpokenField { path: string; value: string | { status: string; detail: string }; evidence: string; at: string }
export interface SpokenDamage { component: string; candidates: string[]; damage: string; evidence: string; at: string }
export interface SpokenPart { component: string; condition: string; evidence: string; at: string }
export interface Unplaced { text: string; at: string }
export interface Walkround { transcript: string; fields: SpokenField[]; damageRows: SpokenDamage[]; partRows: SpokenPart[]; unmapped: Unplaced[] }
export function buildWalkroundPrompt(): string;
export function parseWalkround(raw: string): Walkround;            // throws only when not JSON at all
export function walkroundAsNotes(w: Walkround): { notes: Record<string, unknown>; evidence: Record<string, { evidence: string; at: string }> };
```

- Prompt: start from the retired `buildSiteNotesPrompt` (`git show b2db0a1e9^:src/lib/ai/prompts.ts`, end of file). Techniques (cite them in a comment, per the owner's prompt guide): role ("motor insurance surveyor's spoken walk-round"), explicit allowed list (every `NOTES_ALLOW_LIST` path with label and `values`; document paths take `{"status":"YES|NO|N.A.","detail":"…"}`), grounding (`evidence` = exact words heard, `at` = `mm:ss`), an escape hatch (`unmapped`), a fixed JSON schema (the spec's shape), and the rules: English/Hindi/Marathi mix, numbers spoken as words → digits, never guess, no amounts outside fee bill, no names/phone numbers of people; `component` only from `SPOT_COMPONENTS`, else `""` with up to 2 `candidates`; valuation `partRows` only for valuation parts; `transcript` = plain text of everything said.
- `parseWalkround`: strips ``` fences; a field whose `path` is not in `NOTES_ALLOW_LIST` → `unmapped` (`text` = its evidence or value); a damage `component` not in `SPOT_COMPONENTS` (case-insensitive match is normalised to the list's spelling) → `component: ''` with the original pushed to the front of `candidates`; candidates filtered to the list, max 2; rows without damage text dropped; missing arrays → `[]`.
- `walkroundAsNotes`: buckets fields by `NOTES_ALLOW_LIST[path].section` into `{ spot, valuation, feeBill }` and parts into `valuationPartRows` — the shape `planNotes` reads; never `spotDamageRows`. `evidence` is keyed by path, and for document fields also `<path>.status` / `<path>.detail`.

- [ ] **Step 1: Write the failing tests**

```ts
it('keeps allowed fields and moves unknown paths to unmapped', () => {
  const w = parseWalkround(JSON.stringify({ transcript: 't', fields: [
    { path: 'vehicle.odometer', value: '45320', evidence: 'forty five three twenty', at: '00:12' },
    { path: 'insured.name', value: 'Ramesh', evidence: 'insured Ramesh', at: '00:20' }],
    damageRows: [], partRows: [], unmapped: [] }));
  expect(w.fields.map((f) => f.path)).toEqual(['vehicle.odometer']);
  expect(w.unmapped).toEqual([{ text: 'insured Ramesh', at: '00:20' }]);
});
it('unknown component becomes a pick with candidates from the list', () => {
  const w = parseWalkround(JSON.stringify({ fields: [], damageRows: [
    { component: 'Bumper', candidates: ['BODY PANELS', 'NOT A PART'], damage: 'bracket broken', evidence: 'e', at: '01:40' }] }));
  expect(w.damageRows[0]).toMatchObject({ component: '', candidates: ['BODY PANELS'] });
});
it('normalises component case to the list spelling', () => {
  const w = parseWalkround(JSON.stringify({ damageRows: [{ component: 'body panels', damage: 'dent', evidence: '', at: '' }] }));
  expect(w.damageRows[0].component).toBe('BODY PANELS');
});
it('accepts fenced JSON and throws on prose', () => {
  expect(parseWalkround('```json\n{"transcript":"x"}\n```').transcript).toBe('x');
  expect(() => parseWalkround('Sorry, I could not hear')).toThrow();
});
it('buckets fields into the planNotes shape', () => {
  const { notes, evidence } = walkroundAsNotes({ transcript: '', damageRows: [], unmapped: [],
    fields: [{ path: 'feeBill.tollCharges', value: '270', evidence: 'toll 270', at: '03:01' }],
    partRows: [{ component: 'Bodyshell', condition: 'Good', evidence: '', at: '' }] });
  expect(notes).toEqual({ spot: {}, valuation: {}, feeBill: { 'feeBill.tollCharges': '270' }, valuationPartRows: [{ component: 'Bodyshell', condition: 'Good' }] });
  expect(evidence['feeBill.tollCharges']).toEqual({ evidence: 'toll 270', at: '03:01' });
});
it('prompt lists every allowed path and every component', () => {
  const p = buildWalkroundPrompt();
  for (const path of Object.keys(NOTES_ALLOW_LIST)) expect(p).toContain(path);
  for (const c of SPOT_COMPONENTS) expect(p).toContain(c);
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/scan-import/__tests__/walkround.test.ts` — FAIL.
- [ ] **Step 3: Implement** `walkround.ts`; SpotTab maps `SPOT_COMPONENTS` into the datalist.
- [ ] **Step 4: Run** the test — PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `git commit -m "feat(walkround): prompt and tolerant parser for spoken notes"` (add the new files).

### Task P3: Spoken damage plan ("Add to existing row")

**Files:**
- Modify: `src/lib/scan-import/walkround.ts`
- Test: `src/lib/scan-import/__tests__/walkround.test.ts`

**Interfaces:**
- Consumes: `SpokenDamage` (P2), `ClaimData.spotDamageRows: { id; component; damage }[]`.
- Produces:

```ts
export interface DamagePlan {
  add: SpokenDamage[];                                                   // component has no row yet
  merge: Array<{ rowId: string; current: string; spoken: SpokenDamage }>; // component already has a row
  pick: SpokenDamage[];                                                  // component === ''
}
export type MergeChoice = 'merge' | 'new' | 'skip';
export function planSpokenDamage(claim: ClaimData, rows: SpokenDamage[]): DamagePlan;
export function applySpokenDamage(
  claim: ClaimData, plan: DamagePlan,
  choices: { merge?: Record<string, MergeChoice>; pick?: Record<number, string> },  // merge keyed by rowId, default 'merge'; pick by index, '' or absent = not added
  makeId?: (i: number) => string,
): Pick<ClaimData, 'spotDamageRows'> | Record<string, never>;
export function appendTranscript(existing: string | undefined, n: number, date: string, transcript: string): string;
```

- Exact repeat (component and damage equal, trimmed, case-insensitive, against existing rows or an earlier spoken row) is dropped. Component match against existing rows is case-insensitive and takes the **first** matching row. Two spoken rows for the same existing component both go to `merge` against that row; applied in order (`"a; b; c"`). A picked component is then treated like `add` (or merged if that component has a row — default merge). Returns `{}` when nothing changes.
- `appendTranscript`: `"Walk-round 2 · 2026-11-27\n<transcript>"`, joined to existing text with a blank line; existing blank → just the block.

- [ ] **Step 1: Write the failing tests**

```ts
const claim = (rows: { id: string; component: string; damage: string }[]) => ({ ...createBlankClaim('spot', 'car'), spotDamageRows: rows }) as ClaimData;
const s = (component: string, damage: string): SpokenDamage => ({ component, damage, candidates: [], evidence: '', at: '' });

it('new component is added, existing component merges', () => {
  const p = planSpokenDamage(claim([{ id: 'r1', component: 'BODY PANELS', damage: 'bumper dented' }]),
    [s('BODY PANELS', 'bumper cracked - replace'), s('COOLING SYSTEM', 'radiator leaking')]);
  expect(p.add.map((r) => r.component)).toEqual(['COOLING SYSTEM']);
  expect(p.merge).toEqual([{ rowId: 'r1', current: 'bumper dented', spoken: s('BODY PANELS', 'bumper cracked - replace') }]);
});
it('default choice joins text with "; "', () => {
  const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'bumper dented' }]);
  const out = applySpokenDamage(c, planSpokenDamage(c, [s('BODY PANELS', 'bumper cracked')]), {}, (i) => `n${i}`);
  expect(out.spotDamageRows).toEqual([{ id: 'r1', component: 'BODY PANELS', damage: 'bumper dented; bumper cracked' }]);
});
it('new and skip choices', () => {
  const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'x' }]);
  const p = planSpokenDamage(c, [s('BODY PANELS', 'y')]);
  expect(applySpokenDamage(c, p, { merge: { r1: 'new' } }, (i) => `n${i}`).spotDamageRows).toHaveLength(2);
  expect(applySpokenDamage(c, p, { merge: { r1: 'skip' } })).toEqual({});
});
it('exact repeat is dropped', () => {
  expect(planSpokenDamage(claim([{ id: 'r1', component: 'BODY PANELS', damage: 'Dent ' }]), [s('body panels', 'dent')]))
    .toEqual({ add: [], merge: [], pick: [] });
});
it('two rows of one component merge into the first only', () => {
  const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'a' }, { id: 'r2', component: 'BODY PANELS', damage: 'b' }]);
  expect(planSpokenDamage(c, [s('BODY PANELS', 'c')]).merge[0].rowId).toBe('r1');
});
it('unpicked rows are not added; picked rows are', () => {
  const c = claim([]);
  const p = planSpokenDamage(c, [s('', 'bracket broken')]);
  expect(applySpokenDamage(c, p, {})).toEqual({});
  expect(applySpokenDamage(c, p, { pick: { 0: 'BODY PANELS' } }, (i) => `n${i}`).spotDamageRows)
    .toEqual([{ id: 'n0', component: 'BODY PANELS', damage: 'bracket broken' }]);
});
it('appends transcript under a heading', () => {
  expect(appendTranscript('', 1, '2026-11-27', 'hello')).toBe('Walk-round 1 · 2026-11-27\nhello');
  expect(appendTranscript('old', 2, '2026-11-27', 'hi')).toBe('old\n\nWalk-round 2 · 2026-11-27\nhi');
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/scan-import/__tests__/walkround.test.ts` — FAIL on the new cases.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `git commit -am "feat(walkround): spoken damage merges into existing rows"`

### Task P4: Recording cache and fetching

**Files:**
- Modify: `src/types/claim.ts:232` (scanImport), `src/lib/scan-import/notes.ts:298-301` (keep `recordings`), `src/lib/scan-import/drive-source.ts:65` (export `listTree` and `download`)
- Create: `src/lib/scan-import/walkround-read.ts`
- Test: `src/lib/scan-import/__tests__/walkround-read.test.ts`, `src/lib/scan-import/__tests__/notes.test.ts` (add one case)

**Interfaces:**
- Consumes: `Walkround`, `parseWalkround`, `buildWalkroundPrompt` (P2); `callAIGateway(prompt, images, 'json', 'audio')` (P1); `findManifest` (manifest.ts).
- Produces:

```ts
// claim.ts
scanImport?: { at: string; decided: Record<string, string>; recordings?: Record<string, { readAt: string; name: string; result: Walkround }> };

// walkround-read.ts
export interface PhoneRecording { path: string; name: string; number: number; sha256: string; seconds: number; recordedAt: string; blob?: Blob; driveId?: string }
export function recordingsFromManifest(manifest: unknown): PhoneRecording[];   // valid items only, sorted by number
export function unreadRecordings(claim: ClaimData, recs: PhoneRecording[]): PhoneRecording[]; // sha256 not in scanImport.recordings
export async function attachZipBlobs(recs: PhoneRecording[], files: Map<string, Blob>, root: string): Promise<PhoneRecording[]>;
export async function attachDriveIds(recs: PhoneRecording[], folderId: string): Promise<PhoneRecording[]>; // via listTree
export async function listenTo(rec: PhoneRecording): Promise<Walkround>;     // blob or Drive download → data:audio/mp4 URL → callAIGateway → parseWalkround
export function cacheRecording(claim: ClaimData, rec: PhoneRecording, result: Walkround, readAt: string): { scanImport: NonNullable<ClaimData['scanImport']> };
```

- `listenTo` builds the data URL with `FileReader.readAsDataURL(new Blob([blob], { type: 'audio/mp4' }))`; a recording over 18 MB throws "This recording is too long to read in one go (over ~60 min)." before any call.
- Zip imports: recordings are read from memory during that From Phone; ▶ playback works in that session only (ponytail: no Drive upload of zip recordings; zip is now the fallback path — add an upload when surveyors replay old zip recordings).

- [ ] **Step 1: Write the failing tests**

```ts
// helpers (both files): const blankSpot = createBlankClaim('spot', 'car');
// const emptyWalkround: Walkround = { transcript: '', fields: [], damageRows: [], partRows: [], unmapped: [] };
// const rec = (sha: string, n: number): PhoneRecording => ({ path: `Recordings/Walk-round ${n}.m4a`, name: `Walk-round ${n}.m4a`, number: n, sha256: sha, seconds: 1, recordedAt: 't' });
// notes.test.ts
it('applyNotes keeps cached recordings', () => {
  const c = { ...blankSpot, scanImport: { at: '', decided: {}, recordings: { abc: { readAt: 't', name: 'Walk-round 1.m4a', result: emptyWalkround } } } };
  expect(applyNotes(c, planNotes(c, { spot: { 'vehicle.odometer': '1' } })).scanImport.recordings).toEqual(c.scanImport.recordings);
});
// walkround-read.test.ts
it('reads valid manifest recordings sorted by number', () => {
  const recs = recordingsFromManifest({ recordings: [
    { path: 'Recordings/Walk-round 2.m4a', seconds: 10, recordedAt: 't', sha256: 'b' },
    { path: 'Recordings/Walk-round 1.m4a', seconds: 5, recordedAt: 't', sha256: 'a' },
    { path: 'evil.exe', sha256: 'c' }] });
  expect(recs.map((r) => r.number)).toEqual([1, 2]);
});
it('no recordings key gives none', () => expect(recordingsFromManifest({ files: [] })).toEqual([]));
it('skips recordings already read', () => {
  const c = { ...blankSpot, scanImport: { at: '', decided: {}, recordings: { a: { readAt: 't', name: 'Walk-round 1.m4a', result: emptyWalkround } } } };
  expect(unreadRecordings(c, [rec('a', 1), rec('b', 2)]).map((r) => r.sha256)).toEqual(['b']);
});
it('cacheRecording keeps decided and earlier recordings', () => {
  const c = { ...blankSpot, scanImport: { at: 'x', decided: { k: 'v' }, recordings: { a: { readAt: 't', name: 'Walk-round 1.m4a', result: emptyWalkround } } } };
  const out = cacheRecording(c, rec('b', 2), emptyWalkround, 't2').scanImport;
  expect(out.decided).toEqual({ k: 'v' });
  expect(Object.keys(out.recordings!)).toEqual(['a', 'b']);
  expect(out.recordings!.b).toEqual({ readAt: 't2', name: 'Walk-round 2.m4a', result: emptyWalkround });
});
```

Also check `fetchScanFolderDetails` (drive-notes.ts) does not count `Recordings/*` as photos or documents; if it does, exclude the `Recordings/` prefix and add one case to `drive-notes.test.ts`.

- [ ] **Step 2: Run** `npx vitest run src/lib/scan-import/__tests__/walkround-read.test.ts src/lib/scan-import/__tests__/notes.test.ts` — FAIL.
- [ ] **Step 3: Implement** (only `Recordings/Walk-round <n>.m4a` paths are accepted).
- [ ] **Step 4: Run** — PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `git commit -m "feat(walkround): cache read recordings on the claim"` (add the new files).

### Task P5: "From recording" review and From Phone wiring

**Files:**
- Create: `src/components/documents/RecordingReviewDialog.tsx`
- Modify: `src/components/documents/FromPhoneButton.tsx` (zip path near `readZip`/`reportScans`, Drive path in `runDriveImport`)
- Test: `src/lib/scan-import/__tests__/walkround.test.ts` (one plan-order case)

**Interfaces:**
- Consumes: everything from P2–P4; `planNotes`, `applyNotes`, `isEmptyNotesPlan`.
- Produces: `RecordingReviewDialog({ claimId, recordings: PhoneRecording[], onClose })` and, in `walkround.ts`, `export function planRecording(claim: ClaimData, w: Walkround): { notes: NotesPlan; damage: DamagePlan; evidence: Record<string, { evidence: string; at: string }>; unmapped: Unplaced[] }`.

Flow:
- After a From Phone finishes (zip or Drive), FromPhoneButton collects `recordingsFromManifest(manifest)` → attaches blobs/Drive ids → `pendingRecordings` state. The dialog opens only when `plannedNotes` is null (the typed review closed, or there was none) and `pendingRecordings` is non-empty.
- Dialog, per recording in order: cached → use it; else "Listening to Walk-round N (m:ss)…" spinner → `listenTo` → `updateClaim(cacheRecording(...))`. Offline, no Gemini key, all busy, or bad JSON → message + **Retry** (this is "Read now"); other recordings still show.
- Then `planRecording(currentClaim, result)` (current claim = after the typed step). Sections, each line showing the spoken words in quotes and a ▶ that plays the blob (object URL) from `at` (`audio.currentTime = mm*60+ss`; hidden when there is no blob and no Drive id): **Will fill** (ticks), **Phone notes differ** (Keep Prime / Use phone), **Damage rows** (add list; merge items with the three-way segment *Add to existing row* (default) / *New row* / *Skip*, showing `current; spoken`), **Pick a section** (a `<select>` with candidates first, then the rest of `SPOT_COMPONENTS`, empty = not added), **Parts** (from `notes.rows.parts/partConditions`), **Couldn't place** (text + ▶, a Copy button).
- Apply: refuses if another claim is open (same toast as PhoneNotesDialog); `updateClaim({ ...applyNotes(claim, plan.notes, picks), ...applySpokenDamage(claim, plan.damage, choices), siteNotes: appendTranscript(...) })` per recording; toast "Walk-round applied." Cancel writes nothing but keeps the cache.
- Plan is empty and nothing to pick/place → no dialog, toast "Walk-round: nothing new".

- [ ] **Step 1: Write the failing test** — typed wins: a claim where `vehicle.odometer` is already `"45210"` and the walk-round says `"45320"` → `planRecording(...).notes.differ[0]` has `key: 'vehicle.odometer'`, `prime: '45210'`, `phone: '45320'`, and `fill` is empty.
- [ ] **Step 2: Run** `npx vitest run src/lib/scan-import/__tests__/walkround.test.ts` — FAIL.
- [ ] **Step 3: Implement** `planRecording`, the dialog and the wiring.
- [ ] **Step 4: Run** `npx vitest run src/lib/scan-import` and `npx tsc --noEmit` — PASS / clean; `npx eslint src/components/documents/RecordingReviewDialog.tsx src/components/documents/FromPhoneButton.tsx` — no errors.
- [ ] **Step 5: Commit** `git commit -m "feat(walkround): review spoken notes on From Phone"` (add the new files).
- [ ] **Step 6: End-to-end check (owner, on the real app; do not open a browser without the owner asking)** — record a 2-minute Spot walk-round with Hindi/Marathi mixing, let Scan send it to Drive, From Phone in Prime → typed review → From recording review shows fills with spoken words, a "Pick a section" row when a part is vague, ▶ jumps near the spoken moment; Apply; From Phone again → "nothing new" and no second AI call (check Admin call log).

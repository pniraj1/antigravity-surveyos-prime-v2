# Site Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Revised 2026-12-05 (owner):** videos are filmed with the phone's own camera app (configurable, like photos), with no length limit and sound kept by default. Tasks 1–3 are built and reviewed; Task 4 was first built with Scan's own CameraX screen (commit `63c3f29`, not reviewed) and is now a rework of that commit.

**Goal:** Surveyors film Spot / Final / RI videos with the phone's camera app from SurveyOS Scan, stamped with date, time and place like photos and editable until sent; Scan sends them to Drive on Wi-Fi (or now); Prime lists them and plays them from Drive.

**Architecture:** Scan opens the phone's camera app (`ACTION_VIDEO_CAPTURE`, same pattern as `capture/PhotoCapture.kt`) and keeps the stamp as data in a new `videos` table. A separate `VideoSendWorker` makes the final file once (Media3 Transformer: stamp drawn per frame with the existing `stamped()` code, sound removed when off, 720p ~1.2 Mbps) and uploads it to `Videos/` in the claim's Drive folder. The Drive manifest gets an additive `videos` key; Prime reads it on From Phone, stores `claim.phoneVideos`, and shows a Videos card on the Photos tab.

**Tech Stack:** Scan: Kotlin, Compose, Room, WorkManager, the phone's camera app via intent (no CameraX), Media3 (`media3-transformer`, `media3-effect`, `media3-exoplayer`, `media3-ui`), JUnit 4 (JVM only, no Robolectric). Prime: Next.js 16, TypeScript, Zustand, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-site-video-design.md` (Prime repo).

**Repos:** Scan = `../SurveyOS Scan` (tasks 1–7), Prime = this repo (tasks 8–10). Both commit on `main` (no branches). Scan tests: `./gradlew :app:testDebugUnitTest` in Git Bash with `JAVA_HOME` = Android Studio jbr. Prime tests: `npx vitest run <path>`.

## Global Constraints

- Filming: the phone's camera app via `MediaStore.ACTION_VIDEO_CAPTURE` with `EXTRA_OUTPUT` (FileProvider file). No `EXTRA_DURATION_LIMIT`, no `EXTRA_SIZE_LIMIT`: **no length limit**. No CameraX, no `CAMERA` permission.
- Camera app is configurable and remembered: long-press **Video** chooses (`Prefs.videoCameraPackage`); default = `Prefs.cameraPackage` if it can film, else the phone's default; an uninstalled choice falls back the same way.
- Surveyor settings stay: chosen camera app, photo stamp settings (used for videos), and each video's sound and send choices persist until changed.
- Video size: the original is whatever the camera app films (often 1080p/4K) and stays on the phone; the final file is H.264 scaled to 720p at 1,200,000 bps, AAC 64,000 bps only when sound is kept.
- Sound: camera app videos have sound (`hasSound = true`), kept by default (`soundOn = true`); the surveyor can switch it off later in Scan, and it is removed at send.
- Stamp time = the moment Video was tapped, `TimeSource.CAMERA`; location/address from that tap's fix; a late fix fills in without counting as an edit.
- Drive folder `Videos/` inside the claim's Drive folder; file names exactly `Spot Video N.mp4`, `Final Video N.mp4`, `RI Video N.mp4`; numbers counted **per kind** and never reused within a claim (trashed videos count).
- Send choice per video: `Send on Wi-Fi` (default) · `Send now` · `Keep on phone only`. Wi-Fi = WorkManager `NetworkType.UNMETERED`; Send now = `NetworkType.CONNECTED`.
- Videos go to Drive only when Drive mode is `DriveMode.FULL`; otherwise they wait and say so.
- Manifest key (sent videos only, never in `files`, no sha256):
  `"videos":[{"path":"Videos/Final Video 1.mp4","kind":"final","seconds":74,"takenAt":"2026-12-05T11:05:00+05:30","sound":false}]`
- No videos in the zip export, text backup, safe copy, photo sheet, report, portal sets or Prime downloads. No gallery videos.
- minSdk 24 stays. No new permission.
- Plain words in all UI copy (owner is a surveyor). Every failure is shown, never a silent skip.

## Review Focus

1. The camera app hands back nothing, an empty file, or a content URI instead of the file → empty/none says so and saves nothing; a URI is copied in and saved (Task 4 test `cameraResultRules`).
2. Editing a video after it was sent → the same Drive file is replaced, Prime's link keeps working, no second file (Task 7 test `resendAfterEditReplacesSameFile`).
3. A Wi-Fi video while on mobile data → nothing is sent until Wi-Fi or Send now (Task 1 test `workConstraintFollowsChoices`, Task 7 phone check).
4. Drive mode not Full, or signed out → the video is not sent, not lost, and its line says why (Task 7 test `notFullModeWaitsWithReason`).
5. Prime sees a manifest video whose file is not in the folder (moved, deleted, still uploading) → the card shows it as "Not on Drive yet" without ▶, never a broken link (Task 8 test, Task 9 test).

---

### Task 1: Scan video rules (pure Kotlin)

> Built (`4debdfb`). The timer rules (`MAX_VIDEO_MS`, `WARN_VIDEO_MS`, `TimerState`, `timerState`) are removed in Task 4: there is no length limit.

**Files:**
- Create: `app/src/main/java/surveyos/scan/video/VideoRules.kt`
- Test: `app/src/test/java/surveyos/scan/video/VideoRulesTest.kt`

**Interfaces:**
- Produces:
  - `const val MAX_VIDEO_MS = 180_000L`, `const val WARN_VIDEO_MS = 150_000L`
  - `enum class VideoKind(val key: String, val label: String) { SPOT("spot","Spot"), FINAL("final","Final"), RI("ri","RI") }` + `fun videoKindOf(key: String): VideoKind?`
  - `enum class SendChoice { NONE, WIFI, NOW }`
  - `enum class TimerState { NORMAL, WARN, STOP }`; `fun timerState(elapsedMs: Long): TimerState`
  - `fun nextVideoNumber(usedNumbers: List<Int>): Int` (max + 1, 1 when empty; caller passes numbers of trashed rows too)
  - `fun videoFileName(kind: VideoKind, number: Int): String` → `"Final Video 2.mp4"`
  - `fun videoPath(kind: VideoKind, number: Int): String` → `"Videos/Final Video 2.mp4"`
  - `fun stampSecond(frameUs: Long): Long` (whole seconds since the start; the overlay is redrawn when this changes)
  - `fun stampTimeAt(startedAt: Long, frameUs: Long): Long` = `startedAt + stampSecond(frameUs) * 1000`
  - `fun workConstraint(choices: List<SendChoice>): NetworkType?` (any NOW → CONNECTED; else any WIFI → UNMETERED; else null)

- [ ] **Step 1: Write the failing tests** — `timerStateAtLimits` (149_999 → NORMAL, 150_000 → WARN, 180_000 → STOP), `nextNumberNeverReuses` (`[1,3]` → 4, `[]` → 1), `fileNamesAndPaths` (FINAL, 2 → `"Final Video 2.mp4"` / `"Videos/Final Video 2.mp4"`; RI, 1 → `"RI Video 1.mp4"`), `stampTimeTicksPerSecond` (`stampTimeAt(1_000_000, 1_999_999)` == 1_001_000; `stampTimeAt(1_000_000, 2_000_000)` == 1_002_000), `workConstraintFollowsChoices` (`[WIFI, NONE]` → UNMETERED, `[WIFI, NOW]` → CONNECTED, `[NONE]` → null, `[]` → null), `kindFromKey` (`"ri"` → RI, `"x"` → null).
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests "surveyos.scan.video.VideoRulesTest"` — expect FAIL (unresolved references).
- [ ] **Step 3: Implement** `VideoRules.kt` with the signatures above.
- [ ] **Step 4: Run** the same command — expect PASS.
- [ ] **Step 5: Commit** `feat(video): video rules (limits, names, send network)`.

### Task 2: Scan `videos` table

**Files:**
- Modify: `app/src/main/java/surveyos/scan/data/Entities.kt` (add `VideoEntity`), `data/Dao.kt` (add `VideoDao`), `data/ScanDb.kt` (entity, `version = 7`, `abstract fun videoDao(): VideoDao`), `data/Migrations.kt` (`MIGRATION_6_7_SQL`, `MIGRATION_6_7`, registered where `MIGRATION_5_6` is)
- Create: `app/src/main/java/surveyos/scan/data/Videos.kt` (repository, like `Recordings`)
- Test: `app/src/test/java/surveyos/scan/data/MigrationShapeTest.kt` (extend), `app/src/test/java/surveyos/scan/data/VideoEditTest.kt`

**Interfaces:**
- Consumes: Task 1 `VideoKind`, `SendChoice`, `nextVideoNumber`.
- Produces:
  - `@Entity(tableName = "videos", foreignKeys = [ForeignKey(ClaimEntity::class, ["id"], ["claimId"], onDelete = CASCADE)], indices = [Index("claimId")]) data class VideoEntity(id: String, claimId: String, kind: String, number: Int, file: String, startedAt: Long, seconds: Int, timeSource: String, editedAt: Long?, lat: Double?, lng: Double?, accuracyM: Float?, address: String?, stamp: String?, hasSound: Boolean, soundOn: Boolean, sendChoice: String, driveFileId: String?, sentVersion: Int, editVersion: Int, lastError: String?, createdAt: Long, updatedAt: Long, trashedAt: Long? = null)`
  - `fun VideoEntity.stampInfo(): StampInfo` and `fun VideoEntity.needsSend(): Boolean` (`sendChoice != NONE && trashedAt == null && (driveFileId == null || sentVersion != editVersion)`)
  - `fun edited(v: VideoEntity, now: Long, change: (VideoEntity) -> VideoEntity): VideoEntity` — applies `change`, then `editVersion + 1`, `updatedAt = now`, `lastError = null`
  - `class Videos(files: ClaimFiles, db: ScanDb)`: `fun dir(claimId: String): File` (`claims/<id>/videos`), `suspend fun add(v: VideoEntity)`, `suspend fun edit(id: String, change: (VideoEntity) -> VideoEntity)`, `suspend fun setChoice(id: String, choice: SendChoice)` (not an edit: no version bump), `suspend fun markSent(id: String, driveFileId: String, version: Int)`, `suspend fun markError(id: String, text: String)`, `suspend fun trash(id: String)`, `fun flow(claimId: String): Flow<List<VideoEntity>>`, `suspend fun toSend(): List<VideoEntity>`, `suspend fun usedNumbers(claimId: String): List<Int>`. Every write touches the claim (`dao().touchClaim`), as `Recordings` does.

- [ ] **Step 1: Write the failing tests** — `MigrationShapeTest.videosTableMatchesEntity` (follow the file's existing pattern: the 6→7 SQL creates `videos` with every column above and the `claimId` index); `VideoEditTest.editBumpsVersionAndClearsError` (`edited(v.copy(editVersion = 2, lastError = "x"), 9L) { it.copy(soundOn = false) }` → `editVersion == 3`, `soundOn == false`, `lastError == null`, `updatedAt == 9`); `needsSendRules` (choice NONE → false; WIFI unsent → true; sent with `sentVersion == editVersion` → false; edited after send → true; trashed → false).
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests "surveyos.scan.data.*"` — expect FAIL.
- [ ] **Step 3: Implement** entity, DAO, migration, `Videos`, helpers. Claim purge/delete removes `videos/` files (find where the claim's `recordings` dir is deleted and do the same).
- [ ] **Step 4: Run** the same command — expect PASS.
- [ ] **Step 5: Commit** `feat(video): videos table and repository`.

### Task 3: Scan manifest `videos` key + handover

**Files:**
- Modify: `app/src/main/java/surveyos/scan/export/Manifest.kt` (`manifestJson(..., videosJson: String? = null)`, written after `recordings` and before `claimId`), `export/Exporter.kt` (`ExportMeta.videosJson: String? = null`, passed to `manifestJson`), `export/ClaimExport.kt` (`stageFolder` fills `videosJson` from sent videos; `zip` never does)
- Create: `app/src/main/java/surveyos/scan/video/VideoManifest.kt`, `docs/handover/prime-site-video.md`
- Test: `app/src/test/java/surveyos/scan/video/VideoManifestTest.kt`, `app/src/test/java/surveyos/scan/export/ManifestTest.kt` (extend the existing manifest test file)

**Interfaces:**
- Consumes: Task 2 `VideoEntity`, Task 1 `videoPath`, `videoKindOf`.
- Produces: `fun videosJson(videos: List<VideoEntity>, iso: (Long) -> String): String?` — only rows with `driveFileId != null && trashedAt == null`, ordered by kind then number; null when none. Item fields exactly: `path`, `kind`, `seconds`, `takenAt` (`iso(editedAt ?: startedAt)`), `sound` (`hasSound && soundOn`; after an unsent edit it can run ahead of the Drive file until the re-send, which is acceptable).

- [ ] **Step 1: Write the failing tests** — `onlySentVideosListed` (one sent FINAL #1 74 s no sound, one unsent → exactly `[{"path":"Videos/Final Video 1.mp4","kind":"final","seconds":74,"takenAt":"2026-12-05T11:05:00+05:30","sound":false}]`); `noneGivesNull`; `ManifestTest.videosKeyBeforeClaimId` (`manifestJson(..., videosJson = "[]", claimId = "c")` contains `"videos":[]` before `"claimId"`); `zipHasNoVideos` if `ClaimExport` is testable on JVM, else assert `meta()` default has `videosJson == null`.
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests "surveyos.scan.video.VideoManifestTest" --tests "surveyos.scan.export.*"` — expect FAIL.
- [ ] **Step 3: Implement.** Handover doc: the `videos` key (shape above), the `Videos/` folder and names, "videos are not in `files`; Prime must not import or download them; Prime lists them and links to Drive".
- [ ] **Step 4: Run** — expect PASS, and the whole Scan suite still passes.
- [ ] **Step 5: Commit** `feat(video): manifest videos key and Prime handover`.

### Task 4: Scan Video button via the phone's camera app (rework of `63c3f29`)

`63c3f29` built Scan's own CameraX screen. The owner switched to the phone's camera app. Rework it in **new commits on main** (no history rewrite).

**Files:**
- Delete: `app/src/main/java/surveyos/scan/ui/video/VideoCameraScreen.kt`, `ui/video/VideoRecorder.kt` and any other CameraX-only file from `63c3f29`; the CameraX entries in `gradle/libs.versions.toml` + `app/build.gradle.kts`; the `CAMERA` permission and camera `<uses-feature>` in `AndroidManifest.xml`; the `video/{claimId}/{kind}` route in `Nav.kt`.
- Modify: `video/VideoRules.kt` (remove `MAX_VIDEO_MS`, `WARN_VIDEO_MS`, `TimerState`, `timerState` and their tests in `VideoRulesTest.kt`); `data/Dao.kt` + `data/Videos.kt` (`usedNumbers(claimId, kind)` per kind; `fillStamp`); `settings/Prefs.kt` (`videoCameraPackage: String?`); `capture/CameraApps.kt` (list/choose apps for an action, reused for video); `ui/claim/ClaimTabs.kt` (`ClaimBar`: Video keeps `onVideo`, adds `onVideoHold`); `ui/claim/ClaimScreen.kt` (wire Video through the photo stamp prompts + `StampSession`, then the camera app).
- Keep from `63c3f29`: the Video button, `image/StampOverlay.kt`, `ui/video/SendChoiceSheet.kt`, the new-video save path (`NewVideo` + `Videos.add`) and its tests, adapted below.
- Create: `app/src/main/java/surveyos/scan/capture/VideoCapture.kt`
- Test: `app/src/test/java/surveyos/scan/capture/VideoCaptureTest.kt`, `app/src/test/java/surveyos/scan/data/VideoEditTest.kt` (extend), `VideoRulesTest.kt` (trim)

**Interfaces:**
- Consumes: Task 2 (`Videos.add`, `setChoice`, `dir(claimId)`), Task 1 (`VideoKind`, `SendChoice`, `nextVideoNumber`), `StampSession`, `stampPromptFor`, `Prefs.photoStampFor(true)`, `PhotoCapture.kt` (pattern to copy).
- Produces:
  - `sealed interface CameraResult { object Cancelled; object NoFile; data class Written(val file: File); data class Uri(val uri: android.net.Uri) }` and `fun cameraResult(resultOk: Boolean, fileLength: Long, dataUri: String?, ownAuthority: String): CameraResult` (pure rules, same as `PhotoCapture`'s `when`: not OK → Cancelled; length > 0 → Written; a `content://` URI not from `ownAuthority` → Uri; else NoFile).
  - `fun chooseCameraApp(saved: String?, photoPkg: String?, canFilm: (String) -> Boolean): String?` — `saved` if it can film, else `photoPkg` if it can film, else null (phone default).
  - `@Composable fun rememberVideoCapture(claimId: String, onCaptured: (File) -> Unit, onCancelled: () -> Unit): VideoCapture` with `camera()` (uses `chooseCameraApp`) and `cameraWith(pkg: String?)`; writes into `Videos.dir(claimId)/<uuid>.mp4`; a `Uri` result is copied into that folder; `NoFile` shows the toast `"That camera app didn't hand back a video. Try again, or long-press Video to choose another camera app."`.
  - `suspend fun Videos.usedNumbers(claimId: String, kind: VideoKind): List<Int>` (trashed rows count).
  - `fun withLateFix(v: VideoEntity, lat: Double?, lng: Double?, accuracyM: Float?, address: String?): VideoEntity` — fills empty location/address only, **does not** change `editVersion`; `suspend fun Videos.fillStamp(id: String, ...)` uses it.

Behaviour: tap Video → photo stamp prompts → `StampSession` fix started → `startedAt` = tap time → camera app opens (no duration/size extras). On `Written`: `seconds` from `MediaMetadataRetriever`, save `VideoEntity` (`number = nextVideoNumber(usedNumbers(claimId, kind))`, `timeSource = CAMERA`, `hasSound = true`, `soundOn = true`, `sendChoice = NONE`, stamp style from `photoStampFor(true)` or null), then `SendChoiceSheet` → `Videos.setChoice` (Task 7 adds worker booking). Late fix → `fillStamp`. Long-press Video → camera app chooser for `ACTION_VIDEO_CAPTURE` → `Prefs.videoCameraPackage`. An uninstalled saved app is cleared (as photos do).

- [ ] **Step 1: Write the failing tests** — `VideoCaptureTest.cameraResultRules` (not OK → Cancelled; OK + length 10 → Written; OK + length 0 + `content://other/x` → Uri; OK + length 0 + own authority URI → NoFile; OK + length 0 + null → NoFile); `chooseCameraAppFallsBack` (saved films → saved; saved can't film, photo can → photo; neither → null; saved null → photo); `VideoEditTest.lateFixIsNotAnEdit` (`withLateFix(v.copy(editVersion = 2, lat = null), 18.5, 73.8, 10f, "Pune")` → lat 18.5, address "Pune", `editVersion == 2`; an existing lat is kept); `VideoRulesTest` no longer references the timer.
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests "surveyos.scan.capture.VideoCaptureTest" --tests "surveyos.scan.data.VideoEditTest" --tests "surveyos.scan.video.VideoRulesTest"` — expect FAIL.
- [ ] **Step 3: Implement** the rework (deletions, `VideoCapture.kt`, per-kind numbers, `fillStamp`, pref, chooser, wiring).
- [ ] **Step 4: Run** `./gradlew :app:assembleDebug` and `./gradlew :app:testDebugUnitTest` — expect BUILD SUCCESSFUL, all pass; `grep -ri camerax app/build.gradle.kts gradle/libs.versions.toml` and `grep CAMERA app/src/main/AndroidManifest.xml` find nothing.
- [ ] **Step 5: Phone check (owner's phone, debug build)** — (a) Video opens the phone camera app; (b) a 5 min video comes back and is saved with the right length (no limit); (c) long-press Video lists camera apps; the pick is remembered after closing Scan; (d) photo Camera still uses its own choice; (e) cancel in the camera app saves nothing; (f) a Final video after two Spot videos is "Final Video 1"; (g) the send sheet appears and the choice sticks.
- [ ] **Step 6: Commit** `refactor(video): film with the phone's camera app` (and any small follow-up commits).

### Task 5: Scan video player and edits

**Files:**
- Modify: `gradle/libs.versions.toml` + `app/build.gradle.kts` (Media3 exoplayer + ui), the Photos tab grid (find where photo thumbs of a kind render, `ui/claim/Thumb.kt` / `ClaimScreen.kt`), `Nav.kt` (route `videoView/{videoId}`)
- Create: `app/src/main/java/surveyos/scan/ui/video/VideoViewScreen.kt`, `app/src/main/java/surveyos/scan/ui/video/VideoLine.kt`

**Interfaces:**
- Consumes: Task 2 (`Videos.flow`, `edit`, `setChoice`, `trash`, `stampInfo`, `needsSend`), Task 4 (`stampOverlay`, `SendChoiceSheet`), `StampTimeRow` (photos' time row, takes the video's `takenAt`). Worker booking after an edit or choice change is added by Task 7.
- Produces: `@Composable fun VideoLine(v: VideoEntity, onOpen: () -> Unit)` — tile in the kind's grid: first frame, play mark, `m:ss`, and one status word: `Not sending` / `Waiting for Wi-Fi` / `Sending…` / `On Drive` / `Changed since sent · will send again` / `Couldn't prepare this video · Try again` (from `lastError`).

Player: ExoPlayer, stamp overlay (via `stampOverlay`, time = `stampTimeAt(editedAt ?: startedAt, positionUs)`) drawn over the video in step with playback. Edits under the player: time row, stamp style (same choices as photos), **Sound** switch (on by default for camera app videos; shown only when `hasSound`; the choice is kept on the video), send choice, Delete (confirm: "Delete this video? It is not on Drive yet, so this is the only copy." when `driveFileId == null`, plain confirm otherwise). Time, style and sound go through `Videos.edit` (bumps the version); send choice through `setChoice`.

- [ ] **Step 1: Implement** the tile, player and edits.
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest` — expect all pass.
- [ ] **Step 3: Phone check** — play shows the stamp with the clock running in step; change the time → overlay changes at once; Sound off on a with-sound clip mutes playback; Delete warns when unsent; deleting then filming again gives the next number (no reuse).
- [ ] **Step 4: Commit** `feat(video): Scan video player and edits`.

### Task 6: Scan final video file

**Files:**
- Modify: `gradle/libs.versions.toml` + `app/build.gradle.kts` (Media3 transformer + effect, same version as Task 5)
- Create: `app/src/main/java/surveyos/scan/video/FinalVideo.kt`

**Interfaces:**
- Consumes: Task 2 `VideoEntity.stampInfo()`, Task 1 `stampSecond`, `stampTimeAt`, Task 4 `stampOverlay`, `stampSpecFor`, `StampStyle.parse`.
- Produces: `suspend fun makeFinalVideo(context: Context, v: VideoEntity, original: File, out: File)` — throws `IOException` with a plain message on failure; deletes `out` on failure.

Approach: Media3 `Transformer` on `MediaItem.fromUri(original)` (the camera app's file: often 1080p/4K, may carry a rotation; portrait must stay portrait); `EditedMediaItem.Builder(...).setRemoveAudio(!(v.hasSound && v.soundOn))`; effects `Presentation.createForHeight(720)` + `OverlayEffect(listOf(BitmapOverlay))` whose `getBitmap(presentationTimeUs)` returns a bitmap cached per `stampSecond` (redraw only when the second changes); video encoder H.264 at 1_200_000 bps (`VideoEncoderSettings`), audio AAC 64_000 bps. Unstamped video (`stamp == null`) skips the overlay. Run on `Dispatchers.Main` as Transformer requires a Looper; await completion via `Transformer.Listener`.

- [ ] **Step 1: Implement** `FinalVideo.kt`.
- [ ] **Step 2: Build and run** `./gradlew :app:testDebugUnitTest` — expect all pass.
- [ ] **Step 3: Phone check** (temporary debug button or Task 7's first send) — a 2 min clip: final file ≈ 18 MB without sound; stamp burned on every frame with the clock ticking; a number plate at 2 m readable; time taken noted (spec guessed 30–60 s) and written into the vault Changelog entry.
- [ ] **Step 4: Commit** `feat(video): final video with burned stamp`.

### Task 7: Scan video send to Drive

**Files:**
- Modify: `app/src/main/java/surveyos/scan/drive/DriveApi.kt` (add `open fun replaceFileContent(fileId: String, file: File, mime: String)` — resumable `PATCH .../upload/drive/v3/files/<id>?uploadType=resumable`, then stream like `uploadFile`), the claim's waiting-to-send line (where the background send shows unsent counts) to add `N videos wait for Wi-Fi` / `N videos not sent: Drive send is not set to Full`
- Create: `app/src/main/java/surveyos/scan/video/VideoSender.kt`, `app/src/main/java/surveyos/scan/drive/VideoSendWorker.kt`
- Test: `app/src/test/java/surveyos/scan/video/VideoSenderTest.kt`

**Interfaces:**
- Consumes: Task 2 (`Videos.toSend`, `markSent`, `markError`), Task 1 (`videoFileName`, `workConstraint`, `SendChoice`), Task 6 `makeFinalVideo`, `DriveApi.phoneScansFolder`, `findFolderByClaimId`, `findOrCreateFolder`, `uploadFile`, `DriveSendWorker.book`.
- Produces:
  - `enum class VideoSendOutcome { DONE, RETRY, WAITING }`
  - `class VideoSender(drive: DriveApi, videos: VideosPort, makeFinal: suspend (VideoEntity, File) -> Unit, cacheDir: File, driveFull: () -> Boolean)` with `suspend fun pass(): VideoSendOutcome`; `interface VideosPort { suspend fun toSend(): List<VideoEntity>; suspend fun markSent(id: String, driveFileId: String, version: Int); suspend fun markError(id: String, text: String) }` (implemented by `Videos`).
  - `VideoSendWorker.book(ctx: Context)` — unique work `"video-send"`, `ExistingWorkPolicy.REPLACE`, constraint `workConstraint(choices of videos needing send)`; nothing booked when null.

Pass, per video in `toSend()`: not `driveFull()` → WAITING, no Drive call; claim folder = `findFolderByClaimId(phoneScansFolder(), claimId)`, none → WAITING; `Videos` folder via `findOrCreateFolder`; `makeFinal` into `cacheDir/<id>.mp4` (exception → `markError(id, "Couldn't prepare this video")`, continue with the next); first send `uploadFile(videosFolder, videoFileName(...), out, "video/mp4")`, else `replaceFileContent(driveFileId, out, "video/mp4")`; `markSent(id, fileId, v.editVersion)`; delete the cache file in `finally`. After any upload: `DriveSendWorker.book` so `FileSync` rewrites the manifest with the new `videos` list. Network/IO error → RETRY (WorkManager backoff). Book the worker on app start, in Task 4's `SendChoiceSheet` handler, and in Task 5's edit and choice handlers.

- [ ] **Step 1: Write the failing tests** (fake `DriveApi` subclass recording calls, fake `VideosPort`): `firstSendUploadsNewFile` (upload to `Videos` with name `"Final Video 1.mp4"`, mime `video/mp4`, `markSent(id, "new-id", 0)`); `resendAfterEditReplacesSameFile` (row with `driveFileId = "f1"`, `sentVersion 0`, `editVersion 1` → `replaceFileContent("f1", …)`, no `uploadFile`, `markSent(id, "f1", 1)`); `notFullModeWaitsWithReason` (`driveFull = false` → WAITING, zero Drive calls); `encodeFailureIsShownNotSkipped` (`makeFinal` throws → `markError(id, "Couldn't prepare this video")`, no upload, cache file gone, next video still sent); `noClaimFolderWaits`.
- [ ] **Step 2: Run** `./gradlew :app:testDebugUnitTest --tests "surveyos.scan.video.VideoSenderTest"` — expect FAIL.
- [ ] **Step 3: Implement** `VideoSender`, `replaceFileContent`, `VideoSendWorker`, the waiting line.
- [ ] **Step 4: Run** the test and the whole Scan suite — expect PASS.
- [ ] **Step 5: Phone check** — on mobile data a Wi-Fi video stays `Waiting for Wi-Fi`; Send now sends it; Wi-Fi on → waiting ones go; edit after send → same Drive file updated (same file id in Drive, one file); Drive mode not Full → the line says so.
- [ ] **Step 6: Commit** `feat(video): send videos to Drive on Wi-Fi or now`.

### Task 8: Prime reads `videos`

**Files:**
- Create: `src/lib/scan-import/videos.ts`
- Modify: `src/types/claim.ts` (`phoneVideos?: PhoneVideo[]`), `src/lib/scan-import/manifest.ts` (`ScanManifest.videos?: unknown`), `src/components/documents/FromPhoneButton.tsx`
- Test: `src/lib/scan-import/__tests__/videos.test.ts`, `src/lib/scan-import/__tests__/drive-source.test.ts` (extend), `src/components/documents/__tests__/FromPhoneButton.test.tsx` (extend)

**Interfaces:**
- Consumes: `listTree`, `download`, `MANIFEST_NAME`, `ListedFile` (drive-source / manifest).
- Produces:
  - `export interface PhoneVideo { name: string; kind: 'spot' | 'final' | 'ri'; seconds: number; takenAt: string; sound: boolean; driveId?: string }`
  - `export function videosFromManifest(manifest: unknown): PhoneVideo[]` — keeps items whose `path` matches `/^Videos\/((Spot|Final|RI) Video (\d+)\.mp4)$/` and whose `kind` is one of the three; `name` = the file name; sorted by kind (spot, final, ri) then number.
  - `export function withVideoIds(videos: PhoneVideo[], listed: ListedFile[]): PhoneVideo[]` — `driveId` from the listing entry named `Videos/<name>`, else left undefined.
  - `export async function videosFromDriveFolder(folderId: string): Promise<PhoneVideo[]>` — like `recordingsFromDriveFolder`.

FromPhoneButton: wherever recordings are queued from Drive (import `done`, `needs-permission`, Drive-folder-only path, skipped-folder path), also get the videos through `fetchRecordings`'s pattern — one quiet retry after `RECORDINGS_RETRY_MS`, then the sticky toast `"Couldn't get the video list from Drive."` with **Try again** (toast id `walkround-fetch` must not be reused: use `video-fetch`). On success, `updateClaim({ phoneVideos })` only when the claim is still the same and the list differs. Zip imports never touch `phoneVideos`.

- [ ] **Step 1: Write the failing tests** — `videos.test.ts`: `keepsValidSortedVideos` (Final 2, Spot 1, junk `evil.mp4`, `Videos/../x.mp4`, kind `"x"` → `[Spot Video 1.mp4, Final Video 2.mp4]`); `missingFileHasNoDriveId` (listed only `Videos/Spot Video 1.mp4` → Final has `driveId` undefined); `noKeyGivesNone`. `drive-source.test.ts`: `videosAreNeverImportedAsDocuments` (`planDriveImport` with a listing containing `Videos/Final Video 1.mp4` → not in `present`). `FromPhoneButton.test.tsx`: `drive folder videos are saved on the claim` (mock `videosFromDriveFolder` → one video; claim gets `phoneVideos`); `video list failure says so with Try again` (two rejections, fake timers → `toast.error("Couldn't get the video list from Drive.", objectContaining({ id: 'video-fetch', duration: Infinity }))`).
- [ ] **Step 2: Run** `npx vitest run src/lib/scan-import src/components/documents` — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same and `npx tsc --noEmit -p .` — expect PASS, clean.
- [ ] **Step 5: Commit** `feat(video): Prime reads phone videos from the manifest`.

### Task 9: Prime Videos card

**Files:**
- Create: `src/components/photos/PhoneVideosCard.tsx`
- Modify: `src/components/tabs/PhotosTab.tsx` (render the card after the existing photo cards)
- Test: `src/components/photos/__tests__/PhoneVideosCard.test.tsx`

**Interfaces:**
- Consumes: Task 8 `PhoneVideo`, `claim.phoneVideos` from `useClaimStore`.
- Produces: `export function PhoneVideosCard(): JSX.Element | null`.

Card: title `Videos (from phone · not printed)`; groups `Spot` / `Final` / `RI` (only non-empty); each row `▶ Final Video 1 · 1:14 · 05 Dec 11:05 · 🔇` (🔇 only when `!sound`; date in IST, `dd Mon HH:mm`); ▶ is an `<a href="https://drive.google.com/file/d/<driveId>/view" target="_blank" rel="noopener noreferrer" aria-label="Play Final Video 1 on Google Drive">`; a row without `driveId` shows `Not on Drive yet` and no link. No card when the list is empty or missing. Light theme, 44 px tap targets.

- [ ] **Step 1: Write the failing tests** (`renderToStaticMarkup`, store state set per test): `noVideosNoCard`; `rowShowsLengthDateAndMute` (74 s, `2026-12-05T11:05:00+05:30`, sound false → contains `1:14`, `05 Dec 11:05`, `🔇`, the Drive URL with the id); `groupsInOrder` (Spot heading before Final); `missingDriveIdHasNoLink` (contains `Not on Drive yet`, no `drive.google.com`).
- [ ] **Step 2: Run** `npx vitest run src/components/photos` — expect FAIL.
- [ ] **Step 3: Implement** and add to `PhotosTab`.
- [ ] **Step 4: Run** the same, `npx vitest run src/components/tabs`, `npx tsc --noEmit -p .` — expect PASS, clean.
- [ ] **Step 5: Commit** `feat(video): Videos card on the Photos tab`.

### Task 10: Privacy, contract lists, records

**Files:**
- Modify (Prime): `src/app/privacy/page.tsx`, `public/scan-privacy.html` (videos: filmed by the surveyor, stamped with time and place, sound off unless chosen, kept in the surveyor's own Drive, never read by AI); `CLAUDE.md` coupling list (+ manifest `videos` key and `Videos/` folder); `SurveyOS-Antigravity-Prime-V2-KnowledgeBase/Changelog.md` (entry: both apps, tests, measured send time from Task 6, NOT DEPLOYED)
- Modify (Scan): its `CLAUDE.md` coupling list (same two items); `docs/release/` Play notes: Data safety → "Photos and videos: Videos — collected, stored in the user's own Google Drive, not shared"
- Test: Prime `src/app/privacy/__tests__/*` if a test pins the page text (update), else none.

- [ ] **Step 1: Edit** the pages and lists.
- [ ] **Step 2: Run** Prime `npx vitest run` (whole suite) and Scan `./gradlew :app:testDebugUnitTest` — expect all pass (Scan drift tests still green).
- [ ] **Step 3: Commit** in each repo: `docs(video): privacy, contract lists and changelog`.

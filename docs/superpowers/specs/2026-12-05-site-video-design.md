# Site video: film the vehicle in Scan, stamped like photos, kept on Drive

Date: 2026-12-05 (revised same day: phone camera app, no length limit) · Apps: SurveyOS Scan (films via the phone's camera app, stamps, sends) + SurveyOS Prime (lists) · Status: design; Tasks 1–3 built, Task 4 being reworked

## Why

Surveyors want short videos alongside their Spot, Final and RI photos: a damage that only shows when moving round it, an engine that will not start, a load as found. A video must carry the same proof as a photo: the date, time and place on the picture. Videos are big, so the file sent to Drive has to stay small, and sending it must not eat the surveyor's mobile data.

## Owner decisions (2026-12-05)

1. **Stamp on the picture, for the whole video**, not just a thumbnail. Clock runs second by second. **Editable like photos** until the video is sent.
2. **Film with the phone's own camera app** (revised): it gives better low-light and steadier video, and garages are dim. The camera app is **configurable** like for photos: long-press **Video** to choose which camera app films; the choice is remembered.
3. **No length limit.**
4. **Sound:** the camera app records sound; it is kept by default. The surveyor can switch sound off for a video later in Scan; it is then removed when the video is sent.
5. **Drive: Wi-Fi only, unless the surveyor taps Send now.** The surveyor chooses per video whether it goes to Drive at all.
6. **Prime lists videos and plays them from Drive.** Prime never downloads or moves them.
7. **Surveyor settings stay:** the chosen camera app, the photo stamp settings (used for videos too) and each video's own sound and send choices are kept until the surveyor changes them.
8. Assumed, owner may change: final file 720p; videos only from the camera app (no gallery pick); under Spot / Final / RI photos (valuation claims use Spot).

## Goals

- A **Video** button on Scan's Photos tab, next to Camera and Gallery, filing into the kind the kind chip shows (Spot / Final / RI). Long-press Video chooses the camera app.
- The stamp details (time, time source, location, address, style) kept as data beside the camera app's original video, so changing them is instant and free.
- One final file per video, made at send: stamp drawn into every frame, sound removed if off, encoded small (720p).
- Prime: a **Videos** card on the claim with name, length, date, sound mark and ▶ (opens the Drive file).

## Non-goals

- No stamp shown while filming (the phone's camera app draws its own screen). The stamp is seen in Scan's player and on the sent file.
- No video in the zip export, the photo sheet, the report, Portal Upload sets or any print.
- No AI on video (no Gemini, no transcript). Not in the walk-round.
- No video in Prime's own phone camera (Prime site capture stays photos only).
- No trimming, cutting or joining videos.
- No videos picked from the phone gallery (they cannot be stamped truthfully).
- No non-motor departments.

## Anti-goals (a failure even if it works)

- A video on Drive whose stamp differs from what Scan showed.
- A video that eats mobile data the surveyor did not agree to.
- A camera app that hands back no video, or an empty file, with nothing said.
- A surveyor's camera app or stamp choice forgotten.
- Prime freezing because it tried to download a video.
- The send pass slowed for photos and documents because videos are copied or hashed on every pass.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | **Phone's camera app (`ACTION_VIDEO_CAPTURE`); stamp, sound-off and shrinking done once, at send** | Best picture in dim garages, no new permission, same pattern as photos; no stamp while filming, big originals on the phone | **Picked by owner (revised 2026-12-05)** |
| B | Scan's own camera screen (CameraX), stamp shown live, filmed clean | Live stamp on screen and a small original, but weaker video in low light; needs the Camera permission | Rejected (built in Task 4 first, then dropped) |
| C | Scan's camera, stamp burned in while filming | Never editable | Rejected |

## Constraints

- Photos already go through the phone's camera app (`capture/PhotoCapture.kt`: `ACTION_IMAGE_CAPTURE` into a FileProvider file, optional chosen camera app in `Prefs.cameraPackage`, long-press Camera to choose, "didn't hand back a photo" handling). Video follows the same pattern with `ACTION_VIDEO_CAPTURE`.
- No new permission. No CameraX.
- Re-encoding uses Media3 Transformer (hardware encoder). minSdk 24 is fine. App download grows by roughly 2–3 MB.
- Camera apps often film 1080p or 4K. The original stays on the phone (needed for edits); the final file is always 720p.
- Drive uploads over 5 MB already use a resumable session, but an interrupted upload restarts the whole file (`DriveApi.uploadFile`). With no length limit, long videos make this riskier; Wi-Fi-first mitigates; mid-file resume stays a possible later improvement.
- `FileSync` stages (copies) every export file and md5s it on each pass. Videos must **not** go through it.

## Design — Scan (Android)

### Filming

- Photos tab bar: **Camera · Video · Gallery**. Video files into the kind on the kind chip.
- Tap Video: the same stamp prompts as Camera (`stampPromptFor`: location permission, location on, internet for the address) and the same location fix started on tap (`StampSession`). Then the camera app opens with `ACTION_VIDEO_CAPTURE` and `EXTRA_OUTPUT` = a FileProvider file in the claim's `videos/` folder. No duration or size limit is passed.
- **Long-press Video**: list of camera apps that can film (`ACTION_VIDEO_CAPTURE`); the pick is saved in `Prefs.videoCameraPackage`. Until the surveyor picks one: the photo camera app (`Prefs.cameraPackage`) if it can film, else the phone's default. An uninstalled choice falls back the same way (as photos do).
- Back from the camera app: a non-empty file → a `VideoEntity` is saved; cancelled → nothing saved, file removed; OK but no file / empty file (and no content URI to copy from) → "That camera app didn't hand back a video. Try again, or long-press Video to choose another camera app." and nothing saved. A camera app that returns a content URI instead of writing the file: Scan copies it into the claim's `videos/` folder (as photos do with `onCameraUri`).
- Length in seconds read from the file (`MediaMetadataRetriever`).
- Stamp: time = the moment Video was tapped (`TimeSource.CAMERA`), location and address from that tap's fix, style = the photo stamp settings (`Prefs.photoStampFor(true)`; off → the video is unstamped). A fix that lands after filming fills the stamp in without counting as an edit.
- Then one bottom sheet: **Send on Wi-Fi** (default) · **Send now** · **Keep on phone only**.

### Stored per video (Room table `videos`, built in Task 2)

`VideoEntity`: id, claimId, kind (spot / final / ri), number, file (the camera app's original, in app storage), startedAt, seconds, stamp fields as on `PageEntity`, hasSound (true for camera app videos), soundOn (true by default), sendChoice (none / wifi / now), driveFileId, sentVersion, editVersion, lastError, trashedAt.

A separate table, not `PageEntity`: pages become PDFs and JPEG exports, and a video must never land in either.

Numbers are per kind and never reused: a deleted video stays as trashed and its number counts (`Spot Video 1`, `Final Video 1` can both exist).

### Viewing and editing

- Videos show in the photo grid of their kind with a play mark and length.
- Tap → Scan's player (Media3 ExoPlayer) with the stamp drawn over it in step with the playback position, so it looks like the final file.
- Edit, same as photos: the time row, stamp style, **Sound off/on**, send choice, Delete (asks once; until sent, it is the only copy).
- Time, style and sound edits bump `editVersion`. If the video was already sent, the line under it says "Changed since sent · will send again" and it goes back in the send queue with its last choice.

### Send to Drive

- `VideoSender`, run by its own `VideoSendWorker` (its own network rule, so it cannot sit inside `DriveSendWorker`), never through `FileSync`. Videos go only when Drive send is set to Full; otherwise they wait and say so:
  1. Make the final file in cache with Media3 Transformer: stamp overlay drawn per frame from the stored stamp data and the frame time, sound removed when `soundOn` is false, scaled to 720p (portrait stays portrait), H.264 about 1.2 Mbps, AAC 64 kbps when sound is kept. Roughly 9 MB a minute (9.5 with sound).
  2. Upload to `Videos/` in the claim's Drive folder as `Spot Video 1.mp4`, `Final Video 2.mp4`, `RI Video 1.mp4`.
  3. First send: new file. Re-send after an edit: replace the content of the same Drive file id, so Prime's link stays the same.
  4. Delete the cache file. Record `driveFileId` and `sentVersion = editVersion`.
- **Wi-Fi only**: WorkManager `NetworkType.UNMETERED`; **Send now**: `NetworkType.CONNECTED`. Photos and documents keep their current rule.
- "Documents only" (within Full): videos still follow their own per-video choice.
- A final file that fails to encode shows "Couldn't prepare this video" on it with **Try again**, never a silent skip.
- Unsent videos count in the claim's waiting line, shown separately: `2 videos wait for Wi-Fi`.

### Manifest

`_surveyos-scan.json` gets an additive key, listing **sent videos only** (built in Task 3):

```json
"videos": [
  { "path": "Videos/Final Video 1.mp4", "kind": "final", "seconds": 74, "takenAt": "2026-12-05T11:05:00+05:30", "sound": true }
]
```

Videos are not in `files`, so older Prime ignores them and no Prime reader files them as documents. No sha256 (Prime never downloads them).

### Other Scan places

- Zip export and the text backup: videos left out.
- Safe copy to the phone's Pictures folder: not for videos in this version. Delete of an unsent video warns it is the only copy.
- Claim delete deletes its videos.
- Handover file `../SurveyOS Scan/docs/handover/prime-site-video.md` (written in Task 3).

## Design — Prime

- On **From Phone** (Drive import and the Drive-folder-only path), read the manifest's `videos`, find each file id in the folder listing (same as recordings), and save `claim.phoneVideos: [{ name, kind, seconds, takenAt, sound, driveId }]`, replacing the previous list. Zip imports have no videos.
- A listing failure follows the walk-round rule (retry once, then the sticky "Try again" message), never a silent empty list.
- **Videos card** on the Photos tab, after the photo cards, grouped Spot / Final / RI: `▶ Final Video 1 · 1:14 · 05 Dec 11:05 · 🔇`. ▶ opens `https://drive.google.com/file/d/<driveId>/view` in a new tab. No card when there are no videos.
- Prime never downloads, moves, prints or uploads videos to portals. A test proves `Videos/…` files are not imported as documents.
- Privacy pages (`/privacy`, `public/scan-privacy.html`): add videos (filmed by the surveyor with the phone's camera app, stamped with time and place, sound kept unless switched off, kept in the surveyor's own Drive).

## Cost and size

- No AI, nothing paid. Drive: about 19 MB for a 2 min video with sound; a free 15 GB Drive holds about 800.
- Phone: the camera app's original stays until the claim is deleted (needed for edits after sending): roughly 15–20 MB a minute at 1080p, 40–60 MB a minute at 4K.
- Send time: one re-encode, guessed at 30–60 s for a 2 min 1080p video on an ordinary phone (longer from 4K); measure on the owner's phone.
- Play Console: no new permission; Data safety gets "Videos" (collected, stored in the user's own Drive, not shared); privacy page updated.

## Left to the builder

- Media3 version; per-frame overlay with Media3 `OverlayEffect` + a bitmap from `StampDraw` (redrawn once a second, cached in between).
- Exact bitrates after a size/quality check on a real phone (target: a number plate readable at 2 m).
- How the player draws the overlay in step with ExoPlayer's position.
- Later, only if needed: mid-file resume for big uploads, a safe copy of videos, removing the original after a confirmed send.

## Impact on the other app

Both apps change. Scan: Video button via the phone's camera app, video camera app choice, `VideoEntity` (+ migration), player and edits, `VideoSender`, manifest `videos`, handover doc. Prime: read `videos`, `phoneVideos` on the claim, Videos card, privacy pages, test that `Videos/` is ignored as documents. Older Prime with a newer Scan: videos ignored safely (not in `files`). Coupling point to add to both CLAUDE.md lists: the manifest `videos` key and the `Videos/` folder.

# Site video: film the vehicle in Scan, stamped like photos, kept on Drive

Date: 2026-12-05 · Apps: SurveyOS Scan (records, stamps, sends) + SurveyOS Prime (lists) · Status: design, not built

## Why

Surveyors want short videos alongside their Spot, Final and RI photos: a damage that only shows when moving round it, an engine that will not start, a load as found. A video must carry the same proof as a photo: the date, time and place on the picture. Videos are big, so the file has to stay small, and sending it to Drive must not eat the surveyor's mobile data.

## Owner decisions (2026-12-05)

1. **Stamp on the picture, for the whole video**, not just a thumbnail. Clock runs second by second. **Editable like photos** until the video is sent.
2. **Sound off by default.** The video camera screen has a sound switch; sound can also be turned off later (before sending).
3. **Drive: Wi-Fi only, unless the surveyor taps Send now.** The surveyor chooses per video whether it goes to Drive at all.
4. **Prime lists videos and plays them from Drive.** Prime never downloads or moves them.
5. Assumed, owner may change: 720p, 3 min limit (warning at 2:30), videos only from Scan's own camera (no gallery pick), under Spot / Final / RI photos (valuation claims use Spot).

## Goals

- A **Video** button on Scan's Photos tab, next to Camera and Gallery, filing into the kind the kind chip shows (Spot / Final / RI).
- Scan's own video camera screen with the live stamp drawn over the preview, the sound switch, a timer and the 3 min limit.
- The stamp details (time, time source, location, address, style) kept as data beside a clean video, so changing them is instant and free.
- One final file per video, made at send: stamp drawn into every frame, sound removed if off, encoded small.
- Prime: a **Videos** card on the claim with name, length, date, sound mark and ▶ (opens the Drive file).

## Non-goals

- No video in the zip export, the photo sheet, the report, Portal Upload sets or any print.
- No AI on video (no Gemini, no transcript). Not in the walk-round.
- No video in Prime's own phone camera (Prime site capture stays photos only).
- No trimming, cutting or joining videos.
- No videos picked from the phone gallery (they cannot be stamped truthfully).
- No non-motor departments.

## Anti-goals (a failure even if it works)

- A video on Drive whose stamp differs from what Scan showed.
- A video that eats mobile data the surveyor did not agree to.
- A recording lost because the screen locked or a call came in (the part filmed so far must be kept).
- Prime freezing because it tried to download a video.
- The send pass slowed for photos and documents because videos are copied or hashed on every pass.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Phone's own camera app (`ACTION_VIDEO_CAPTURE`) | Quick, but no stamp on the picture, no control over size (often 1080p/4K, 20–60 MB a minute), sound cannot be switched off | Rejected |
| B | Scan's camera, stamp burned in while filming | Small file at once, but the stamp can never be edited and sound can only be removed by re-encoding anyway | Rejected (owner wants editable) |
| C | **Scan's camera films clean; stamp, sound-off and shrinking done once, at send** | Editable until sent, one look for photos and videos (same stamp drawing code); costs one re-encode on the phone at send | **Picked** |

## Constraints

- Scan today has no camera of its own (photos go through the phone's camera app) and no `CAMERA` permission. This adds CameraX and the `CAMERA` permission (asked on first Video tap).
- Re-encoding uses Media3 Transformer (hardware encoder). minSdk 24 is fine for both libraries. App download grows by roughly 3 MB.
- Drive uploads over 5 MB already use a resumable session, but an interrupted upload restarts the whole file (`DriveApi.uploadFile`). Wi-Fi-first keeps this acceptable.
- `FileSync` stages (copies) every export file and md5s it on each pass. Videos must **not** go through it.

## Design — Scan (Android)

### Entry

Photos tab bar: **Camera · Video · Gallery**. Video files into the kind on the kind chip. Before the camera opens, the same stamp prompts as Camera (`stampPromptFor`: location permission, location on, internet for the address) and the same location fix started on tap (`StampSession`).

### Video camera screen

- Full-screen CameraX preview, back camera, 720p (HD, falling back to SD on phones without it).
- The stamp drawn over the preview exactly as it will appear (reuses `StampDraw` / the photo stamp style for this claim), clock ticking.
- Big round record button; timer `0:42 / 3:00`; at 2:30 a gentle buzz and the timer turns amber; at 3:00 it stops and saves.
- **Sound** switch, off by default each time the screen opens (not remembered).
- Screen kept awake while filming. Leaving the app, a call or the screen locking stops and **saves** what was filmed so far.
- Filmed at about 3 Mbps (the clean copy, kept only on the phone) so the one re-encode at send still looks sharp.

### Stored per video (new Room table, DB migration)

`VideoEntity`: id, claimId, kind (spot / final / ri), file (clean `.mp4` in app storage), startedAt, seconds, the stamp fields as on `PageEntity` (takenAt, timeSource, editedAt, lat, lng, accuracyM, address, stamp style), hasSound (recorded with sound), soundOn (surveyor's current choice), sendChoice (none / wifi / now), driveFileId, sentVersion, editVersion.

A separate table, not `PageEntity`: pages become PDFs and JPEG exports, and a video must never land in either.

### Viewing and editing

- Videos show in the photo grid of their kind with a play mark and length.
- Tap → Scan's player (Media3 ExoPlayer) with the stamp drawn over it in step with the playback position, so it looks like the final file.
- Edit, same as photos: the time row (`StampTimeRow`), stamp style, **Sound on/off** (only if `hasSound`), Delete (asks once; until sent, it is the only copy).
- Any edit bumps `editVersion`. If the video was already sent, the line under it says "Changed since sent · will send again" and it goes back in the send queue with its last choice.

### Send to Drive

- After filming, one bottom sheet: **Send on Wi-Fi** (default) · **Send now** · **Keep on phone only**. The choice can be changed from the video's menu later.
- A separate `VideoSender` run by its own `VideoSendWorker` (its own network rule, so it cannot sit inside `DriveSendWorker`), never through `FileSync`. Videos go only when Drive send is set to Full; otherwise they wait and say so:
  1. Make the final file in cache with Media3 Transformer: stamp overlay drawn per frame from the stored stamp data and the frame time, sound removed when `soundOn` is false, H.264 720p about 1.2 Mbps, AAC 64 kbps when sound is on. Roughly 9 MB a minute (9.5 with sound).
  2. Upload to `Videos/` in the claim's Drive folder as `Spot Video 1.mp4`, `Final Video 2.mp4`, `RI Video 1.mp4` (number per kind, never reused).
  3. First send: new file. Re-send after an edit: replace the content of the same Drive file id, so Prime's link stays the same.
  4. Delete the cache file. Record `driveFileId` and `sentVersion = editVersion`.
- **Wi-Fi only**: the video work runs with WorkManager `NetworkType.UNMETERED`; **Send now** enqueues one run with `CONNECTED`. Photos and documents keep their current rule.
- "Documents only" (within Full): videos still follow their own per-video choice (they are never sent without one).
- Numbers per kind are never reused: a deleted video stays in the table as trashed, and its number counts.
- A video longer than the 3 min cap cannot exist; a final file that fails to encode shows "Couldn't prepare this video" on it with **Try again**, never a silent skip.
- Unsent videos count in the claim's "waiting to send" line (from the background-send work), shown separately: `2 videos wait for Wi-Fi`.

### Manifest

`_surveyos-scan.json` gets an additive key, listing **sent videos only**:

```json
"videos": [
  { "path": "Videos/Final Video 1.mp4", "kind": "final", "seconds": 74, "takenAt": "2026-12-05T11:05:00+05:30", "sound": false }
]
```

Videos are not in `files`, so older Prime ignores them and no Prime reader files them as documents. No sha256 (Prime never downloads them).

### Other Scan places

- Zip export and the text backup: videos left out (too big for WhatsApp; the backup holds lists, not media).
- Safe copy to the phone's Pictures folder: not for videos in this version (phone storage). Delete of an unsent video warns it is the only copy.
- Claim delete deletes its videos.
- Handover file `../SurveyOS Scan/docs/handover/prime-site-video.md`: the `videos` key, the `Videos/` folder, and that Prime must ignore `Videos/` as documents.

## Design — Prime

- On **From Phone** (Drive import and the Drive-folder-only path), read the manifest's `videos`, find each file id in the folder listing (same as recordings, `withDriveIds` / `listTree`), and save `claim.phoneVideos: [{ name, kind, seconds, takenAt, sound, driveId }]`, replacing the previous list. Zip imports have no videos.
- A listing failure follows the walk-round rule (retry once, then the sticky "Try again" message), never a silent empty list.
- **Videos card** on the Documents tab, after the photo cards, grouped Spot / Final / RI: `▶ Final Video 1 · 1:14 · 05 Dec 11:05 · 🔇`. ▶ opens `https://drive.google.com/file/d/<driveId>/view` in a new tab. No card when there are no videos.
- Prime never downloads, moves, prints or uploads videos to portals. A test proves `Videos/…` files are not imported as documents.
- Privacy pages (`/privacy`, `public/scan-privacy.html`): add videos (filmed by the surveyor, stamped with time and place, sound off unless chosen, kept in the surveyor's own Drive).

## Cost and size

- No AI, nothing paid. Drive: about 18 MB for a 2 min video; a free 15 GB Drive holds about 800.
- Phone: the clean copy is about 22 MB a minute and stays until the claim is deleted (needed for edits after sending).
- Send time: one re-encode, guessed at 30–60 s for a 2 min video on an ordinary phone; measure on the owner's phone before shipping.
- Play Console: `CAMERA` permission; Data safety gets "Videos" (collected, stored in the user's own Drive, not shared); privacy page updated.

## Left to the builder

- CameraX and Media3 versions; per-frame overlay with Media3 `OverlayEffect` + a bitmap from `StampDraw` (redrawn once a second, cached in between).
- Exact bitrates after a size/quality check on a real phone (target: a number plate readable at 2 m).
- How the player draws the overlay in step with ExoPlayer's position.
- Tests: Scan unit tests for the manifest `videos` key, the per-kind numbering, the send-choice → network rule, and the stamp-time-per-frame function; Prime tests for reading `videos`, the Videos card, and that `Videos/` never imports as documents.
- Later, only if needed: mid-file resume for big uploads, a safe copy of videos, longer than 3 min.

## Impact on the other app

Both apps change. Scan: CameraX video screen, `CAMERA` permission, `VideoEntity` + migration, player and edits, `VideoSender`, manifest `videos`, handover doc. Prime: read `videos`, `phoneVideos` on the claim, Videos card, privacy pages, test that `Videos/` is ignored as documents. Older Prime with a newer Scan: videos ignored safely (not in `files`). Coupling point to add to both CLAUDE.md lists: the manifest `videos` key and the `Videos/` folder.

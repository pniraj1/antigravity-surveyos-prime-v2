# 2026-12-09 — Slow load and storage: the remaining causes (Claude Code)

Owner: "yes fix them" (the open causes left by `2026-12-08-owner-issue-list.md`). No browser use (owner rule).

## Slow load
- **Sign-in round trips** (`useAuth.ts`): team check, session check, session write, profile read, profile read again ran one after another (5 trips). Now every read starts at once, the session write is not awaited, and `pullProfileFromCloud(uid, known?)` reuses the profile snapshot just read (re-reads only if bootstrap wrote to it). Kick listener is safe: Firestore shows the pending session write locally first.
- **Cloud badge** (`SyncStatusBadge.tsx`): read every claim WITH all photos every 15 s and after every save. Now reads index keys only (`getClaimStamps()` in `indexeddb.ts`: id + updatedAt from the `by-updated` index, no records loaded). Biggest find of the day.
- **Claims list** (`useClaimsLoader.ts`): every save re-read all claims with photos — twice (the window event and the BroadcastChannel, which also reaches the same tab). `saveClaim` now sends the saved claim in the event and `{type:'CLAIM_SAVED', id, tab}` on the channel; the same tab updates one row (`withClaim`), another tab reads one claim. Old `'CLAIMS_UPDATED'` string still means "read all".
- **Background sync** (`sync.ts` delta push, pull merge, flush; `drive/index.ts` backupAllPendingToDrive): load only the claims that need work via `getClaimsWhere(stampFilter)`.
- **Landing page** (`AuthGate.tsx`): `next/dynamic`, so signed-in users never download it.
- **Not done — Firestore persistent cache:** it would add another IndexedDB store, the opposite of the storage complaint, and the reads are now parallel. Add only if sign-in is still slow when measured.

## Storage
- **Recovered copies:** a sync conflict stashed a second full copy of every photo. The stash now leaves photos out (the live claim keeps them; restore already falls back to live photos). At most 3 copies kept per claim (`RECOVERED_PER_CLAIM`).
- **Storage Cleanup card** (subagent; `StorageCleanerSection.tsx`, new `src/lib/storage/cleanup.ts`): browser MB used / quota; MB for claims, old PNG photos, recovered copies, Drive queue; **Shrink old photos** (PNG → JPEG at upload size, one claim at a time, open claim skipped, re-read before write, only if smaller, `preserveUpdatedAt`); **Remove old data from other sign-ins** (`surveyos-v2` and other `surveyos-v2-{uid}` DBs, confirm first).
- **Not done — Drive queue:** it holds files still waiting to reach Drive; shrinking them would put smaller copies on Drive. It is capped at 500 MB, now shown in MB, and can be cleared from the card.

## Checks
- `tsc --noEmit` clean; vitest: see Changelog. New tests: `useClaimsLoader.test.ts` (withClaim), prune-storage (3 copies kept), `cleanup.test.ts` (6).
- Not browser-tested. Prime ↔ Scan impact: none (local browser storage and sign-in only).

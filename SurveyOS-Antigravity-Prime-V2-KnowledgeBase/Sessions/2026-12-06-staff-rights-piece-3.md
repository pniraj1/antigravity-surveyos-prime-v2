# 2026-12-06 — Staff rights, Piece 3 (Claude Code)

Goal: the admin caps which modules a firm may use; the owner sets what each staff member may open, issue, cancel and see.

- **Plan:** `docs/superpowers/plans/2026-12-06-rights.md` · **Commits:** `88ea9044e` ceiling + effective rights, `750620411` rules, `646fbefba` admin ceiling UI, `5650aaa6d` + `5430467fb` owner per-member rights, `7eeb45809` + `be218eeb2` earnings and invoice rights in the UI, Task 7 departments and Motor.

## Built
- `allowedModules` (admin-only profile key), per-member `modules` / `canAssignInvoice` / `canCancelInvoice` / `seesEarnings`, `useRights()` hook, rules for invoice create and cancel.
- Task 7: `availableDepartments(enabled, modules?)`; Workspace, DepartmentSwitch, DepartmentsSection and NewClaimDialog respect the rights. DepartmentSwitch still shows the one department link when Motor is off.
- Non-motor claims moved to the firm workspace (Task 1) so staff share them.

## Left
- DEPLOYED 2026-12-06 (hosting + firestore:rules on surveyos-v2-antigravity-in) with invoice restyle `be091587e` and theme greys `58c943802`; final-review fix wave `7c91e3fb7` (staff no longer see the rights editor; out-of-plan departments say so; saved modules kept; legacy members told to remove + re-add). NOT pushed, not browser-tested.
- Prime <-> Scan impact: none.

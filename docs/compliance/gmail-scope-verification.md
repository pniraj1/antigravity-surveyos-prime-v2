# Gmail restricted scope: verification pack

Prepared 2026-11-30. Nothing here has been submitted to Google.

- **Project:** Google Cloud 1081275209055. Its consent screen is "In production" and says "Your app requires verification".
- **Scope to verify:** `https://www.googleapis.com/auth/gmail.readonly`, which is a restricted scope.
- **Other scopes on the screen:** `drive.file` and `userinfo.email`. Both are non-sensitive.
- **Feature:** Payment Reconciliation tab (`src/components/tabs/PaymentReconciliationTab.tsx`).

SurveyOS Scan requests only `drive.file`, so this pack does not touch it (Prime↔Scan impact: none).

---

## 1. What the feature actually does (code audit)

| Question | Answer (from code) |
|---|---|
| When is Gmail asked for? | Only when the surveyor presses **Check Gmail** (`requestGmailToken`, `gmail-auth.ts`). It uses a separate token client from Drive. Paste Email and Drop Advice work without Gmail. |
| Token | GIS token client in the browser. The access token goes in `localStorage` (`surveyos_gmail_token`) with its expiry (~1 h) and is cleared on expiry or error. There is no refresh token and no server-side token. The account email (`userinfo`) is kept in `localStorage` for display. |
| Search query | `buildGmailSearchQuery` (`gmail-fetcher.ts`): `from:(<sender list>) (subject:payment OR subject:disbursement OR subject:remittance OR subject:fee OR subject:bill OR subject:advice) newer_than:<N>d` |
| Sender list | Surveyor-editable, in `localStorage`. It defaults to 10 insurer/bank CMS addresses (`sample-store.ts`). |
| **Narrowed in this change** | Before: with no usable sender emails, the query fell back to a mailbox-wide keyword search (`insurance OR insurer OR surveyor OR "payment advice"`). Now it always falls back to the default sender list, so every query is restricted to named payment senders. |
| Volume cap | Scope selector: 15/30/60/90 days with 10/25/50/100 emails. Custom range is capped at 180 days and 100 emails (`ScanScopeSelector.tsx`). |
| Fields read per email | `messages.get?format=full` returns the From, Subject and Date headers, the snippet, and the first `text/plain` body part. Attachment metadata is listed. Only the first PDF or ZIP attachment is downloaded (`attachments.get`). |
| Write access | None. The app does not send, label, modify or delete email. |
| Processing | Deterministic regex parsers run first (`deterministic-parsers.ts`). If they fail, the text or the first 3 pages go to the surveyor's chosen AI provider with the surveyor's own key (`callAIGateway`). |
| Server transit (**important for CASA**) | Gemini and other CORS-capable providers are called from the browser directly. **NVIDIA and Ollama are relayed through our Cloud Function `aiProxy`** (asia-south1, `functions/index.js`). It does not store or log the payload, but it does transmit it. If the surveyor has no key, the pool falls back to the admin master key from Firestore. The call still goes from the browser to the provider, but under the owner's provider account. |
| Browser storage | IndexedDB `surveyos-reconciliation` (`advice-cache.ts`): `processed-emails` (message ID, from, subject, date, status, UTR, matched claim) and `cached-advices` (extracted claim numbers, amounts, UTR, payment date, insurer name). There is no TTL. "Force full rescan" clears both stores. |
| Server storage | Raw emails and attachments: none. When the surveyor confirms a match, `feeBill` on the claim gets amount received, TDS, disallowed amount, UTR, payment date and source insurer name. Claims sync to Firestore (asia-south1) like any claim field and are deleted with the claim. |
| Human access | None by design. |

## 2. Privacy page

`src/app/privacy/page.tsx` now has:
- an "In short" bullet
- a data-collected bullet
- a Third-Party Services bullet
- a new **section 8A "Gmail Access for Payment Reconciliation"** covering what is read, why, where it goes (including the relay), what is kept, how to delete it, and the never-sold/no-ads/no-training/no-human-reading list
- the Limited Use sentence

The visible "Last updated" date moved to 30 November 2026. `PRIVACY_VERSION` (`src/lib/legal/versions.ts`) is **unchanged**. See open decision D5.

Google requires the privacy policy to be on the same domain as the homepage and linked from the consent screen. The Limited Use sentence used is the wording widely used by verified apps:

> Motor SurveyOS's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.

## 3. Scope justification (paste into Data Access → gmail.readonly → "How will the scopes be used?")

This replaces "We want to verify data and use it on our dashboard".

> Motor SurveyOS is used by IRDAI-licensed motor insurance surveyors in India to manage claim surveys and their fee bills. Insurers pay survey fees by bank transfer and email a payment advice (often a PDF) listing claim numbers, gross fee, TDS and the UTR number. The Payment Reconciliation screen uses gmail.readonly to find these advices and match each payment to the surveyor's own claims, so the surveyor can mark fees received and see short payments.
>
> Access is requested only when the user presses "Check Gmail". The search is always limited to a list of insurer and bank payment sender addresses that the user controls, with payment-related subject words, within a date range they pick (max 180 days, 100 emails). For each matching email we read the sender, subject, date, plain-text body and the PDF/ZIP advice attachment. We never send, modify or delete mail.
>
> Gmail is read directly from the user's browser. Only the extracted payment figures are saved to the claim the user confirms. We do not sell the data, use it for ads, or let people read it.
>
> A narrower scope does not work. gmail.metadata cannot read the body or attachments, which hold the figures. gmail.send and gmail.compose do not read mail. The advice comes from the insurer, so drive.file cannot reach it.

(About 1,270 characters. If the field rejects it, shorten the last paragraph first.)

## 4. Demo video shot list

Google's rules:
- Upload to YouTube as **Unlisted**.
- Use **English** throughout. Set the consent screen's language picker (bottom-left) to English.
- Use the same app name and branding as the consent screen.
- Show the OAuth client ID in the address bar.
- Show every sensitive or restricted scope in use.

Use a test Gmail account that holds a few real-looking insurer advices (redact real insured names), and record at 1080p with the browser address bar visible.

1. **Title card (3 s):** "Motor SurveyOS — Payment Reconciliation — gmail.readonly".
2. **Homepage:** open `https://surveyos.in` (the verified domain) and scroll to the Privacy Policy link. Open it and scroll to **section 8A**. Pause on the Limited Use sentence.
3. **Sign in** to Prime, open **Payment Reconciliation**, then open the sender list (SenderManagerModal) and show it holds only insurer/bank addresses.
4. **Pick a range** in the scan scope selector (e.g. "Last 30 days (25 emails)").
5. **Press Check Gmail.** The Google consent window opens.
   - Click into the address bar and **zoom on `client_id=…apps.googleusercontent.com`**. It must match the client ID in the Cloud console (`NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID`).
   - Show the app name, then expand the scope details so "Read your email messages and settings" (`gmail.readonly`) is visible.
   - Click **Allow**.
6. **Scan progress modal:** show it listing, fetching and extracting the emails.
7. **Results:** a matched row with the claim number, the UTR, and billed vs received amounts. Open the source email in Gmail side by side to show that the figures come from it.
8. **Confirm & Settle:** show the claim's fee bill now has the amount received, TDS and UTR. This is the only data kept.
9. **Data control:** press "Force full rescan" to show the cache is cleared. Then open `myaccount.google.com/permissions` and show where the user revokes access.
10. **Drive scope (non-sensitive, optional):** a short clip of a report going to Drive, so every listed scope is covered.

## 5. Domain verification for surveyos.in

Brand verification must be published before data-access verification can start. Its result goes stale after 7 days, so do branding first and submit data access right after.

1. **Search Console:**
   - Add a **Domain property** `surveyos.in`.
   - Add the TXT record at the DNS host.
   - Wait for "Ownership verified". Use a Google account that is **Owner or Editor on project 1081275209055**.
2. **Cloud console → Google Auth Platform → Branding:**
   - Set **Authorised domains** to add `surveyos.in`. Keep `web.app`/`firebaseapp.com` only if sign-in redirects still use them.
   - Set the application homepage to `https://surveyos.in`. It must be public, describe the app, and not be just a login page.
   - Set the privacy policy to `https://surveyos.in/privacy` and the terms to `https://surveyos.in/terms`. The homepage must link the **same** privacy URL.
   - Check the app name, the logo (a new logo triggers brand review), the support email and the developer contact.
3. **Check:**
   - `surveyos.in/privacy` serves the new section 8A. This needs a hosting deploy (D1).
   - The `canonical` in `privacy/page.tsx` points at `motorsurveyos-in.web.app`. Switch it to `surveyos.in` if that is now the public domain (D4).
4. **Submit brand verification**, wait for "Verified", then submit data access with the justification (§3), the video link (§4) and the CASA plan (§6).

## 6. CASA security assessment

- **When required:**
  - Google's restricted-scope page says an assessment is needed if you *"store or transmit restricted scope data on servers"*.
  - Its security-assessment page says restricted-scope apps *"must undergo an annual security assessment"*, with no server qualifier.
  - Prime fetches Gmail in the browser, but the **`aiProxy` relay transmits email content on our server** whenever NVIDIA or Ollama is the chosen provider. Matched figures (derived data) are also stored in Firestore.
  - Plan on CASA being required. Claiming the client-only exemption would need the relay blocked for Gmail-sourced content (D3), and Google may still assign an assessment.
- **Level:** Google assigns the app to AL1 (Tier 2, lab-verified scan) or AL2 based on user count and scopes. A small app normally lands on AL1. Once at AL2, an app stays there.
- **Frequency:** at least every 12 months from the Letter of Validation. Adding a new restricted scope may force a re-assessment.
- **Cost:** the developer pays the lab. Prices below are from vendor pages checked 2026-11-30; get a written quote.

| Lab | AL1 (Tier 2) one-time per app | AL2 |
|---|---|---|
| TAC Security | ~US$540–855 (sources differ by date) | ~US$5,400 |
| Secusy | US$499 basic / 599 advanced / 999 express / 3,000 managed | US$2,999 + US$500 TrustCB fee |

  - **Budget:** about **US$500–1,000 a year (≈ ₹45k–90k)** for AL1, plus fix-up effort if the scan finds issues.
  - That is a real recurring cost against the "practically free" goal (D2).
- **Time:** labs quote days to a few weeks for an AL1 scan and report. Google's review adds weeks on top. Budget **4–8 weeks** end to end.
- **What labs check:** an OWASP ASVS-based scan of the web app plus a self-attested questionnaire. Expect questions on:
  - the CSP
  - token storage in `localStorage`
  - Firestore rules
  - the Cloud Functions (`aiProxy`)

## 7. Interim: the 100-user cap

Until verification completes, an app that shows the "unverified app" screen is limited to **100 new users in total** for the unverified scope. Google's page describes no reset.

Each surveyor who connects Gmail clicks through "Google hasn't verified this app" (Advanced → Go to …). Those 100 slots are therefore enough for owner testing and early surveyors. To make the most of them:
- Keep Payment Reconciliation's Paste Email / Drop Advice paths prominent. They need no Gmail scope.
- Tell early surveyors to expect the warning screen.
- Users who never press Check Gmail never hit the warning and do not use up the cap. Gmail is requested on its own, not at sign-in.

## 8. Alternative with no Gmail scope: forwarding filter → inbound mail parser

**Idea:**
- Each surveyor gets an address such as `pay-<code>@surveyos.in`.
- In Gmail they add that address under Settings → Forwarding (Gmail emails a confirmation code to it).
- They then create a filter: `from:(<insurer senders>) subject:(payment OR advice …)` → Forward to that address.
- A **Cloudflare Email Routing + Email Worker** on surveyos.in receives the mail.
- The Worker parses the MIME (e.g. `postal-mime`), keeps the body and the PDF, and writes a pending advice for that surveyor (Firestore asia-south1, short TTL).
- Prime pulls pending advices into the same reconciliation pipeline and deletes them once read.

| | Gmail scope (current) | Forwarding + inbound parser |
|---|---|---|
| Google verification | Restricted-scope review, video, domain | **None**. No Google scope at all. |
| CASA | ~US$500–1,000 every year | **None** |
| Running cost | ₹0 | ₹0 on Cloudflare free tiers (Email Routing is free; Workers free tier is 100k requests/day). Firestore writes are negligible. |
| Build effort | Done | ~2–4 days: Worker + per-surveyor address mapping + pending-advice pickup + forwarding-confirmation-code display + setup guide. Needs surveyos.in MX on Cloudflare (D6). |
| Surveyor setup | One click on a consent screen (plus the unverified warning until verified) | Two fiddly Gmail steps per surveyor: confirm the forwarding address, then create the filter. A sender change means editing the filter. |
| History | Can scan back up to 180 days | Only mail that arrives after the filter exists, unless the surveyor forwards old advices by hand |
| Works with | Gmail only | **Any** mail provider (Outlook, Rediffmail, company mail) |
| Privacy / DPDP | Emails stay in the user's Gmail. We see only what the browser sends to AI. | **We receive and briefly store email content on our server.** That needs a privacy-page section, a short TTL, and processor duties under DPDP. |
| Failure modes | Token expiry (re-consent popup) | Forwarding silently stops if the filter breaks. SPF/DMARC forwarding quirks. Spam risk on public addresses (use unguessable codes). |

**Recommendation:**
- Keep the Gmail scope (the owner's decision) for the first 100 users.
- Treat forwarding as the fallback if CASA cost or Google review becomes a blocker. It removes the annual fee but adds setup friction and makes us hold email content.

## 9. Open owner decisions

- **D1. Deploy the privacy page.** It is committed on `main` but not deployed. It must be live on surveyos.in before submitting.
- **D2. CASA budget.** Accept about US$500–1,000 a year, or switch to forwarding (§8).
- **D3. aiProxy relay.** Should Gmail-sourced advices be blocked from NVIDIA/Ollama (browser-direct providers only)?
  - For: it shrinks the server-transit argument and the CASA scope.
  - Against: it is a small code change in `payment-advice-extractor.ts`, and surveyors whose only key is NVIDIA lose AI fallback for Gmail advices. The deterministic parsers still run.
- **D4. Public domain.**
  - Make surveyos.in the homepage and privacy URL on the consent screen.
  - Switch the privacy page canonical away from `motorsurveyos-in.web.app`.
- **D5. Privacy version.** Bump `PRIVACY_VERSION` so signed-in surveyors are notified of the new Gmail section (section 12 promises notice on material change), or treat it as non-material because the feature is opt-in.
- **D6. Only if forwarding is chosen:** is surveyos.in's DNS on Cloudflare?
- **D7. AI training risk.**
  - Google's Workspace/Gmail API rules restrict using Gmail data to train generalised AI models.
  - Free-tier Gemini API terms let Google use prompts to improve its products. That applies to surveyors on free Gemini keys and to the admin master-key fallback.
  - Decide whether to (a) say so in the in-app Gmail prompt, (b) require a paid-tier key for Gmail advices, or (c) rely on the deterministic parsers only for Gmail-sourced mail.
  - A reviewer may ask about this.
- **D8. Cache TTL.** IndexedDB reconciliation records have no expiry. Consider auto-clearing settled records after, say, 180 days to match the stated scan window.

## Sources (checked 2026-11-30)

- Google, Restricted scope verification: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- Google, Security assessment: https://support.google.com/cloud/answer/13465431
- Google, Verification requirements (demo video, homepage, privacy policy): https://support.google.com/cloud/answer/13464321
- Google, Unverified apps (100-user cap): https://support.google.com/cloud/answer/7454865
- Google API Services User Data Policy: https://developers.google.com/terms/api-services-user-data-policy
- Secusy CASA pricing: https://www.secusy.ai/blog/google-casa-assessment-cost
- TAC price reports: https://note.com/fair_badger8042/n/n87d94041ea6e , https://bright-softwares.com/blog/en/google-workspace/the-50000-gmail-add-on-myth-what-google-s-casa-certification-really-costs

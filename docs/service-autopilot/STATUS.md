# Voice & AI keys managed from Settings & Integration — 13 December 2026

**What it does.** "Voice & AI services" is now first on Settings & Integration. For ElevenLabs and Anthropic it shows:
- the status (Working / Key rejected / Key ID, not a key / Not set / Can't reach service)
- a masked hint (last four characters) and the time of the last check
- what a CRE should do ("Ask your admin: the ElevenLabs key was rejected")

Under "Admin · Update key" you can Test, Save & apply, Save anyway (only when the provider can't be reached) and Remove. The AI card also has a "Use AI assistant" switch (`AI_PROVIDER`).

**No restart.**
- A save writes `backend/service-autopilot/.env` atomically (temp file + rename, retried while Windows holds the file; no backup copy of old keys). It changes only the target lines and keeps comments, order and line endings.
- Only after the write succeeds does it update `process.env`.
- Voice reads the key on every request, and its status cache is now keyed to the key.
- AI swaps the provider in place (`AgentRuntime.useProvider`). Each run keeps the provider it started with, so AI work already running finishes undisturbed.
- Open CRE tabs recover by themselves: a failed voice status is re-checked every 30 s and on a mic click ("Check again"), and immediately in any tab of the same browser (BroadcastChannel `sa-credentials`).

**Safety.**
- A key is checked with a free provider call before it is saved: an ElevenLabs single-use token, or Anthropic's model list. A rejected key or a pasted key ID changes nothing.
- Keys are never returned, logged or rendered.
- Values that could inject `.env` lines are refused.
- Requests must come from a loopback Host and Origin. JSON is required, and there is a limit of 10 checks a minute.
- **Blocker before any shared or network deployment:** there is no login, so anyone who can open the app on this computer can *replace* a key (but never read one). This page must sit behind admin authentication before deployment.

**Routes.** `GET /settings/credentials[?refresh=1]`, `POST /settings/credentials/test`, `PUT /settings/credentials`, `DELETE /settings/credentials/:service`.

**Not included (next).**
- voice ID / TTS model fields
- encrypting keys at rest
- key history

The free test proves Speech to Text access only; a restricted key without Text to Speech falls back to text replies.

**Needs one backend restart** to load this feature; after that, key changes never need a restart.

# Voice: mic journey fixed end to end — 13 December 2026

**Root cause.** The live check (headless Chrome, fake microphone) showed the microphone, audio engine and worklet all work. ElevenLabs rejects the server key: the single-use token call returns **401 invalid_api_key**. The UI turned this, and every other failure, into "Could not access your microphone". **Action for the owner:** put a valid key in `ELEVENLABS_API_KEY` (backend `.env`) and restart the backend.

**Fixes.**
- **Precise failures:** every failure now has a stage (`permission`, `no-device`, `device-busy`, `audio-engine`, `service`, `connection`, `timeout`, `no-speech`) and a plain message with the fix. The backend returns `VOICE_KEY_INVALID` and `VOICE_PROVIDER_UNREACHABLE`. `console.warn` logs only the stage and the error name.
- **`GET /voice/status`:** it checks the key with a free token mint, cached 10 min when ok and 60 s on failure. The mic is disabled up front with the reason when the key is invalid or missing. An old backend (404) means "allow".
- **Microphone handoff:** the header wake listener now releases the device before the assistant microphone opens (`acquireVoiceInputAsync`, 600 ms cap). It doesn't restart while an error popup is open.
- **Faster start:** the token and microphone are requested in parallel. The spoken greeting is gone (text only): it saves 1–3 s and a TTS call, and avoids the microphone hearing it.
- **Popup:** a live level meter, "Using: <microphone>" with a Change menu (remembered; falls back to the default if unplugged), a "we can't hear you" hint after 10 s of silence, and Retry / Type instead.
- **Blocked-network fallback:** when the live WebSocket is blocked before the session starts, the assistant switches to recording automatically. A silent live session is *not* retried, so no billed upload of silence is made.

**Verification.**
- Module tests: 256 passed, 1 skipped. Typecheck and build are clean.
- Backend: build OK and tests 281/281.
- Headless Chrome with the fake microphone: the current backend shows the precise service message; the invalid-key state disables the mic with the reason; the blocked socket falls back to recording.
- An independent review found 6 issues, all fixed.
- **Pending:** a real-headset check after the key is replaced and the backend is restarted.

# Sprint 6.1 — Customer screen v2.1: right order, recall and hex alerts, redesigned popups — 13 December 2026

**Order (what the CRE sees first).** One status line holds the lead stage, the alert chips and Do-not-disturb. It is followed by "Why we're calling" (needs, with open recalls and ECU updates pinned at the top), then the call script built from those items, then a collapsible "Coming up & contracts" section. "Next follow-up" shows only when one exists.

**Recall and hex (ECU software) updates.** Modelled on the job card create screen.
- **Contract:** `Vehicle` gains optional `recalls[]` and `softwareUpdates[]`, mirroring the job card shapes.
- **Backend:** zod schemas (`recallSchema`, `softwareUpdateSchema`); the seed covers about 15% of vehicles with recalls and 20% with updates.
- **Backfill:** `scripts/realistic-demo-recalls.mjs`, with a backup, one transaction, protected-table hashes and idempotency. Asha always gets an open safety recall and a pending update.
- **Customer screen:**
  - red Recall and green Software update chips, each opening a popover with severity, parts, labour, and the version from → to
  - a "Safety first" script block that comes before everything else
  - booking that receives the items as "Work to be done" (sent as concerns text)

**Popups.**
- **Book appointment:** two columns; a 7-day strip with an open-slot count per day (two 7-day calendar requests, because the API maximum is 7 days). Slots are grouped by part of day, and the reason is shown when Free is not available. "Work to be done" and "Customer said" chips (which replace the agreed checkbox) feed a live summary and one Book button. It opens on the first day that has slots.
- **Log call:** replaces the old Record Interaction form. It has outcome chips, "Just now", per-need Interested/Not now/Declined, and smart callback or retry times. Unanswered calls write a retry suggestion into the notes, because the backend forbids callbacks for them. There is a live summary and one Save. "Save call & book" saves first, then opens booking.
- **AI:** language chips in the script header replace the Personalise drawer. The call is billable and runs on click only, and its result replaces the script in place.

**Review fixes.**
- **Callback hold:** saves use purpose `callback` when the customer has an open callback task, because otherwise the backend's `FUTURE_CALLBACK_HOLD` would reject them.
- **History paging:** ticks, work toggles and AI drafts are keyed on customer + vehicle, so paging through history no longer wipes them.
- **Activity reloads:** the previous activity is kept while activity reloads, and the booking deep link waits for activity.
- **AI script:** it uses the items shown in the script, and a request still in flight is cancelled when those items change.
- **Concerns text:** the CRE's typed concerns are never cut by campaign labels.

**Pending:** a backend restart (so the new vehicle fields are accepted), then running `realistic-demo-recalls.mjs`.

# Sprint 6.0 — Customer screen v2: profile, guided call, booking and Do-not-disturb — 12 December 2026

**Layout.** `Customer360Page` is rewritten as 3 columns: profile, call workspace and actions. Below 800px it stacks, with the work column first.
- **Profile rail:** badge (`customerBadge`), tap-to-call, language and best time, a vehicle switcher, personal details (hidden when empty), the last 3 NPS faces, and relations.
- **Work column:**
  - Alert chips (complaint, repeat complaint, technical review, low NPS, restriction).
  - A lead stage *derived* from activity: Open → Contacted → Callback set → Appt. booked → Closed.
  - A Do-not-disturb switch.
  - A rules-based **call script**: free, instant, with variables highlighted, and the language shown honestly. "Personalise with AI" opens the existing Copilot on click only.
  - Selectable needs with chips.
  - Key dates (service due, cover end, birthday or anniversary).
  - Contract cards (Active/Expired) with Renew.
- **Action rail:** next follow-up, permission-aware channels, `Follow-up` (the existing `EngagementForm` in a drawer) and `Book appt.`, plus accordions for complaints, future advice, past activities (with Reschedule/Cancel), service history (paged) and notes.
- **Removed:** the raw-JSON evidence blocks. Evidence now opens as a readable drawer.

**Booking dialog (`BookAppointmentDialog`).** Built with the appointment-screen chip styling and the existing `saveEngagement`:
- date, slot, service and linked-need chips; one "What did the customer say?" field; "Customer called us" mode for DND customers
- an existing appointment → Reschedule instead
- a 409 conflict is handled according to its cause: slot, vehicle or source
- service-type mismatch is guarded before saving
- Calendar `bookSlot`/`bookDate` open it preselected, and the link is cleared when the dialog closes

**Do-not-disturb.** New `POST /customers/:id/do-not-disturb` (`setDoNotDisturb` in the CRM repository):
- **On:** denies every permission, plus customer-level deny rows for every channel and purpose. It saves a snapshot, records who and why, and re-evaluates.
- **Off:** restores the snapshot exactly.
- **Dialog:** reason chips plus a remark (`DoNotDisturbDialog`).
- **Older backend:** if the backend predates the endpoint, the UI says so instead of failing.

**Data.**
- `Customer.personal` and `Customer.contactPreference` are optional fields.
- The seed generates personal data.
- `scripts/realistic-demo-profiles.mjs` backfills the live DB: personal data, realistic names, emails (`@example.in`) and Pune/Mumbai addresses. It takes a backup first, runs in one transaction, checks protected-table hashes, and is idempotent. A reseed restores the demo values.
- NPS is stored as demo `personal.feedback` linked by job card number, because service history is protected evidence.

**Known limits.**
- The script is in English only; AI handles other languages.
- Saving a full profile through `PUT /customers/:id` can overwrite `contactPreference`.
- Turning DND off restores the pre-DND permissions, so any permission changes made during DND are dropped.

**Verification.** Module tests 214 passed / 1 skipped, plus the isolated build. Backend build and 280/280 backend tests. Headless-Chrome screenshots at 1440, 1280 and 390 px, including the dialogs and the Calendar deep link; Today, Opportunities and Calendar were re-shot for regressions. An independent review agent ran, and its 6 confirmed findings were fixed.

# Sprint 5.1 — Opportunities v2: chips, badges, Growth header, realistic demo data — 12 December 2026

- **Header:** now uses the Growth shell. The floating totals line is replaced by Growth-style KPI cards:
  - Known value
  - Customers
  - Needs, split by category
  - Avg per customer
- **List headline chip:** shown only for assistant/drilldown lists.
- **Customer badges:** `customerBadge` assigns one badge per customer, rules-based, with the reason on hover.
  - Order: At risk (complaints, lapsed or technical) → Premium (known value ≥ ₹15,000, `PREMIUM_VALUE_PAISE`) → Growing (free-to-paid) → New (first free stage).
  - At risk and Premium are filled; Growing and New are outline chips.
- **Columns:** chips instead of sentences.
  - Customer: name, badge, then model · registration and a coverage chip.
  - Coming for: need title (reason in a tooltip), urgency chip and offer chip.
  - Due: relative ("Today", "5 days late"), then the date.
  - Value: Free/Pending chips, and "Total ₹X".
  - Contact & next step: icon readiness and one action.
- **Removed:** "+N more needs", "No plans yet", "of ₹X customer total".
- **Tooltips:** MUI tooltips replace native titles.
- **Model names:** come from `useVehicleDetails` (cached, 4 at a time).
- **Demo data:** `backend/service-autopilot/scripts/realistic-demo-vehicles.mjs` is a one-off, idempotent script with a backup and protected-table hash assertions.
  - Replaces "DEMO R…", "DEMO P02 LAPSED" and "GS…" registrations with fictional Indian-format plates, and recomputes `registration_normalized`.
  - Renames the models and variants to "Aria 1.2 Petrol", "Aria EV", "Aria ZX" and "Aria EV Plus".
  - Seeds are unchanged, because backend tests assert the "DEMO R…" lookups. **A reseed brings the placeholder values back**; rerun the script afterwards.
- **Known limit:** the catalog has only 2 models, so most rows read "Aria 1.2 Petrol".

# Sprint 5.0 — Opportunities work list — 12 December 2026

`OpportunityWorkspace` (also used by `/customers`) goes from 9 stacked bands to 4.
- **Header:** search · Filters (n) · Refresh.
- **Context line:**
  - A readable list headline built from the query, e.g. "Paid service · Overdue", with a × to clear it. This replaces "AI query".
  - Totals: customers · needs · known value.
- **Toolbar:** underline tabs (Priority, Service, Contracts, Advice, Relationships) plus a "Mine only" switch. Quick chips (Due today, Overdue, Upcoming, Needs review, Can’t contact) sit inline with the removable active filters and a single Clear all.
- **Grid:** 5 columns in Today's language, using the shared Today helpers:
  - Customer: with "+N more needs" and "Has …".
  - Coming for: urgency, reason, and a "Then offer" cue.
  - Due.
  - Value: the need's value in need lists, the customer total in customer lists; never ₹0.
  - Contact & next step.
- **Removed:** status chips, per-row evidence dumps, demo-contact text, limitation sentences (now an ⓘ tooltip) and the demo-identity paragraph.
- **Fixed:** literal "?" placeholders.
- **Footer:** "1–25 of N" plus freshness.
- **Drawer:** grouped into Need / Contact / Contracts / Advice / Dates, with the Reference IDs collapsed. The 28 keys are unchanged.

The grid id moved to `-v2`, so saved layouts reset once. Query, URL and navigation logic is unchanged. Presentation lives in the new `OpportunityPresentation.tsx`. Verification: 14 files, 187 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending.

# Sprint 4.8 — Today greeting — 12 December 2026

The Today greeting now follows the real clock in IST. It refreshes every minute, where it previously used the synthetic business time. Beneath it is one short line pointing to the next useful step: callbacks waiting, customers ready to contact, or all clear. The counts come from loaded records only. Verification: 14 files, 182 passed / 1 skipped; isolated typecheck and build passed.

# Sprint 4.7 — Today chronology and consistency — 12 December 2026

- **Encoding fix:** fixed mis-encoded separators in `TodayWorkspace.tsx` ("Â·", "â€¦"), introduced by an earlier PowerShell edit. A test now guards all Today sources.
- **New order:** greeting → assistant → KPIs → worklist with a 320px right rail (Do next, then Today at the workshop) → "Where your potential is · this month" chart → data freshness.
- **Customers to engage KPI:** now scrolls to the worklist instead of opening the same Growth page as Known potential.
- **Consistency:** the rail is a borderless stack of equal cards with a stacked Do next row. Section titles are unified at 16/600. Loading uses a skeleton.
- **Tablet (≤1180px):** the rail stacks above the worklist.

No data, link, rule or other-screen change. Verification: 14 frontend test files, 181 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending.

# Sprint 4.6 — Today at the workshop — 12 December 2026

The "Workshop capacity" and "Today's schedule" cards are merged into one panel, `TodayWorkshopPanel`, with a single Calendar link.
- **Capacity line:** "N open places today · next 10:00 am".
  - Orange "Only N left" when 25% or less remains; red "Fully booked".
  - The sharing caveat moves to an info icon.
- **Free times:** shown as chips that can be read out on a call (partial slots show the places left). This replaces the 100% green bar.
- **Timeline:** one list of visits and callbacks/reviews, overdue first.
  - Customer names replace the raw commitment text, which moves to a tooltip.
  - Top 4 rows, then "+N more".
  - The KPI focus views still work.
- **Empty state:** "Nothing booked yet" plus "See N customers ready to contact", which switches the worklist to that tab (new optional `segmentRequest` prop).
- **Do next:** no longer lists capacity, so capacity shows once in detail; the KPI stays as the summary.

No API, booking-rule or other-screen change. Verification: 14 frontend test files, 180 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending.

# Sprint 4.5 — Today "Do next" — 12 December 2026

The "Recommended actions" panel is now "Do next", a compact list where each row is one clickable link.
- **Rows:** each has a verb-led title with the count ("Contact 5 customers · paid service overdue", "Win back 1 expired plan", "Re-check 4 postponed repairs", "Resolve 1 complaint first") and one urgency tag. Only ₹ values are bold; counts are muted.
- **Reasons:** the explanatory sentences are now tooltips only.
- **Header:** shows "N actions · ₹X known value".
- **Order:**
  1. Complaints, then technical concerns.
  2. Time-critical items, by value.
  3. Deferred advice.
  4. Capacity.
- **Highlight:** the first row is highlighted.
- **Provenance:** stays available through an info icon ("Rules-based…, not generated by AI").
- **Failed Growth load:** now shows "Couldn’t load your priorities" with Retry instead of a false "nothing urgent". All rows are shown (up to 6).

Same populations, rules and drilldown links. Verification: 14 frontend test files, 177 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending.

# Sprint 4.4 — Today worklist call plan — 12 December 2026

`TodayWorklist` is decluttered so a CRE can decide at a glance.
- **Customer zone:**
  - The customer name.
  - The vehicle model and registration, shown once (from the existing read-only customer detail, fetched for visible rows only), plus "+N vehicles".
  - "Already has": contracts judged by date against the business date, e.g. "Has RSA · expired 30 Nov".
- **"Coming for" zone:**
  - The need, its urgency and a one-line reason.
  - A visit status from a read-only 7-day calendar: booked visit, agreed callback or "Not booked".
  - One "Then offer: {best next need} · ₹X" cue. The "Also offer" pills are removed.
- **Value:** the customer total with "N needs" (plus "N unpriced"). "This need ₹X" is removed.
- **Call plan (expanded):**
  - A ranked basket: the opening need, then "Best next", with value bars. Free and Pending are shown as such, never ₹0. Top 5 shown, then "+N more".
  - "Before you call" facts: speak, reach via, watch, already has, visit.
  - The duplicate action button and the repeated blocks are removed.
  - The whole row toggles the plan.
- **Complaint, technical and internal rows:** no basket and no offer cue.

`ProductWindow` gains optional `name`/`category` (type only). No backend, contract, assistant or other-screen change. Verification: 14 frontend test files, 177 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending: no browser tool was available.

# Sprint 4.3 — Today decision worklist — 12 December 2026

The Today grid table is replaced by `TodayWorklist`, titled "Who to contact today":
- **Header and tabs:** a summary header (customers, known value, pending estimates) and segment tabs that partition the loaded list exactly: All, Ready to contact, Review first, Recovery.
- **Rows:**
  - An urgency rail colour.
  - Customer, vehicle and preferred language.
  - The need with its urgency and a one-line reason.
  - "Also offer" pills for the customer's other current, eligible, open needs (the same population as `summary.knownValuePaise`).
  - The customer's known value. Free service is shown as a retention visit or as "Free visit opens N more needs", never as ₹0 value.
  - Contact readiness naming the actually permitted channel, or Do not contact / Permission unconfirmed / Internal only.
  - The existing action link (exact customer, vehicle and opportunity).
- **Call brief:** an inline, deterministic brief: open with, also offer (with values), known value, speak in, reach via or restriction reasons, and watch-out signals.
- **Paging:** "Show more" replaces the arrows.
- **Styling:** one scoped type scale.

No backend, contract, assistant or other-screen change. Live read-only check for Alia: 26 customers, segments 14 / 11 / 1, list value ₹2,93,342 (matches Growth). Verification: 14 frontend test files, 171 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending: no browser tool was available.

---

# Sprint 4.2 — Composer, comparison and expanded workspace — 12 December 2026

The composer keeps the asked question after typed, suggested or voice questions (retries keep the current draft) and has a Clear (×) control. When the AI returns 2–4 result populations, comparison chips replace the dropdown; each chip shows its validated value, customers and a relative bar. In the urgency mix, unpriced needs show "Estimate pending" rather than ₹0, and the chart compares need counts unless at least two segments carry known value. The expanded conversation is now a two-pane workspace:
- Question bubbles and answer cards with an assistant marker.
- A welcome screen with question cards.
- A live Business snapshot rail with CRE potential, the six-category value mix and attention populations, all from the Growth aggregates. Selecting a rail item asks the assistant.

The rail is hidden in customer context and on narrow screens. No backend, contract or voice change. Verification: 14 frontend test files, 166 passed / 1 skipped; isolated typecheck and build passed. Rendered acceptance is pending: no browser tool was available.

---

# Sprint 4.1 — Insight-first assistant results — 12 December 2026

Per the user's direction, the Today header now shows only the greeting and Refresh (date and Demo marker removed). The composer and expanded conversation use a 12px radius; the suggestion buttons use 8px. Assistant result cards on every assistant surface are now insight-first:
- They default to the first populated query result. This fixes the "0 / 0 / ₹0" card shown next to an answer about 6 customers.
- They show a one-line takeaway; the full explanation remains in the expanded evidence.
- Value tiles: expected revenue, customers, opportunities and average per priced opportunity.
- An urgency donut built from per-timing full-population queries, with the remainder shown explicitly, or a category mix when timing is not applicable.
- A slot capacity chart, an empty state that offers the populated result, and Open and Download (existing CSV export) actions.
- Customer record rows are removed from results.

No backend, contract or voice change. Verification: 14 frontend test files, 164 passed / 1 skipped; isolated typecheck and build passed with the inherited chunk warning. A live read-only check of paid service for Alia gave 6 opportunities, ₹9,000, of which 5 are overdue (₹7,500). Rendered acceptance is pending: no browser tool was available.

---

# Sprint 4 — AI-first Today — 12 December 2026

Today is recomposed as an AI-first command center: a hero embedded assistant with four contextual suggestions (each sends a real question), four KPI cards (known potential and customers to engage, both from the CRE-scoped Growth `executive` aggregate; today's appointments; callbacks and commitments from Today counts), the reused Growth category chart (exact-population links, no Growth return), rules-based recommendations from the Growth attention populations, technical review and actual shared capacity, the existing worklist (now with status and "Estimate pending" / "Recovery first" wording), and the compact schedule. Assistant answers to target questions (for example "₹10,000 … achieve ₹1 lakh") add a target-progress card. Baseline and target are parsed only from the CRE's own question; potential comes from the validated query totals or the Growth aggregate. The card states that potential is not guaranteed. Optional `suggestions` and chart `linkTo`/`height` props keep other screens unchanged.

No backend, contract, schema, voice or business-rule change. Live read-only check: Alia's potential is ₹2,93,342, equal to the sum of the six category values.

Verification: **14 Service Autopilot frontend test files, 160 passed / 1 skipped** (including the new `TodayCommandCenter.test.tsx`); strict independent typecheck and build passed with the inherited large-chunk warning. The tests must run from an uppercase `D:` working directory; from `d:` Vitest loads twice and reports "failed to find the current suite". Backend tests were not run because the backend is unchanged. Existing processes on 4317 and 5198 were not restarted; Vite serves the new modules.

**Rendered acceptance pending.** No browser tool was available in this session, so no screenshot or viewport check was made. Live AI, voice and multilingual behavior were not exercised.

---

# Growth Intelligence correction — 12 December 2026

Growth now uses the Purchase Requisition `TransactionCatalogueHeader`, application typography, business labels, a monetary category chart, independent identified/verified outcome bars, and immediately visible recommendations derived from actual business records. The top Ask AI action and Growth/shared-launcher Demo badges are removed. The existing floating assistant retains Growth reporting context. Genuine saved AI findings are reused only for the exact current fingerprint; explicit generation remains available.

Corrected the source/runtime mismatch: the compiled backend now supplies all six financial populations. The backend was absent on port 4317 and was started from the corrected build; the existing Vite frontend on 5198 was preserved. Both HTML entries and the served Growth modules return HTTP 200. No live model or voice-provider request was initiated.

An additive, synthetic-dealership-only seed created **36 dedicated sample customers/vehicles and 18 source-verified outcomes**, across the three active CREs and six categories. It uses existing eligibility and integration services, dated opportunity identification before fulfilment, configured sample prices, invoice evidence and stable seed receipts. Repeated invocation adds no records. Existing customers/opportunities were not converted. Consistent backup: `backend/service-autopilot/var/service-autopilot.sqlite.before-growth-samples-1797074247120.sqlite`.

Live reconciliation for Alia, 1–10 December: **₹293,342 known potential**, **₹19,297 revenue**, **₹4,039.60 contribution**, **6 verified outcomes / 52 identified opportunities**. All six category totals match their exact business-query drill-down populations. Free-service potential remains a legitimate ₹0. All-CRE sample outcomes total ₹57,891 revenue and ₹12,118.80 contribution. A read-only comparison against the backup preserved **all 1,431 original rows across 53 tables**, with zero changed/missing original rows and zero foreign-key errors.

Verification: **60 targeted frontend tests passed** across Growth, assistant and operational navigation. **44 targeted Growth backend tests passed**, plus the new financial-assistant CRE/category-scope test passed separately. Backend compilation and strict independent frontend production build passed; the inherited large-chunk warning remains. Root builds, full suites, dependency installation, migrations, source regeneration and unrelated formatting were not run.

Changed files and reasons:
- Growth dashboard, visualizations, new business-findings component and presentation helpers: populated analysis, standard header and business wording.
- Operations context, existing assistant adapters and scoped feature CSS: floating assistant, correct reporting context, consistent typography and header alignment.
- Growth service/population definitions, routes and API client: authoritative category aggregates, exact population links and matching saved investigations.
- `growthSampleSeed.ts` / `growthSeedCli.ts`: additive, idempotent source-backed sample records and pre-write backup.
- Focused Growth/backend/assistant tests: financial reconciliation, preservation, repeatability, scope and presentation assertions.
- This STATUS entry: actual verification and remaining acceptance limits.

**Rendered acceptance remains pending.** The single bounded browser attempt failed because the browser access host is unavailable. No screenshot, viewport or computed-style acceptance is claimed. For immediate Product Owner inspection, hard-refresh `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/growth?from=2026-12-01&to=2026-12-11&creId=demo-cre-2`. Confirm the standard header, six-category chart, populated findings, conversion bars and floating assistant without Demo/Ask AI badges. Click categories and verify Back retains scope. Both backend and the existing frontend remain available.

---

# Focused Today UX correction - 12 December 2026

Implemented the user-prioritized Alia default, removed context banner, compact assistant result/fullscreen conversation, microphone dictation, curated actual counts/known INR potential, canonical result navigation, aggregate attention links and compact priority grid. Complaint recovery binds its actual vehicle and review action; schedule/capacity details are compact and expandable. Optional selected-CRE analysis scope is server-enforced; existing clients retain outlet behavior. No dependency, environment, migration, authoritative business-rule or unrelated-layout change.

Current gate: **93 frontend tests / seven files**, **41 focused backend AI tests**, backend compilation and final strict independent frontend production build passed (existing large-chunk warning). Both localhost entries and proxy health pass; schema009, attention14/assigned14, overdue6 and complaint1 drill-downs reconcile. Backend4317 restarted to load the contract; frontend5198 preserved. No agent-initiated live AI request or business transaction.

**Visual/PO acceptance pending.** Native accessibility confirms content/controls; browser host unavailable and automatic review rejected a Chrome screenshot due to unrelated private tabs/session content. No screenshot or viewport/computed-style pass. See [TODAY_UX_CORRECTION.md](TODAY_UX_CORRECTION.md) for exact files, commands and manual checks. P06.2 interpretation/canonical multi-turn acceptance remains separate and incomplete.

---

# P06.2 Gate 1 delta - 12 December 2026

**Gate 1 remains open: latest authorized live pass accepted two of three scenarios.** Implemented mode-specific prompts/tools/output schemas, compact evidence, SDK input-token preflight and precise existing-validation feedback. Limits, evidence/intent validation and reviewed transactions remain unchanged. Updated only the previously authorized ignored backend credential field.

Latest bounded step: hardened evaluator, **8 evaluator tests**, **40 AI regressions** and backend compilation passed. External-call-free preflight passed. Actual **claude-sonnet-5-5** planning and restricted handling passed; interpretation incorrectly left a clear temporary RSA refusal unchanged. Three proposals completed with zero fallbacks, but the semantic gate correctly failed. Total 37,703 input / 6,301 output tokens; business records unchanged. Generic temporary-refusal guidance was clarified afterward and remains live-unverified. No additional live retry ran. Earlier complete **275 backend / 85 frontend** and independent production-build results remain historical. See [P06.2_REPORT.md](P06.2_REPORT.md).

At that Gate 1 checkpoint, subsequent implementation and process reload were pending. The later user-prioritized Today/microphone correction above is now implemented and its backend loaded. Canonical multi-turn context, reviewed conversational preparation, opportunity-list cleanup and the remaining live/visual gates are still pending. No Product Owner acceptance is claimed.

---

# P06.1C implementation delta - 12 December 2026

Today is now an AI command center: embedded conversational composer, four icon-led operational metrics, source-backed recommendations, full-population opportunity mix, future shared-capacity visualization, specific customer/vehicle worklist and actual schedule. Genuine AI insights are generated only on request. Opportunities uses a compact business worklist with separate urgency, commercial state and contact restrictions. Customer engagement validates the requested vehicle/opportunity and defaults technical concerns to internal review.

Fixed the demonstrated006/046 context mismatch by carrying exact vehicle/opportunity references; backend portfolio rules are unchanged. Added feature-local view models, source resolution, bounded reads and query-keyed in-memory caching. Demo identity is discreet; non-callable contact tokens are never formatted as phone numbers; environment limitations are retained in Settings.

Gate: **85 frontend tests / 7 files passed**, strict independent production build passed; inherited large-bundle warning remains. Health reports schema009. Both HTML entries and updated Vite modules return200. Live explicit006 request selects006; omitted vehicle still selects046 as designed by the unchanged backend. No backend, schema, records, navigation architecture, provider runtime or dependencies changed.

**Rendered/PO acceptance remains pending.** The approved bounded browser attempt failed because the browser access host is unavailable. No screenshot or rendered-layout pass is claimed. Existing localhost5198 processes remain running and untouched. Review [P06.1C_REPORT.md](P06.1C_REPORT.md); stop after this correction, without starting P06.2.

---

# P06.1B implementation delta - 12 December 2026

Implemented the final CRE-first presentation correction. The accepted independent top-level navigation is unchanged. Today now has four primary metrics, an actual selected-CRE priority worklist, Start my work, vehicle context and separately loaded appointments/callbacks. Customer engagement uses three columns, existing reviewed operational forms in the center and a visible contextual Customer Copilot. Source fields remain in View evidence sections. Next-customer navigation refreshes the originating queue and preserves its query; an open draft blocks advancing.

The global assistant is now a feature-local non-modal side panel with expanded/mobile presentation, actual message/result rendering, a bottom composer, keyboard send/multiline support, cancellation/retry, new-conversation control and temporary-close preservation. CRE selection restores only an explicitly selected, currently active CRE from sessionStorage; no authentication is inferred. Calendar shows actual closed/elapsed/full/available slots. Growth separates executive outcomes, current distribution, operations/capacity and disclosed cohort evidence.

Frontend gate: **78 tests / 7 files passed**. Strict independent production gate passed; existing large-bundle warning remains. Live read-only proxy checks passed for health/schema009, Today and Growth, with both HTML entries returning200. No backend, business contract, schema, provider implementation or transaction service changed; retain historical273 backend-test baseline without claiming a new backend run.

**Visual and interaction acceptance remains pending.** The user explicitly retained manual visual acceptance for P06.1B. Existing localhost5198 processes were left running and untouched. No browser automation, screenshots, application startup/shutdown, live AI requests or business writes were performed. See [P06.1B_REPORT.md](P06.1B_REPORT.md) for changed paths, commands and manual verification. Stop here; P06.2 conversational context/live AI reliability is not implemented.

---

# P06.1 implementation delta - 12 December 2026

The navigation and presentation correction is implemented. Product Owner visual/interaction acceptance remains **pending**; do not treat the automated gate as UI acceptance. See [P06.1_REPORT.md](P06.1_REPORT.md) for changed paths, source before/after comparison, all thirteen requirement statuses and manual checks.

Service Autopilot is a separate expandable sidebar module with six children and route-specific active highlighting. Saved menu storage is not written/reset. Content navigation is removed; AI is a contextual 520px drawer action beside the synthetic CRE/clock context. Catalogue headers, database-labelled KPIs, readable removable filters, compact feature styling and progressive evidence are applied. API clients share friendly bounded error handling while preserving structured transaction conflicts.

Read-only checks against the existing frontend on 5198: independent/integrated HTML both HTTP 200; health, Today and Growth HTTP 200 and existing response guards pass through the frontend proxy. Health reports schema **009**. No backend, schema, business contract, database record or AI provider implementation was changed. Retain the previously verified **273 backend tests** as historical baseline; they were not rerun in this UI-only correction.

The user approved isolated frontend tests/build and chose **manual visual acceptance** after automatic review blocked a Chrome screen read. No processes were started/stopped and no screenshots were captured. Complete frontend/strict build gate evidence is recorded in the phase report. Root/combined suites and unrelated builds were not run. Stop at P06.1; remaining acceptance does not authorize further features.

---

# P06 functional implementation and verification - 12 December 2026

Verified persistent outcomes, a synthetic DMS event boundary, Today, Growth, paginated report evidence and explicit AI growth investigation are implemented. Schema **009** is applied. P06 functional checks pass; **Product Owner UI/UX acceptance is not granted** and all thirteen mandatory P06.1 requirements below remain pending. Do not begin the P06.1 redesign as part of this phase.

Final isolated gate: **273 backend tests** (192 P01-P04 + 38 P05 + 43 P06), **52 frontend tests** (45 existing P01-P05 + 7 P06), strict TypeScript and independent frontend production build passed. Vite retains a >500 kB chunk warning (1,460.75 kB JS / 426.24 kB gzip); no warning threshold or unrelated root defects were changed. Details: [P06_REPORT.md](P06_REPORT.md).

A consistent backup preceded migration. Populated-copy and live checks preserved **1,335 rows across 45 existing tables**, all previously applied migration records and clean foreign keys. Live migration was 007: unchanged 008 was applied before additive 009. No seed/reset was performed. Live flagship opportunities remain OPEN, live event/conversion counts are zero, and 12 December 14:00 capacity remains **2/2**.

The actual flagship HTTP workflow passed only on a copied database: booking produced zero conversions; verified source completion produced exactly one 120000-paise revenue / 45000-paise contribution conversion; identical replay was a no-op; RSA stayed independently DECLINED and brake OPEN; next maintenance is 2027-03-12 / 15200 km. Filtered aggregates and paginated stage/conversion records reconcile.

Live Anthropic: harmless native smoke and an actual **claude-sonnet-5-5 growth investigation** passed, including model-selected aggregate tools, native continuation and three validated insights after one bounded repair. P05_REPORT.md was absent. Live engagement planning hit the cumulative token guard; live interpretation failed conservative uncertainty validation. These are explicitly labelled fallbacks, never successful live proposals. All deterministic P05 regressions pass. No external DMS connection, causal uplift or complete legacy paid-history coverage is claimed.

The scoped backend on 4317 is available with schema 009; the existing frontend on 5198 is preserved. Health, Today and Growth return valid JSON through its proxy. Both independent/integrated HTML entries return 200. Native accessibility reproduced the earlier no-backend 502/empty-JSON error; full interaction/visual and both-entry acceptance remain pending P06.1. No screenshots were taken.

---

# Mandatory P06.1 UI/UX acceptance - Product Owner feedback, 12 December 2026

Finish P06 first. These are mandatory acceptance requirements for the dedicated P06.1 correction phase, not authorization for an unrelated frontend redesign. Product Owner observed duplicated navigation, excessive whitespace, basic controls, weak visual hierarchy, raw filter JSON, technical errors and inconsistent component presentation in the running application. P06 functional verification does not imply UI/UX acceptance.

1. **P06.1-NAV-01** - Service Autopilot must be a top-level navigation module independent of the existing Services module.
2. **P06.1-NAV-02** - Child navigation must contain Today / Service CRM, Opportunities, Customers, Calendar / My Tasks, Growth Intelligence and Settings & Integration.
3. **P06.1-NAV-03** - Remove redundant module-level navigation strips from the content area.
4. **P06.1-AI-01** - Provide a contextual global AI Assistant action within Service Autopilot.
5. **P06.1-DS-01** - Reuse existing project components, design tokens, typography, spacing, catalogue layouts, data grids, form controls, drawers and dialogs wherever compatible.
6. **P06.1-DS-02** - Inspect why controls look basic and verify that appropriate component styles and the theme are actually loaded; do not merely add arbitrary styling.
7. **P06.1-DS-03** - Use feature-local adapters where shared component contracts are incompatible; prevent regressions in shared components and existing iDMS modules.
8. **P06.1-SAFE-01** - Preserve existing routes, navigation configuration, customized menus, localization, workflows and user modifications.
9. **P06.1-UX-01** - Prioritize compact layouts, clear visual hierarchy, low-click workflows, contextual actions, intelligent recommendations and progressive disclosure.
10. **P06.1-ERR-01** - Remove raw technical JSON and JavaScript exceptions from business-facing screens.
11. **P06.1-ERR-02** - Verify HTTP 502 and empty/non-JSON response handling; identify the actual backend/proxy failure and provide meaningful recoverable UI errors.
12. **P06.1-ENTRY-01** - Verify both independent and integrated React entry points.
13. **P06.1-SAFE-02** - Preserve real database connectivity, server validation, business rules, transactional integrity and AI functionality through every UI change.

All thirteen requirements remain **MANDATORY / PENDING P06.1**. The observed 502 was reproduced in Chrome accessibility: the existing frontend on 5198 had no backend listener on 4317. Starting the scoped migrated backend restored valid health, Today and Growth JSON through that proxy. This verifies the immediate infrastructure cause, not completion of empty/non-JSON error presentation or both-entry browser acceptance. Existing navigation strips and technical displays are intentionally not redesigned during P06.

---

# Service Autopilot status — P04

P04 adds persistent reviewed engagement, independent dispositions, callback tasks, slot-based appointments, explicit operational lifecycles, audit/idempotency and CRE Calendar inside the existing React Customer360 workflow. Selected employees are clearly labelled **synthetic CRE simulation, no authentication**. No calls/messages, AI extraction, conversion or realized revenue are generated by these actions.

Schema **007** is applied. A consistent backup preceded changes; populated-copy and live migration checks preserved all **1,250 rows across 34 P03 domain tables**, with clean foreign keys and unchanged 001–006 checksums. Calendar is persisted: Mon–Sat 09:00–17:00, break 13:00–14:00, hourly capacity 2, Asia/Kolkata, 14 civil-day horizon. Synthetic clock remains 10 December 2026 at 09:00. 12 December 11:00 is closed; 2 PM remains **2/2 available in the live database**. Tests/flagship verification consumed only temporary copies.

Current isolated verification: **192 backend tests** (all 118 previous cases retained), **36 frontend tests** (all 23 previous cases retained), backend compilation/typecheck and independent frontend strict production build passed. Final command evidence and limitations are in [P04_REPORT.md](P04_REPORT.md). The independent build retains inherited chunk/plugin timing warnings. Browser interaction acceptance is **not verified**: browser helper failed startup with OS error 3; native helper/state capture also failed/timed out. HTTP through the existing frontend proxy, real ephemeral API flagship transaction and independent SQLite concurrency race passed. No protection bypass was attempted.

The approved local backend is running on 4317; the pre-existing frontend on 5198 is preserved. Manual review uses `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/customers/demo-customer-000007?vehicleId=demo-vehicle-000007`. See [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md), [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md), [FIELD_SPECIFICATION.md](FIELD_SPECIFICATION.md) and [BUSINESS_RULES_REGISTER.md](BUSINESS_RULES_REGISTER.md). Historical independently paid-completion classification remains UNSUPPORTED/unresolved. Stop after P04; no live Anthropic/ElevenLabs/final Growth Dashboard.

---

# Service Autopilot status - P03

P03 adds operational Opportunities, Customer directory and route-driven Customer 360 within the existing shell. A shared strict read-only business-query API supplies distinct full-population totals, customer grouping before pagination, independent evaluation views, supported source/history filters and explicit historical limitations. See [P03_REPORT.md](P03_REPORT.md), [BUSINESS_QUERY_CONTRACT.md](BUSINESS_QUERY_CONTRACT.md) and [UI_SPEC.md](UI_SPEC.md).

Schema 006 adds indexes only; every row across 34 domain tables was preserved in both populated-copy and live migration checks. No seed or regeneration was performed in P03. Synthetic date remains 2026-12-10 Asia/Kolkata; 40 customers / 56 vehicles / 229 current evaluations remain. No AI, voice, appointment/disposition writes or final dashboard were added. Historical no-paid-completion queries remain explicitly unsupported where evidence is insufficient; viewport and click testing limitations are documented.

---

Prior phase status retained below.

# Service Autopilot status - P02

P02 implements persistent SERVICE, CONTRACT and FUTURE_ADVICE evaluations, relationship evidence, customer consolidation and API-connected category views. Business date remains **2026-12-10, Asia/Kolkata**, deliberately independent of the system date. All product terms and records are synthetic.

Current population: **40 customers, 56 vehicles, 229 current evaluations** (55 service: 49 free / 6 paid; 165 contract; 9 advice). One additional advice evaluation is completed and historical. There are **40 customer summaries and 95 current relationship signals**. The original 54 service identities and 437 original domain rows remain present; migration 005 preserved every original opportunity/evaluation/disposition column before regeneration. Original migrations 001?004 and both lockfiles are unchanged.

Verification and limitations are recorded in [P02_REPORT.md](P02_REPORT.md). See [CONTRACT_RULES.md](CONTRACT_RULES.md), [FUTURE_ADVICE_RULES.md](FUTURE_ADVICE_RULES.md) and [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md). Browser click-through remains manual: browser host unavailable; native Chrome window minimized. Actual API/proxy payloads and frontend response guards passed. No live AI, voice, messaging, appointments, scheduler or final dashboard was added.

The user-started frontend remains on port 5198; the backend was restarted on port 4317 with schema 005. P02 is an isolated synthetic development implementation, not production readiness. Existing root build/test defects remain unchanged.

---

The following foundation/P01 status is retained as historical evidence.

# Service Autopilot foundation status — P00.1

**Current phase: P01.** Persistent scoped master data, three/five-milestone policies, verified service history, deterministic free/paid opportunity generation and the database-backed verification workspace are implemented. See [P01_REPORT.md](P01_REPORT.md), [DATA_DICTIONARY.md](DATA_DICTIONARY.md) and [SERVICE_RULES.md](SERVICE_RULES.md) for current results and contracts. The P00.1 record below is retained as historical evidence.

P01 observed population: **40 customers, 55 vehicles, 54 current opportunity rows (49 free / 5 paid)** on the synthetic date 2026-12-10 Asia/Kolkata. Repeated generation does not duplicate identities; actual backend restart preserved domain aggregate counts. Database migration version is 004; original migration 001 is unchanged. No dependencies or drivers were changed.

The independent frontend strict production build and all eight frontend tests passed. All **44 backend tests** and the separate final backend type-check passed; the original nine foundation tests remain included and passing. The whole-project build retains **112** diagnostic locations/codes. Final source-suite comparison retained the original **14 failures** (719 pass / 733 total), after an additional receipt-route import timeout appeared in the first comparison and isolated rerun. Browser rendering remains unverified for P01 because the browser host/native window control was unavailable. HTTP payloads passed the actual frontend contract guards; manual browser steps are in the report. The existing AI boundary remains unavailable.

Date: 11 December 2026, Asia/Calcutta. Initial branch `IDMS-ANKIT`, HEAD `5d3ba7a`. No commit was made.

## Outcome

The foundation completion gate passed: the frontend communicates with a real Express server and persistent SQLite database; the independent production build, strict application/config/test/library checks, backend compilation and all nine targeted tests passed. No CRM business functionality or agent was implemented. Interactive drawer and existing-module browser click checks remain manual as described below.

## Verification performed

| Executed command/check | Actual result |
|---|---|
| Initial `git status --short`, porcelain status, `git diff --binary`, file hashing | Existing 13 modified files and untracked assessment/baseline, notification and booking work recorded; preserved |
| Four restricted `npm view` queries | Failed with `ENOTCACHED`; restricted cache/network access, not a dependency incompatibility |
| Approved network `npm view` queries for pinned backend packages | Passed; version/Node requirements reviewed before installation |
| Inline Node `DatabaseSync` write/read probe | Passed on Node 22.23.2; foreign keys enabled |
| Backend `npm install --ignore-scripts --no-audit --no-fund` | Passed, 82 packages added to the new backend installation; separate npm lockfile created |
| `npm ls --depth=0 --prefix backend/service-autopilot` | Passed; own pinned dependencies and local contracts link present |
| `npm run typecheck --prefix backend/service-autopilot` | Passed; backend and contracts checked |
| Initial frontend targeted type-check | Found the pre-existing imported AppDialog/MUI error; the single required compatibility fix was made |
| First backend test/build attempt during implementation | Found an unused new handler parameter; corrected before the successful final test run |
| `npm test --prefix backend/service-autopilot` | Passed: compilation, test compilation, 4 automated database/API/config tests; 0 failures |
| `npm run migrate --prefix backend/service-autopilot` | Passed: migration `001`, connected SQLite, foreign keys enabled, WAL |
| `npm run db:smoke --prefix backend/service-autopilot` | Passed: disk write/read, connection reopen and persisted marker; display name restored |
| `npm run verify:persistence --prefix backend/service-autopilot` | Passed: actual owned Express process restart and persisted API write; display name restored; processes stopped |
| `npm run service-autopilot:build` | Passed twice: initial strict build, then final strict application/config/test/library-declaration checks with `skipLibCheck: false` and production bundling, exit 0; final Vite bundle time 4.17 seconds |
| `npm run service-autopilot:test` | Passed: 5 tests covering real response shapes, failures, readiness rendering and new/existing navigation mappings |
| Temporary backend + Vite startup and HTTP requests | Passed: health/metadata through frontend proxy and both frontend HTML entries returned HTTP 200 |
| Actual Chrome accessibility inspection | Rendered Service Autopilot readiness, backend Connected, SQLite Connected, AI Not configured and persisted application identity |
| Interactive drawer/navigation follow-up | Incomplete: native click reported unavailable geometry; keyboard attempt reported user input protection. No screenshot or forced input bypass was attempted. Manual steps below |
| Root `npm run build -- --outDir <temporary-folder>` | Failed as expected: exit 2, 112 diagnostics across 44 files; root Vite bundling never reached |
| Root `npm test -- src --maxWorkers=2` | Exit 1: 14 failed, 716 passed, 730 total; 8 failed/42 passed test files. Same existing failures, plus 5 new passing tests |
| Baseline diagnostic-header comparison | 0 new headers; only AppDialog diagnostic removed |
| `git diff --check` | Passed; Git printed existing line-ending warnings only |
| SHA-256 preservation check | All 1,459 original files present; changes limited to the eleven intended existing files; no unrelated content differences |
| Backend lockfile Node-engine scan | 0 incompatible engine declarations |
| Git ignore checks | Runtime SQLite file, backend build output and compiled contracts ignored as intended |

Build/test/start commands requiring subprocess access ran through approved unrestricted execution because P00 established sandbox `EPERM` restrictions. Temporary logs, initial diff/status and hashes are under `%TEMP%\service-autopilot-p001`. Logs are local verification evidence, not required project inputs. No root lockfile change was made.

The isolated production bundle produced roughly 849 KB JavaScript (255 KB gzip) and 948 KB CSS (114 KB gzip). Vite reported a >500 KB chunk warning and plugin timing warnings. These are recorded limitations, not failed builds, and no warning thresholds were raised.

Both task-owned browser verification processes were stopped. A listener check found zero listeners on ports 4317 and 5197. The user's pre-existing localhost:5173 service and existing tabs were not stopped or closed. One task browser tab was created for readiness inspection.

## Existing unresolved failures

Root build: **112 diagnostics**, including invalid warehouse imports, form/step/status type mismatches, unused declarations, missing helper values and the two undefined `requirementDate` references. See the preserved [P00 baseline](../../SERVICE_AUTOPILOT_BASELINE.md); its complete diagnostic appendix still applies except for AppDialog. Exact diagnostic headers were compared, not only counts.

The same 14 failures remain in these eight existing test files:

- `src/localization/localizationServices.test.ts` — 1.
- `src/print-builder/service.test.ts` — 4.
- `src/utils/menuBuilderUtils.test.ts` — 2.
- `src/features/ai-document/intentParser.test.ts` — 1.
- `src/ui-studio/builder/builderShell.test.tsx` — 2.
- `src/admin/masters/warehouse-master/tests/CapacityGovernance.test.ts` — 1.
- `src/admin/masters/warehouse-master/tests/WarehouseListPage.test.tsx` — 2.
- `src/admin/masters/warehouse-master/tests/WarehouseLocationsPage.test.tsx` — 1.

The pre-existing Storybook/Vite 8 and Storybook test-version peer conflicts were not changed. No Storybook run or new claim of whole-project dependency health was made.

## Files and reasons

Existing files intentionally modified in this phase:

| File | Exact reason |
|---|---|
| `.gitignore` | Ignore compiled shared contracts |
| `package.json` | Add isolated frontend dev, type-check, build and test commands; no dependency changes |
| `vite.config.ts` | Loopback dev default and narrow Service Autopilot API proxy |
| `src/routes/routeConfig.ts` | Add the new route path |
| `src/routes/routeScreens.ts` | Lazy-load the new feature |
| `src/routes/listRoutes.tsx` | Register its route without moving existing routes |
| `src/components/common/appShellShared.ts` | Add active-leaf type and default Services menu entry |
| `src/utils/menuBuilderNavigation.ts` | Add canonical menu-to-route mapping |
| `src/components/common/AppSidebar.tsx` | Services highlighting and non-persistent fallback access for existing customized menus |
| `src/components/common/AppTopHeader.tsx` | Correct Services context for the new route |
| `src/components/app/AppDialog.tsx` | Remove unsupported MUI prop from the actually imported shared component, retaining close guards |

Created files are grouped by responsibility; the exact source inventory is appended below:

- `backend/service-autopilot/`: independent package/lock/config, Express application/server, SQLite store and migration CLI, unavailable AI status boundary, numbered SQL migration, idempotent synthetic identity seed, repeatable process-restart verification, automated tests, safe environment example, runtime ignore rules and `.gitkeep`.
- `packages/service-autopilot-contracts/`: package/build configuration, browser-safe contracts and response guards.
- `src/features/service-autopilot/`: API client, real readiness page/content, independent entry using existing providers, scoped CSS and targeted frontend tests.
- Root additive entry/build files: `service-autopilot.html`, `vite.service-autopilot.config.ts`, `tsconfig.service-autopilot.json`, `tsconfig.service-autopilot.config.json`, `tsconfig.service-autopilot.tests.json`.
- Documentation: `docs/service-autopilot/FOUNDATION.md`, `STATUS.md`, `DECISIONS.md`.

Pre-existing documents, AppDrawer, `src/main.tsx`, localization changes, booking/notification source and other user modifications were not edited by this phase. The initial status is appended below.

## Remaining limitations and next inputs

- Whole-project build/release remains blocked by its existing errors. The isolated artifact is independently buildable, but does not contain old screens.
- No CRM domain schema, customer integration, authentication/authorization, opportunity engine, dashboard metrics or agent exists. The metadata API is for loopback development, not an authenticated customer deployment.
- Synchronous SQLite on Node 22 prints an experimental warning. Multi-process/multi-user scale and deployment portability have not been benchmarked.
- The shell imports substantial CSS and existing demo header/notification behavior. Full visual, responsive, focus, keyboard and RTL acceptance remains manual.
- API and database failures are tested. Full interactive customized-menu preservation and existing-module click flows remain manual because browser follow-up control was blocked.
- Technical labels are English, while timestamps and inherited shell reuse the existing localization infrastructure.
- The future Anthropic key is expected tomorrow morning. Live model behavior, model/tool validation and later optional ElevenLabs voice are not implemented or tested. No credential is needed for current tests.
- Final service, contract, customer and opportunity specifications are needed before domain migrations. Identity, scope, consent, authorization and API lifecycle decisions belong to that next phase.

## Precise manual verification in VS Code

1. Review Source Control against the initial status below. Confirm the prior user changes remain and that root `package-lock.json` is unchanged.
2. Run the two startup commands in [FOUNDATION.md](FOUNDATION.md), using port 5197 for a fresh local origin. Open the independent entry and confirm backend/database Connected, AI Not configured and persisted identity. Click Refresh status.
3. Click Application details. Check persisted timestamps, migration `001` and Foreign keys Enabled; close the drawer with the close button and Escape, checking focus restoration.
4. Expand Services and select Service Autopilot. Also open `index.html#/service-autopilot` directly to check integrated routing. Navigate to Appointment and Booking, then return to the new route. Existing modules may exhibit their pre-existing defects; do not treat those as newly implemented CRM workflows.
5. With a non-default saved menu in a test browser profile, verify its sections/order remain and that fallback Service Autopilot access appears if the item is absent. This code does not save menu changes.
6. Stop the backend, refresh the screen and confirm it reports Unavailable/Unknown rather than Connected; restart the backend and refresh to recover. The automated tests also verify database-unavailable health.
7. Stop the ordinary backend, run `verify:persistence`, and confirm PASS across two owned backend processes. Then restart normally. The display name is restored afterward.
8. Run the isolated build/tests from FOUNDATION.md. Compare any later whole-project checks with the 112-diagnostic/14-failure baseline, rather than expecting unrelated fixes.

Intentionally not run: root package installation/upgrades, unfiltered root tests that may discover Playwright, browser screenshot tools, full lint/formatting, Storybook, customer migrations/seeds/data access, Anthropic/ElevenLabs calls or deployment. No existing work was reset, stashed or committed.


## Exact created source/document inventory

```text
backend/service-autopilot/.env.example
backend/service-autopilot/.gitignore
backend/service-autopilot/db/migrations/001_application_metadata.sql
backend/service-autopilot/db/seeds/001_application_metadata.sql
backend/service-autopilot/package-lock.json
backend/service-autopilot/package.json
backend/service-autopilot/scripts/verify-persistence.mjs
backend/service-autopilot/src/ai/provider.ts
backend/service-autopilot/src/app.ts
backend/service-autopilot/src/cli.ts
backend/service-autopilot/src/config.ts
backend/service-autopilot/src/database.ts
backend/service-autopilot/src/server.ts
backend/service-autopilot/tests/foundation.test.ts
backend/service-autopilot/tsconfig.json
backend/service-autopilot/tsconfig.test.json
backend/service-autopilot/var/.gitkeep
docs/service-autopilot/DECISIONS.md
docs/service-autopilot/FOUNDATION.md
docs/service-autopilot/STATUS.md
packages/service-autopilot-contracts/package.json
packages/service-autopilot-contracts/src/index.ts
packages/service-autopilot-contracts/tsconfig.json
service-autopilot.html
src/features/service-autopilot/ReadinessContent.tsx
src/features/service-autopilot/ServiceAutopilotPage.tsx
src/features/service-autopilot/api/client.ts
src/features/service-autopilot/foundation.test.tsx
src/features/service-autopilot/serviceAutopilot.css
src/features/service-autopilot/standalone.tsx
tsconfig.service-autopilot.config.json
tsconfig.service-autopilot.json
tsconfig.service-autopilot.tests.json
vite.service-autopilot.config.ts
```

## Initial Git status (before any P00.1 edits)

```text
M docs/component-contracts.md
 M docs/main-header-frd.md
 M src/components/app/AppDrawer.tsx
 M src/components/common/AppSidebar.tsx
 M src/components/common/AppTopHeader.tsx
 M src/components/common/appShellShared.ts
 M src/localization/i18nConfig.ts
 M src/main.tsx
 M src/routes/listRoutes.tsx
 M src/routes/routeConfig.ts
 M src/routes/routeScreens.ts
 M src/utils/catalogueViewModes.ts
 M src/utils/menuBuilderNavigation.ts
?? EXISTING_PROJECT_ASSESSMENT.md
?? SERVICE_AUTOPILOT_BASELINE.md
?? docs/notification-drawer.md
?? src/features/notifications/NotificationDrawer.stories.tsx
?? src/features/notifications/NotificationDrawer.tsx
?? src/features/notifications/NotificationProvider.tsx
?? src/features/notifications/context.ts
?? src/features/notifications/demoAdapter.test.ts
?? src/features/notifications/demoAdapter.ts
?? src/features/notifications/domain.test.ts
?? src/features/notifications/domain.ts
?? src/features/notifications/fixtures.ts
?? src/features/notifications/index.ts
?? src/features/notifications/navigation.test.ts
?? src/features/notifications/navigation.ts
?? src/features/notifications/notifications.css
?? src/features/notifications/presentation.test.ts
?? src/features/notifications/presentation.ts
?? src/features/notifications/translations.ts
?? src/features/notifications/types.ts
?? src/pages/booking/BookingCatalogueView.tsx
?? src/pages/booking/BookingNewIntakeDialog.tsx
?? src/pages/booking/BookingPage.tsx
?? src/pages/booking/BookingPreviewDrawer.tsx
?? src/pages/booking/booking.css
?? src/pages/booking/bookingCatalogueData.ts
?? src/pages/booking/bookingLogic.test.ts
?? src/pages/booking/bookingLogic.ts
?? src/pages/booking/bookingQueue.ts
?? src/pages/booking/bookingStore.ts
```

Final preservation verification: 1459 pre-existing files checked; 11 intended existing files changed; zero unexpected changes or missing files. Root package-lock.json, previous reports, prior booking/notification work and the TypeScript cache contents remain unchanged.

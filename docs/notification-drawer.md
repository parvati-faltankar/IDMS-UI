# Header notification drawer

Current visual specification: see [Mockup parity audit](#mockup-parity-audit--20-november-2026). Earlier visual sections below are the design history.

The bell opens one global inbox without changing the current route. This release uses explicitly labelled demo notifications. There is no live notification API or event feed in this project. Mock transaction saves do not generate business alerts.

## Categories

| Category | Intended work | Demo destination |
| --- | --- | --- |
| Approvals | Assignments requiring review | Verified purchase requisition seed |
| Procurement | Purchasing and demand follow-ups | Verified purchase requisition seed |
| Sales | Fulfilment and delivery commitments | Existing sale order catalogue |
| Service | Job promises and service exceptions | Verified job card seed |
| Inventory | Quality holds and stock exceptions | Explanation; authoritative events unconnected |
| Finance | Invoice and compliance exceptions | Explanation; authoritative events unconnected |
| System | Posting and integration interruptions | Explanation; no live incident implied |
| Updates | Workspace announcements | In-drawer context |

Procurement, sales, service, inventory and finance roles have relevant fixture sets. Manager and administrator include all categories. The application defaults to procurement; development preferences offer role previews. Demo roles are not an authorization system. Production requires server-enforced user/workspace permissions.

## Views, ranking and details

- Needs attention contains open actionable work and exceptions, including read work. All contains active delivered groups. Saved is independent of archive/snooze. Snoozed and Archived are secondary views.
- Search matches title, explanation, module, reference and fact values. Category, priority, unread and inclusive local update-date filters combine. Draft filters require Apply. Results expand in increments of 50.
- Attention ranking is unresolved critical, overdue actionable work, high priority, earliest deadline, then update time and stable ID. All uses latest update; Saved uses bookmark time. No AI scoring is implied.
- Explicit task/group identity, deduplicated event IDs and increasing event sequences determine grouping. Counts represent groups, not events.
- Details fetch the current group before marking its displayed sequence read. Read does not resolve source work. Details expose explanation, relevance, reference, facts, deadline, source status and update history.
- Destinations are allowlisted against existing routes and verified seed IDs. Unsupported destinations explain their unavailability. Business approval, rejection, posting and transaction saving remain on their owning screens.

## Actions and persistence

- Read/unread, save/unsave, archive/restore and snooze/wake affect inbox state only. Unresolved critical items cannot be archived, snoozed or suppressed by delivery preferences, even after reading. Source resolution removes that protection.
- Snooze offers one hour, tomorrow at 09:00, next Monday at 09:00, and a validated future local time. Wake-up preserves read state. Ordinary updates respect snooze; critical escalation clears it. New open events reopen archived groups; resolution events retain archive state.
- Bulk actions apply only to loaded matching groups, with explicit counts and per-item revisions/read watermarks. Archive excludes protected critical groups. Every member is validated before a bulk write. Archive Undo lasts ten seconds and cannot overwrite a newer update.
- Category preferences support all, actionable/exception-only, and muted ordinary deliveries. They affect future admission while retaining historical notifications. Unresolved critical deliveries bypass suppression. Saves check the preference snapshot revision.
- Writes are confirmed before UI success. Storage/quota failures retain previous state and expose retry. Unknown/corrupt schemas are preserved until explicit confirmed reset of the current demo scope.
- Persistence is limited to `notifications:demo:v1:<user>:<workspace>:<role>`. Cross-tab changes update counts; while open, a new-updates prompt lets users refresh the list. Snoozes reconcile on deadlines, focus and a one-minute interval.
- Web Locks serialize writes across supporting tabs; the fallback serializes within an adapter and checks revisions, but is not a cross-tab transactional database. Production must enforce concurrency on the server.

## Integration boundaries

The provider owns one drawer above routes, under localization and theme providers. There are no transaction mutations, save hooks, API interceptions, new dependencies, global style changes or route definitions. Only notification keys are written by the adapter.

Existing navigation guards retain their order and cancellation behavior. The shared helper additionally returns whether navigation was accepted. Notification links from known unguarded legacy transaction forms ask before leaving. This confirmation does not affect other navigation. Exact-current destinations close without reload. Header menus/search/voice close before opening the notification modal.

AppDrawer gains optional anchor/focus-restoration properties with previous defaults intact. The notification feature composes it directly, leaving transaction SideDrawer styling unchanged. Width is 520px, full viewport at <=640px, mirrored in RTL. It uses the shared modal focus trap, restores focus on ordinary closure, retains filters/list scroll through details, and suppresses trigger restoration after accepted navigation.

Inbox UI copy covers all five existing languages. Fixture titles/history remain English source content. Production adapters must supply localized source content, authoritative events/status, authorization, task identity, sequences, revisions and destinations. Email, push, background browser alerts and business workflow execution are outside this release.

## Verification and manual review

Focused tests cover domain rules, isolated persistence, failures, stale operations, deduplication, escalation, snooze timing and existing navigation-guard compatibility. Storybook scenarios cover grouped/critical, empty, filtered-empty, loading, error, resolved, long content/pagination, RTL, dark appearance and mobile. Stories use an independent in-memory inbox store.

The app, Storybook, browser automation, screenshots, full build and full suites were not run. Unit/static checks cannot prove zero runtime impact. Browser layout, focus and assistive-technology behavior still require manual review.

From VS Code, inspect the feature and shared integration diff, confirming transaction pages/stores and dependency files are unchanged. In an independently launched app:

1. Open the bell from a transaction with unsaved values. Close using Escape, backdrop and Close; verify retained values and focus returning to the bell.
2. Open grouped details; inspect history, status, count, bookmark and Archive/Undo. Return to the list and verify scroll/filters. Check critical archive/snooze controls are disabled.
3. Exercise combined filters, reversed dates, Saved, Snoozed, Archived, invalid/past custom times and reload persistence. Preview roles in development; preferences/reset must affect only the current scope.
4. Use two tabs to verify refresh prompts and revision conflicts. Inspect Local Storage to confirm unrelated document/theme keys remain unchanged.
5. Cancel and accept destination navigation from legacy and registered parts forms. Confirm cancellation retains the drawer/form and existing guards do not prompt twice.
6. Check <=640px, desktop, Arabic, dark mode, keyboard traversal, status announcements and reduced motion. Recheck other header panels and transaction drawers.

## Changed-file map

Paths below are relative to the repository root.

| File | Reason |
| --- | --- |
| `src/features/notifications/types.ts` | Scoped adapter, item, query and operation contracts |
| `src/features/notifications/domain.ts` | Independent inbox states, protection, grouping, ranking and snooze calculations |
| `src/features/notifications/fixtures.ts` | Explicit role-specific demo examples with verified destinations |
| `src/features/notifications/demoAdapter.ts` | Isolated persistence, revisions, subscriptions and failure handling |
| `src/features/notifications/context.ts` | Optional header access to inbox state and operations |
| `src/features/notifications/NotificationProvider.tsx` | One global host, requests, buffered updates and actions |
| `src/features/notifications/NotificationDrawer.tsx` | List, details, filters, actions, preferences and reset UI |
| `src/features/notifications/notifications.css` | Scoped responsive styles without global changes |
| `src/features/notifications/translations.ts` | Inbox copy for the five existing languages |
| `src/features/notifications/navigation.ts` | Verified destinations and notification-specific leave confirmation |
| `src/features/notifications/index.ts` | Public feature exports |
| `src/features/notifications/domain.test.ts` | Domain and inbox-state boundary checks |
| `src/features/notifications/demoAdapter.test.ts` | Persistence, concurrency, corruption and isolation checks |
| `src/features/notifications/navigation.test.ts` | Existing navigation helper/guard compatibility checks |
| `src/features/notifications/NotificationDrawer.stories.tsx` | Isolated presentation and interaction review scenarios |
| `src/components/common/AppTopHeader.tsx` | Connect bell/count and coordinate existing header surfaces |
| `src/components/common/appShellShared.ts` | Report navigation acceptance while retaining guard behavior |
| `src/components/app/AppDrawer.tsx` | Optional anchor/focus controls with unchanged defaults |
| `src/main.tsx` | Mount provider above routes |
| `src/localization/i18nConfig.ts` | Register inbox translation keys |
| `docs/main-header-frd.md` | Replace obsolete bell-to-route requirements |
| `docs/component-contracts.md` | Record the shared notification composition contract |
| `docs/notification-drawer.md` | Behavior, limitations, changed files and manual verification |

Commands used: read-only `rg`, `Get-Content`, Git status/diff; targeted `node node_modules/eslint/bin/eslint.js src/features/notifications src/components/app/AppDrawer.tsx`; a TypeScript compiler-API `noEmit` check filtered to the affected files (including stories/tests); and `node node_modules/vitest/vitest.mjs run src/features/notifications/domain.test.ts src/features/notifications/demoAdapter.test.ts src/features/notifications/navigation.test.ts --maxWorkers=1` (32 tests passed). The first sandboxed Vitest startup failed with Windows `spawn EPERM`; the focused retry succeeded outside the sandbox. No application/server, full build/suite, Storybook, browser automation, screenshot, dependency installation or repository-wide formatting command was run.

## Follow-up review — 20 November 2026

The follow-up review fixed the following issues without changing transaction pages, stores, routes, validations, calculations or save handlers:

| Files changed in this review | Reason |
| --- | --- |
| `NotificationProvider.tsx` | Refresh the latest query after writes; reject overlapping actions; ignore superseded count responses; prevent previous-filter rows from appearing under new filters while retaining rows during pagination |
| `NotificationDrawer.tsx` | Ignore late preference/action responses after Back or Close; reset dismissed detail/dialog state; make buttons non-submit; contain keyboard interactions; retain original snooze on Archive Undo; enforce the Undo deadline and disable reset confirmation while busy |
| `domain.ts`, `types.ts` | Support snooze-preserving Undo; validate read watermarks/unknown operations; compare filters independently of pagination; stabilize equal-time Saved ordering |
| `demoAdapter.ts` | Prevent reset revision reuse, reject invalid mutations without writing, and reconcile explicit cross-tab storage clearing |
| `navigation.ts` | Reject duplicate IDs, extra action/mode parameters and additional fragments/questions in source links |
| `NotificationDrawer.stories.tsx` | Keep the long-content scenario valid when previewing roles without procurement items |
| `domain.test.ts`, `demoAdapter.test.ts`, `navigation.test.ts` | Add regressions for reset conflicts, invalid writes, snooze-preserving Undo, filter/pagination matching, all twelve legacy form leave cancellations, and both outcomes of existing PO/receipt guards |
| `docs/notification-drawer.md` | Record findings, verification and remaining manual checks |

The paths in this review table are under `src/features/notifications/` unless otherwise specified. No additional shared-component edits were needed. Existing AppDrawer defaults and the shared navigation guard order were rechecked.

Final focused command: `node node_modules/vitest/vitest.mjs run src/features/notifications/domain.test.ts src/features/notifications/demoAdapter.test.ts src/features/notifications/navigation.test.ts src/stores/documentStore.test.ts src/pages/parts-purchase-requisition-1/partsDomain.test.ts src/pages/part-purchase-order/partsPurchaseOrderEntry.test.ts src/pages/part-purchase-receipt/partsReceipt.test.ts --maxWorkers=1` — **140 tests passed in seven files**. Targeted ESLint, affected-file TypeScript compiler-API checks and `git diff --check` also passed. Read-only Git/rg review confirmed no changes under transaction pages, stores, routes or dependency files.

An additional existing localization test was checked: `src/localization/localizationServices.test.ts:58` expects English `Save` for Arabic, although the original seeded configuration already supplies Arabic `حفظ`. The same mismatch was reproduced in memory using `git show HEAD:src/localization/i18nConfig.ts` and the unchanged translation service. This unrelated baseline failure was left unchanged; it is not counted among the 140 passing tests.

No app, server, build, Storybook, browser automation, screenshot tool, installation or full suite was run. The manual checklist above remains necessary to verify browser focus/layout and runtime coexistence. In particular, check that closing notifications preserves unsaved form values, and that cancellation of each guarded navigation retains both the form and drawer.

## UI/UX polish — 20 November 2026

This pass changes only `src/features/notifications/NotificationDrawer.tsx`, its scoped `notifications.css`, its `translations.ts`, and this document. The provider, adapter, domain rules, destinations, navigation guards, shared components and transaction save code are unchanged by this pass.

- The header and feed use the existing brand/surface/border/danger tokens, distinct category icons, calmer metadata and stronger unread emphasis. The drawer uses the shared translucent overlay mask rather than an opaque background.
- Search has an explicit accessible Clear control. Active filters appear as removable chips, and changing views retains search/filters. Clear filters retains search; the no-results action clears both. View hints explain attention versus read state and saved/archived/snoozed visibility.
- Detail actions are visible immediately. Work status and inbox status are distinct. Context, critical protection and history have clearer grouping; available source navigation stays in a fixed footer and retains the same leave confirmation/guards.
- Filter, preference and custom-snooze actions stay in fixed footers. Preferences identify unsaved changes and enable Save only after a change. Demo reset is under Demo options with its existing confirmation. Snooze presets display actual dates/times and the local time zone.
- Inbox actions provide localized feedback; ordinary confirmations clear after six seconds, while Archive Undo keeps its existing ten-second window. Bulk menus close after selection, outside pointer interaction or Escape, with focus restored on keyboard/menu selection. Back from filters/preferences returns to their trigger. Removing a filter returns focus to Filters.
- Mobile controls have larger targets; narrow date fields stack, short screens reduce nonessential chrome, and text/content can wrap. RTL back/forward icons, theme-aware alert contrast, focus indicators, error descriptions and reduced-motion handling are scoped to the inbox. All new UI copy covers the existing five languages.

Verification: the same seven-file focused command recorded above passed **140 tests** after the presentation changes. Scoped ESLint and affected-file TypeScript checks passed. A static PostCSS/translation check found no unscoped selectors, missing literal/dynamic UI keys, or incomplete entries in the five languages. The app, Storybook, browser, screenshot tools, full builds/suites and dependency installation were not run.

Additional manual checks when someone independently runs the app: review light/dark modes and Arabic; navigate with keyboard through menus, chips and footers; verify sticky actions at narrow/short viewport sizes and zoom; confirm six-second feedback and ten-second Undo; check saved preference cancellation; and confirm opening/closing notifications retains unsaved transaction values. Layout and focus behavior have been reasoned about statically and are not claimed as browser-verified.

## Final static end-to-end review — 20 November 2026

This review changed only these files:

| File | Fix |
| --- | --- |
| `src/features/notifications/NotificationDrawer.tsx` | Reset list position for changed filters while retaining actual scroll through pagination/detail navigation; keep calendar Escape local to notification date fields; clear stale Undo/feedback when changing contexts; keep keyboard focus inside the drawer when Undo is used or expires |
| `src/features/notifications/NotificationProvider.tsx` | Track subscription events during requests so an update arriving after a list snapshot cannot silently lose the new-updates prompt, including while an inbox write is busy |
| `src/features/notifications/translations.ts` | Make storage-error copy accurate for both failed reads and writes, without claiming a completed write was unsaved |
| `docs/notification-drawer.md` | Record final fixes and verification boundaries |

The calendar adjustment wraps the existing shared Input locally and uses its public expanded state to dismiss only the notification calendar, retaining its controlled date and restoring input focus. Shared DatePicker code and page-level keyboard listeners were not changed.

The existing seven-file focused notification/transaction regression command passed **140 tests** again. Targeted ESLint and TypeScript compiler-API checks passed, as did static CSS scoping/translation checks and Git whitespace review. Transaction pages, stores, route configuration, dependencies, save handlers and shared components received no edits in this review. No app, server, build, Storybook, browser/screenshot tool, installation or full suite was run. The prior unrelated localization baseline failure remains as documented above.

Final manual checks from the files opened in VS Code and an independently launched app: filter a scrolled list and verify it starts at the top; load more and return from details without a scroll jump; press Escape once in an open filter calendar and again to close the drawer; navigate away from Archive Undo and verify it does not appear on a different confirmation; check focus when Undo expires; and verify that opening/closing the drawer preserves unsaved transaction values. New UI and async fixes were reviewed statically; the focused regression tests do not replace browser interaction verification.

## Simplified interaction redesign — 20 November 2026

This section supersedes the earlier presentation design. User feedback identified excessive clicks and unnecessary visible controls; the selected direction is **quick actions with inline details**.

Everyday use now has a compact Notifications header, a small explicit Demo label, two primary views (Needs attention / All), and the notification stream. Search is revealed on demand. Saved, Snoozed, Archived, advanced filters, preferences, bulk actions and manual refresh live in the More menu. Repeated explanatory strips, category labels, priority badges, the persistent refresh footer and a separate detail/snooze screen have been removed. Demo role switching remains available under collapsed Demo options in preferences.

| Action | Previous path | Redesigned path |
| --- | --- | --- |
| Open owning record | Open detail, then open record | One Open record action in the list |
| Save / unsave | Open detail, then action | One bookmark action in the list |
| Snooze for one hour | Open detail, open snooze, choose preset | One clock action in the list |
| Archive / restore | Open detail, then action | One archive/restore action in the list |
| Read context | Open detail, then Back to return | Expand/collapse the title in place |

Existing transaction-leave confirmations and guards are retained; the one-click comparison excludes those necessary confirmations. Opening the source marks only the displayed notification sequence read after navigation is accepted. Cancelled navigation leaves both the form and inbox state untouched. Quick actions remain inbox-only.

On desktop, secondary row actions appear on hover/focus, and remain visible on an expanded row. They are always visible on touch layouts. Available source navigation is always visible. Alternative reminder times, custom snooze, history and supporting facts are available inline only when requested. A newly read expanded item remains visible under the Unread filter until collapsed, so its context does not disappear while reading; archived/snoozed/filtered-out work is not resurrected. Keyboard focus moves to a nearby remaining row when a quick action removes its row.

Files changed in this redesign:

- `src/features/notifications/NotificationDrawer.tsx`: compact toolbar/menu, row actions, accepted-navigation read behavior, inline context and focus handling.
- `src/features/notifications/notifications.css`: replace the previous multi-screen styling with the compact stream and scoped responsive/RTL styling.
- `src/features/notifications/translations.ts`: labels for the reduced interface in all five existing languages.
- `src/features/notifications/presentation.ts`: retain only the active expanded read item under matching Unread filters.
- `src/features/notifications/presentation.test.ts`: six regressions for context retention, collapse, filter/view changes, pagination and intentional removals.
- `docs/notification-drawer.md`: updated interaction contract and manual checks.

The provider, adapter, business domain rules, transaction pages/stores, shared components, navigation guards, dependency files and transaction save behavior were not edited by this redesign.

Verification: `node node_modules/vitest/vitest.mjs run src/features/notifications/domain.test.ts src/features/notifications/demoAdapter.test.ts src/features/notifications/navigation.test.ts src/features/notifications/presentation.test.ts src/stores/documentStore.test.ts src/pages/parts-purchase-requisition-1/partsDomain.test.ts src/pages/part-purchase-order/partsPurchaseOrderEntry.test.ts src/pages/part-purchase-receipt/partsReceipt.test.ts --maxWorkers=1` passed **146 tests in eight files**. Scoped ESLint, affected-file TypeScript compiler-API checks, translation completeness, PostCSS scoping and Git whitespace checks passed. No app, server, build, Storybook, browser/screenshot tool, installation or full suite was run.

Manual verification: inspect the changed files in VS Code, then in an independently launched app compare the four direct actions above; expand context in Unread and confirm it stays readable; archive/snooze with keyboard focus and verify the next-row target; inspect More/search, mobile touch actions, RTL and dark mode; cancel source navigation from an unsaved transaction and confirm no navigation/read change; and open/close notifications without losing transaction values. Visual layout and browser interaction remain unverified by automation.

## Notification appearance revision — 20 November 2026

User feedback identified that the flat stream still looked like plain text and loose badges. This presentation pass changes the appearance while retaining quick actions and inline expansion:

- Notifications render as distinct bordered cards on a subtle feed background, with a larger category icon, category/timestamp line, stronger message title, two-line preview and a compact reference/action area.
- Unread cards use a subtle brand tint, edge accent and icon marker. Read cards are quieter. Critical/overdue states pair an icon with text, rather than relying on a raw badge or color alone.
- The header has a recognizable notification bell, message title and small Demo subtitle. The unread total is a labelled rounded count on wider screens; it is hidden visually on very narrow screens while the live status remains available to assistive technology.
- The two main views use a contained segmented control. Existing record navigation has a destination-specific button label. Secondary controls remain available by hover/focus and on touch, as in the previous interaction redesign.
- All uses local Today / Yesterday / Earlier headings. Needs attention retains its existing priority order and does not regroup work by date.

Files changed: `src/features/notifications/NotificationDrawer.tsx` for card/header/time-group markup and destination labels; `src/features/notifications/notifications.css` for the scoped visual treatment, theme contrast and responsive adjustments; `src/features/notifications/translations.ts` for the three date-group labels in five languages; and `docs/notification-drawer.md` for this record. Provider, adapter, domain, navigation, transaction pages/stores and save handlers were not changed.

Checks run: targeted `node node_modules/eslint/bin/eslint.js src/features/notifications`, an affected-file TypeScript compiler-API no-emit check, static PostCSS selector scoping and date-label checks, and `git diff --check`. The app, server, browser/screenshot tools, Storybook, build, dependency installation and full suites were not run. Existing domain tests were not repeated for this presentation-only pass. No app-wide CSS edits were needed or made; the previous stream's weak visual hierarchy was addressed within notification styles.

Manual review: open the changed markup/styles in VS Code; in an independently launched app inspect unread/read/critical cards, destination buttons, All date headings, Arabic and dark mode, and narrow layouts. Confirm quick actions and inline expansion still operate in place and that opening/closing the drawer preserves unsaved transaction values. No claim of browser-verified visual appearance is made.

## B2B inbox reference pass — 20 November 2026

This is the current presentation contract and supersedes earlier card/paragraph treatments. Official guides reviewed:

- [Linear Inbox](https://linear.app/docs/inbox): priority separation and inbox triage actions. This informed compact rows, a distinct Priority view and secondary controls revealed as needed.
- [Asana Inbox](https://help.asana.com/s/article/stay-informed-with-your-asana-inbox): updates to know about versus a task list, unread indicators and hover archive/bookmark actions. This informed event-first sentences with emphasized records, quiet source/time metadata and quick triage.
- [Atlassian notifications](https://support.atlassian.com/atlassian-cloud/kb/overview-of-in-app-notifications-in-atlassian-cloud-products/): notification drawers and direct updates. Its unseen-count behavior was not adopted; the existing unread group count remains unchanged here.

These are adapted interaction principles, not a claim of visual cloning or screenshot-based verification. Some linked vendor images were inaccessible through the research tool; the official documentation remained available.

Current interface:

- The provider opens **All** by default; **Unread** and **Priority** are adjacent tabs. Priority retains the existing needs-attention rules and ordering. An Unread tab does not create a redundant Unread filter chip, and its empty state describes unread notifications rather than unresolved business work.
- The everyday stream is an activity inbox: short event sentence with a bold record reference, source module/time beneath, a small source icon and a separate unread dot. Heavy task-card borders, long demo explanation previews and repeated status ornament have been removed. Full original explanation, facts and history remain available inline.
- Only known legacy demo identities/titles are presented through localized event templates. This immediately works with existing persisted demo examples without rewriting storage or clearing inbox preferences/state. Real, edited or newly changed source titles pass through unchanged. No fictional people, actors, amounts or approval outcomes are invented.
- Record navigation, bookmark, one-hour snooze and archive/restore remain direct actions. A toolbar mark-shown-as-read command uses the same loaded-item revision/watermark checks as the menu command. Critical protection and transaction navigation guards remain intact.
- The default All view uses local-date group headings; unread reading retains the expanded context as previously tested. Saved/Snoozed/Archived and advanced filters/preferences remain in More.

Files changed: `src/features/notifications/NotificationDrawer.tsx` for event markup, the three tabs and shared mark-shown command; `NotificationProvider.tsx` in the same directory for the All UI default/role-preview reset; `presentation.ts` for guarded demo event-template selection; `presentation.test.ts` for source-title preservation and localized-template regressions; `translations.ts` for event/tab/empty-state copy in five languages; `notifications.css` for the compact inbox treatment; and this document for the current design/reference record. No transaction page/store/save handler, shared navigation guard, dependency or source document data was edited.

Commands: the eight-file focused Vitest command recorded above passed **150 tests**; targeted ESLint, affected-file TypeScript compiler-API checks, translation completeness, PostCSS scoping and Git whitespace checks passed. The app, servers, Storybook, browser/screenshot tools, builds, package installation and full suites were not run.

Manual checks: inspect the changed files in VS Code, then in an independently launched app verify All/Unread/Priority selection and empty states, persisted demo examples showing concise messages, unchanged source titles for newer events, toolbar mark-shown-as-read, keyboard/touch triage and inline context. Verify that cancelled transaction navigation retains the form and that opening/closing the drawer preserves unsaved values. Visual and focus behavior remains unverified in a running browser.

## Screenshot-driven correction — 20 November 2026

The supplied screenshot showed small text, browser-link-like source actions, urgency labels crowded against timestamps, and blank lower sections caused by invisible controls. This correction uses that screenshot as the baseline; it does not claim that the previous static checks validated the visual design.

Changes in this pass:

| File | Reason |
| --- | --- |
| `src/features/notifications/NotificationDrawer.tsx` | Separate source/time from the event message; give urgency labels their own line/icons; make record actions explicit buttons; give disconnected examples View details/View update; omit unsupported critical snooze/archive controls instead of reserving blank space |
| `src/features/notifications/notifications.css` | Establish consistent white item surfaces, spacing, larger message/metadata typography, a contained view selector, visible action rails, styled source buttons and responsive/RTL states; remove hover-only hiding of secondary actions |
| `src/features/notifications/translations.ts` | Add View details, Hide details and View update in all five existing languages |
| `docs/notification-drawer.md` | Record the screenshot findings, corrections and verification limits |

The current message is 14px with a 1.65 line height; source/time metadata is 12px. Existing Inter/system font tokens are used within this feature. The action rail is always visible, avoiding empty reserved hover areas. Critical alerts still cannot be snoozed or archived; their supported bookmark/context actions remain available. Known record destinations continue through the same navigation helper and unsaved-form safeguards.

Checks run: scoped ESLint, affected-file TypeScript compiler-API no-emit checks, PostCSS selector scoping, translation completeness, Git whitespace/scope review, and `node node_modules/vitest/vitest.mjs run src/features/notifications/navigation.test.ts src/features/notifications/presentation.test.ts --maxWorkers=1` (33 passed). No app, server, Storybook, browser/screenshot tool, build, installation or full suite was run. Provider, adapter, domain, transaction pages/stores and save handlers were not edited.

Manual verification from VS Code and an independently launched app: compare against the supplied screenshot, especially message readability, separate timestamps/statuses, source buttons and the formerly empty system/announcement action areas. Check visible action targets, read/unread/expanded states, narrow/dark/RTL layouts and cancelled transaction navigation. The revised UI has not been observed running; code/static checks are not presented as proof of visual quality.

## Approved visual implementation — 20 November 2026

The user approved the standalone image proposal in this chat. This section is the current visual contract and supersedes the earlier card treatments.

Implemented the approved white inbox surface with a title and plain unread total, search/settings/close controls, underlined All/Unread/Priority views and a visible Mark shown read command. Each notification uses a small circular module icon, event-first message with emphasized reference, source/time metadata underneath, an unread dot, and thin inset separators. Record actions are inline links; approval examples use Review requisition. Secondary actions float on desktop hover/focus and remain visible on touch layouts. Expanded context keeps its actions near the message. No rounded notification cards, boxed item footers, filled status chips, or segmented view controls remain. Demo identity is in the quiet bottom footer.

The implementation preserves real item order and data; the illustration's example ordering is not forced onto the feed. Source navigation, read sequences, snooze/archive/bookmark behavior, critical protection and existing transaction-leave safeguards are unchanged. Settings retains the existing secondary views, filters and preference controls.

Files changed:

- `src/features/notifications/NotificationDrawer.tsx`: align header, view toolbar, feed hierarchy, inline record links and bottom footer with the approved composition; reuse existing handlers.
- `src/features/notifications/notifications.css`: implement the approved typography, spacing, separators and desktop hover/touch action treatment; remove rejected card styles.
- `src/features/notifications/translations.ts`: add Demo inbox, Mark shown read and Review requisition in the existing five languages.
- `docs/notification-drawer.md`: record the approved contract and verification.

Checks run: `node node_modules/eslint/bin/eslint.js src/features/notifications`; targeted TypeScript compiler-API no-emit checks for the feature and its story imports; static PostCSS selector scoping and translation completeness; `git diff --check`; and `node node_modules/vitest/vitest.mjs run src/features/notifications/navigation.test.ts src/features/notifications/presentation.test.ts --maxWorkers=1` — 33 passed. No app/server, browser automation, screenshot tool, Storybook, build, installation or full suite was run. Transaction pages/stores, navigation guards, dependencies and save handlers were not edited.

Manual comparison: open the changed files in VS Code and compare the drawer in an independently launched app with the approved image. Check desktop hover and keyboard focus, always-visible touch controls, settings/search, inline expansion, dark/RTL/narrow layouts and source navigation cancellation from an unsaved transaction. Browser-rendered visual parity is not claimed from static checks.

## Mockup parity audit — 20 November 2026

Reviewed the approved image from this chat directly against the source. Corrected identifiable static differences:

| Aspect | Current implementation |
| --- | --- |
| Panel geometry | 480px desktop width from the approved proposal; existing full-width <=640px behavior retained |
| Header | Notifications + plain unread total, search/settings/close, no header demo badge/subtitle |
| Views | Underlined All/Unread/Priority and the visible Mark shown read command |
| Event hierarchy | Circular module icons, reference emphasis, source/time underneath, compact localized relative times (`2h ago` in English) |
| Primary action | Open approval requests retain Review requisition; ordinary rows no longer reserve a source-button line |
| Direct source access | Record references are their own non-submit buttons using the existing guarded source-opening handler; a separate disclosure expands inline context, avoiding nested buttons |
| Hover controls | Bookmark/snooze/archive rail with separators; touch and keyboard access retained; critical protection unchanged |
| Announcement | Workspace layers icon and the approved concise guidance-update sentence |
| Critical event | Record-first investigation sentence and a plain red dot/status |
| Footer | Quiet Demo inbox label |

Source data, unread totals, deadlines and ordering are not fabricated to reproduce the illustration's sample records. New or real source titles continue to pass through unchanged. Expanded-state, filtering, error, touch, dark and RTL behavior are retained even though the single approved image does not illustrate all of those states.

Files changed in this review: `src/features/notifications/NotificationDrawer.tsx` (geometry, reference navigation, primary-action visibility, icon, time formatting and disclosure structure); `notifications.css` in the same folder (alignment, reference/disclosure styling and toolbar separators); `translations.ts` (approved announcement/critical-event wording in five languages); `presentation.test.ts` (allow an announcement sentence without a record placeholder while continuing to validate every localized template); and this document (current spec pointer and audit).

Verification: the existing eight-file focused Vitest command passed **150 tests**, including notification navigation safeguards and transaction persistence/domain regressions. Scoped ESLint, targeted TypeScript compiler-API checks, translation completeness, PostCSS scoping and Git whitespace/scope review passed. Every record-opening control uses `openSource` and the existing notification destination/leave-guard path. Transaction pages, stores, shared navigation guards, shared drawer defaults, dependencies and transaction save handlers were not edited.

No app, server, browser automation, screenshot tool, Storybook, build, installation or full suite was run. This is a source-level parity review, not pixel-for-pixel certification: final rendered comparison requires the actual browser, fonts, viewport, theme and matching data. The user explicitly prohibited running the app, so that comparison was not performed.

Manual review in VS Code: inspect the five files above and confirm the 480px prop/Sx and scoped selectors. In an independently launched app compare the approved image at the corresponding desktop width, then check touch/RTL/dark states, one-click record references with Cancel/Continue on unsaved forms, and source-title preservation for non-demo events. Opening/closing the notification drawer must preserve unsaved transaction values.

## Final action and persistence review — 20 November 2026

Reviewed record navigation and leave cancellation, automatic/manual/bulk read watermarks, bookmarks, snooze/wake, archive/restore/Undo, critical-alert protection, preferences/retry, reset, role/workspace isolation, subscriptions and storage failure handling. The approved composition and CSS remain unchanged. This is a source and focused-test review; the app was not launched.

Changes in this review:

- `src/features/notifications/NotificationDrawer.tsx`: temporarily disable record-opening and detail controls while an inbox write is busy, preventing navigation from silently competing with its read update. Detail Retry reconciles the list before fetching the current item, including already-read items. After an unsuccessful post-write reload, the global Retry reloads the list rather than targeting an obsolete expanded row.
- `src/features/notifications/NotificationProvider.tsx`: clear the prior error after a successful preference reload. If an inbox write commits but the following list request fails, discard the old rows/counts and expose Retry rather than offering actions with obsolete revisions. A confirmed write remains a confirmed write; the failed refresh does not resubmit it.
- `src/features/notifications/demoAdapter.test.ts`: add fresh-instance persistence coverage for every inbox operation, saved items across archive/snooze, restoration of the original snooze during Undo, preference conflict/retry, and newer unread events surviving an older displayed read watermark. Source status/history/facts and unrelated storage keys are checked for preservation.
- This document: record the final review and verification limits.

Commands/checks run: the eight-file focused Vitest command documented above (**153 tests passed**); `node node_modules/eslint/bin/eslint.js src/features/notifications`; targeted TypeScript compiler-API no-emit check (**0 notification diagnostics**); `git diff --check`; scoped Git checks for pages/stores/routes/dependency files; read-only source inspection and CSS SHA-256 comparison. The stylesheet hash before and after this review is `9A0C6C7D3988614450F8D9960FA796CBD6D6C8E88E7DEE7946E0E1612CD91D5A`.

Intentionally not run: app or servers, browser automation, screenshot tools, Storybook, builds, package installation, full test suites or repository formatting. No transaction pages, stores, save handlers, navigation guards, shared components or dependencies were modified in this review. Provider/drawer asynchronous recovery was checked by source tracing and targeted type/lint checks; it was not exercised in a mounted browser.

Manual verification in VS Code: inspect the four files above; confirm the approved stylesheet has no new changes and that provider storage remains notification-scoped. When separately validating the UI, check rapid bookmark/record clicks, an already-read detail's Retry after a revision conflict, preference Retry after an outdated save, and a successful write followed by a blocked storage read. Also verify read/bookmark/snooze/archive/preferences after reload and cancel source navigation from an unsaved transaction before confirming its values remain intact. These interactive checks were not performed by the agent.

### Additional edge-case and recovery pass

Corrected preference loading failures in `NotificationProvider.tsx` to retain their classified error, making the existing explicit demo-reset action available for corrupt/incompatible data. A successful preference read now also attempts to reload a missing main inbox instead of clearing its error and leaving a blank list. `NotificationDrawer.tsx` suppresses the duplicate generic inline preference error when the provider already presents the classified error and recovery controls. Normal layout, styling and actions are unchanged.

Added three tests in `demoAdapter.test.ts`: blocked reads (including reset) leave stored data untouched and recover when access returns; a failed preference write preserves the previous snapshot and permits retry; and a rejected queued action does not block the next valid action. The eight focused files now pass **156 tests**. Scoped ESLint, targeted TypeScript (**0 notification diagnostics**), Git whitespace/scope checks and unchanged stylesheet SHA-256 also passed. This document records the changes and evidence.

No transaction pages, stores, save handlers, shared components, navigation guards or dependency files were edited during this additional pass. No app/server, browser automation, screenshot tools, Storybook, builds, installations or full suites were run. Mounted UI recovery remains unverified. For manual review in VS Code, inspect the changed provider catch/reload logic, the drawer's single-error condition and the three regression tests. During separate interactive validation, check corrupt storage while opening Preferences and successful preferences loading after an unavailable list, then confirm unsaved transaction values survive drawer open/close and cancelled navigation.

### Final action-state pass

Rechecked read/unread, bulk read/archive, bookmark, snooze/wake, archive/restore/Undo, source navigation/cancellation, preferences, reset, request invalidation and error retry. Two corrections in `NotificationDrawer.tsx`:

- Bulk Mark shown read now synchronizes the expanded detail with the returned committed item. Its next inline action uses the updated revision and read state.
- Undo now clears its notice/snapshot only after a successful write. A failed write leaves Undo available within its original ten-second expiry; expiry is not extended and revision/critical protections remain intact.

`demoAdapter.test.ts` adds persistence regressions for retrying the same Undo snapshot after a failed write, and for bulk read followed by an inline unread action using the returned revision. This document records the review. No other files changed in this pass; the approved stylesheet retains the SHA-256 recorded above. No transaction pages, stores, navigation guards, shared components or save handlers were edited.

Verification commands: the documented eight-file focused Vitest invocation (**158 passed**), scoped ESLint, targeted compiler-API no-emit check (**0 notification diagnostics**), read-only source/scope/hash checks and `git diff --check`. No app/server, browser automation, screenshot tools, Storybook, build, installation, full suite or repository formatting was run. The new UI state transitions were verified by source tracing; the added tests cover their persistence boundary, not a mounted drawer.

Manual VS Code review: inspect the bulk-read and Undo callbacks and the two added adapter tests. For separate interactive verification, expand an item, mark it unread, use Mark shown read, then mark it unread inline again without a revision error. Simulate a failed Undo write and retry before its original expiry. Also retain the existing check that drawer open/close and cancelled record navigation preserve unsaved transaction values. These browser checks were not run by the agent.

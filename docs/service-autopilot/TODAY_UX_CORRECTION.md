# Today UX correction — 12 December 2026

**Implemented; rendered visual and Product Owner acceptance remain pending.** This focused correction was explicitly prioritized independently of the unfinished P06.2 live interpretation gate. No new live-model acceptance is claimed.

## Result and changed files

Paths below are relative to the repository root.

| Files | Exact reason |
|---|---|
| `src/features/service-autopilot/TodayWorkspace.tsx`, `todayWork.ts`, `serviceAutopilot.css` | Compact greeting/composer/metrics, aggregate attention links, five-row compact CommonDataGrid, separate urgency and permission, complaint/commitment context, quiet schedule and expandable actual Recharts breakdowns. Complaint rows bind the actual complaint vehicle rather than an unrelated contract vehicle; no commercial value is assigned to complaint recovery. |
| `BusinessAssistant.tsx`, `assistantResults.ts` | Curated counts and known INR potential, latest-result digest, full conversation expansion, canonical drill-downs, bounded current-record previews, changed-total/evaluation detection, explanation/evidence disclosure, explicit cancel/retry and on-request scoped performance insights. Unknown amounts remain unavailable. |
| `AssistantSessions.tsx` | Module-memory conversation/draft preservation, six exchanges per context, at most eight contexts, actor/context isolation. No canonical multi-turn reasoning claim. |
| `assistantDictation.ts`, `useAssistantDictation.ts` | Explicit microphone start/stop, interim and editable final text, selected language, unsupported/denied/busy states, cleanup and late-event rejection. No automatic send or ElevenLabs integration. |
| `src/components/common/voiceInputOwnership.ts`, `AppTopHeader.tsx` | Pause existing header recognition while the assistant owns the microphone; preserve prior enabled wake state and existing command resolution. Explain competing input instead of silently starting a second recognizer. |
| `crePresentation.ts`, `OperationsContext.tsx`, `IntegrationSettings.tsx` | Display `demo-cre-2` as Alia; default only when no valid saved selection exists; remove the banner; move staff selection into Settings; retain Demo identity, error recovery and compact assistant access on other pages. Employee records/assignments are unchanged. |
| `AiAssistantDrawer.tsx`, `AiCopilot.tsx` | Stop dictation when a preserved drawer is hidden; include optional analysis scope in request identity. |
| `Customer360Page.tsx`, `EngagementPanel.tsx`, `GrowthDashboard.tsx` | Consistent Alia display label only; no layout or business-rule redesign. |
| `packages/service-autopilot-contracts/src/ai.ts`, `backend/service-autopilot/src/ai/{validation,tools,runtime}.ts` | Optional `businessScope`: Today opts into `selected_cre`; existing clients default to `outlet`. Enforce assignment scope in canonical queries and context reads; reject conflicting CRE filters; give the model the validated actor/scope. No business-query engine or database change. |
| `src/features/service-autopilot/AiWorkspace.test.tsx`, `backend/service-autopilot/tests/ai.test.ts` | Default/saved CRE, scope identity/enforcement, honest potential values, canonical navigation, stale results, microphone lifecycle and complaint-vehicle regression coverage. |
| This report, `STATUS.md`, `REQUIREMENTS_TRACEABILITY.md`, `P06.2_REPORT.md` | Current implementation, verification boundaries and unchanged live-AI blocker. |

Frontend filenames abbreviated above are within `src/features/service-autopilot` unless qualified.

## Verification and running application

- Complete isolated frontend suite: **93 tests / seven files passed**.
- Focused backend AI suite: **41 tests passed**, including selected-CRE enforcement and legacy outlet compatibility. Provider doubles only.
- Backend compilation and backend test compilation passed.
- Final strict independent frontend production build: **passed**; existing large-chunk warning remains (1,511.05 kB JavaScript / 441.27 kB gzip).
- Read-only localhost checks: independent/integrated entries 200; health OK, schema009; Alia's attention count14, all assigned work14, six overdue service records and one complaint-recovery customer agree with their relevant destinations. Attention KPI focuses the exact Today queue; the broader worklist is explicitly labelled All assigned work.
- Restarted only the positively identified Service Autopilot backend on4317 to load the new optional request field. Frontend on5198 was preserved. A deliberately invalid empty question confirmed the scope field is accepted while validation stops before model generation. No agent-initiated live Anthropic request or business transaction.

Commands: `npm run service-autopilot:test`; `npm run service-autopilot:build` (includes strict type checks); `npm run build --prefix backend/service-autopilot`; `npx --no-install tsc -p tsconfig.test.json` from the backend; `node --test backend/service-autopilot/test-dist/ai.test.js`. Read-only HTTP probes verified health, queries and both entries. Compilation initially caught an MUI style-prop mismatch and incomplete test fixtures; these were corrected against the installed component/domain contracts.

No package installation, dependency/lockfile change, environment edit, new migration, root-wide test/build/format, transaction or agent-initiated live AI evaluation. Historical complete backend results are not presented as a new full-suite run.

## Visual boundary and manual review

The browser access host was unavailable. Native Chrome accessibility inspection of the existing localhost page confirmed Alia, composer/microphone/expansion controls, four metrics, five real priority records, exact links and collapsed schedule details. This confirms accessible content, not computed styles or viewport fit.

Automatic approval review rejected a full Chrome screenshot because it could expose unrelated private tabs/session content outside the approved localhost scope. No screenshot was captured and no alternate capture method was used. Native interaction was then stopped when user activity was detected. Fullscreen interaction, microphone hardware/permission behavior, narrow layouts and the 1366×768 five-initial/three-result-row target remain manual visual checks. No world-class UX or Product Owner acceptance is claimed.

Review in VS Code: compare `todayWork.ts` and its complaint-vehicle regression; inspect the strict selected-CRE query enforcement and canonical drill-down preservation. Open `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/today` for the application. Verify Settings staff selection, compact priority actions, draft preservation on expand/minimize, microphone edit-before-send and actual result drill-downs. Asking the assistant is an explicit user-triggered provider action; the implementation verification did not initiate one.

The live interpretation issue remains open: temporary RSA refusal was left unchanged in the last authorized pass. This UI correction does not close that gate or implement canonical multi-turn references, conversational transaction preparation or ElevenLabs.

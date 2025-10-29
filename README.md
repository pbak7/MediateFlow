# MediateFlow

A clear project outline to guide design, implementation, and iteration.
A dashboard for UK family mediators to turn meeting summaries into agreed action points, assign them to each party, and track progress along a clear divorce journey timeline. Offline-first, simple, and client-friendly.

## Vision
- Let mediators capture or import a joint meeting summary, then extract/enter agreed next steps and assign them to each party with effort and due dates.
- Give clients a timeline dashboard showing where they are in the divorce process and what each person agreed to do, by when.
- Be fast to start, easy to use, and reliable offline (PWA).

## Problem & Audience
- For mediators to have a clearer technical solution that allows import and export of a meeting summary and for the mediator to assign agreed next steps to each party and assign an effort level to each task. 
- In nice-to-have's AI to pull out implicit tasks or explicit tasks from a long form meeting summary, AI to assign ease of completing task to each party.
- For separating couples need a simple dashboard that shows history of what was agreed in mediation meetings, what agreed next steps have been assigned to each party, how easy/difficult the next steps are and when they should be completed by. 
- A visual dashboard showing how many units of effort have been assigned to each party.
- Ability for each party to accept the tasks sent by the mediator, ask for clarification and mark as complete.
- A dashboard that shows clearly the divorce timeline and the progress to date by the parties.
- Works well on desktop and mobile; minimal friction to start a session.

## Goals
- Low-friction onboarding for Mediator and Clients (few clicks, clear language).
- Offline-capable PWA; state restores after refresh/app restart.
- Clear accountability: explicit assignee, due date, status, and audit trail.
- UK-centric defaults (dates dd-mm-yy, terms, process stages).

## Non-Goals (initially)
- In-app chat/email automations (notifications and email links are post-MVP).
- Complex scheduling, calendar sync, or court form generation.
- Heavy analytics or multi-organisation admin.

## MVP Scope
- Mediator
    - Email-based sign-in (magic link).
    - Mediator Home: list of active Cases (each case = Joint clients).
    - Create Case: add Party A & Party B (names/emails); send client invites.
    - Meeting Composer for a Case:
    - Enter meeting date and meeting summary (paste or type).
    - Manually add Tasks per party (title, description, effort 1–5, due date).
    - (Optional) AI Assist button to propose tasks from the summary (explicit + implicit).

- Case Overview:
    - Effort visual: cumulative effort by party.
    - Task list grouped by party and status (Assigned / Clarify requested / Accepted / Completed).
    - Timeline of key divorce stages with current progress marker.
- Export: produce a clear Meeting Outcome PDF (summary + tasks) for parties.

- Clients (Party A/B)
    - Email-based sign-in; see only their Case.
    - Per-task actions: Accept, Request Clarification, Mark Complete (with optional note).
    - View overall timeline + their tasks (due soon, overdue, completed).

- System
    - Offline-ready PWA; local state sync when online.
    - Audit trail: who created/edited tasks; status changes with timestamps.
    - Permissions: Mediator full control; each party sees only their case; no cross-case leakage.
    - Date format: dd-mm-yy across UI/exports.

## Nice-to-Haves (post-MVP)
- Email notifications and reminders; optional calendar links.
- Smarter AI extraction of tasks and AI effort estimates.
- Learning model to refine effort/due-date heuristics from history.
- Streaks/charts for timely completion and effort balance.
- Cross-device sync via optional sign-in/cloud backup.
- Google Drive / OneDrive links for shared documents.

## Core UX Principles
- Plain English; short sentences; mediation-friendly tone.
- One primary screen per job (compose meeting, review tasks, client actions).
- Large touch targets; accessible colours; gentle micro-interactions.
- Fairness & clarity: always show who is responsible for what and by when.


## Tech Stack (proposed)
- Frontend: React + Vite (or Next.js if SSR/routing needed later).
- State: React Query/Zustand; IndexedDB for offline persistence.
- PWA: Service Worker + Web App Manifest; offline fallback page.
- Backend (MVP options):
- Local-first prototype with export to PDF/JSON, or
- Hosted DB (e.g., Supabase/Postgres) with row-level security for roles.
- PDF: React-PDF or server render.
- AI (post-MVP): guarded toggle for task suggestions/effort scoring.


## Architecture Overview

```text

App
├─ screens/
│  ├─ MediatorHome
│  ├─ CaseOverview
│  ├─ MeetingComposer
│  └─ ClientPortal
├─ components/
│  ├─ TaskCard / TaskList
│  ├─ EffortChart
│  ├─ Timeline
│  ├─ TaskEditor
│  └─ ExportButton
├─ domain/
│  ├─ task.ts      (status machine, effort scale)
│  ├─ timeline.ts  (UK divorce stages)
│  └─ audit.ts
├─ services/
│  ├─ storage/ (IndexedDB/local)
│  ├─ auth/    (email link)
│  └─ api/     (optional backend)
└─ pwa/
   ├─ service-worker.ts
   └─ manifest.json

```


## Data Model (initial)
- User: id, role (mediator | party), name, email
- Case: id, mediatorId, partyAId, partyBId, stage, createdAt
- Meeting: id, caseId, date, summary, createdBy, createdAt
-Task:
    - id, caseId, meetingId, assignee (partyA | partyB),
    - title, description, effort (1–5), dueDate,
    - status (Assigned | ClarifyRequested | Accepted | Completed),
    - statusHistory[] (actor, action, timestamp, note)
- AuditEntry: id, entityType, entityId, actorId, action, timestamp, meta
- Effort scale (1–5):
    - 1 = trivial (≤15 min) · 3 = moderate (1–2 hrs, may need documents) · 5 = heavy/multi-step


## Accessibility
- Keyboard-accessible flows; high-contrast themes; semantic regions.
- Reduced-motion option; status text not just colour.

## Performance Targets
- First interaction < 1s on mid-tier mobile.
- JS bundle < 150KB gzip at MVP; use code-splitting if needed.

## Risks & Mitigations
- Ambiguous tasks → structured fields + example templates.
- Over-reliance on AI → AI is assistive; mediator approves all tasks.
- Offline conflicts → last-write-wins + audit trail; mediator resolves.
- Perceived effort bias → show rationale notes; allow overrides.

## Milestones
1. Case & Task skeleton: create case, record meeting, add tasks, basic status changes.
2. Effort & Timeline visuals; dd-mm-yy formatting; PDF export.
3. PWA offline + local persistence; audit trail for task/status changes.
4. Client Portal actions (accept/clarify/complete).
5. Polish: accessibility, mobile layout, theming.
6. Post-MVP toggles: notifications, AI suggestions, cloud sync.


## Getting Started (dev)
- Add PWA plugin and service worker.
- Create domain models (task, timeline, audit) with unit tests
- Implement Case → Meeting → Tasks flow end-toend.

```
# scaffold example (to be adjusted when we pick tooling)
npm create vite@latest mediateflow -- --template react-ts
cd mediateflow
npm i
npm run dev
```

## Definition of Done (MVP)
- Mediator can create case, record meeting, add/assign tasks with effort/dates.
- Clients can accept/clarify/complete their tasks.
- Effort chart, task list, and timeline render correctly offline.
- dd-mm-yy everywhere; PDF export of meeting outcomes.
- Basic accessibility and role-based access verified.


## License
TBD

---

Notes:
- Replace any section as decisions evolve. This README is the living spec for the build.



# Persistent Context System Setup

**Date**: 2026-09-14

## What was being built or changed

Not a code change — set up the root-level continuity system the user requested: `CLAUDE.md` (permanent project guide), `todo.md` (live session state), `superpower/` (this directory, for milestone history), per an explicit process the user specified at the start of the session.

## Why it was required

The project already had excellent module-level documentation (`backend/backend.md`, `frontend/frontend.md`, `App/app.md`, `futureImprovement.md`, `featureGating.md`) but nothing at the root tying it together or tracking live session state — a new Claude session had no single entry point and no way to know what was mid-flight without re-reading the whole conversation history.

## What was implemented

- `CLAUDE.md`: root entry point. Points to the existing module docs rather than duplicating them, states the cross-cutting architectural conventions (multi-tenancy via `assertSameAgency`, plan/feature-flag resolution discipline, frontend's "routes are dumb" + per-portal-isolation rules, backend error shape, i18n approach, the 5 Mongoose gotchas from `backend/backend.md` §12), the engineering principles the user specified (modular code, SRP, data normalization at boundaries, single source of truth, DB abstraction, reuse-before-build, validate-at-boundaries, mobile-friendly, security, verification discipline), and a summary of the 4 active initiatives.
- `todo.md`: current state — confirmed the core product is functionally complete per `futureImprovement.md`'s own progress log, and no code has changed yet this session. Broke down the 4 new initiatives the user raised (DB independence, App→WebView shell, mail notifications via Brevo, new sellable add-ons) each with what's known, what's still an open question, and a concrete next step.
- `superpower/` directory created (this file is its first entry).

## Important files/modules affected

None (documentation only, at repo root — did not touch `backend/`, `frontend/`, or `App/`).

## Important architectural decisions

- Root `CLAUDE.md` deliberately does **not** duplicate `backend/backend.md`/`frontend/frontend.md`/`App/app.md` — those are already detailed and actively maintained (frontend even has its own nested `CLAUDE.md` → `AGENTS.md`). Root doc is a hub + cross-cutting-rules summary, not a second copy.
- `todo.md` explicitly flags "no code changed yet this session" so a resumed session doesn't assume any of the 4 initiatives are in progress.

## Problems encountered

None.

## Tests/build/verification performed

N/A — documentation only.

## Remaining work / known issues

None specific to this setup work. See `todo.md` for the actual project backlog.

## Exact recommended next step

Continue the live discussion on initiative 4 (new sellable add-ons — scheduled reports, warehouse-manager role with granular permissions) that was in progress when this file was written; the user asked to discuss possible improvements, not yet to implement. After that discussion converges, update `todo.md` with whichever initiative(s) the user decides to actually start, with a concrete implementation plan, before writing any code.

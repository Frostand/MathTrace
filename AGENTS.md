# MathTrace project guidance

## Model routing

Use `gpt-5.6-sol` at max reasoning for planning, architecture, product/design decisions, diagnosis, trust review, synthesis, and final acceptance. Use `gpt-5.6-luna` at max reasoning only for bounded implementation, tests, fixtures, refactors, and clearly specified validation. Keep implementation and independent trust review separate; the Sol primary owns interpretation and acceptance.

## Architecture

- Next.js App Router with TypeScript and React 19.
- `app/MathTraceApp.tsx` composes the local study surfaces; keep feature helpers and domain logic out of the shell where practical.
- `app/lib/engine.ts` is pure adaptive logic. Preserve its scheduling, mastery, evidence-cap, deadline-mode, missed-day, and tomorrow-adjustment behavior.
- `app/lib/diagnostic.ts` contains source metadata and grading only. Do not bundle contest problem statements or solutions.
- `app/lib/persistence.ts` owns IndexedDB and validated JSON import/export. Do not add credentials or remote persistence to browser code.
- `app/lib/seed.ts` must remain neutral fictional sample data and should not include personal names, schedules, identifiers, or private URLs.
- `app/globals.css` is the visual system: one familiar sans, one mono for data, neutral surfaces, a single blue action color, readable hierarchy, standard controls, and roughly 8px radii.

## Commands

```bash
npm ci
npm run dev
npm test
npx tsc --noEmit
npm run lint
npm run build
npm run test:render
```

## Constraints

- Local startup must work with `npm ci` followed by `npm run dev`; no provider account, env secret, auth layer, or deployment identifier is required.
- Keep the app functional: exercise timers, attempt submission, adaptive budget changes, test grading, import/export, reset, responsive navigation, and persistence.
- Do not add gradients, glass/backdrop blur, oversized pills, marketing-stat hero treatment, decorative motion, or inert controls.
- Keep external source links public and metadata-only. Never copy copyrighted problem text into the repository.
- Preserve owner changes and avoid destructive history operations. This repository is a clean public snapshot; do not import private `.git` history or push remotely.

## Definition of done

- Public scan finds no names, account IDs, machine paths, tokens, private URLs, auth hooks, or provider-only configuration.
- README and this file document local startup, architecture, checks, constraints, and license status.
- Unit tests, TypeScript, lint, production build, rendered HTML test, and a focused secret/private scan pass.
- The responsive UI renders the real Today, Practice, Mistake Lab, Skill Map, Tests, Sources, Plan, and Settings workflows with neutral sample data.
- Commits are local, focused, and reported with exact SHAs and residual blockers.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

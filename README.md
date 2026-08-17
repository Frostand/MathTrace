# MathTrace

MathTrace is a local-first adaptive mathematics practice instrument. It turns a time budget, curriculum sequence, attempt history, delayed redos, and skill evidence into a focused study trace. The interface is intentionally direct and familiar: readable type, standard controls, neutral surfaces, one blue action color, and no account or provider setup.

This repository is the standalone GitHub edition. It has no ChatGPT Sites configuration or deployment coupling; changes here do not alter or redeploy any separately hosted MathTrace site.

The repository ships with neutral fictional sample data. Contest and curriculum entries contain metadata and links only; problem statements and solution text remain on their public source sites.

## Run locally

Requirements: Node.js 22.13 or later.

```bash
npm ci
npm run dev
```

Open the local URL printed by Next.js. The app is usable without a network connection after the initial page load because the editable record is mirrored in IndexedDB.

Useful checks:

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
npm run test:render
```

For a quick interaction demo, open `/?mode=diagnostic`, start the 20-minute calibration, select an AMC or peer-contest source slot, enter answers, finish the set, and inspect the review prescription. Then use Today to change the time budget, record an attempt, complete a reflection, and reload the page to confirm browser persistence.

## What is included

- Today: adaptive redo, lesson, targeted practice, and reflection stages.
- Plan: a movable timeline, catch-up redistribution, and milestone checkpoints.
- Practice: filters across mixed AMC 10/12 A/B and peer-contest metadata, with attempt capture.
- Mistake Lab: delayed redo queue, mistake categories, recognition rules, and confidence/speed checks.
- Skill Map: recency-weighted mastery with evidence caps and transparent next actions.
- Tests: full-test recording plus a mixed 20-minute diagnostic spanning AMC 10/12 A/B, Purple Comet, CEMC, HMMT, and SMT, including multiple-choice and short-answer grading.
- Sources: editable curriculum metadata and contest references without bundled copyrighted content.
- Settings: deadline, time budget, spaced-review intervals, JSON import/export, and a resettable fictional sample.

## Architecture

- TypeScript, React 19, and the Next.js App Router.
- Pure adaptive logic in `app/lib/engine.ts` for priority, mastery, time allocation, 1/3/7/21-day reviews, failed-redo reset, deadline mode changes, missed-day redistribution, and tomorrow adjustment.
- `app/lib/diagnostic.ts` stores only source coordinates, answer keys, and grading metadata for the mixed diagnostic.
- IndexedDB is the only persistence layer. JSON export/import is validated before replacing the current browser record.
- `app/globals.css` defines the single sans/mono visual system and responsive layout for desktop and narrow screens.

## Privacy and content boundary

No credentials, account identifiers, private URLs, machine paths, personal schedules, or private source history are required or bundled. Browser state stays in the local profile unless the user explicitly exports it. External links are public contest/curriculum sources and are opened by the user.

## License

No license file is included. Licensing is intentionally left for the repository owner to decide.

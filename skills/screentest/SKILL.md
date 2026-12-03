---
name: screentest
description: Design end-to-end test cases for a change, run them for real in a browser while recording a video of every case (a real .webm/.mp4 video, never a GIF), and publish a report page with the results, the videos and the bugs found. Use when the user asks to test a feature or a ticket end to end, "เทส E2E", "คิดเทสเคสแล้วเทส", "อัดวิดีโอเทส", "ทำ report ผลเทส", wants test evidence for a merge request or a Jira ticket, or wants an artifact like the earlier test report. Subcommands - plan, run, report; no argument does all three.
argument-hint: "[plan | run [TC-..] | report] <what to test: ticket, MR, branch or feature>"
---

# Screentest

Test a change the way a person would check it by hand, but recorded and repeatable: think
up the cases, drive the real app in a browser, record each case as a video, and hand over a
report page that a reviewer can read in two minutes and verify by watching.

Reply in the language the user writes in. Write the cases and the report in that language
too, keeping on-screen labels verbatim.

## Routing

| Argument | Do |
| --- | --- |
| `plan <subject>` | [1. Plan](#1-plan) only, then show the plan |
| `run [ids]` | [3. Run](#3-run) the kit that already exists (all cases, or the ids given) |
| `report` | [4. Report](#4-report) from the results that exist |
| anything else, or empty | all of it: plan → build → run → report, without stopping between them |

Stop and ask only when you cannot go on without the user: what to test is unclear, the app
cannot be started locally, or a case needs access you do not have. Never stop to ask
"shall I continue?" between steps.

## The kit

Everything for one subject lives in one folder, the **kit**:

```
<kit>/
├── package.json          ← { "devDependencies": { "@playwright/test": "..." } }
├── screentest.config.js  ← app URL, users, what may leave the machine, hooks (seed, reset)
├── cases.json            ← THE PLAN: areas and cases (see references/test-design.md)
├── cases.js              ← one async function per case id, driving the UI
├── findings.json         ← optional: bugs found while testing
├── lib.js, run.js        ← copied from this skill's scripts/
├── videos/  results/  shots/
└── report.html, test-plan.md, results.md   ← generated
```

Where the kit goes, in order of preference:

1. Inside the current commander mission, when there is one: `<mission>/e2e/`.
2. `<repo>/.screentest/<YYYY-MM-DD>-<slug>/`, after checking that `.screentest/` is
   git-ignored. If it is not, add it to `.git/info/exclude` (local, never committed) rather
   than editing the project's `.gitignore`.

The kit is never committed to the product repository, and never holds real secrets.

`<skill>` below is this skill's base directory.

## 1. Plan

Read [references/test-design.md](references/test-design.md) and follow it. In short:

1. **Find what changed and what must not change.** The ticket and its acceptance criteria,
   the diff against the base branch, review findings, bug reports, and the behaviour around
   the change that users already rely on.
2. **Group by area** — a feature or user flow, named the way the team names it
   ("สร้างคำขอจากใบใหม่", "การปฏิเสธ", "SO / Marketplace"). Not by technique.
3. **Within each area cover**: the main path, every branch of each new condition, the
   refusals and permissions, state changes and their side effects, double submits and
   races a user can cause, and regression of the old behaviour next to the change.
4. **Write each case** with: what it proves, the data it starts from, the steps as a user
   does them (naming controls by their on-screen label), and the expected result as
   something observable — exact text, value, status, row, URL.
5. Write `cases.json`, then generate the readable plan:
   `node <skill>/scripts/build-report.js <kit> --plan` → `<kit>/test-plan.md`.
6. Show the user the areas with their case count and one line per case. If they invoked
   `plan`, stop here. Otherwise carry on — they can still change the plan while you build.

## 2. Build the kit

Read [references/harness.md](references/harness.md) and follow it. In short:

1. Copy `<skill>/scripts/lib.js` and `<skill>/scripts/run.js` into the kit, write
   `package.json`, then `npm install` and `npx playwright install chromium` there.
2. Get the app running **locally**: its own database with seeded test data, fake users,
   stubs for third parties, and every request to another host blocked by the harness.
   Never test against production. Never copy a real secret into the kit.
3. Write `screentest.config.js` (start from `<skill>/scripts/screentest.config.example.js`).
4. Write each case in `cases.js` with `step()` for actions and `check()` for every
   assertion. A case with no `check()` fails on purpose.
5. Assertions must be able to fail: scope them to the element they mean, check both sides
   of a choice, assert on positive evidence, and verify the backend or the database when
   the UI could lie.

## 3. Run

```bash
cd <kit> && node run.js            # all cases in plan order
cd <kit> && node run.js TC-03 TC-07
```

Each case gets a fresh recorded browser context and writes `videos/<id>.webm` (plus
`.mp4` when `ffmpeg` is installed), `results/<id>.json`, and `shots/<id>-fail.png` on
failure. The video is real video from Playwright's recorder: never substitute a GIF or a
screenshot sequence.

Run long suites in the background and wait for them to finish; do not poll.

**When a case fails, decide whose fault it is before touching anything:**

- **The product is wrong** — the expected result is right and the app does something else.
  Keep the failure. Add it to `findings.json` (steps, what happened, cause if known).
  Fix it only if the user asked you to fix bugs; then re-run the case and mark it fixed.
- **The test is wrong** — a selector, a timing, data the case assumed. Fix the test, never
  the expected result. If you are tempted to change what is expected, that is a question
  for the user, not a test fix.
- **Flaky** — re-run once. If it passes, say so in the report; do not hide it.

After any change to the product code, restart or rebuild what serves it and re-run **every**
case, not only the one that failed. Record every video from the final run.

**Prove the new cases can fail.** For each case that covers new behaviour, either run it
against the base branch and see it fail, or have an independent reviewer read the old code
and confirm it would. A case that passes on the old code proves nothing about the change.
When agents are available, give one the plan, `cases.js` and the results — not your
conclusions — and ask it to find assertions that would pass vacuously.

## 4. Report

Read [references/report.md](references/report.md). In short:

1. `node <skill>/scripts/build-report.js <kit>` → `report.html`, `results.md`,
   `test-plan.md`. The report embeds every case with its video, steps as run (each one a
   timestamp that seeks the video), expected and observed results, the findings, and the
   environment and limits of the run.
2. Fill `cases.json`'s `headline`, `summary`, `environment` and `limitations` so they say
   what is true: what ran, where, what was stubbed, what was **not** tested.
3. Publish `report.html` as an Artifact with the videos as files (paths and size limits in
   the reference). Updating an earlier report keeps its URL.
4. Tell the user: pass/fail counts, each finding in one line, what was not covered, and the
   link. `results.md` is the short version for an MR or a Jira comment.

## Rules

- Local only, isolated data, blocked network. A case that would send mail, a payment, a
  message or an order to a real service uses a stub instead.
- Every assertion is scoped, can fail, and checks the thing the case claims.
- The plan's expected results are written before running, and change only with the user.
- Every case is in the report, including the ones that failed or did not run.
- Videos are real video files from the browser recorder. Never GIFs.
- The report says what was not tested as plainly as what passed.

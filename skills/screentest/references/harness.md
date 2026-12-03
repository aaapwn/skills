# Building and running the harness

## Set up the kit

```bash
mkdir -p <kit> && cd <kit>
cp <skill>/scripts/lib.js <skill>/scripts/run.js .
cp <skill>/scripts/screentest.config.example.js screentest.config.js
printf '{ "private": true, "devDependencies": { "@playwright/test": "^1.49.0" } }\n' > package.json
npm install && npx playwright install chromium
```

`lib.js` drives plain Playwright (not the Playwright test runner), so each case is one
browser context with one video, and the result JSON holds the steps with their times in the
video.

## Run the app locally

Work out from the repository how the app starts in development (README, `package.json`
scripts, docker-compose, `.env.example`). Then:

- **Database**: a throw-away one — a docker container on a spare port, or a separate
  database name. Write a `seed.js` that creates exactly the data the cases need, with
  recognisable names ("ลูกค้า E2E A", "Q2 non-SaaS awaiting"). Reset it in `beforeAll`.
- **Users**: fake accounts (`@example.test`) with the roles the cases need, including one
  without each permission under test. Sign them in the way the app allows locally — a
  seeded session cookie, a test login endpoint, or the login form with seeded test
  passwords — and put that in `setupContext`.
- **Third parties**: payment, mail, chat, storage, marketplaces, analytics. Point the app at
  a small local stub that records what it was sent, so a case can assert "exactly one order
  was submitted". Anything else is blocked by the harness and listed in the result.
- **Secrets**: the kit never contains a real secret. If the app needs a key to start, use a
  dummy value. Do not copy values out of the project's `.env`.
- **Fresh code**: the harness must test the code on disk now. Do not cache the app's own
  bundles; after a code change, restart or rebuild the servers and check that the served
  code contains the change before trusting a run.

Put the start/stop commands in small shell scripts in the kit (`start-be.sh`, `reset.sh`)
so the run can be repeated, and note them in the report's `environment`.

## screentest.config.js

```js
module.exports = {
  baseURL: 'http://localhost:3000',
  viewport: { width: 1366, height: 900 },
  slowMs: 400,                 // pause before each step so the video can be followed
  captions: true,              // show the current step at the bottom-left of the video
  allowHosts: ['localhost', '127.0.0.1'],
  fulfill: [],                 // [{ match: /regex/, path | body | handler }] for external assets
  users: { admin: {...}, limited: {...} },
  defaultUser: 'admin',
  async setupContext(ctx, user) { /* add the session cookie for `user` */ },
  async beforeAll() { /* reset and seed the database */ },
  async beforeCase(id) {},
  plan: 'cases.json',
}
```

Every option is in `scripts/screentest.config.example.js`.

## Writing a case

`cases.js` exports one async function per case id:

```js
module.exports = {
  'TC-03': async ({ page, step, check, note, expect, ctx, lib }) => {
    await step('เปิดฟอร์มสร้างคำขอ เลือกลูกค้า A', async () => {
      await page.goto('/request?isCreate=1')
      await page.getByLabel('ลูกค้า').fill('ลูกค้า E2E A')
      await page.getByRole('option', { name: 'ลูกค้า E2E A' }).click()
    })
    const dialog = page.getByRole('dialog')
    await check('ยอดชำระเริ่มที่ 0.00', async () => {
      await expect(dialog.getByLabel('ยอดชำระ')).toHaveValue('0.00')
    })
    await check('DB: มีคำขอใหม่ผูกกับ Q2', async () => {
      const n = await lib.db.collection('requests').countDocuments({ salesQuotationId: Q2 })
      if (n !== 2) throw new Error(`expected 2 requests on Q2, found ${n}`)
      note(`DB: Q2 มี ${n} คำขอ`)
    })
  },
}
```

- `step(text, fn)` — an action. `check(text, fn)` — an assertion. Both show `text` as the
  video caption and record the time, so the report can jump to it. Write the text for a
  reader of the report.
- `note(text)` — an observed value worth showing in the report (the actual message, the DB
  row). Notes are evidence; write what you saw, not what you hoped.
- `lib` is whatever `config.lib` returns (DB handle, API helper, stub reader).
- A case that finishes with no `check()` is marked FAIL: it proved nothing.

## Assertions that can fail

These come from real false passes:

- **Scope it.** `page.getByText('ยกเลิก')` finds the cancel button, a menu item and the
  caption. Scope to the row, dialog or card you mean: `row.getByText(...)`. The video
  caption is in a closed shadow root, so it never matches, but everything else on the page
  does.
- **Check both sides of a choice.** For a radio or toggle, assert the chosen option is
  checked **and** the other is not. For "the list shows X", also assert it does not show
  the thing that must be filtered out.
- **No assertion that zero satisfies.** "At most one order" passes when the action failed
  before sending anything. Assert exactly one, and assert the action reached the point
  where it would have sent it.
- **Positive evidence.** "No error dialog" passes on a blank page. Assert what success
  looks like: the new URL, the row, the toast, the status.
- **Behind the UI.** When the claim is about saved data, read it back from the API or the
  database after the UI says saved.
- **New tabs.** A link that opens a new tab gives a second page with its own video file.
  Catch it with `ctx.waitForEvent('page')`, assert on it, and note in the report that the
  case video shows only the first tab.

## Prove a case can fail

For cases that cover new behaviour, do at least one of:

- check out the base branch (or revert the change locally), restart, run those cases, and
  see them fail for the expected reason — then return to the branch and restart;
- have an independent reviewer read the old code and confirm each would fail, and why.

Record which was done in the report's `environment`.

## Running

```bash
node run.js              # beforeAll, then every case in plan order
node run.js TC-03 TC-05  # only these (beforeAll still runs unless --no-reset)
node run.js --no-reset TC-05
```

The process exit code is the number of failed cases. Long suites: run in the background.

## Videos

- Playwright records each context to WebM (VP8). That is the source of truth; it plays in
  Chrome, Edge, Firefox and recent Safari.
- With `ffmpeg` on the PATH, `lib.js` also writes an H.264 `.mp4` and the report offers it
  first, for older Safari and for attaching to Jira or Slack.
- Never convert to GIF, and never replace a video with screenshots.
- Keep a case under ~2 minutes. A long story is several cases.
- `slowMs` (default 400) and the captions make the video followable; do not set `slowMs`
  below 200 for the final run.
- Record the final videos only after the last code change, in one full run.

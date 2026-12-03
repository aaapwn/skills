# The report

## Build it

```bash
node <skill>/scripts/build-report.js <kit>          # report.html, results.md, test-plan.md
node <skill>/scripts/build-report.js <kit> --plan   # only test-plan.md (before running)
```

The builder reads `cases.json`, `results/*.json` and the optional `findings.json`, and
writes a self-contained `report.html` that references `videos/<id>.webm` (and `.mp4` when
present) by relative path.

What the page shows, top to bottom:

1. **Headline** — `headline` from `cases.json`, or one computed from the counts.
   `summary` under it.
2. **Figures** — passed, failed, not run, videos, findings.
3. **Strip** — one cell per case, grouped by area, red for fail, grey for not run. Each
   cell links to its case.
4. **Findings** — one card per entry in `findings.json`.
5. **Cases by area** — title, why, starting data, steps as run (each with its time in the
   video; clicking it seeks the video), the step that failed, expected, observed notes, the
   error, and the video beside it.
6. **Environment and limits** — `environment` and `limitations` from `cases.json`.

A case in the plan with no result shows as "not run". Never delete a case from the plan to
make the numbers look better.

## findings.json

```json
[
  {
    "id": "F-1",
    "case": "TC-09",
    "severity": "medium",
    "status": "fixed",
    "title": "ฟอร์มแก้ไข: ตัวเลือกใบหายหลังเลือกใบใหม่",
    "steps": "เปิดแก้ไขคำขอเก่าที่ใช้ใบ FlowAccount แล้วเลือก \"ใบเสนอราคาใหม่\"",
    "observed": "สวิตช์กับตัวเลือกใบหายไปทันที ช่องยอดถูกล็อก",
    "cause": "ตัดสินจากค่าในฟอร์มที่กำลังแก้ ไม่ใช่จาก record ตอนโหลด",
    "fix": "จำค่าตอนโหลด (commit abc123)"
  }
]
```

`severity`: `high`, `medium`, `low`. `status`: `open` or `fixed`. `cause` and `fix` are
optional; leave them out rather than guess.

## Writing the framing

- **headline**: the finding, not the activity. "ผ่านครบ 25 เคส รวมปุ่มหน้าคลินิก" or
  "ไม่ผ่าน 1 จาก 25: กดยืนยันสองครั้งแล้วหน้าไม่พาไปคำขอ" — not "ผลการทดสอบ E2E".
- **summary**: what was tested, on what (branch, commit), where (local, which servers),
  in one run or several.
- **environment**: what ran, what was stubbed, what was blocked, how users signed in, how
  "can fail" was proven.
- **limitations**: everything a reader might assume was tested and was not — a role not
  tried, a third party stubbed, a branch left for staging, a tab the video does not show.

## Publish

Publish with the Artifact tool. The template already has a two-to-four-word `<title>`
derived from the subject, colour tokens with dark mode, and phone layout.

- `file_path`: `<kit>/report.html`
- `root`: `<kit>`
- `files`: every video the page references, mapped to itself:
  `{ "videos/TC-01.webm": "videos/TC-01.webm", ... }`. The builder writes this map, `.mp4`
  files included, to `<kit>/report-files.json`.
- `icon`: `check` on the first publish.
- Limits: 15 MB per video, 255 files and 64 MB per publish. When the videos exceed one
  publish, publish the page with the first batch and send the rest in further publishes to
  the same `url` — later publishes add to the files already there.
- To update an earlier report, publish the same file again (same session) or pass its
  `url` after reading it (another session). The link stays the same.

## Hand over

Tell the user, in their language:

- passed / failed / not run
- each finding in one line, with its case
- what was not tested
- the artifact link

`results.md` is the short form for an MR description or a Jira comment.

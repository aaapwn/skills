# Designing the cases

A good plan lets a reviewer see in one glance what was covered and what was not, and lets
anyone re-run a case from its text alone.

## Where cases come from

Read these before writing a case, and note which case covers each item:

| Source | Gives you |
| --- | --- |
| The ticket and its acceptance criteria | the behaviour that must now exist |
| The diff against the base branch | every new condition, default, permission check, API call and side effect |
| The old behaviour next to the change | regression cases: what users rely on that the change could break |
| Review findings, bug reports, chat requests | specific scenarios someone already worried about |
| The data model | states a record can be in (draft, approved, cancelled…) and who owns it |

Each branch of a new `if`, each new default, each new permission check and each new error
message should be reached by at least one case. If something cannot be reached locally,
write it under `limitations`, not as a case that pretends.

## Areas

Group cases by **area**: a feature or a user flow, named the way the team names it. Areas
are what the report's summary strip shows, so 4–8 areas is about right. Typical areas:

- the main flow of the feature, split by entry point if there are several
- changing or undoing what the main flow made
- refusals: wrong owner, wrong state, already used, invalid input
- permissions: a user without the right sees what, and gets what from the API
- downstream effects: orders, documents, notifications, status changes elsewhere
- search, lists and filters that must show the new data
- defaults and entry points changed by this work

## What to cover inside an area

| Kind | Example |
| --- | --- |
| Main path | create the record from the new entry point and save |
| Each branch | SaaS vs non-SaaS; with vs without tax; new vs old document |
| Boundaries | zero remaining, exactly the limit, over the limit |
| Refusal | another customer's record; an approved record; a cancelled one |
| Permission | role without `read:x` opens a deep link |
| State change | the parent goes back to "awaiting" when its last child is removed — and does **not** while another child remains |
| User-caused race | double click on confirm; close a dialog before the request returns |
| Persistence | after the UI says saved, the backend/database holds the right values |
| Regression | the old flow next to the change still behaves as before |
| Defaults | a new form opens on the new default; an existing record keeps its own value; a reopened dialog does not keep stale state |

Prefer one behaviour per case. Split a case when its title needs "and" twice.

## Writing a case

```json
{
  "id": "TC-03",
  "area": "สร้างคำขอจากใบใหม่",
  "title": "คำขอที่สองบนใบเดิม: ยอดเริ่มต้นเป็นยอดที่เหลือ และเตือนเมื่อเกินแต่ยังบันทึกได้",
  "why": "ใบเดียวมีหลายคำขอได้ และคำเตือนยอดเกินต้องไม่ขวางการบันทึก",
  "pre": "หลัง TC-02: Q2 มีคำขอหนึ่งใบเต็มยอด 2,080",
  "steps": [
    "เปิดฟอร์มสร้างคำขอ เลือกลูกค้า A",
    "เลือก \"ใบเสนอราคาใหม่\" แล้วเลือก Q2",
    "ดูช่อง \"ยอดชำระ\"",
    "แก้ \"ราคา\" เป็น 500",
    "กด \"เพิ่ม\""
  ],
  "expected": "ยอดชำระเริ่มที่ 0.00; หลังแก้ราคาขึ้นคำเตือนสีเหลืองว่ายอดรวมเกิน 2,080.00; กดเพิ่มแล้วบันทึกได้ และ DB มีคำขอใหม่ผูกกับ Q2",
  "tags": ["boundary"]
}
```

- **title** — what the case shows, readable on its own in the report.
- **why** — the risk or rule it proves. One line.
- **pre** — the data and user it starts from. If it depends on an earlier case, say
  "หลัง TC-02" / "After TC-02".
- **steps** — user actions, one per line, controls named by their exact on-screen label in
  quotes. Setup done through the API or the database is a step too, marked as setup.
- **expected** — observable and exact: the text, the number, the status, the URL, the row.
  "works correctly" is not an expected result.
- **tags** — optional: `main`, `branch`, `boundary`, `refusal`, `permission`, `race`,
  `regression`, `default`.

## The plan file

`cases.json` holds the whole plan and the report's framing:

```json
{
  "subject": "LMP-10299 คำขอผูกใบเสนอราคาใหม่ได้หลายคำขอ",
  "lang": "th",
  "headline": "",
  "summary": "สิ่งที่เทส รันที่ไหน อย่างไร ในสองสามประโยค",
  "areas": ["สร้างคำขอจากใบใหม่", "เปลี่ยน / ผูกภายหลัง", "การปฏิเสธ"],
  "cases": [ ... ],
  "environment": ["รันบนเครื่อง: ...", "ไม่มีอะไรออกนอกเครื่อง: ..."],
  "limitations": ["สิ่งที่ไม่ได้เทส และเพราะอะไร"]
}
```

- `areas` sets the order; cases run in the order they appear in `cases`.
- `headline` empty → the report writes one from the counts. Fill it after the run when
  there is a better one-line finding ("ผ่าน 24 จาก 25 เคส: กดยืนยันสองครั้งแล้วหน้าไม่พาไปคำขอ").
- `lang`: `th` or `en`, for the report's labels.

## Order and shared state

Independent cases are easier to re-run. Chained cases (each using the state the previous
one left) are faster to write for a long flow and read like a story. Either is fine; when
you chain, say so in `pre`, reset the data once before the whole run, and run the full
chain again after any fix.

## Size

10–30 cases is usual for one ticket. Fewer than 8 usually means branches or refusals are
missing; more than 40 usually means cases that check the same thing.

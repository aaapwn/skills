# Report formats

Each role file carries its own copy of its format. Change both places together.

## Worker

```
STATUS: done | partial | needs-input
CHANGED: files changed (explore: none)
DOD: each DoD command with its exit code (build and fix only)
ASSUMPTIONS: what the worker decided on its own along the way
QUESTIONS: (needs-input only)
DETAILS: path to the full report
```

## Auditor

```
VERDICT: PASS | FAIL | NEEDS-HUMAN
DOD: result per item, with evidence (command and exit code)
AC: result per item, with evidence
PRE-EXISTING: failures and warnings already in the baseline
FIX: (FAIL only) one item per line — `- <short title>: <file:line, why, how to show it fails>`
DETAILS: path to the full report
```

`VERDICT` is `FAIL` if any item fails, `NEEDS-HUMAN` if nothing fails but a `human` item
remains, and `PASS` only when every item passes.

**Plan review:**

```
VERDICT: SOUND | REVISE
ALTERNATIVES: simpler approaches worth the user's attention, with why
PROBLEMS: each with the evidence behind it
DETAILS: path to the full report
```

## How the commander reads them

- Read the reply, not `DETAILS`. Open the full report only to answer a question the reply
  cannot, or when an audit fails and you need the evidence.
- Note every reply in `notes.md` before acting on it.
- `partial` means the worker stopped short: find out why before the next step.
- Check `CHANGED` against the scope with `git status --short`. A file outside scope goes
  back to the worker or to the user — never quietly into a commit.
- After every auditor reply, `git status --short` again: anything the auditor changed
  outside `reports/` is a `problem`, and goes to the user.
- The worker's `DOD` line is a claim. The auditor runs the commands again; you do not.
- Every item in `ASSUMPTIONS` is either confirmed into the decision log or sent back.
- Triage every `FIX` item before it goes back to the worker:
  - **must fix** — it shows a failure with evidence (a command and its exit code, a
    `file:line`) or names a DoD/AC it breaks. Send it. You judge the evidence; you do not
    re-run it.
  - **optional** — real but not blocking, or no evidence of a failure. Note it; list it under
    *Not to fix* so the auditor knows it was seen.
  - **disagree** — it contradicts the decision log or the approved plan. Take it to the
    user. Do not send it until it is decided.
- A plan review's `ALTERNATIVES` are the user's to choose between, whatever you would pick.

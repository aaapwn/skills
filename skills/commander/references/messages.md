# Message templates

A crew member is started once and then continued. Its **first message** is a full brief: it
starts with none of your context, and without even its role. **Every later message is only
what is new** — it already holds the mission, the files it read and the work it did.

`<skill>` is this skill's base directory as an absolute path (the `Skill:` line of
`plan.md`). `<mission>` is the mission folder.

## First message

Sent with the `Agent` tool. Fill every section; write "none" rather than leaving one out.

```
## Role
You are the <worker | auditor> of a commander's crew. Before anything else, read these two
files whole. They are your standing instructions for this whole conversation:
- <skill>/references/<worker | auditor>.md
- <skill>/references/proof.md

## Kind
explore | plan review | audit        ← the message kind, from the role file

## Mission
<the mission in one or two lines, and its Done when line>

## Mission folder
.commander/missions/<YYYY-MM-DD-slug>/ — the only mission folder you read or write. Every
other folder under .commander/missions/ belongs to another session: leave it alone.

## Read first
- .commander/config.md
- <mission>/plan.md
- <memory pages that bear on this mission, by path>      (or "none")
- <mission>/context/<files that matter>                  (auditor, or a restarted agent)
- <mission>/reports/<earlier reports, if any>            (a restarted agent)

## Original requirement
The user's requirement as they gave it — ticket keys, URLs, their words.

## Scope
Paths the mission will change. Paths not to touch (from config.md, plus any for this task).

## This job
<the body of the message kind below>
```

## Later messages

Sent with `SendMessage`. Start with the kind; send nothing the agent already has.

**Worker — `explore`**

```
explore
Questions:
1. <what the plan needs to know>
Sources: <ticket keys, URLs, paths>
Output: <mission>/context/baseline.md (+ <mission>/context/<topic>.md)
Done when: every question is answered, each marked confirmed or unconfirmed with where you looked.
```

**Worker — `build`**

```
build · sub-task <id>: <title>
Done when: <the state that ends this sub-task>
AC:
- AC1: <criterion> — auto: `<command>`
- AC2: <criterion> — inspect
Decisions since your last message: <new rows of the decision log, or "none">
Report: <mission>/reports/<id>-worker-1.md
```

**Worker — `fix`**

```
fix · sub-task <id>, round <n>
- <FIX item, as the auditor wrote it>
Not to fix (optional or disputed): <items, with why — or "none">
Report: <mission>/reports/<id>-worker-<n+1>.md
```

**Auditor — `plan review`**

```
plan review
Plan: <mission>/plan.md
Context: <mission>/context/
Report: <mission>/reports/plan-review.md
```

**Auditor — `audit`**

```
audit · sub-task <id>: <title>
Done when: <…>
AC: <as sent to the worker>
Under review: <the worker's CHANGED>
Worker's report: <mission>/reports/<id>-worker-1.md
Report: <mission>/reports/<id>-auditor-1.md
```

**Auditor — `re-audit`**

```
re-audit · sub-task <id>, round <n>
Fixed, says the worker: <the FIX titles sent>
Left unfixed, and why: <or "none">
Changed in the fix: <the worker's new CHANGED>
Report: <mission>/reports/<id>-auditor-<n>.md
```

**Auditor — `final audit`**

```
final audit
Done when: <the mission's line>
How to run the system: <command or address, or "cannot be run here">
Report: <mission>/reports/final-audit.md
```

**A one-off reader — a question while the worker is busy**

Sent with the `Agent` tool; not crew, never continued.

```
Read-only: change no file. Answer this one question from the code and stop.
Question: <the question>
Where to look: <paths, or "unknown">
Reply: the answer in a few lines, each claim with its file:line, and what you could not confirm.
```

**Either — after a reply that lost its format**

```
Your context was probably compacted. Re-read, then reply again in your role's format:
- <skill>/references/<worker | auditor>.md
- <skill>/references/proof.md
- <mission>/plan.md
- <your latest report, by path>
```

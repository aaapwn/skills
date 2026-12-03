#!/usr/bin/env node
'use strict'
// screentest report builder. No dependencies; run it from the skill folder:
//   node build-report.js <kit>          -> <kit>/report.html, results.md, test-plan.md
//   node build-report.js <kit> --plan   -> <kit>/test-plan.md only
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const kit = path.resolve(args.find((a) => !a.startsWith('--')) || '.')
const planOnly = args.includes('--plan')
const read = (f, d) => (fs.existsSync(path.join(kit, f)) ? JSON.parse(fs.readFileSync(path.join(kit, f), 'utf8')) : d)

const plan = read('cases.json', null)
if (!plan) { console.error(`no cases.json in ${kit}`); process.exit(1) }
plan.cases ??= []
const ids = new Set()
for (const c of plan.cases) {
  if (!c.id) throw new Error('a case has no id')
  if (ids.has(c.id)) throw new Error(`duplicate case id ${c.id}`)
  ids.add(c.id)
}
const areas = [...(plan.areas ?? [])]
for (const c of plan.cases) if (c.area && !areas.includes(c.area)) areas.push(c.area)
if (plan.cases.some((c) => !c.area)) areas.push('')

const L = {
  th: { area: 'หมวด', none: 'อื่น ๆ', why: 'ทดสอบอะไร', pre: 'ข้อมูลตั้งต้น', steps: 'ขั้นตอน', expected: 'ผลที่คาดหวัง', title: 'ชื่อเคส',
    plan: 'แผนเทส', cases: 'เคส', result: 'ผล', video: 'วิดีโอ', observed: 'ที่เห็นระหว่างเทส', error: 'จุดที่ไม่ผ่าน', blocked: 'request ออกนอกเครื่องที่ถูกบล็อก',
    PASS: 'ผ่าน', FAIL: 'ไม่ผ่าน', NOTRUN: 'ยังไม่ได้รัน', findings: 'สิ่งที่พบ', results: 'ผลเทส' },
  en: { area: 'Area', none: 'Other', why: 'What it proves', pre: 'Starting data', steps: 'Steps', expected: 'Expected', title: 'Title',
    plan: 'Test plan', cases: 'cases', result: 'Result', video: 'Video', observed: 'Observed', error: 'Failed at', blocked: 'external requests blocked',
    PASS: 'Pass', FAIL: 'Fail', NOTRUN: 'Not run', findings: 'Findings', results: 'Results' },
}
const lang = plan.lang === 'en' ? 'en' : 'th'
const t = L[lang]
const areaName = (a) => a || t.none
const byArea = areas.map((a) => ({ name: a, cases: plan.cases.filter((c) => (c.area || '') === a) })).filter((a) => a.cases.length)

// ---------- test-plan.md ----------
let md = `# ${t.plan}: ${plan.subject ?? ''}\n\n`
if (plan.summary) md += `${plan.summary}\n\n`
md += `| ${t.area} | ${t.cases} |\n| --- | --- |\n` + byArea.map((a) => `| ${areaName(a.name)} | ${a.cases.map((c) => c.id).join(', ')} |`).join('\n') + '\n\n'
for (const a of byArea) {
  md += `## ${areaName(a.name)}\n\n`
  for (const c of a.cases) {
    md += `### ${c.id} ${c.title ?? ''}\n\n`
    if (c.why) md += `**${t.why}:** ${c.why}\n\n`
    if (c.pre) md += `**${t.pre}:** ${c.pre}\n\n`
    if (c.steps?.length) md += `**${t.steps}:**\n${c.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n`
    if (c.expected) md += `**${t.expected}:** ${c.expected}\n\n`
  }
}
fs.writeFileSync(path.join(kit, 'test-plan.md'), md)
console.log(`wrote ${path.join(kit, 'test-plan.md')}`)
if (planOnly) process.exit(0)

// ---------- results ----------
const resDir = path.join(kit, 'results')
const results = {}
if (fs.existsSync(resDir)) for (const f of fs.readdirSync(resDir).filter((f) => f.endsWith('.json'))) {
  const r = JSON.parse(fs.readFileSync(path.join(resDir, f), 'utf8'))
  results[r.id] = r
}
const exists = (rel) => rel && fs.existsSync(path.join(kit, rel))
const findings = read('findings.json', [])
const status = (id) => results[id]?.status ?? 'NOTRUN'

let rmd = `# ${t.results}: ${plan.subject ?? ''}\n\n`
const count = (s) => plan.cases.filter((c) => status(c.id) === s).length
rmd += `${t.PASS} ${count('PASS')} · ${t.FAIL} ${count('FAIL')}${count('NOTRUN') ? ` · ${t.NOTRUN} ${count('NOTRUN')}` : ''}\n\n`
rmd += `| ${t.cases} | ${t.area} | ${t.result} | ${t.video} |\n| --- | --- | --- | --- |\n`
for (const c of plan.cases) rmd += `| ${c.id} ${c.title ?? ''} | ${areaName(c.area)} | ${t[status(c.id)]} | ${exists(results[c.id]?.video) ? '`' + results[c.id].video + '`' : '-'} |\n`
const fails = plan.cases.filter((c) => status(c.id) === 'FAIL')
if (fails.length) {
  rmd += `\n## ${t.FAIL}\n\n`
  for (const c of fails) {
    const r = results[c.id]
    const at = r.steps?.find((s) => s.status === 'failed')
    rmd += `- **${c.id}** ${c.title ?? ''}${at ? ` — ${t.error}: ${at.text}` : ''}\n  - ${String(r.error ?? '').slice(0, 400)}\n`
  }
}
if (findings.length) rmd += `\n## ${t.findings}\n\n` + findings.map((f) => `- **${f.id}** (${f.case ?? '-'}, ${f.severity ?? '-'}, ${f.status ?? 'open'}) ${f.title}`).join('\n') + '\n'
fs.writeFileSync(path.join(kit, 'results.md'), rmd)
console.log(`wrote ${path.join(kit, 'results.md')}`)

// ---------- report.html ----------
const data = {
  lang, subject: plan.subject ?? '', headline: plan.headline ?? '', summary: plan.summary ?? '',
  environment: plan.environment ?? [], limitations: plan.limitations ?? [],
  areas: byArea.map((a) => ({ name: areaName(a.name), ids: a.cases.map((c) => c.id) })),
  cases: plan.cases.map((c) => {
    const r = results[c.id]
    return {
      id: c.id, area: areaName(c.area), title: c.title ?? '', why: c.why ?? '', pre: c.pre ?? '', expected: c.expected ?? '',
      plannedSteps: c.steps ?? [], status: status(c.id),
      steps: r?.steps ?? [], notes: r?.notes ?? [], error: r?.error ?? '',
      video: exists(r?.video) ? r.video : '', mp4: exists(r?.mp4) ? r.mp4 : '',
      blocked: r?.externalBlocked ?? [], startedAt: r?.startedAt ?? '', durationMs: r?.durationMs ?? 0,
    }
  }),
  findings,
}
const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
// A short name (two to four words): "<TICKET> ผลเทส E2E" when the subject starts with a ticket key.
const key = (plan.subject ?? '').match(/^[A-Z][A-Z0-9]+-\d+/)?.[0]
const titleText = (plan.reportTitle || [key, lang === 'th' ? 'ผลเทส E2E' : 'E2E results'].filter(Boolean).join(' ')).replace(/[<&]/g, '')
const html = fs.readFileSync(path.join(__dirname, 'report-template.html'), 'utf8')
  .replace('__TITLE__', () => titleText)
  .replace('__LANG__', lang)
  .replace('__DATA__', () => json)
fs.writeFileSync(path.join(kit, 'report.html'), html)
const vids = data.cases.filter((c) => c.video).flatMap((c) => [c.video, c.mp4].filter(Boolean))
console.log(`wrote ${path.join(kit, 'report.html')} (${data.cases.length} cases, ${vids.length} video files)`)
fs.writeFileSync(path.join(kit, 'report-files.json'), JSON.stringify(Object.fromEntries(vids.map((v) => [v, v])), null, 2))
console.log(`wrote ${path.join(kit, 'report-files.json')} (the Artifact "files" map)`)

'use strict'
// screentest runner. Copy into the kit.
//   node run.js                 beforeAll, then every case in plan order
//   node run.js TC-03 TC-05     beforeAll, then only these (in plan order)
//   node run.js --no-reset TC-05
const st = require('./lib')
const cases = require('./cases.js')

;(async () => {
  const args = process.argv.slice(2)
  const noReset = args.includes('--no-reset')
  const want = args.filter((a) => !a.startsWith('--'))
  const plan = st.loadPlan()
  const order = plan.cases.map((c) => c.id)
  for (const id of Object.keys(cases)) if (!order.includes(id)) order.push(id)
  for (const id of want) if (!order.includes(id)) throw new Error(`unknown case ${id}: not in cases.json or cases.js`)
  const ids = want.length ? order.filter((id) => want.includes(id)) : order

  if (!noReset && st.cfg.beforeAll) await st.cfg.beforeAll(await st.getLib())
  const tally = { PASS: 0, FAIL: 0, MISSING: 0 }
  for (const id of ids) {
    if (!cases[id]) { console.log(`MISSING ${id}: in the plan but not in cases.js`); tally.MISSING++; continue }
    if (st.cfg.beforeCase) await st.cfg.beforeCase(id, await st.getLib())
    const r = await st.runCase(id, cases[id])
    tally[r.status]++
    if (st.cfg.afterCase) await st.cfg.afterCase(id, r, await st.getLib())
  }
  await st.close()
  console.log(`\n${tally.PASS} passed, ${tally.FAIL} failed${tally.MISSING ? `, ${tally.MISSING} not written` : ''} of ${ids.length}`)
  process.exitCode = tally.FAIL + tally.MISSING
})().catch(async (e) => {
  console.error(e)
  await st.close().catch(() => {})
  process.exitCode = 99
})

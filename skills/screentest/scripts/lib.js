'use strict'
// screentest harness. Copy into the kit next to screentest.config.js.
// One recorded browser context per case -> videos/<id>.webm (+ .mp4 with ffmpeg), results/<id>.json, shots/<id>-fail.png
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const { chromium, expect: baseExpect } = require('@playwright/test')

const KIT = __dirname
const cfg = require(path.join(KIT, 'screentest.config.js'))
const dirs = { videos: path.join(KIT, 'videos'), results: path.join(KIT, 'results'), shots: path.join(KIT, 'shots') }
for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true })

const expect = baseExpect.configure({ timeout: cfg.expectTimeout ?? 15000 })
const viewport = cfg.viewport ?? { width: 1366, height: 900 }
const slowMs = cfg.slowMs ?? 400
const allowHosts = cfg.allowHosts ?? ['localhost', '127.0.0.1', '[::1]']

function loadPlan() {
  const p = path.join(KIT, cfg.plan ?? 'cases.json')
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : { cases: [] }
}

let ffmpeg
function hasFfmpeg() {
  if (ffmpeg !== undefined) return ffmpeg
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); ffmpeg = true } catch { ffmpeg = false }
  return ffmpeg
}

// Caption box in a CLOSED shadow root: visible in the video, invisible to Playwright locators, ignores the mouse.
const CAPTION_INIT = `(() => {
  if (window.top !== window) return;
  const KEY = '__screentest_caption';
  const mount = () => {
    if (window.__stCaption || !document.documentElement) return;
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647;pointer-events:none;max-width:72vw';
    const root = host.attachShadow({ mode: 'closed' });
    const box = document.createElement('div');
    box.style.cssText = 'font:600 15px/1.45 system-ui,-apple-system,"Noto Sans Thai",sans-serif;color:#fff;background:rgba(17,19,22,.84);padding:6px 11px;border-radius:6px;white-space:pre-wrap';
    root.appendChild(box);
    document.documentElement.appendChild(host);
    window.__stCaption = (t, bad) => {
      box.textContent = t || '';
      box.style.background = bad ? 'rgba(153,15,61,.92)' : 'rgba(17,19,22,.84)';
      host.style.display = t ? 'block' : 'none';
      try { sessionStorage.setItem(KEY, JSON.stringify([t || '', !!bad])) } catch {}
    };
    let saved = ['', false];
    try { saved = JSON.parse(sessionStorage.getItem(KEY) || '["",false]') } catch {}
    window.__stCaption(saved[0], saved[1]);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})()`

function isAllowed(raw) {
  const u = String(raw)
  if (/^(data|blob|about|chrome-extension):/.test(u)) return true
  try {
    const host = new URL(u).hostname
    return allowHosts.some((h) => (h instanceof RegExp ? h.test(host) : h === host || h === `[${host}]`))
  } catch { return false }
}

// Only requests to other hosts are intercepted (routing every local request makes dev servers ~10x slower).
async function guard(ctx, blocked) {
  await ctx.route((url) => !isAllowed(url), async (route) => {
    const url = route.request().url()
    for (const rule of cfg.fulfill ?? []) {
      const m = url.match(rule.match)
      if (!m) continue
      if (rule.handler) return rule.handler(route, m)
      if (rule.path) return route.fulfill({ path: typeof rule.path === 'function' ? rule.path(m) : rule.path, headers: rule.headers })
      return route.fulfill({ status: rule.status ?? 200, body: rule.body ?? '', contentType: rule.contentType, headers: rule.headers })
    }
    blocked.push(url)
    return route.abort()
  })
}

let browser
let libValue
async function getLib() {
  if (libValue === undefined) libValue = cfg.lib ? await cfg.lib() : {}
  return libValue
}

async function newContext(user, recordDir) {
  browser ??= await chromium.launch(cfg.launch ?? {})
  const ctx = await browser.newContext({
    baseURL: cfg.baseURL,
    viewport,
    locale: cfg.locale,
    timezoneId: cfg.timezoneId,
    ...(recordDir ? { recordVideo: { dir: recordDir, size: viewport } } : {}),
    ...(cfg.contextOptions ?? {}),
  })
  const blocked = []
  await guard(ctx, blocked)
  if (recordDir && cfg.captions !== false) await ctx.addInitScript(CAPTION_INIT)
  if (cfg.setupContext) await cfg.setupContext(ctx, user, cfg.users?.[user])
  return { ctx, blocked }
}

const firstLines = (e, n = 8) => String((e && (e.message || e)) || 'error').split('\n').slice(0, n).join(' | ')

async function runCase(id, fn, opts = {}) {
  const plan = loadPlan()
  const planned = plan.cases.find((c) => c.id === id) || {}
  const user = opts.user ?? planned.user ?? cfg.defaultUser
  const tmp = path.join(dirs.videos, `.${id}`)
  fs.rmSync(tmp, { recursive: true, force: true })
  for (const ext of ['webm', 'mp4']) fs.rmSync(path.join(dirs.videos, `${id}.${ext}`), { force: true })
  fs.rmSync(path.join(dirs.shots, `${id}-fail.png`), { force: true })

  const { ctx, blocked } = await newContext(user, tmp)
  const page = await ctx.newPage()
  const t0 = Date.now()
  page.setDefaultTimeout(cfg.actionTimeout ?? 15000)
  page.setDefaultNavigationTimeout(cfg.navigationTimeout ?? 60000)

  const steps = []
  const notes = []
  let current = null
  const caption = (text, bad) => page.evaluate(([t, b]) => window.__stCaption && window.__stCaption(t, b), [text, !!bad]).catch(() => {})
  const mark = async (kind, text, f) => {
    const s = { kind, text: String(text), t: Math.max(0, (Date.now() - t0) / 1000), status: 'running' }
    steps.push(s)
    current = s
    console.log(`  ${kind === 'check' ? '?' : '-'} ${s.text}`)
    await caption(`${id} · ${s.text}`)
    await page.waitForTimeout(slowMs)
    if (f) await f()
    s.status = 'ok'
  }
  const result = {
    id, title: planned.title ?? opts.title ?? id, area: planned.area ?? null,
    status: 'PASS', user, startedAt: new Date(t0).toISOString(), steps, notes,
  }
  try {
    await fn({
      page, ctx, expect, lib: await getLib(), user,
      step: (t, f) => mark('step', t, f),
      check: (t, f) => mark('check', t, f),
      note: (t) => notes.push(String(t)),
    })
    if (!steps.some((s) => s.kind === 'check')) throw new Error('the case made no check(): it proves nothing')
  } catch (e) {
    result.status = 'FAIL'
    result.error = firstLines(e)
    if (current && current.status === 'running') current.status = 'failed'
    await caption(`${id} · FAIL: ${current ? current.text : result.error}`, true)
    await page.screenshot({ path: path.join(dirs.shots, `${id}-fail.png`) }).catch(() => {})
    result.shot = `shots/${id}-fail.png`
  }
  await page.waitForTimeout(1200)
  const video = page.video()
  await ctx.close()
  result.durationMs = Date.now() - t0
  if (video) {
    const webm = path.join(dirs.videos, `${id}.webm`)
    await video.saveAs(webm).catch(() => {})
    if (fs.existsSync(webm)) {
      result.video = `videos/${id}.webm`
      if (cfg.mp4 !== false && hasFfmpeg()) {
        try {
          execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-crf', '26', path.join(dirs.videos, `${id}.mp4`)])
          result.mp4 = `videos/${id}.mp4`
        } catch (e) { result.notes.push(`mp4 conversion failed: ${firstLines(e, 2)}`) }
      }
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true })
  result.externalBlocked = [...new Set(blocked)].filter((u) => !(cfg.ignoreBlocked ?? []).some((r) => r.test(u)))
  fs.writeFileSync(path.join(dirs.results, `${id}.json`), JSON.stringify(result, null, 2))
  console.log(`${result.status} ${id} ${result.title}${result.error ? '\n   ' + result.error : ''}`)
  return result
}

// An unrecorded page for set-up work that is not part of a case's story.
async function plainPage(user = cfg.defaultUser) {
  const { ctx } = await newContext(user, null)
  const page = await ctx.newPage()
  page.setDefaultTimeout(cfg.actionTimeout ?? 15000)
  page.setDefaultNavigationTimeout(cfg.navigationTimeout ?? 60000)
  return { page, ctx, close: () => ctx.close() }
}

async function close() {
  await browser?.close()
  browser = undefined
  if (libValue && typeof libValue.close === 'function') await libValue.close()
}

module.exports = { runCase, plainPage, close, expect, loadPlan, getLib, cfg, KIT }

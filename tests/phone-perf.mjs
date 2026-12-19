import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

if (process.env.GITHUB_ACTIONS !== 'true') throw Error('Run in the isolated GitHub cloud runner.')
const url = new URL(process.env.BASE_URL).href
const out = process.env.OUT_DIR
await mkdir(out, { recursive: true })
const profile = {
  viewport: { width: 390, height: 844 }, dpr: 2, cpuRate: 4, settleMs: 600,
  network: { offline: false, latency: 150, downloadThroughput: 1600000 / 8,
    uploadThroughput: 750000 / 8, connectionType: 'cellular4g' }
}
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const report = { url, profile, browser: browser.version(), runs: [] }
const save = () => writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2))

async function visit(context, name) {
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', profile.network)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpuRate })
  const errors = [], requests = new Map()
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  page.on('requestfailed', r => errors.push(r.failure()?.errorText + ' ' + r.url()))
  cdp.on('Network.requestWillBeSent', ({ requestId, request, type }) => {
    if (/^https?:/.test(request.url)) requests.set(requestId, { url: request.url, type, bytes: 0 })
  })
  cdp.on('Network.requestServedFromCache', ({ requestId }) => {
    const r = requests.get(requestId)
    if (r) r.cached = true
  })
  cdp.on('Network.responseReceived', ({ requestId, response }) => {
    const r = requests.get(requestId)
    if (r) Object.assign(r, { status: response.status, cached: !!(r.cached || response.fromDiskCache),
      encoding: response.headers['content-encoding'] || response.headers['Content-Encoding'] })
  })
  cdp.on('Network.dataReceived', ({ requestId, encodedDataLength }) => {
    const r = requests.get(requestId)
    if (r && !r.cached) r.bytes += encodedDataLength
  })
  cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const r = requests.get(requestId)
    if (r) Object.assign(r, { bytes: r.cached ? 0 : encodedDataLength, finished: true })
  })
  await page.addInitScript(() => {
    const m = window.__phoneMetrics = {}
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        m.lcpMs = Math.round(e.startTime)
        m.lcpElement = e.element?.tagName + '.' + e.element?.className
        m.lcpUrl = e.url.slice(0, 200)
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    function visible(el) {
      const r = el.getBoundingClientRect()
      return !el.disabled && r.width > 0 && r.height > 0 &&
        el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
        el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }
    function check(now) {
      const buttons = [...document.querySelectorAll('.at-home .entries button')]
      const header = [...document.querySelectorAll('.at-home .mast button')]
      if (!m.buttonsMs && buttons.length === 2 && buttons.every(visible)) m.buttonsMs = Math.round(now)
      if (!m.headerMs && header.length === 5 && header.every(visible)) m.headerMs = Math.round(now)
      if (!m.buttonsMs || !m.headerMs) requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  await page.waitForFunction(() => window.__phoneMetrics.buttonsMs > 0 && window.__phoneMetrics.headerMs > 0, null, { timeout: 15000 })
  // React inserts the CSS backgrounds AFTER load. Wait for the actual visible artwork,
  // including cached responses, before collecting LCP, bytes or a screenshot.
  await page.waitForFunction(() => {
    const entries = performance.getEntriesByType('resource')
    return ['.hero-art','.entry-image'].every(selector => {
      const el = document.querySelector(selector)
      const img = el && getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)?.[1]
      return img && entries.some(e => e.name === img && e.responseEnd)
    })
  }, null, {timeout:45000})
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle', {timeout: 30000})
  await page.waitForTimeout(profile.settleMs)
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const entries = [nav, ...performance.getEntriesByType('resource')]
    return { ...window.__phoneMetrics,
      fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
      ttfbMs: Math.round(nav.responseStart), loadMs: Math.round(nav.loadEventEnd),
      elapsedMs: Math.round(performance.now()),
      timing: entries.filter(e => /^https?:/.test(e.name)).map(e => ({
        url: e.name, startMs: Math.round(e.startTime), endMs: Math.round(e.responseEnd),
        transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize
      })) }
  })
  const resources = [...requests.values()]
  if (resources.some(r => !r.finished)) errors.push('Unfinished resources in the sample')
  const bytes = resources.reduce((sum, r) => sum + r.bytes, 0)
  const run = { name, ...metrics, bytes, resources, errors }
  report.runs.push(run)
  await save()
  const { timing, resources: files, ...summary } = run
  console.log(JSON.stringify({ ...summary, requestCount: files.length }))
  if (name === 'cold1') await page.screenshot({ path: join(out, 'home.jpg'), quality: 90 })
  if (!metrics.fcpMs || !metrics.lcpMs || errors.length) throw Error('Incomplete run: ' + JSON.stringify(summary))
  // Navigate only after the final sample so subpage assets never warm up the home test.
  if (name === 'warm') {
    const header = () => page.evaluate(() => {
      if (document.querySelector('.nav-menu,.nav-trigger,.dock,.demo-strip')) throw Error('Unexpected navigation')
      return [...document.querySelectorAll('.mast button')].map(button => {
        const { left, top, width, height } = button.getBoundingClientRect()
        if (!button.contains(document.elementFromPoint(left + width / 2, top + height / 2))) throw Error('Blocked header control')
        return [button.className, ...[left, top, width, height].map(Math.round)]
      })
    })
    const home = await header()
    await page.locator('.gate-daily').click()
    await page.locator('.single-options').waitFor()
    await page.evaluate(() => document.fonts.ready)
    if (JSON.stringify(await header()) !== JSON.stringify(home)) throw Error('Single page header does not match home')
  }
  await page.close()
}

try {
  for (let i = 1; i <= 3; i++) {
    const context = await browser.newContext({
      viewport: profile.viewport, deviceScaleFactor: profile.dpr, hasTouch: true,
      isMobile: true, locale: 'zh-CN',
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' +
        browser.version() + ' Mobile Safari/537.36'
    })
    await visit(context, 'cold' + i)
    if (i === 3) await visit(context, 'warm')
    await context.close()
  }
  report.coldMedian = Object.fromEntries(['ttfbMs','fcpMs','lcpMs','buttonsMs','headerMs','loadMs','bytes'].map(k =>
    [k, report.runs.slice(0, 3).map(r => r[k]).sort((a,b) => a-b)[1]]))
  console.log('Cold median', report.coldMedian)
  await save()
} catch (e) {
  report.error = String(e)
  await save()
  throw e
} finally {
  await browser.close()
}

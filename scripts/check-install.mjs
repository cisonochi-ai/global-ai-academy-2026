/**
 * Installability check for GLOBAL AI ACADEMY.
 *
 *   node scripts/check-install.mjs [url]
 *
 * Verifies the parts that make the site a real installable app rather than a
 * website: the launch splash, the manifest and every declared icon, iOS launch
 * metadata, and an activated service worker. Exits non-zero on failure.
 */
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const PLAYWRIGHT = process.env.PLAYWRIGHT_MODULE || '/opt/appjet/browser/node_modules/playwright/index.js'
const CHROME = process.env.CHROME_BIN || '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome'
const { chromium } = require(PLAYWRIGHT)

const TARGET = (process.argv[2] || 'https://ckzjbcyprx.dev.ap-jt.com').replace(/\/$/, '')
const fails = []
const ok = (cond, label, detail = '') => {
  if (cond) console.log(`PASS  ${label}${detail ? ' — ' + detail : ''}`)
  else {
    fails.push(label)
    console.log(`FAIL  ${label}${detail ? ' — ' + detail : ''}`)
  }
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()

// 1. Launch splash ---------------------------------------------------------
await page.goto(TARGET, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.launch-splash__name', { timeout: 10000 })
const splash = await page.evaluate(() => {
  const logo = document.querySelector('.launch-splash__logo')
  const rect = logo?.getBoundingClientRect()
  return {
    name: document.querySelector('.launch-splash__name')?.textContent?.trim(),
    tagline: document.querySelector('.launch-splash__tagline')?.textContent?.trim(),
    logo: logo?.getAttribute('src'),
    logoLoaded: !!logo && logo.complete && logo.naturalWidth > 0,
    centred: !!rect && Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2) < 4
  }
})
console.log('SPLASH ' + JSON.stringify(splash))
ok(splash.name === 'GLOBAL AI ACADEMY', 'splash shows GLOBAL AI ACADEMY', splash.name)
ok(splash.tagline === 'Learn • Grow • Achieve', 'splash shows the tagline', splash.tagline)
ok(splash.logoLoaded, 'splash logo image renders', splash.logo)
ok(splash.centred, 'splash logo is centred')

// 2. Document head ---------------------------------------------------------
const head = await page.evaluate(() => {
  const q = (s) => document.querySelector(s)
  return {
    manifest: q('link[rel="manifest"]')?.href,
    appleIcon: q('link[rel="apple-touch-icon"]')?.href,
    favicon: q('link[rel="icon"]')?.href,
    theme: q('meta[name="theme-color"]')?.content,
    capable: q('meta[name="apple-mobile-web-app-capable"]')?.content,
    appTitle: q('meta[name="apple-mobile-web-app-title"]')?.content,
    startupImages: document.querySelectorAll('link[rel="apple-touch-startup-image"]').length
  }
})
console.log('HEAD ' + JSON.stringify(head))
ok(!!head.manifest, 'manifest linked', head.manifest)
ok(!!head.appleIcon, 'apple-touch-icon linked', head.appleIcon)
ok(head.appTitle === 'GLOBAL AI ACADEMY', 'iOS app title', head.appTitle)
ok(head.capable === 'yes', 'iOS standalone capable', head.capable)
ok(head.startupImages >= 6, 'iOS startup images', String(head.startupImages))

// 3. Manifest contents -----------------------------------------------------
const man = await page.evaluate(async (href) => {
  const res = await fetch(href)
  return { status: res.status, type: res.headers.get('content-type'), body: await res.json() }
}, head.manifest)
console.log(`MANIFEST status=${man.status} type=${man.type}`)
ok(man.status === 200, 'manifest serves 200')
ok(/application\/manifest\+json/.test(man.type || ''), 'manifest content type', man.type)
ok(man.body.name === 'GLOBAL AI ACADEMY', 'manifest name', man.body.name)
ok(man.body.display === 'standalone', 'manifest display standalone', man.body.display)
ok(man.body.start_url === '/?source=pwa', 'manifest start_url', man.body.start_url)
ok((man.body.icons || []).some((i) => (i.purpose || '').includes('maskable')), 'maskable Android icon')
ok((man.body.icons || []).some((i) => i.sizes === '512x512'), '512px icon declared')
ok((man.body.shortcuts || []).length >= 3, 'app shortcuts', String((man.body.shortcuts || []).length))

// 4. Every declared icon loads --------------------------------------------
let bad = 0
for (const icon of man.body.icons || []) {
  const r = await page.evaluate(async (src) => {
    const res = await fetch(src)
    return { status: res.status, type: res.headers.get('content-type'), bytes: (await res.blob()).size }
  }, new URL(icon.src, TARGET).href)
  if (r.status !== 200 || !/image\//.test(r.type || '') || r.bytes < 500) {
    bad++
    console.log(`  BAD ICON ${icon.src} ${JSON.stringify(r)}`)
  }
}
ok(bad === 0, `all ${(man.body.icons || []).length} manifest icons load as images`)

// 5. Service worker --------------------------------------------------------
const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false }
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))
    ])
    return { supported: true, scope: reg.scope, state: reg.active?.state, controller: !!navigator.serviceWorker.controller }
  } catch (e) {
    return { supported: true, error: String(e.message) }
  }
})
console.log('SERVICE_WORKER ' + JSON.stringify(sw))
ok(sw.state === 'activated', 'service worker activated', sw.state)
ok(sw.scope === TARGET + '/', 'service worker scope', sw.scope)

// 6. Installed shell still serves the real app ----------------------------
await page.goto(TARGET + '/?source=pwa', { waitUntil: 'load' })
await page.waitForSelector('header', { timeout: 15000 })
const shell = await page.evaluate(() => {
  const img = document.querySelector('header img')
  return {
    title: document.title,
    brand: img?.getAttribute('src'),
    brandLoaded: !!img && img.complete && img.naturalWidth > 0,
    h1: document.querySelector('h1')?.textContent?.trim()?.slice(0, 60)
  }
})
console.log('SHELL ' + JSON.stringify(shell))
ok(shell.brandLoaded, 'header shows the circular logo', shell.brand)
ok(/GLOBAL AI ACADEMY/.test(shell.title), 'document title branded', shell.title)
ok(!!shell.h1, 'app content renders after launch', shell.h1)

await browser.close()
console.log(fails.length ? `\nRESULT: ${fails.length} failed → ${fails.join('; ')}` : '\nRESULT: all installability checks passed')
process.exit(fails.length ? 1 : 0)

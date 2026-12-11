import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { chromium } from 'playwright'

const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const dir = resolve('dist')
const prefix = '/slide-test/'
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = resolve(dir, url.pathname.slice(prefix.length) || 'index.html')
  if (!url.pathname.startsWith(prefix) || !path.startsWith(dir + sep)) return res.writeHead(404).end()
  try {
    const body = await readFile(path)
    res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port + prefix
await mkdir('output/checks', { recursive: true })
let browser
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const shot = (name) => page.screenshot({ path: 'output/checks/' + name + '.png', scale: 'css' })
  const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
  const tick = (ms) =>
    page.evaluate((ms) => {
      window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    }, ms)
  const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel)
  const orient = (width, height) => page.setViewportSize({ width, height })
  await page.addInitScript(() => {
    if (location.protocol !== 'http:') return
    window.sibling = caches.open('other-game-cache')
    if (!localStorage.getItem('other-game')) localStorage.setItem('other-game', 'untouched')
  })
  await page.goto(url)
  await page.waitForFunction(() => !!window.render_game_to_text)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
  const sw = await page.evaluate(async () => {
    await window.sibling
    const registration = await navigator.serviceWorker.ready
    const keys = await caches.keys()
    const cache = await caches.open(keys.find((name) => name.startsWith('splash-dash|' + registration.scope + '|')))
    const paths = (await cache.keys()).map((r) => r.url)
    return { scope: registration.scope, paths, keys }
  })
  assert(sw.keys.includes('other-game-cache'))
  assert.equal(sw.scope, url)
  assert(sw.paths.every((path) => path.startsWith(url)))
  assert(sw.paths.some((path) => path.endsWith('/title.webp')))
  assert(sw.paths.some((path) => path.endsWith('/index.html')))
  assert(sw.paths.some((path) => path.endsWith('.js')))
  await context.setOffline(true)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  assert.equal((await state()).mode, 'home')
  console.log('Offline under', url, sw.paths.length, 'precached files')
  await shot('home')
  await page.tap('#settings')
  await click('#option-lefty')
  await click('#option-post')
  await click('#option-music')
  await page.selectOption('#graphics', 'low')
  await shot('options')
  await click('#options .close')
  await click('#rider')
  await click('#next')
  await shot('locker')
  await click('#choose')
  await click('#practice')
  await page.reload()
  const saved = await state()
  assert.equal(saved.style, 'Berry')
  assert(saved.settings.practice && saved.settings.lefty && saved.settings.post && !saved.settings.music)
  assert.equal(saved.settings.shadows, false)
  assert.equal(saved.settings.graphics, 'low')
  await page.evaluate(() => document.fonts.ready)
  // Drive the public fixed-time hook in isolation from the browser frame clock.
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0
  })
  await click('#play')
  assert.equal((await state()).countdown, 3)
  await shot('countdown')
  let snap = await tick(3300)
  assert.equal(snap.mode, 'racing')
  assert.equal(snap.render.ratio, 1)
  assert.equal(snap.others.length, 12)
  const cdp = await context.newCDPSession(page)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const center = (sel) =>
    page.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }, sel)
  const a = { ...(await center('#stick')), id: 1 },
    b = { ...(await center('#jump')), id: 2 }
  assert(a.x > b.x)
  await touch('touchStart', [a])
  a.x -= 32
  await touch('touchMove', [a])
  await touch('touchStart', [a, b])
  snap = await tick(290)
  assert.equal(snap.player.state, 'Airborne')
  assert(snap.player.u < -0.5)
  await shot('multitouch')
  await touch('touchEnd', [])
  await tick(1200)
  await click('#pause')
  const paused = await state()
  assert.equal(paused.mode, 'paused')
  assert.equal((await tick(500)).time, paused.time)
  await orient(844, 390)
  await shot('pause')
  await click('#options-game')
  await click('#option-post')
  await click('#option-shadows')
  await shot('landscape-settings')
  await click('#options .close')
  await click('#resume')
  await tick(4300)
  await shot('landscape')
  await page.keyboard.down('ArrowLeft')
  await tick(1500)
  await page.keyboard.up('ArrowLeft')
  snap = await tick(1500)
  console.log('Practice respawn', snap.player)
  assert.equal(snap.player.state, 'Sliding')
  assert.equal(snap.player.checkpoint, 94)
  assert(snap.player.s >= 94 && snap.player.s < 145)
  snap = await tick(50000)
  assert.equal(snap.result, 'finished')
  assert(snap.best.practice && !snap.best.race)
  await shot('practice')
  await click('#results .menu')
  await click('#practice')
  await click('#play')
  await tick(3100)
  await page.keyboard.down('KeyD')
  await tick(920)
  await page.keyboard.up('KeyD')
  snap = await tick(1450)
  assert.equal(snap.result, 'lost')
  assert.equal(snap.player.state, 'Falling')
  await shot('lost')
  await click('#results .retry')
  await tick(3150)
  await page.keyboard.press('Space')
  assert.equal((await tick(220)).player.state, 'Airborne')
  snap = await tick(42000)
  assert.equal(snap.result, 'finished')
  assert(snap.best.race && snap.unlocks.includes(3))
  await shot('finished')
  await click('#results .retry')
  await tick(3000)
  // A complete route using keyboard inputs, timed in 60 Hz simulation frames.
  let frame = 0
  async function drive(to, key) {
    if (key) await page.keyboard.down(key)
    if (to > frame) snap = await tick(((to - frame) * 1000) / 60)
    if (key) await page.keyboard.up(key)
    frame = to
  }
  for (const [begin, end, key] of [
    [0, 19, 'KeyA'],
    [157, 195, 'KeyD'],
    [262, 305, 'KeyA'],
    [405, 459, 'KeyD'],
  ]) {
    await drive(begin)
    await drive(end, key)
  }
  await drive(520)
  await shot('fork')
  await drive(535)
  await page.keyboard.press('Space')
  await drive(570)
  await shot('gap')
  await drive(653)
  assert(snap.player.branch)
  assert.equal(snap.player.state, 'Sliding')
  await shot('shortcut')
  for (const [begin, end, key] of [
    [863, 883, 'KeyD'],
    [925, 966, 'KeyA'],
    [1166, 1208, 'KeyD'],
    [1315, 1358, 'KeyA'],
    [1480, 1511, 'KeyD'],
    [1686, 1697, 'KeyD'],
    [1738, 1780, 'KeyA'],
  ]) {
    await drive(begin)
    await drive(end, key)
  }
  await drive(1815)
  await shot('finish-line')
  await drive(2000)
  assert.equal(snap.result, 'finished')
  assert.equal(snap.player.rank, 1)
  assert(snap.unlocks.includes(4))
  await shot('victory')
  await orient(390, 844)
  await page.reload()
  const final = await state()
  assert.equal(final.best.race, snap.best.race)
  assert.equal(final.best.practice, snap.best.practice)
  assert(
    await page.evaluate(
      async () =>
        localStorage.getItem('other-game') === 'untouched' && (await caches.has('other-game-cache')),
    ),
  )
  assert.deepEqual(errors, [])
  console.log(
    'Passed offline persistence, orientation, touch, keyboard, pause, practice, fall, finish and replay checks',
  )
} finally {
  await browser?.close()
  server.close()
}

import './style.css'
import { icon, artwork } from './art.js'
import { styles } from './riders.js'
import { clamp, PADS, GAP, FORK } from './course.js'
import { Race, STEP } from './race.js'
import { View } from './view.js'
import { Audio } from './audio.js'

const $ = (id) => document.getElementById(id)
const mobile = matchMedia('(pointer:coarse)').matches
const path = new URL('./', location.href).pathname
const key = 'splash-dash:v1:' + path
const defaults = {
  graphics: 'auto',
  sensitivity: 1,
  lefty: false,
  shadows: !mobile,
  post: false,
  splash: true,
  trails: true,
  effects: true,
  music: true,
  muted: false,
  practice: false,
}
let stored
try {
  stored = JSON.parse(localStorage.getItem(key))
} catch {}
const data = { best: {}, style: 0, unlocks: [0, 1, 2], ...stored }
const settings = (data.settings = { ...defaults, ...data.settings })
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {}
}
const sound = new Audio(settings)
let mode = 'home',
  panel = null,
  view,
  race,
  current = data.style,
  countdown = 0,
  accum = 0,
  last = 0,
  notice = '',
  until = 0
let steering = 0,
  stickId = null,
  jumpId = null,
  jump = false,
  frames = 0,
  seconds = 0
const keys = new Set()
const modeKey = () => (settings.practice ? 'practice' : 'race')
const format = (time) => {
  if (!Number.isFinite(time)) return '--:--.--'
  const cs = Math.floor(time * 100)
  const pad = (n) => String(n).padStart(2, '0')
  return pad(Math.floor(cs / 6000)) + ':' + pad(Math.floor(cs / 100) % 60) + '.' + pad(cs % 100)
}
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n > 10 ? 0 : n] || 'th')
artwork()
const options = {
  lefty: 'Left-handed',
  shadows: 'Shadows',
  post: 'Post-processing',
  splash: 'Splash effects',
  trails: 'Speed lines',
  effects: 'Sound effects',
  music: 'Music',
  practice: 'Practice default',
}
for (const [id, label] of Object.entries(options)) {
  const b = document.createElement('button')
  b.setAttribute('role', 'switch')
  b.id = 'option-' + id
  b.innerHTML = label + '<span class="switch"></span>'

  b.onclick = () => {
    settings[id] = !settings[id]
    if (id === 'effects' || id === 'music') settings.muted = false
    refresh()
    save()
    if (id === 'post' || id === 'shadows') view?.apply()
  }
  $('toggles').append(b)
}
function refresh() {
  for (const id of Object.keys(options)) $('option-' + id).setAttribute('aria-checked', settings[id])
  $('graphics').value = settings.graphics
  $('sensitivity').value = settings.sensitivity
  $('best-time').textContent = format(data.best[modeKey()])
  $('practice').setAttribute('aria-checked', settings.practice)
  $('play').querySelector('span').textContent = settings.practice ? 'Practice' : 'Play Race'
  $('controls').classList.toggle('swapped', settings.lefty)
  const off = settings.muted || !(settings.music || settings.effects)
  $('sound').firstElementChild.innerHTML = icon(off ? 'muted' : 'sound')
  $('sound').setAttribute('aria-label', off ? 'Enable audio' : 'Mute audio')
}
$('graphics').onchange = (e) => {
  settings.graphics = e.target.value
  save()
  view?.resize()
}
$('sensitivity').oninput = (e) => {
  settings.sensitivity = Number(e.target.value)
  save()
}
$('practice').onclick = () => {
  settings.practice = !settings.practice
  save()
  refresh()
}
$('sound').onclick = () => {
  if (!settings.music && !settings.effects) {
    settings.music = settings.effects = true
    settings.muted = false
  } else settings.muted = !settings.muted
  save()
  refresh()
}
document.addEventListener('click', (e) => {
  if (e.target.closest('button') && !['jump', 'sound'].includes(e.target.closest('button').id)) {
    sound.start()
    sound.effect('click')
  }
})
function clearInput() {
  keys.clear()
  stickId = jumpId = null
  steering = 0
  jump = false
  $('thumb').style.transform = ''
  $('stick').setAttribute('aria-valuenow', 0)
  $('jump').classList.remove('down')
}
function screen(next, dialog = null) {
  mode = next
  panel = dialog
  document.body.dataset.page = dialog || next
  $('home').hidden = mode !== 'home' || !!panel
  $('hud').hidden = !['countdown', 'racing'].includes(mode) || !!panel
  $('overlay').hidden = !panel
  for (const el of $('overlay').children) el.hidden = el.id !== panel
  $('option-practice').hidden = mode !== 'home'
  if (mode !== 'results') $('celebrate').replaceChildren()
  if (panel) $(panel).scrollTop = 0
  clearInput()
  refresh()
  if (panel || next === 'home') sound.update(false, 0)
}
function preview(index) {
  current = (index + styles.length) % styles.length
  const style = styles[current],
    open = data.unlocks.includes(current)
  $('style-name').textContent = style.name
  $('choose').disabled = !open
  $('choose').textContent = open ? (data.style === current ? 'Selected' : 'Select') : style.unlock
  view.selectStyle = current
  view.riders.select(current)
  view.preview(performance.now() / 1000)
}
function close() {
  if (mode === 'paused') {
    screen('paused', 'paused')
    view.render(race, 0, true)
  } else screen('home')
}
$('previous').onclick = () => preview(current - 1)
$('next').onclick = () => preview(current + 1)
$('choose').onclick = () => {
  data.style = current
  save()
  close()
}
$('rider').onclick = () => {
  getView()
  screen('home', 'locker')
  preview(data.style)
}
$('settings').onclick = () => screen('home', 'options')
$('options-game').onclick = () => screen('paused', 'options')
document.querySelectorAll('.close').forEach((b) => (b.onclick = close))
document.querySelectorAll('.menu').forEach((b) => (b.onclick = () => screen('home')))
document.querySelectorAll('.retry').forEach((b) => (b.onclick = start))
$('play').onclick = start
let previous,
  resetCamera = false
function pause() {
  if (mode === 'racing' || mode === 'countdown') {
    previous = mode
    screen('paused', 'paused')
  }
}
function resume() {
  screen(previous)
  last = performance.now()
  view.render(race, 0, true)
}
$('pause').onclick = pause
$('resume').onclick = resume
function getView() {
  if (!view) view = new View($('game'), settings)
}
function start() {
  getView()
  if (view.selectStyle !== data.style) {
    view.riders.select(data.style)
    view.selectStyle = data.style
  }
  race = new Race(view.course, settings.practice, Math.random, event)
  countdown = 3
  accum = 0
  notice = ''
  until = 0
  frames = seconds = 0
  screen('countdown')
  sound.start()
  sound.effect('tick')
  view.render(race, 0, true)
  hud()
  last = performance.now()
}
function event(name) {
  if (name === 'respawn') {
    resetCamera = true
    clearInput()
  }
  const message = {
    boost: 'Boost!',
    shortcut: 'Shortcut!',
    respawn: 'Checkpoint!',
    fall: race.practice ? 'Respawning…' : 'Splash!',
  }[name]
  if (message) {
    notice = message
    until = race.time + 1
  }
  sound.effect(name)
}
function finish() {
  const p = race.player,
    won = p.rank === 1,
    completed = race.result === 'finished'
  const best = data.best[modeKey()]
  const reward = []
  if (completed) {
    sound.effect('finish')
    if (!best || p.finish < best) {
      data.best[modeKey()] = p.finish
      reward.push('New best time!')
    }
    if (!race.practice)
      for (const i of won ? [3, 4] : [3]) {
        if (!data.unlocks.includes(i)) {
          data.unlocks.push(i)
          reward.push(styles[i].name + ' unlocked!')
        }
      }
    save()
    $('outcome').textContent = race.practice ? 'Practice done' : won ? 'Victory!' : 'Finished!'
    $('finish-place').textContent = ordinal(p.rank) + ' / 13'
  } else {
    $('outcome').textContent = 'Wipeout!'
    $('finish-place').textContent = 'DNF'
    reward.push('Try Practice to recover at checkpoints.')
  }
  $('reward').textContent = reward.join(' ')
  $('final-time').textContent = format(p.finish ?? race.time)
  $('record').textContent = format(data.best[modeKey()])
  screen('results', 'results')
  if (won && completed)
    for (let i = 0; i < 90; i++) {
      const el = document.createElement('span')
      el.style.cssText =
        'left:' +
        Math.random() * 100 +
        '%;background:' +
        ['#ffde03', '#0ff', '#f34', '#1cff62', '#f3f'][i % 5] +
        ';animation-delay:' +
        Math.random() +
        's'
      $('celebrate').append(el)
    }
}
function hud() {
  const r = race.player
  $('rank').textContent = r.rank
  $('time').textContent = format(race.time)
  $('progress').textContent = Math.floor(r.progress * 100) + '%'
  $('fill').style.width = r.progress * 100 + '%'
  $('speed').textContent = Math.round(r.speed * 3.6)
  $('countdown').textContent = countdown > 0 ? Math.ceil(countdown) : race.time < 0.63 ? 'GO!' : ''
  $('streaks').style.opacity = settings.trails && r.boost > 0 ? 0.52 : 0
  let info = race.time < until ? notice : ''
  if (!info && r.s > 185 && r.s < GAP && r.state === 'Sliding') {
    info = r.s >= 225 && r.u > FORK ? 'Jump now!' : 'Shortcut right ↗'
  }
  $('notice').textContent = info
  $('hints').textContent =
    countdown > 0
      ? mobile
        ? 'Steer for gold pads • Tap jump'
        : 'A / D or ← → to steer   •   Space to jump'
      : race.time > 1 && race.time < 3.4
        ? 'Gold arrows boost speed'
        : race.practice
          ? 'Practice'
          : ''
}

function steer(e) {
  const rect = $('stick').getBoundingClientRect(),
    limit = rect.width * 0.32
  let x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2
  const ratio = Math.max(1, Math.hypot(x, y) / limit)
  x /= ratio
  y /= ratio
  steering = clamp((x / limit) * 1.23, -1, 1)
  $('thumb').style.transform = 'translate(' + x + 'px,' + y + 'px)'
  $('stick').setAttribute('aria-valuenow', steering.toFixed(2))
}
$('stick').onpointerdown = (e) => {
  if (stickId !== null) return
  stickId = e.pointerId
  $('stick').setPointerCapture(stickId)
  steer(e)
}
$('stick').onpointermove = (e) => {
  if (stickId === e.pointerId) steer(e)
}
$('jump').onpointerdown = (e) => {
  if (jumpId !== null) return
  jumpId = e.pointerId
  $('jump').setPointerCapture(jumpId)
  $('jump').classList.add('down')
  jump = mode === 'racing'
}
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
  window.addEventListener(name, (e) => {
    if (e.pointerId === stickId) {
      steering = 0
      stickId = null
      $('thumb').style.transform = ''
      $('stick').setAttribute('aria-valuenow', 0)
    }
    if (e.pointerId === jumpId) {
      jumpId = null
      $('jump').classList.remove('down')
    }
  })
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  const code = e.code
  if (code === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }
  if (code === 'Escape' || code === 'KeyP') {
    if (panel === 'options' || panel === 'locker') close()
    else if (mode === 'paused') resume()
    else pause()
  }
  if (code === 'Enter' && mode === 'home' && !panel && document.activeElement === document.body) start()
  if (
    (mode === 'racing' || mode === 'countdown') &&
    ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(code)
  ) {
    e.preventDefault()
    keys.add(code)
    if (code === 'Space' && mode === 'racing') jump = true
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false })
document.addEventListener(
  'touchmove',
  (e) => {
    if (!panel) e.preventDefault()
  },
  { passive: false },
)
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('resize', () => {
  view?.resize()
  if (view && mode !== 'home') view.render(race, 0, true)
})

function step() {
  if (mode === 'countdown') {
    const before = Math.ceil(countdown)
    countdown = Math.max(0, countdown - STEP)
    if (countdown < 1e-6) {
      countdown = 0
      mode = 'racing'
      document.body.dataset.page = mode
      sound.effect('go')
    } else if (before !== Math.ceil(countdown)) sound.effect('tick')
  } else if (mode === 'racing') {
    const right = keys.has('KeyD') || keys.has('ArrowRight')
    const left = keys.has('KeyA') || keys.has('ArrowLeft')
    race.step(clamp((steering + Number(right) - Number(left)) * settings.sensitivity, -1.35, 1.35), jump)
    jump = false
    if (race.result) finish()
  }
}
function advance(dt, manual = false) {
  if (panel === 'locker') {
    view.preview(performance.now() / 1000)
    return
  }
  if (!['countdown', 'racing'].includes(mode)) return
  accum += dt
  while (accum >= STEP - 1e-9) {
    step()
    accum -= STEP
  }
  view.render(race, dt, resetCamera || (manual && dt > 0.25))
  resetCamera = false
  hud()
  sound.update(mode === 'racing', race.player.speed)
  if (!manual && settings.graphics === 'auto' && mode === 'racing') {
    frames++
    seconds += dt
    if (seconds > 2) {
      if (frames / seconds < 41 && view.ratioLimit > 1) {
        view.ratioLimit -= 0.25
        view.resize()
      }
      if (frames / seconds > 57 && view.ratioLimit < 1.5) {
        view.ratioLimit += 0.25
        view.resize()
      }
      frames = seconds = 0
    }
  }
}
function loop(now) {
  advance(clamp((now - last) / 1000, 0, 0.12))
  last = now
  requestAnimationFrame(loop)
}
window.advanceTime = (ms) => {
  if (Number.isFinite(ms) && ms >= 0) advance(Math.min(ms, 120000) / 1000, true)
  last = performance.now()
}
window.render_game_to_text = () => {
  const round = (x) => +x.toFixed(2)
  const summary = {
    mode,
    panel,
    settings,
    style: styles[data.style].name,
    best: data.best,
    unlocks: data.unlocks,
  }
  if (mode === 'home')
    return JSON.stringify({ ...summary, preview: panel === 'locker' ? styles[current].name : null })
  const p = race.player
  return JSON.stringify({
    ...summary,
    render: view.stats,
    axes: 's metres downhill, u right from lane center, y up, speed m/s',
    time: round(race.time),
    countdown: Math.ceil(countdown),
    result: race.result,
    player: {
      rank: p.rank,
      progress: p.progress,
      s: round(p.s),
      u: round(p.u),
      speed: round(p.speed),
      vy: round(p.vy),
      state: p.state,
      height: round(p.height),
      position: p.position.toArray().map(round),
      branch: p.branch,
      boost: round(p.boost),
      checkpoint: p.checkpoint,
      nextPad: PADS.find(([s]) => s > p.s),
      finish: p.finish,
    },
    shortcut: 'Jump from the right purple lane at s 230–239, land at 251+',
    others: race.standings
      .filter((r) => !!r.id)
      .map((r) => [r.name, r.rank, round(r.s), round(r.u), r.state, r.branch]),
  })
}
refresh()
requestAnimationFrame(loop)
// Prepare WebGL after the cover and bundled type have been painted.
window.addEventListener('load', async () => {
  await document.fonts.ready
  const warm = () => {
    if (view || mode !== 'home' || document.hidden) return
    getView()
    view.render(new Race(view.course), 0, true)
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 1200 })
  else setTimeout(warm, 280)
})
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .catch((err) => console.warn('Offline install unavailable', err))
}

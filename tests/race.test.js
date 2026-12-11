import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { Course, GAP, JOIN, LENGTH, PADS, RAMPS, frame, surface } from '../src/course.js'

const course = new Course()
function seeded(practice = false, seed = 11) {
  const events = []
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const race = new Race(course, practice, random, (e) => events.push(e))
  return { race, p: race.player, events }
}
function run(race, stop, controls = () => []) {
  for (let i = 0; i < 60 / STEP; i++) {
    if (stop(race.player)) return
    if (race.result) break
    race.step(...controls(race.player))
  }
  assert.ok(stop(race.player), 'stop condition not reached at s=' + race.player.s)
}
const toLane = (p, u) => Math.max(-1, Math.min(1, (u - p.u) * 0.6))
test('sample frames, ray hits, right-hand gap and separate landing surface', () => {
  for (let s = 0; s < LENGTH; s += 2.6) {
    const f = frame(s)
    assert(Math.abs(f.tangent.length() - 1) < 1e-6)
    assert(f.width >= 10)
    const point = surface(s, 0)
    assert(Math.abs(course.height(s, point.x, point.z, false) - point.y) < 0.05)
  }
  for (const [s, branch, hit] of [
    [GAP + 4, false, false],
    [GAP + 4, true, false],
    [257, true, true],
    [257, false, false],
  ]) {
    const point = surface(s, 4)
    assert.equal(Number.isFinite(course.height(s, point.x, point.z, branch)), hit)
  }
})
test('13 racers, speed tie-breaks and exact finish order', () => {
  const { race, p } = seeded()
  assert.equal(race.racers.length, 13)
  assert.equal(p.rank, 13)
  const rival = race.racers[1]
  p.progress = rival.progress
  p.speed = 11
  race.rank()
  assert(p.rank < rival.rank)
  p.finish = 38
  rival.finish = 37
  race.rank()
  assert.equal(p.rank, 2)
  assert.equal(rival.rank, 1)
})
test('manual jump, no double jump, touchdown and three ramp launches', () => {
  const { race, p, events } = seeded()
  race.step(0, true)
  assert.equal(p.state, 'Airborne')
  const vy = p.vy
  race.step(0, true)
  assert(p.vy < vy)
  run(race, (p) => p.state === 'Sliding')
  assert(Math.abs(p.height) < 0.001)
  run(race, (p) => p.state === 'Finished')
  assert.equal(events.filter((e) => e === 'ramp').length, RAMPS.length)
  assert.equal(p.progress, 1)
  assert(race.racers.every((r) => r.progress >= 0 && r.progress <= 1))
  assert(race.racers.some((r) => r.decision === true))
  assert(race.racers.some((r) => r.decision === false))
  assert(race.racers.some((r) => r.state === 'Falling'))
  assert.equal(race.result, 'finished')
})
test('edge loss is terminal and cannot change rank or time afterwards', () => {
  const { race, p } = seeded()
  run(
    race,
    () => !!race.result,
    () => [1],
  )
  assert.equal(race.result, 'lost')
  assert.equal(p.state, 'Falling')
  const before = race.time
  race.step(-1, true)
  assert.equal(race.time, before)
})
test('a temporary ray miss is tolerated but a sustained miss drops the rider', () => {
  const race = new Race({ height: () => undefined })
  race.step()
  assert.equal(race.player.state, 'Sliding')
  for (let i = 0; i < 6; i++) race.step()
  assert.equal(race.player.state, 'Falling')
})
test('practice resumes at the previous checkpoint and keeps elapsed time', () => {
  const { race, p, events } = seeded(true)
  run(race, (p) => p.s > 100)
  run(
    race,
    (p) => p.state === 'Falling',
    () => [-1],
  )
  const before = race.time
  run(race, (p) => p.state === 'Sliding')
  assert.equal(p.s, 94)
  assert.equal(p.u, 0)
  assert.equal(p.progress, 94 / LENGTH)
  assert(race.time > before)
  assert(events.includes('respawn'))
  run(race, (p) => p.state === 'Finished')
})
test('taking purple without jumping misses the gap', () => {
  const { race, p } = seeded()
  run(race, (p) => p.s > 207)
  run(
    race,
    (p) => p.state === 'Falling',
    (p) => [toLane(p, 4.2)],
  )
  assert(Math.abs(p.s - GAP) < 1)
})
test('steering onto pads and jumping to the inside route can win', () => {
  const { race, p, events } = seeded()
  let launched = false
  run(
    race,
    (p) => p.state === 'Finished',
    (p) => {
      const next = PADS.find(([s]) => s > p.s - 1)
      let target = next?.[1] ?? 0
      if (p.s > 187 && p.s < JOIN) target = p.branch ? 0 : 4.2
      const jump = !launched && p.s >= 231
      if (jump) launched = true
      return [toLane(p, target), jump]
    },
  )
  assert(events.includes('shortcut'))
  assert.equal(p.branch, false)
  assert(events.filter((e) => e === 'boost').length >= 8)
  assert.equal(p.rank, 1)
  assert(p.finish < 33)
})

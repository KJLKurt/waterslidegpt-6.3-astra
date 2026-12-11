import { Vector3, MathUtils } from 'three'
import {
  clamp,
  frame,
  surface,
  offset,
  limits,
  RAMPS,
  PADS,
  CHECKPOINTS,
  LENGTH,
  GAP,
  LAND,
  JOIN,
  FORK,
} from './course.js'

export const STEP = 1 / 60
const names = ['You', 'Rio', 'Luna', 'Finn', 'Zoey', 'Max', 'Pip', 'Coco', 'Kai', 'Nia', 'Luca', 'Ava', 'Bo']
const vec = new Vector3()
const smooth = MathUtils.damp
const guard = 0.26

function racer(id, random) {
  const row = Math.floor((id - 1) / 4)
  const u = id ? (((id - 1) % 4) - 1.5) * 3.1 + (row % 2 ? 0.45 : -0.45) : 0
  const s = id ? 5 + row * 5 : 0
  const skill = 0.32 + random() * 0.68
  return {
    id,
    name: names[id],
    s,
    u,
    du: 0,
    vy: 0,
    speed: 0,
    progress: s / LENGTH,
    state: 'Sliding',
    position: surface(s, u),
    height: 0,
    branch: false,
    lean: 0,
    rank: 13,
    miss: 0,
    fallTime: 0,
    boost: 0,
    pad: -1,
    finish: null,
    checkpoint: 0,
    splash: 0,
    pose: 0,
    decision: null,
    brain: id
      ? {
          skill,
          risk: random(),
          aggression: random(),
          lane: u * 0.82,
          phase: random() * 6.28,
          pace: 15.95 + skill * 4.7 + random() * 1.5,
          decisionAt: 194 + random() * 8,
          aim: 0,
        }
      : null,
  }
}

export class Race {
  constructor(course, practice = false, random = Math.random, onEvent = () => {}) {
    this.course = course
    this.practice = practice
    this.random = random
    this.emit = onEvent
    this.time = 0
    this.racers = names.map((_, i) => racer(i, random))
    this.player = this.racers[0]
    this.standings = [...this.racers]
    this.result = null
    this.rank()
  }
  rank() {
    this.standings.sort((a, b) => {
      if (a.finish !== null || b.finish !== null) return (a.finish ?? Infinity) - (b.finish ?? Infinity)
      const dropped = Number(a.state === 'Falling') - Number(b.state === 'Falling')
      return dropped || b.progress - a.progress || b.speed - a.speed || a.id - b.id
    })
    this.standings.forEach((r, i) => (r.rank = i + 1))
  }
  ai(r) {
    const b = r.brain,
      s = r.s,
      t = this.time
    const noise = Math.sin(t * 1.8 + b.phase) * (1.2 - b.skill)
    let target = b.lane + noise + Math.sin(s * 0.047 + b.phase) * 0.6
    if (s > b.decisionAt && r.decision === null) {
      const chance = 0.04 + b.risk * 0.45 + b.skill * 0.18 + (r.rank - 1) * 0.021
      r.decision = this.random() < chance
      const miss = this.random() > 0.45 + 0.53 * b.skill
      b.jumpAt = 230 + this.random() * (7 - 4 * b.skill) + (miss ? (this.random() < 0.5 ? 16 : -16) : 0)
    }
    if (r.branch) target = b.lane * 0.23 + noise
    else if (s > 202 && s < 288) {
      target = r.decision ? 4.3 + noise : Math.min(-0.5, target - 1.3)
    } else {
      // Pick a nearby boost or pass on the more open side.
      const pad = PADS.find(([d]) => d > s - 3 && d < s + 26)
      if (pad && Math.sin(pad[0] * r.id) > 1 - b.skill) target = pad[1] + noise
      for (const other of this.racers) {
        if (other === r || other.branch !== r.branch || other.state === 'Falling') continue
        const lead = other.s - s
        if (lead > 0 && lead < 5 && Math.abs(other.u - target) < 1.85) {
          const sign = other.u === r.u ? (r.id % 2 ? 1 : -1) : Math.sign(r.u - other.u)
          target = other.u + sign * (2.1 + b.aggression * 0.65)
          break
        }
      }
    }
    const edge = 4.65 + b.aggression * 1.7
    b.aim = smooth(b.aim, clamp(target, -edge, edge), 4 + 3 * b.skill, STEP)
    const steer = clamp((b.aim - r.u) * (0.38 + 0.24 * b.skill), -1, 1)
    const jump = r.decision && s > b.jumpAt && s < GAP && !b.jumped
    if (jump) b.jumped = true
    return { steer, jump }
  }
  jump(r, ramp = false) {
    r.state = 'Airborne'
    const takeoff = r.s > 215 && r.s < GAP && r.u > FORK
    r.vy = ramp ? 9.3 : takeoff ? 10.4 : 8.5
    if (!r.id) this.emit(ramp ? 'ramp' : 'jump')
  }
  drop(r) {
    r.state = 'Falling'
    r.du = Math.sign(r.u) * Math.max(Math.abs(r.du), 3)
    r.vy = Math.min(1, r.vy)
    r.splash = 0.35
    if (!r.id) this.emit('fall')
  }
  falling(r) {
    r.fallTime += STEP
    if (r.fallTime < 1.35) {
      const dir = frame(r.s).tangent
      r.position.addScaledVector(dir, r.speed * STEP * 0.72)
      r.position.x += r.du * STEP * Math.cos(frame(r.s).yaw)
      r.position.z += r.du * STEP * Math.sin(frame(r.s).yaw)
      r.vy -= 30 * STEP
      r.position.y += r.vy * STEP
    }
    if (r.id || r.fallTime < 1.05) return
    if (this.practice) {
      Object.assign(r, {
        state: 'Sliding',
        s: r.checkpoint,
        u: 0,
        du: 0,
        miss: 0,
        vy: 0,
        boost: 0,
        speed: 10,
        branch: false,
        height: 0,
        fallTime: 0,
        pose: 0,
        lean: 0,
      })
      surface(r.s, 0, false, r.position)
      r.progress = r.s / LENGTH
      this.emit('respawn')
    } else this.result = 'lost'
  }
  step(steer = 0, jump = false) {
    if (this.result) return
    this.time += STEP
    for (const r of this.racers) {
      r.splash = Math.max(0, r.splash - STEP)
      if (r.state === 'Finished') {
        surface(LENGTH + Math.min(32, (this.time - r.finish) * r.speed), r.u, false, r.position)
        continue
      }
      if (r.state === 'Falling') {
        this.falling(r)
        continue
      }
      const input = r.id ? this.ai(r) : { steer, jump }
      this.advance(r, input)
      r.progress = clamp(r.s / LENGTH, 0, 1)
    }
    this.rank()
    if (this.player.state === 'Finished') this.result = 'finished'
  }
  advance(r, { steer, jump }) {
    const dt = STEP,
      prev = r.s,
      p = r.position
    const air = r.state === 'Airborne'
    const slope = -frame(prev).tangent.y
    const base = r.id ? r.brain.pace : 20.8
    r.boost = Math.max(0, r.boost - dt)
    let speed = base + slope * 9 + (r.boost ? (r.id ? 5.2 : 8) : 0)
    let drift = 0
    // A following rival yields or shifts sideways. Never push the player
    // or force a rival off the narrow takeoff and landing zones.
    if (r.id && !air)
      for (const other of this.racers) {
        if (other === r || other.state !== 'Sliding' || r.branch !== other.branch) continue
        const gap = other.s - r.s,
          side = r.u - other.u
        if (Math.abs(gap) > 3 || Math.abs(side) > 2.35) continue
        if (gap > 0 && (r.branch || (prev > 211 && prev < 265))) {
          speed = Math.min(speed, Math.max(12, other.speed - 3))
        } else if (!r.branch && (prev < 211 || prev > 265) && (gap >= 0 || !other.id)) {
          const sign = Math.sign(side) || (r.id % 2 ? 1 : -1)
          drift += sign * clamp(2.35 - Math.hypot(gap, side), 0, 1.5) * 12
        }
      }
    r.speed = smooth(r.speed, speed, r.speed < speed ? 1.8 : 1.1, dt)
    r.du = smooth(r.du, steer * (air ? 4.4 : 8.8), air ? 5 : 13, dt)
    r.lean = smooth(r.lean, steer, 9, dt)
    if (drift) {
      const [l, h] = limits(prev, false)
      r.u = clamp(r.u + drift * dt, l + 0.57, h - 0.57)
    }
    r.u = clamp(r.u + r.du * dt, -10, 10)
    // Convert world speed to progress using the actual length of the shortcut.
    let distance = r.speed * dt
    if (r.branch) {
      surface(prev, 0, true, vec)
      const x = vec.x,
        y = vec.y,
        z = vec.z
      surface(prev + 0.5, 0, true, vec)
      const ratio = 2 * Math.hypot(x - vec.x, y - vec.y, z - vec.z)
      distance /= clamp(ratio, 0.52, 1.15)
    }
    r.s = Math.min(LENGTH, prev + distance)
    if (r.branch && r.s >= JOIN) r.branch = false
    const ramp = RAMPS.some((d) => prev < d && r.s >= d)
    if (!air && (jump || ramp)) this.jump(r, ramp)
    if (r.state === 'Airborne' && !r.branch && r.s >= LAND && r.s < 271 && r.u > FORK) {
      r.u -= offset(r.s)
      r.branch = true
    }
    const [left, right] = limits(r.s, r.branch)
    const inside = r.u >= left + guard && r.u <= right - guard
    surface(r.s, r.u, r.branch, vec)
    p.x = vec.x
    p.z = vec.z
    const floor = this.course.height(r.s, p.x, p.z, r.branch)
    if (r.state === 'Sliding') {
      if (!inside) return this.drop(r)
      r.miss = floor === undefined ? r.miss + dt : 0
      if (r.miss > 0.08) return this.drop(r)
      if (floor !== undefined) p.y = floor
      for (let i = 0; i < PADS.length; i++) {
        const [s, u] = PADS[i]
        if (i !== r.pad && !r.branch && Math.abs(r.s - s) < 3.2 && Math.abs(r.u - u) < 1.65) {
          r.pad = i
          r.boost = r.id ? 1.92 : 2.45
          if (!r.id) this.emit('boost')
        }
      }
    } else {
      r.vy -= 21 * dt
      p.y += r.vy * dt
      if (r.vy <= 0 && floor !== undefined && p.y <= floor && p.y > floor - 1.15 && inside) {
        p.y = floor
        r.state = 'Sliding'
        r.vy = 0
        r.splash = 0.34
        if (!r.id) this.emit(r.branch ? 'shortcut' : 'land')
      } else if (p.y < vec.y - 1.2 || Math.abs(r.u) > (r.branch ? 4.8 : 9.4)) return this.drop(r)
    }
    r.height = p.y - (floor ?? vec.y)
    r.pose = smooth(r.pose, r.state === 'Airborne' ? 1 : 0, 10, dt)
    if (r.state === 'Sliding' && !r.branch) {
      for (const d of CHECKPOINTS) if (r.s >= d) r.checkpoint = d
    }
    if (r.s >= LENGTH && inside && floor !== undefined) {
      r.state = 'Finished'
      r.finish = this.time - ((prev + distance - LENGTH) / distance) * dt
    }
  }
}

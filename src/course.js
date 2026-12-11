import * as T from 'three'

export const LENGTH = 850
export const RAMPS = [122, 449, 720]
export const CHECKPOINTS = [0, 94, 186, 389, 530, 660, 780]
export const PADS = [
  [44, -2.8],
  [93, 2.7],
  [165, -3.5],
  [292, -2],
  [394, 3],
  [506, -3],
  [577, 3.2],
  [658, -3],
  [698, 1.5],
  [785, 3.2],
  [822, -2.8],
]
export const GAP = 240,
  LAND = 251,
  JOIN = 376,
  FORK = 1.7,
  HALF = 7
export const clamp = T.MathUtils.clamp
const blend = T.MathUtils.smoothstep
const bends = [
  [14, 91, 69],
  [98, 211, -116],
  [223, 374, 139],
  [391, 517, -145],
  [532, 601, 78],
  [606, 696, -105],
  [708, 817, 107],
]
const MIN = -18,
  MAX = LENGTH + 36
function heading(s) {
  let theta = 0
  for (const [a, b, deg] of bends) theta += (blend(s, a, b) * deg * Math.PI) / 180
  return theta
}
function elevation(s) {
  return 9 + (LENGTH - s) * 0.113 + 1.75 * Math.cos(s * 0.044)
}
function makePath() {
  const path = []
  let x = 0,
    z = -MIN
  for (let s = MIN; s <= MAX; s++) {
    const yaw = heading(s),
      slope = elevation(s + 0.5) - elevation(s - 0.5)
    const h = Math.sqrt(1 - slope * slope),
      angle = heading(s - 0.5)
    if (s > MIN) {
      x += h * Math.sin(angle)
      z -= h * Math.cos(angle)
    }
    path.push({
      position: new T.Vector3(x, elevation(s), z),
      tangent: new T.Vector3(h * Math.sin(yaw), slope, -h * Math.cos(yaw)),
      width: 2 * HALF,
      yaw,
      bank: (heading(s - 4) - heading(s + 4)) * 1.14,
    })
  }
  return path
}
export const path = makePath()
const f = { position: new T.Vector3(), tangent: new T.Vector3() }
export function frame(s, out = f) {
  const v = clamp(s - MIN, 0, path.length - 1.001),
    i = Math.floor(v),
    k = v - i
  const a = path[i],
    b = path[i + 1]
  out.position.lerpVectors(a.position, b.position, k)
  out.tangent.lerpVectors(a.tangent, b.tangent, k).normalize()
  out.bank = T.MathUtils.lerp(a.bank, b.bank, k)
  out.yaw = T.MathUtils.lerp(a.yaw, b.yaw, k)
  out.width = a.width
  return out
}
// The inner lane spans the same race progress in fewer metres around the bend.
export function offset(s) {
  return (4.35 + 10.7 * blend(s, 260, 308)) * (1 - blend(s, 329, JOIN))
}
export function limits(s, branch) {
  if (branch) return [-2.65, 2.65]
  const cut = s < GAP ? 0 : 1 - blend(s, 268, 303)
  return [-HALF, HALF - (HALF - FORK) * cut]
}
export function rampHeight(s, atLip = false) {
  for (const r of RAMPS)
    if (s >= r - 15 && (s < r || (atLip && s === r))) return 1.45 * ((s - r + 15) / 15) ** 2
  return 0
}
export function surface(s, u, branch = false, out = new T.Vector3(), atLip = false) {
  const { position: p, yaw, bank } = frame(s)
  const d = branch ? u + offset(s) : u
  const wall = Math.max(0, Math.abs(u) - (branch ? 1.8 : 5.2))
  const lift = branch
    ? 0.28 * wall * wall + 1.15 * blend(s, 269, 300) * (1 - blend(s, 329, JOIN))
    : 0.33 * wall * wall + rampHeight(s, atLip)
  return out.set(p.x + Math.cos(yaw) * d, p.y + bank * d + lift, p.z + Math.sin(yaw) * d)
}

const strips = 16,
  stride = strips * 6
export function buildSurface(branch, material) {
  const start = branch ? LAND : MIN,
    end = branch ? JOIN : MAX
  const points = [],
    uvs = [],
    indices = [],
    p = new T.Vector3()
  for (let s = start; s < end; s++) {
    const base = points.length / 3
    for (let step = 0; step < 2; step++) {
      const t = s + step
      const [l, r] = limits(t === GAP && step ? t - 0.001 : t, branch)
      for (let i = 0; i <= strips; i++) {
        const u = T.MathUtils.lerp(l, r, i / strips)
        surface(t, u, branch, p, step === 1)
        points.push(p.x, p.y + (branch ? 0.035 : 0), p.z)
        uvs.push(u, t)
        if (!step && i < strips) {
          const a = base + i,
            b = a + strips + 1
          indices.push(a, a + 1, b, b, a + 1, b + 1)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const mesh = new T.Mesh(geo, material)
  mesh.receiveShadow = true
  mesh.userData.start = start
  return mesh
}

export class Course {
  constructor(main, inner) {
    this.main = buildSurface(false, main)
    this.inner = buildSurface(true, inner)
    this.ray = new T.Raycaster()
    this.ray.ray.direction.set(0, -1, 0)
    this.hits = []
  }
  renderRange(s) {
    // Beyond these distances the flume is behind the camera or lost in fog.
    const first = Math.max(0, Math.floor(s) - MIN - 52)
    this.main.geometry.setDrawRange(first * stride, Math.min(470, MAX - MIN - first) * stride)
    this.inner.visible = s < JOIN + 55
  }
  height(s, x, z, branch) {
    const mesh = branch ? this.inner : this.main
    const geo = mesh.geometry
    // Intersect only adjacent longitudinal slices, then restore the full draw range.
    const row = Math.max(0, Math.floor(s) - mesh.userData.start - 1)
    const { start, count } = geo.drawRange
    geo.setDrawRange(row * stride, 3 * stride)
    this.ray.ray.origin.set(x, 140, z)
    this.hits.length = 0
    this.ray.intersectObject(mesh, false, this.hits)
    geo.setDrawRange(start, count)
    return this.hits[0]?.point.y
  }
}

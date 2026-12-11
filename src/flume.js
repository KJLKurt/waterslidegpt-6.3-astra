import * as T from 'three'
import { GAP, LAND, JOIN, FORK, LENGTH, PADS, RAMPS, limits, surface, frame } from './course.js'

function geometry() {
  const positions = [],
    colors = [],
    indices = []
  const c = new T.Color()
  function point(p, color) {
    positions.push(p.x, p.y, p.z)
    c.setHex(color)
    colors.push(c.r, c.g, c.b)
  }
  function quad(a, b, d, e, color) {
    const i = positions.length / 3
    point(a, color)
    point(b, color)
    point(d, color)
    point(e, color)
    indices.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  function add(scene, flat = false) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const Mat = flat ? T.MeshBasicMaterial : T.MeshPhongMaterial
    const mesh = new T.Mesh(geo, new Mat({ vertexColors: true, side: T.DoubleSide }))
    scene.add(mesh)
    return mesh
  }
  return { quad, add }
}

export function flume(scene) {
  const edge = geometry(),
    marks = geometry()
  function rail(s, branch, side, lip = false) {
    const u = limits(lip && s === GAP ? s - 0.01 : s, branch)[side]
    const p = surface(s, u, branch, undefined, lip)
    const theta = frame(s).yaw
    const dir = side ? 1 : -1
    const ring = []
    for (let j = 0; j <= 8; j++) {
      const phi = (j / 8) * Math.PI * 1.55 - 0.21 * Math.PI
      const r = branch ? 0.19 : 0.31
      const x = r * Math.cos(phi) * dir
      ring.push(
        new T.Vector3(p.x + Math.cos(theta) * x, p.y + Math.sin(phi) * r + 0.035, p.z + Math.sin(theta) * x),
      )
    }
    const base = p.clone()
    base.y -= branch ? 0.6 : 1.84
    return { ring, p, base }
  }
  for (const branch of [false, true]) {
    for (let s = branch ? LAND : -18; s < (branch ? JOIN : LENGTH + 35); s++) {
      let last
      for (const side of [0, 1]) {
        const a = rail(s, branch, side),
          b = rail(s + 1, branch, side, true)
        const stripe = Math.floor(s / 3) % 2 === 0
        const c = stripe ? (branch ? 0x7b35ed : 0xff3925) : 0xfffaff
        if (!branch || s < 351) {
          for (let j = 0; j < 8; j++) edge.quad(a.ring[j], b.ring[j], b.ring[j + 1], a.ring[j + 1], c)
          edge.quad(a.p, b.p, b.base, a.base, branch ? 0x6721c4 : 0x048bd4)
        }
        if (side) edge.quad(last[0], last[1], b.base, a.base, 0x016dbd)
        last = [a.base, b.base]
      }
    }
  }
  // Mesh-following decals sit just above the moving water.
  function at(s, u) {
    const p = surface(s, u)
    p.y += 0.085
    return p
  }
  function chevron(s, u, w, color) {
    for (const dir of [-1, 1]) {
      marks.quad(
        at(s + 0.65, u),
        at(s - 0.18, u),
        at(s - 1.38, u + w * dir),
        at(s - 0.55, u + w * dir),
        color,
      )
    }
  }
  for (const [s, u] of PADS) {
    for (let j = -4; j < 4; j++) {
      const w = Math.abs(j + 0.5) > 3 ? 1.49 : 1.76
      const a = s + j,
        b = a + 0.995
      const lower = (s, x) => {
        const p = at(s, x)
        p.y -= 0.044
        return p
      }
      marks.quad(lower(a, u - w), lower(a, u + w), lower(b, u + w), lower(b, u - w), 0xff9800)
    }
    for (let i = -1; i <= 1; i++) chevron(s + i * 2.45, u, 1.48, 0xfffc8d)
  }
  for (const s of RAMPS) {
    for (let j = 0; j < 3; j++) for (const u of [-3.8, 0, 3.8]) chevron(s - 3 * j - 2, u, 1.63, 0xffffff)
  }
  for (let j = 0; j < 8; j++) chevron(211 + j * 3.9, 4.05, 1.55, 0xfffeff)
  edge.add(scene)
  marks.add(scene, true)
}

export function sign(scene, text, s, u, height, w, h, color = '#074798') {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(0, 0, 768, 192, 42)
  ctx.fill()
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 10
  ctx.stroke()
  for (let side of [0, 1])
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#fff' : '#103468'
        ctx.fillRect(16 + side * 656 + 40 * i, 16 + 40 * j, 40, 40)
      }
  ctx.fillStyle = 'white'
  ctx.font = '128px "Lilita One", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 384, 105, 535)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, alphaTest: 0.5 }))
  mesh.position.copy(surface(s, u))
  mesh.position.y += height
  mesh.rotation.y = -frame(s).yaw
  scene.add(mesh)
}

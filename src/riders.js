import * as T from 'three'
import { frame, rampHeight } from './course.js'

export const styles = [
  {
    name: 'Sunny',
    ring: 0xffcf08,
    vest: 0xff580a,
    trunks: 0x04bcb7,
    hair: 0x492021,
    skin: 0xffa663,
    hat: 'duck',
  },
  {
    name: 'Berry',
    ring: 0xff4299,
    vest: 0x754bee,
    trunks: 0xfec30b,
    hair: 0x511e3a,
    skin: 0xbc5932,
    hat: 'buns',
  },
  {
    name: 'Lagoon',
    ring: 0x1ee69b,
    vest: 0xff334b,
    trunks: 0x116aff,
    hair: 0x241530,
    skin: 0xfd8852,
    hat: 'cap',
  },
  {
    name: 'Sunset',
    ring: 0xff6119,
    vest: 0x01d6ed,
    trunks: 0x2650dd,
    hair: 0xffaf29,
    skin: 0xffb887,
    hat: 'cap',
    unlock: 'Finish a race',
  },
  {
    name: 'Royal',
    ring: 0x9452ff,
    vest: 0xffbe06,
    trunks: 0xe02568,
    hair: 0x351831,
    skin: 0xae5437,
    hat: 'duck',
    unlock: 'Win a race',
  },
]
const colors = [0x05a2ff, 0xff5160, 0xb0ed20, 0xff7632, 0xc244ed, 0xff3280, 0x45edca]
const up = new T.Vector3(0, 1, 0)
const temp = new T.Matrix4()
const local = new T.Object3D()
const unit = new T.Vector3(1, 1, 1)
const white = 0xfffdf6

// Build a skeleton of transforms with primitive instances attached. All riders
// share a fixed set of draw calls, including when arms and bodies move separately.
export class Riders {
  constructor(scene) {
    const mat = new T.MeshPhongMaterial({ shininess: 32, specular: 0x524d53 })
    this.batches = [
      [new T.SphereGeometry(1, 18, 13), 75],
      [new T.CylinderGeometry(1, 1, 1, 12), 250],
      [new T.TorusGeometry(0.875, 0.304, 14, 36), 20],
      [new T.BoxGeometry(), 160],
      [new T.SphereGeometry(1, 9, 6), 720],
    ].map(([geo, capacity]) => {
      const mesh = new T.InstancedMesh(geo, mat, capacity)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.castShadow = true
      mesh.count = 0
      scene.add(mesh)
      return mesh
    })
    this.select(0)
  }
  select(style) {
    this.models = Array.from({ length: 13 }, (_, i) => {
      const look = i
        ? { ...styles[1 + (i % 4)], ring: colors[i % colors.length], vest: colors[(i + 3) % 7] }
        : styles[style]
      return makeModel(look)
    })
  }
  begin() {
    for (const mesh of this.batches) mesh.count = 0
  }
  draw(model) {
    model.root.updateMatrixWorld()
    for (const { node, shape, matrix, tint } of model.parts) {
      const mesh = this.batches[shape === 0 && model !== this.models[0] ? 4 : shape],
        i = mesh.count++
      mesh.setMatrixAt(i, temp.multiplyMatrices(node.matrixWorld, matrix))
      mesh.setColorAt(i, tint)
    }
  }
  end() {
    for (const mesh of this.batches) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  pose(r, t) {
    const m = this.models[r.id]
    const { yaw, bank, tangent } = frame(r.s)
    const slope = Math.asin(tangent.y) + rampHeight(r.s) * 0.13
    const bob = Math.sin(t * 6 + r.id) * 0.035
    m.root.position.copy(r.position)
    m.root.position.y += bob + 0.018
    m.root.rotation.set(
      slope * (1 - r.pose) + 0.018 * Math.cos(t * 5 + r.id) + r.pose * r.vy * 0.031,
      -yaw - r.lean * 0.15,
      Math.atan(bank) * 0.88 - r.lean * 0.13 - r.fallTime * 3.1,
      'YXZ',
    )
    m.body.rotation.z = -r.lean * 0.24 + bank * 0.48 + Math.sin(t * 3 + r.id) * 0.042
    m.body.rotation.x = 0.095 - r.pose * 0.21 + bob
    m.arms.forEach((arm, i) => {
      arm.rotation.z = (i ? 1 : -1) * (-0.48 + 1.7 * r.pose + 0.085 * Math.sin(t * 5 + i + r.id))
    })
    this.draw(m)
  }
  preview(t) {
    const m = this.models[0]
    this.begin()
    m.root.position.set(0, Math.sin(t * 3) * 0.07, 0)
    m.root.rotation.set(0, Math.PI + 0.48 + Math.sin(t * 0.78) * 0.4, 0.06 * Math.sin(t * 2))
    m.body.rotation.set(0.09, 0, 0.04 * Math.cos(t * 2))
    m.arms[0].rotation.z = -0.3
    m.arms[1].rotation.z = 0.94 + Math.sin(t * 5) * 0.18
    this.draw(m)
    this.end()
  }
}

function makeModel({ ring, vest, trunks, hair, skin, hat }) {
  const root = new T.Group(),
    body = new T.Group(),
    arms = [],
    parts = []
  const part = (node, shape, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => {
    local.position.set(x, y, z)
    local.rotation.set(rx, ry, rz)
    local.scale.set(w, h, d)
    local.updateMatrix()
    parts.push({ node, shape, tint: new T.Color(color), matrix: local.matrix.clone() })
  }
  const ball = (node, c, x, y, z, w, h = w, d = w, ...rest) => part(node, 0, c, x, y, z, w, h, d, ...rest)
  function limb(node, c, a, b, r) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b)
    const direction = to.clone().sub(from)
    const q = new T.Quaternion().setFromUnitVectors(up, direction.clone().normalize())
    const m = new T.Matrix4().compose(from.lerp(to, 0.5), q, unit.clone().set(r, direction.length(), r))
    parts.push({ node, shape: 1, tint: new T.Color(c), matrix: m })
    ball(node, c, ...a, r)
    ball(node, c, ...b, r)
  }
  body.position.set(0, 0.52, 0.03)
  root.add(body)
  part(root, 2, ring, 0, 0.31, 0, 1, 1, 1, Math.PI / 2)
  ball(root, ring, 0, 0.24, 0, 0.95, 0.17, 0.94)
  ball(root, ring, 0, 0.51, 0.92, 0.21, 0.16, 0.31, -0.5)
  if (hat === 'duck') {
    ball(root, ring, 0, 0.72, -0.99, 0.36, 0.4, 0.34)
    ball(root, 0xff6816, 0, 0.68, -1.3, 0.256, 0.112, 0.205)
    for (const side of [-1, 1]) {
      ball(root, 0x201833, 0.24 * side, 0.8, -1.218, 0.055, 0.075, 0.05)
      ball(root, white, 0.255 * side, 0.83, -1.252, 0.018)
      ball(root, ring, side * 1.045, 0.365, 0.06, 0.19, 0.145, 0.46, -0.2)
    }
  } else {
    for (const x of [-1, 1]) {
      ball(root, white, x * 0.85, 0.31, 0, 0.34, 0.315, 0.191)
      ball(root, white, x * 0.55, 0.312, 0.676, 0.23, 0.315, 0.289, 0, 0.8 * x)
    }
  }
  ball(root, trunks, 0, 0.59, 0.04, 0.51, 0.28, 0.44)
  ball(body, vest, 0, 0.43, 0, 0.508, 0.55, 0.4)
  ball(body, 0x32283d, 0, 0.285, 0, 0.512, 0.091, 0.402)
  part(body, 3, 0x251c37, 0, 0.285, 0.398, 0.225, 0.125, 0.055)
  part(body, 3, 0x637395, 0, 0.285, 0.432, 0.119, 0.055, 0.02)
  for (const side of [-1, 1]) {
    const i = side
    limb(root, trunks, [0.25 * i, 0.63, -0.18], [0.41 * i, 0.72, -0.5], 0.19)
    limb(root, skin, [0.42 * i, 0.73, -0.52], [0.52 * i, 0.78, -0.89], 0.154)
    ball(root, skin, 0.53 * i, 0.845, -0.965, 0.162, 0.245, 0.13, -0.35)
    ball(body, white, i * 0.244, 0.54, 0.315, 0.05, 0.238, 0.055, 0.15, 0, -i * 0.2)
    const arm = new T.Group()
    arm.position.set(i * 0.43, 0.65, 0)
    body.add(arm)
    arms.push(arm)
    limb(arm, skin, [0, 0, 0], [i * 0.396, -0.055, 0.05], 0.142)
    limb(arm, skin, [i * 0.396, -0.055, 0.05], [i * 0.72, -0.04, -0.13], 0.128)
    ball(arm, skin, i * 0.774, -0.035, -0.17, 0.159, 0.149, 0.146)
    ball(arm, skin, i * 0.745, 0.04, -0.26, 0.081)
  }
  // Oversized head, hair tufts and goggle strap read from the chase camera.
  ball(body, skin, 0, 1.38, 0, 0.625, 0.605, 0.59)
  ball(body, hair, 0, 1.56, 0.09, 0.663, 0.59, 0.61)
  ball(body, white, 0, 1.42, 0.09, 0.689, 0.142, 0.639)
  ball(body, 0x16d3d2, 0, 1.42, 0.09, 0.694, 0.085, 0.646)
  for (const i of [-1, 1]) {
    ball(body, skin, i * 0.614, 1.28, -0.02, 0.119, 0.156, 0.11)
    ball(body, white, i * 0.26, 1.425, -0.496, 0.31, 0.226, 0.159, 0, -i * 0.3)
    ball(body, 0x0754b9, i * 0.26, 1.422, -0.533, 0.262, 0.18, 0.159, 0, -i * 0.3)
    ball(body, 0x65e7ff, i * 0.244, 1.49, -0.67, 0.1, 0.041, 0.019, 0, -i * 0.3, 0.4)
    if (hat !== 'cap') ball(body, hair, 0.47 * i, 1.79, 0.15, 0.213, 0.3, 0.36, 0, 0, i * 0.4)
    if (hat === 'buns') ball(body, hair, i * 0.55, 1.99, 0.17, 0.285)
  }
  ball(body, white, 0, 1.427, -0.575, 0.139, 0.063, 0.064)
  ball(body, 0x6c1d21, 0, 1.112, -0.51, 0.192, 0.105, 0.047)
  ball(body, white, 0, 1.144, -0.539, 0.16, 0.043, 0.026)
  if (hat === 'cap') {
    ball(body, vest, 0, 1.762, 0.037, 0.724, 0.51, 0.708)
    ball(body, vest, 0, 1.8, 0.615, 0.635, 0.084, 0.52, -0.08)
    ball(body, white, 0, 2.25, 0.03, 0.078)
  } else
    for (let j = 0; j < 3; j++) {
      ball(
        body,
        hair,
        (j - 1) * 0.295,
        1.946 - 0.06 * Math.abs(j - 1),
        -0.115,
        0.232,
        0.31,
        0.485,
        0.29,
        0,
        -0.49,
      )
    }
  return { root, body, arms, parts }
}

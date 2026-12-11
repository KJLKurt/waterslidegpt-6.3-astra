import * as T from 'three'
import { Course, surface, frame, path, LENGTH, RAMPS } from './course.js'
import { water } from './water.js'
import { flume, sign } from './flume.js'

const TAU = 2 * Math.PI,
  Y = new T.Vector3(0, 1, 0)
function scenery(scene) {
  let seed = 322
  function rand() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647
  }
  const shapes = [
    new T.SphereGeometry(1, 9, 6),
    new T.CylinderGeometry(1, 1, 1, 9),
    new T.DodecahedronGeometry(1),
    new T.BoxGeometry(),
    new T.SphereGeometry(1, 12, 7),
    new T.ConeGeometry(1, 1, 10),
  ]
  const dummy = new T.Object3D(),
    lists = shapes.map(() => [])
  function add(type, c, x, y, z, w, h, d, a = 0, b = 0, l = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    if (a.isQuaternion) dummy.quaternion.copy(a)
    else dummy.rotation.set(a, b, l, 'YXZ')
    dummy.updateMatrix()
    lists[type].push([dummy.matrix.clone(), new T.Color(c)])
  }
  function pole(c, p, q, r) {
    const d = q.clone().sub(p),
      m = p.clone().lerp(q, 0.5)
    add(1, c, m.x, m.y, m.z, r, d.length(), r, new T.Quaternion().setFromUnitVectors(Y, d.normalize()))
  }
  function palm(x, y, z, k) {
    const a = rand() * TAU
    let p = new T.Vector3(x, y, z)
    for (let i = 1; i <= 4; i++) {
      const v = k * i * i * 0.085
      const q = new T.Vector3(x + v * Math.cos(a), y + i * k * 1.26, z + v * Math.sin(a))
      pole(i % 2 ? 0xb55b25 : 0xdd7b3b, p, q, k * (0.34 - i * 0.036))
      p = q
    }
    for (let j = 0; j < 8; j++) {
      const angle = a + (j * TAU) / 8,
        r = j % 2 ? 1.38 : 1.13
      add(
        0,
        [0x82d621, 0x25b649, 0x62e127, 0x079e5b][j % 4],
        p.x + Math.sin(angle) * k * r,
        p.y + (j % 2 ? -0.32 : 0.46) * k,
        p.z + Math.cos(angle) * k * r,
        k * 0.64,
        k * 0.215,
        k * 1.77,
        j % 2 ? 0.28 : -0.41,
        angle,
      )
    }
    add(0, 0x9e5526, p.x, p.y - 0.22 * k, p.z, k * 0.45, k * 0.49, k * 0.45)
  }
  function island(x, z, r, h) {
    add(0, 0xa1fbeb, x, -0.35, z, r * 1.56, 0.56, r * 1.3)
    add(0, 0xffdc86, x, -0.43, z, r * 1.22, 2.25, r)
    add(2, 0xbc8b65, x, h * 0.36, z, r * 0.86, h * 0.7, r * 0.74)
    add(2, 0x209c5a, x, h * 0.81, z, r * 0.8, h * 0.29, r * 0.7)
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7
      const tx = x + Math.sin(a) * r * 0.61,
        tz = z + Math.cos(a) * r * 0.47
      const th = h * (0.74 + rand() * 0.24)
      add(2, [0x3bd85e, 0x129f59, 0x91d92a][i % 3], tx, th, tz, r * 0.34, h * 0.17, r * 0.32)
      if (i % 2 === 0) palm(tx, th + h * 0.09, tz, Math.min(r / 5, 3) * (0.75 + rand() * 0.5))
    }
  }
  for (let i = 0; i < 72; i++) {
    const x = rand() * 570 - 205,
      z = -rand() * 900 + 115
    const dist = Math.sqrt(
      path.reduce((v, f) => Math.min(v, (f.position.x - x) ** 2 + (f.position.z - z) ** 2), Infinity),
    )
    const r = Math.min(dist * 0.38, 15 + rand() * 47)
    if (r > 9) island(x, z, r, rand() * r * 1.4 + 6)
  }
  for (const [s, u] of [
    [33, -28],
    [86, 36],
    [150, -40],
    [219, -42],
    [298, -45],
    [378, 46],
    [428, -36],
    [534, 42],
    [593, -42],
    [680, 48],
    [741, -38],
    [820, 38],
  ]) {
    const p = surface(s, 0),
      yaw = frame(s).yaw
    const x = p.x + u * Math.cos(yaw),
      z = p.z + u * Math.sin(yaw)
    const near = path.some((f) => Math.hypot(f.position.x - x, f.position.z - z) < 22)
    if (!near) island(x, z, 14, Math.max(6, p.y - 12))
  }
  // Racing pennants, support piers and palms at track level.
  for (let s = 7; s < LENGTH + 10; s += 23) {
    const p = surface(s, 0)
    pole(0x85c6ee, new T.Vector3(p.x, 0, p.z), p, 0.83)
    for (const side of [-1, 1]) {
      const q = surface(s, 6.97 * side)
      const yaw = frame(s).yaw
      if (s > 198 && s < 376 && side > 0) continue
      const tip = q.clone()
      tip.y += 3.85
      pole(0xf6feff, q, tip, 0.065)
      const flag = [0xff4a3a, 0xffbb05, 0x01babd, 0xff6639][Math.floor(s / 23) % 4]
      add(0, 0xffcb20, tip.x, tip.y, tip.z, 0.142, 0.142, 0.142)
      add(
        3,
        flag,
        tip.x + side * 0.53 * Math.cos(yaw),
        tip.y - 1.08,
        tip.z + side * 0.53 * Math.sin(yaw),
        1.06,
        1.86,
        0.055,
        0,
        -yaw,
        -side * 0.05,
      )
      for (let n = 0; n < 2; n++)
        add(
          3,
          0xffffff,
          tip.x + side * 0.53 * Math.cos(yaw),
          tip.y - 0.47 - n * 0.28,
          tip.z + side * 0.53 * Math.sin(yaw),
          1.07,
          0.115,
          0.068,
          0,
          -yaw,
          -side * 0.05,
        )
      if ((s + 23 * (side + 1)) % 92 === 7) {
        const x = q.x + side * 5.8 * Math.cos(yaw),
          z = q.z + side * 5.8 * Math.sin(yaw)
        pole(0x83abc9, new T.Vector3(x, 0, z), new T.Vector3(x, q.y - 6, z), 1.7)
        add(5, 0xe68037, x, q.y - 6, z, 3.45, 4.3, 3.45, Math.PI)
        add(0, 0x37973b, x, q.y - 4.4, z, 3.6, 1.7, 3.6)
        palm(x, q.y - 4, z, 2.38)
      }
    }
  }
  // Clouds and striped hot-air balloons.
  for (let j = 0; j < 85; j++) {
    const x = rand() * 760 - 295,
      z = 110 - rand() * 990
    const y = rand() * 80 + Math.max(35, 137 + z * 0.15)
    for (let i = 0; i < 5; i++) {
      const r = rand() * 8 + 6
      add(4, 0xffffff, x + i * 9, y + rand() * 4, z + rand() * 10, r * 1.5, r * 0.81, r)
    }
  }
  for (const [s, u, k, c] of [
    [62, 43, 1.1, 0xff413c],
    [137, 76, 1.4, 0xff9220],
    [205, -68, 1, 0xff3491],
    [341, -60, 1, 0xff7600],
    [440, 68, 1.8, 0x8752f4],
    [574, 64, 1.25, 0xff394c],
    [660, -55, 1, 0xff8131],
    [785, 59, 1.2, 0xff4b63],
    [854, -58, 1.5, 0xffa308],
  ]) {
    const p = surface(s, 0),
      a = frame(s).yaw
    const x = p.x + Math.cos(a) * u,
      z = p.z + Math.sin(a) * u,
      y = p.y + 24 * k
    for (let j = 0; j < 12; j++) {
      const b = (j * TAU) / 12
      add(
        0,
        j % 2 ? c : 0xffefd1,
        x + 3.85 * k * Math.sin(b),
        y,
        z + 3.85 * k * Math.cos(b),
        1.74 * k,
        6.8 * k,
        2.12 * k,
        0,
        b,
      )
    }
    add(5, c, x, y - 4 * k, z, 5.5 * k, 9 * k, 5.5 * k, Math.PI)
    pole(0x674033, new T.Vector3(x, y - 7 * k, z), new T.Vector3(x, y - 10 * k, z), 0.18 * k)
    add(3, 0xbf682e, x, y - 10 * k, z, k * 2.3, k * 1.65, k * 2.3)
  }
  for (const s of [LENGTH, 210, ...RAMPS]) {
    const shortcut = s === 210,
      finish = s === LENGTH
    for (const i of [-1, 1]) {
      if (shortcut && i === -1) continue
      const p = surface(s, 6.94 * i),
        tip = p.clone()
      tip.y = surface(s, 0).y + 6
      pole(finish ? 0x174b9b : shortcut ? 0x9338ef : 0xff9a00, p, tip, 0.23)
      add(0, 0xffeb31, tip.x, tip.y, tip.z, 0.46, 0.46, 0.46)
    }
    if (finish) sign(scene, 'FINISH', s, 0, 6.45, 15, 3.75)
    if (shortcut) sign(scene, 'JUMP', s, 4.45, 6, 6.1, 1.6, '#7727d4')
  }
  const batches = []
  lists.forEach((list, i) => {
    const mat = i === 4 ? new T.MeshLambertMaterial({ emissive: 0x999bac }) : new T.MeshLambertMaterial()
    const mesh = new T.InstancedMesh(shapes[i], mat, list.length)
    mesh.frustumCulled = false
    // Cull the static instances individually without splitting them into many
    // meshes. A padded sphere keeps palm fronds and distant silhouettes intact.
    const extents = list.map(
      ([matrix]) =>
        new T.Sphere(new T.Vector3().setFromMatrixPosition(matrix), matrix.getMaxScaleOnAxis() + 3),
    )
    batches.push({ mesh, extents, list })
    scene.add(mesh)
  })
  const frustum = new T.Frustum(),
    viewProjection = new T.Matrix4()
  return (camera) => {
    camera.updateMatrixWorld()
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(viewProjection)
    for (const { mesh, extents, list } of batches) {
      mesh.count = 0
      for (let i = 0; i < list.length; i++) {
        const bounds = extents[i]
        if (
          !frustum.intersectsSphere(bounds) ||
          camera.position.distanceToSquared(bounds.center) > (325 + bounds.radius) ** 2
        )
          continue
        const [matrix, color] = list[i]
        mesh.setMatrixAt(mesh.count, matrix)
        mesh.setColorAt(mesh.count++, color)
      }
      if (mesh.count) {
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.clearUpdateRanges()
        mesh.instanceColor.addUpdateRange(0, mesh.count * 3)
        mesh.instanceColor.needsUpdate = true
      }
    }
  }
}

export function world(scene) {
  scene.fog = new T.Fog(0x91e3ff, 72, 334)
  scene.background = new T.Color(0x8ce6ff)
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
      void main(){float d=normalize(v).y;
      gl_FragColor=vec4(mix(vec3(.57,.89,1.),vec3(.018,.42,.995),smoothstep(-.09,.42,d)),1.);}`,
    }),
  )
  sky.renderOrder = -2
  scene.add(sky)
  const sea = new T.Mesh(new T.PlaneGeometry(1800, 1800), water(false, true))
  sea.rotation.x = -Math.PI / 2
  sea.position.z = -290
  scene.add(sea)
  const course = new Course(water(), water(true))
  scene.add(course.main, course.inner)
  flume(scene)
  const cull = scenery(scene)
  return { course, sky, cull }
}

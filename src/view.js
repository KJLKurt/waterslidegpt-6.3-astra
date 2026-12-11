import * as T from 'three'
import { Riders } from './riders.js'
import { world } from './world.js'
import { frame, surface, offset, clamp, JOIN } from './course.js'
import { clock } from './water.js'

const tmp = new T.Object3D(),
  aim = new T.Vector3(),
  eye = new T.Vector3(),
  focus = new T.Vector3()
const right = new T.Vector3(),
  forward = new T.Vector3(),
  sun = new T.Vector3(-22, 38, 12)
function particles(scene) {
  const spray = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 3),
    new T.MeshBasicMaterial({ color: 0xe7ffff }),
    480,
  )
  const shadows = new T.InstancedMesh(
    new T.CircleGeometry(1, 20),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.21, color: 0x003e74, depthWrite: false }),
    13,
  )
  spray.frustumCulled = shadows.frustumCulled = false
  scene.add(shadows, spray)
  function draw(r, t, on) {
    const { yaw, bank, tangent } = frame(r.s)
    if (r.state !== 'Falling') {
      tmp.position.copy(r.position)
      tmp.position.y += 0.11 - r.height
      tmp.rotation.set(-Math.PI / 2 + Math.asin(tangent.y), -yaw, Math.atan(bank), 'YZX')
      tmp.scale.set(1.22, 1.21, 1)
      tmp.updateMatrix()
      shadows.setMatrixAt(shadows.count++, tmp.matrix)
    }
    if (!on || r.speed < 2 || (r.state !== 'Sliding' && !r.splash)) return
    tmp.rotation.set(0, -yaw, 0)
    const amount = r.id ? 12 : 32
    for (let j = 0; j < amount; j++) {
      const k = (j * 0.38196 + t * 2.3 + r.id * 0.1) % 1,
        d = j % 2 ? 1 : -1
      const x = (0.95 + k * (0.32 + Math.sin(j) * 0.18 + (r.splash ? 1.6 : 0))) * d
      const z = k * (r.splash ? 1.8 : 3.35) + Math.sin(j * 291) * 0.65
      const size = (1 - k * 0.83) * (0.077 + 0.06 * Math.sin(j * 135.72))
      tmp.position.copy(r.position)
      tmp.position.x += Math.cos(yaw) * x - Math.sin(yaw) * z
      tmp.position.z += Math.sin(yaw) * x + Math.cos(yaw) * z
      tmp.position.y +=
        0.145 + bank * x - tangent.y * z + Math.sin(k * Math.PI) * (r.splash ? 1.5 : j % 3 ? 0.36 : 0.09)
      tmp.scale.set(size, size, r.splash ? size : size * 3)
      tmp.updateMatrix()
      spray.setMatrixAt(spray.count++, tmp.matrix)
    }
  }
  return { spray, shadows, draw }
}

export class View {
  constructor(canvas, settings) {
    this.settings = settings
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.camera = new T.PerspectiveCamera(55, 1, 0.1, 570)
    this.scene = new T.Scene()
    this.characters = new T.Scene()
    for (const scene of [this.scene, this.characters]) {
      const light = new T.DirectionalLight(0xfff3d8, 2.22)
      light.position.copy(sun)
      scene.add(new T.HemisphereLight(0xfffeff, 0xb4ccff, 2.05), light, light.target)
      if (scene === this.scene) this.key = light
    }
    this.key.shadow.mapSize.set(1024, 1024)
    Object.assign(this.key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 95 })
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.028
    this.riders = new Riders(this.scene)
    this.fx = particles(this.scene)
    this.look = new T.Vector3()
    this.ratioLimit = 1.5
    this.resize()
    Object.assign(this, world(this.scene))
    this.apply()
  }
  apply() {
    this.renderer.shadowMap.enabled = this.key.castShadow = this.settings.shadows
    this.resize()
    if (!this.settings.post && this.target) {
      this.target.dispose()
      this.target = null
    }
  }
  resize() {
    const ratio = Math.min(devicePixelRatio, this.settings.graphics === 'low' ? 1 : this.ratioLimit)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.target?.setSize(this.renderer.domElement.width, this.renderer.domElement.height)
  }
  preview(time) {
    for (const b of this.riders.batches) if (b.parent !== this.characters) this.characters.add(b)
    this.riders.preview(time)
    const cam = this.camera
    cam.position.set(0, 2.1, 5.6)
    cam.lookAt(0, 1.31, 0)
    cam.fov = 34
    cam.aspect = 1
    cam.updateProjectionMatrix()
    const size = document.querySelector('#model').getBoundingClientRect()
    this.renderer.setViewport(size.x, innerHeight - size.bottom, size.width, size.height)
    this.renderer.render(this.characters, cam)
    this.renderer.setViewport(0, 0, innerWidth, innerHeight)
  }
  render(race, dt, reset = false) {
    const scene = this.scene,
      cam = this.camera,
      r = race.player,
      fx = this.fx
    const t = (clock.value = race.time)
    for (const b of this.riders.batches) if (b.parent !== scene) scene.add(b)
    this.riders.begin()
    fx.shadows.count = fx.spray.count = 0
    for (const npc of race.racers) {
      if (
        npc.s < r.s - 5 ||
        npc.s > r.s + 105 ||
        npc.fallTime > 1.28 ||
        (npc.id && npc.finish && t - npc.finish > 1)
      )
        continue
      if (npc.id && npc.s < r.s - 1.5 && Math.abs(npc.u - r.u) < 1.85) continue
      this.riders.pose(npc, t)
      fx.draw(npc, t, this.settings.splash)
    }
    this.riders.end()
    fx.spray.instanceMatrix.needsUpdate = fx.shadows.instanceMatrix.needsUpdate = true
    const portrait = innerHeight > innerWidth
    const lateral = r.u + (r.branch ? offset(r.s) : 0)
    const yaw = frame(r.s + 3).yaw
    forward.set(Math.sin(yaw), 0, -Math.cos(yaw))
    right.set(Math.cos(yaw), 0, Math.sin(yaw))
    const falling = r.state === 'Falling'
    const x = clamp(lateral, -5.6, r.branch ? 18 : 5.6)
    focus.copy(frame(r.s).position).addScaledVector(right, x)
    focus.y = falling ? focus.y : r.position.y - r.height * 0.63
    const dist = (portrait ? 8.75 : 8.05) + r.speed * 0.022
    eye
      .copy(focus)
      .addScaledVector(forward, -dist)
      .addScaledVector(right, -r.u * 0.22)
    eye.y += portrait ? 6.35 : 5.9
    const ahead = r.s + 11
    surface(ahead, r.u * 0.37, r.branch && ahead < JOIN, aim)
    aim.y = focus.y + (portrait ? -0.45 : -0.18) + frame(r.s).tangent.y * 7
    if (falling) aim.y -= Math.min(7, r.fallTime * 8)
    const follow = reset ? 1 : 1 - Math.exp(-dt * 14)
    cam.position.lerp(eye, follow)
    this.look.lerp(aim, follow)
    cam.up.set(0, 1, 0)
    cam.lookAt(this.look)
    cam.rotateZ(frame(r.s).bank * 0.26 - r.lean * 0.016)
    cam.aspect = innerWidth / innerHeight
    const fov = portrait ? 66 : 54
    cam.fov = T.MathUtils.lerp(
      cam.fov,
      fov + Math.min(6, r.speed * 0.16) + (r.boost ? 4 : 0),
      reset ? 1 : 1 - Math.exp(-dt * 6),
    )
    cam.updateProjectionMatrix()
    this.cull(cam)
    this.course.renderRange(r.s)
    this.sky.position.copy(cam.position)
    this.key.target.position.copy(focus).addScaledVector(forward, 7)
    this.key.position.copy(this.key.target.position).add(sun)
    if (this.settings.post) this.post()
    else this.renderer.render(scene, cam)
    this.stats = {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      ratio: this.renderer.getPixelRatio(),
    }
  }
  post() {
    const gl = this.renderer
    this.target ??= new T.WebGLRenderTarget(gl.domElement.width, gl.domElement.height, { samples: 2 })
    if (!this.pass) {
      this.pass = new T.Scene()
      this.ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
      this.filter = new T.ShaderMaterial({
        uniforms: { img: { value: null } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position,1.);}',
        fragmentShader: `varying vec2 v;uniform sampler2D img;
          void main() {
            vec3 c=texture2D(img,v).rgb;
            float r=dot(v-.5,v-.5);
            c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.12)*(1.09-.65*r);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`,
      })
      this.pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.filter))
    }
    this.filter.uniforms.img.value = this.target.texture
    gl.setRenderTarget(this.target)
    gl.render(this.scene, this.camera)
    gl.setRenderTarget(null)
    gl.render(this.pass, this.ortho)
  }
}

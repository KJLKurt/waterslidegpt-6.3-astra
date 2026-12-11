const melody = [
  76, 0, 79, 81, 0, 79, 76, 72, 74, 0, 72, 0, 67, 69, 0, 72, 76, 0, 79, 81, 0, 84, 83, 79, 76, 0, 74, 0, 72,
  0, 0, 0,
]
const tones = {
  tick: [520],
  go: [660, 990],
  jump: [520, 780],
  ramp: [430, 640, 860],
  boost: [780, 980, 1240],
  shortcut: [720, 990, 1200, 1500],
  fall: [390, 310, 170],
  respawn: [600, 700],
  finish: [523, 659, 784, 1047],
  click: [660],
}
export class Audio {
  constructor(settings) {
    this.options = settings
  }
  start() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const samples = buf.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      src.buffer = buf
      src.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = 1300
      filter.Q.value = 0.45
      this.hiss = ctx.createGain()
      this.hiss.gain.value = 0
      src.connect(filter).connect(this.hiss).connect(ctx.destination)
      src.start()
      this.next = 0
      this.note = 0
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  play(freq, delay, volume, duration, type = 'sine') {
    const ctx = this.ctx,
      t = ctx.currentTime + delay
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + duration + 0.01)
  }
  effect(key) {
    if (!this.ctx || this.options.muted || !this.options.effects) return
    tones[key]?.forEach((freq, i) => this.play(freq, 0.078 * i, 0.123, 0.27, 'triangle'))
    if (key === 'land') this.hiss.gain.setTargetAtTime(0.2, this.ctx.currentTime, 0.007)
  }
  update(active, speed) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    active = active && !this.options.muted
    this.hiss.gain.setTargetAtTime(active && this.options.effects ? speed * 0.00165 : 0, now, 0.052)
    if (!active || !this.options.music || now < this.next) return
    this.next = Math.max(now, this.next) + 0.223
    const index = this.note++ % melody.length
    if (melody[index]) this.play(440 * 2 ** ((melody[index] - 69) / 12), 0, 0.048, 0.41, 'triangle')
    if (index % 2 === 0) this.play([130.81, 110, 87.31, 98][Math.floor(index / 8)], 0, 0.08, 0.43)
  }
}

const MASTER = 0.75
type Wave = OscillatorType

/** Everything is synthesised: the belt, the arms, cardboard, engines and a horn. Never changes the game. */
export class Sound {
  private ctx: AudioContext
  private master: GainNode
  private noise: AudioBuffer
  private wait: Record<string, number> = {}
  private hum: GainNode
  private motor: OscillatorNode
  private slats: OscillatorNode

  /** Construct inside a tap or key press, which iOS needs before it will play sound. */
  constructor(muted: boolean) {
    const ctx = this.ctx = new AudioContext()
    this.master = ctx.createGain(); this.master.gain.value = muted ? 0 : MASTER; this.master.connect(ctx.destination)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    // The belt: a low motor, with the slats ticking past.
    this.hum = ctx.createGain(); this.hum.gain.value = 0
    const low = ctx.createBiquadFilter(), tick = ctx.createGain(); low.type = 'lowpass'; low.frequency.value = 210; tick.gain.value = 0.35
    this.motor = ctx.createOscillator(); this.motor.type = 'sawtooth'; this.motor.frequency.value = 52
    this.slats = ctx.createOscillator(); this.slats.type = 'square'; this.slats.frequency.value = 5
    const beat = ctx.createGain(); beat.gain.value = 0.65; this.slats.connect(tick).connect(beat.gain)
    this.motor.connect(low).connect(beat).connect(this.hum).connect(this.master); this.motor.start(); this.slats.start()
    void ctx.resume()
  }
  /** The belt's hum rises with its speed (m/s). 0 is off. */
  belt(speed: number) {
    const t = this.ctx.currentTime
    this.hum.gain.setTargetAtTime(speed ? 0.09 : 0, t, 0.15); this.motor.frequency.setTargetAtTime(34 + speed * 7, t, 0.3); this.slats.frequency.setTargetAtTime(Math.max(1, speed / 0.6), t, 0.3)
  }
  setMuted(muted: boolean) { this.master.gain.setTargetAtTime(muted ? 0 : MASTER, this.ctx.currentTime, 0.03) }
  wake() { void this.ctx.resume() }
  private tone(type: Wave, from: number, to: number, length: number, level: number, delay = 0) {
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.008); g.gain.setValueAtTime(level, t + Math.max(0.01, length * 0.35)); g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    o.connect(g).connect(this.master); o.start(t); o.stop(t + length + 0.02)
  }
  private crunch(frequency: number, length: number, level: number, delay = 0, type: BiquadFilterType = 'lowpass') {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain()
    s.buffer = this.noise; f.type = type; f.frequency.value = frequency
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + length)
  }
  /** A diesel pulling away. The heavier it is, the lower and the longer. */
  private engine(weight: number) {
    const t = this.ctx.currentTime, length = 1.5 + weight * 0.5, g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), low = 46 - weight * 12
    f.type = 'lowpass'; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(900, t + length)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2 + weight * 0.08, t + 0.12); g.gain.setValueAtTime(0.2, t + length * 0.5); g.gain.exponentialRampToValueAtTime(0.0005, t + length)
    f.connect(g).connect(this.master)
    for (const [k, level] of [[1, 0.5], [2.01, 0.3], [0.5, 0.5]]) {
      const o = this.ctx.createOscillator(), v = this.ctx.createGain()
      o.type = 'sawtooth'; v.gain.value = level
      o.frequency.setValueAtTime(low * k, t); o.frequency.linearRampToValueAtTime(low * 1.9 * k, t + length * 0.45); o.frequency.setValueAtTime(low * 1.35 * k, t + length * 0.47); o.frequency.linearRampToValueAtTime(low * 2.3 * k, t + length)
      o.connect(v).connect(f); o.start(t); o.stop(t + length + 0.02)
    }
  }
  play(name: 'arm' | 'shut' | 'locked' | 'turn' | 'load' | 'chute' | 'miss' | 'wrong' | 'full' | 'leave' | 'arrive' | 'relit' | 'hour' | 'sunrise' | 'over' | 'tap' | 'star', power = 1) {
    const t = this.ctx.currentTime
    if (t < (this.wait[name] ?? 0)) return
    this.wait[name] = t + 0.03
    const scale = [0, 2, 4, 7, 9, 12, 14, 16], note = 392 * 2 ** (scale[Math.min(7, power)] / 12)
    switch (name) {
      case 'arm': case 'shut': { const f = [294, 370, 440][power]; this.tone('triangle', name === 'arm' ? f : f * 1.5, name === 'arm' ? f * 1.5 : f, 0.09, 0.13); this.crunch(1500, 0.05, 0.1); break } // each arm has its own note
      case 'locked': this.tone('square', 150, 130, 0.09, 0.05); break
      case 'turn': this.crunch(900, 0.07, 0.12); break
      case 'load': this.crunch(520, 0.12, 0.26); this.tone('sine', 140, 60, 0.13, 0.26); this.tone('triangle', note, note, 0.13, 0.1, 0.03); break // a run of right parcels climbs a scale
      case 'chute': this.crunch(340, 0.16, 0.16, 0.1); this.tone('triangle', note / 2, note / 2, 0.1, 0.07); break
      case 'miss': this.tone('triangle', 330, 262, 0.18, 0.09); break
      case 'wrong': this.tone('sawtooth', 160, 110, 0.4, 0.13); this.tone('square', 113, 80, 0.4, 0.05); this.crunch(700, 0.22, 0.3, 0.05); break
      case 'full': for (const d of [0, 0.2]) for (const f of [392, 494, 587]) this.tone('square', f, f, d ? 0.36 : 0.13, 0.034, d); [784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.14, 0.1, 0.12 + i * 0.07)); break
      case 'leave': this.engine(power); break
      case 'arrive': for (let i = 0; i < 3; i++) this.tone('square', 1080, 1080, 0.18, 0.014, i * 0.5); break // reversing
      case 'relit': [659, 988].forEach((f, i) => this.tone('triangle', f, f, 0.2, 0.13, i * 0.1)); break
      case 'hour': for (const [i, f] of [523, 392].entries()) { this.tone('sine', f, f, 0.9, 0.1, i * 0.35); this.tone('sine', f * 2.01, f * 2, 0.5, 0.03, i * 0.35) } break
      case 'sunrise': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, i === 5 ? 0.6 : 0.17, 0.17, i * 0.12)); break
      case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f * 0.98, i === 3 ? 0.7 : 0.2, 0.17, i * 0.2)); break
      case 'star': this.tone('triangle', 784 * 2 ** (power / 5), 1175 * 2 ** (power / 5), 0.3, 0.18); break
      case 'tap': this.tone('triangle', 520, 640, 0.07, 0.09); break
    }
  }
  dispose() { this.motor.stop(); this.slats.stop(); void this.ctx.close() }
}

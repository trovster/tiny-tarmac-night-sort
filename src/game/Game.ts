import { PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import { Haptics } from '../Haptics'
import { takesWords } from '../ui/icons'
import { UI } from '../ui/UI'
import { Bot } from './Bot'
import { BAYS, Depot, PLACES } from './Depot'
import { ARMS, LEVELS, Night, NIGHT, starsFor } from './Night'
import type { NightEvent } from './Night'
import { Sound } from './Sound'
import { loadMuted, loadTaught, saveBest, saveMuted, saveTaught, seedFor, today } from './Storage'
import type { Mode } from './Storage'

const STEP = 1 / 60, FOV = 26
const KEYS: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }
/** What is new each hour. */
const NEWS: Record<number, string> = { 1: '23:00. A third truck', 3: '01:00. Fog', 4: '02:00. Some trucks take two shapes', 5: '03:00. Express parcels: £50 each', 6: '04:00. Is that light flickering?', 7: '05:00. The rush' }
type Screen = 'title' | 'playing' | 'paused' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly ui: UI
  night!: Night
  mode: Screen = 'title'
  private kind: Mode = 'night'
  /** Started part way through, with ?hour=, so it doesn't count. */
  private late = false
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 1, 400)
  private depot: Depot
  private haptics: Haptics
  private sound?: Sound
  private muted = loadMuted()
  private bot?: Bot
  /** The lesson for a first night: open an arm, close it, and leave the rest to the chute. */
  private lesson = loadTaught() ? 9 : 0
  private lessonEnds = 0
  private ending = 0
  private shake = 0
  private accumulator = 0
  private last = 0
  private time = 0
  private still = new Vector3()
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.depot = new Depot(this.scene, this.renderer)
    this.ui = new UI(parent, {
      start: m => this.start(m), resume: () => this.pause(), restart: () => this.start(this.kind), overtime: () => this.overtime(), menu: () => this.title(), pause: () => this.pause(), mute: () => this.mute(),
    })
    this.ui.muted(this.muted)
    this.haptics = new Haptics(this.ui.field)
    const { signal } = this.controller
    const sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    addEventListener('keydown', e => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'KeyM') this.mute()
      else if ((e.code === 'KeyP' || e.code === 'Escape') && (this.mode === 'playing' || this.mode === 'paused')) this.pause()
      else if (this.mode !== 'playing') return
      else if (e.code in KEYS) this.press(KEYS[e.code])
      else if (e.code === 'Space') this.press(3)
      else return
      e.preventDefault()
    }, { signal })
    this.ui.field.addEventListener('pointerdown', e => { if (!e.button) this.press(this.under(e.clientX, e.clientY)) }, { signal })
    this.title()
    this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  /** Which bay is under a finger. */
  private under(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect(), ray = new Raycaster(), hit = new Vector3()
    ray.setFromCamera(new Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.camera)
    return ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -PLACES.level), hit) ? Depot.bay(hit.x, hit.z) : -1
  }
  private press(i: number) {
    if (this.mode !== 'playing' || i < 0) return
    if (i === 3) this.night.closeAll(); else this.night.toggle(i)
    this.react()
  }
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.look(); this.draw()
  }
  /**
   * Upright, the belt runs down the left and the trucks are on the right. Sideways, the same depot is seen from the belt's side, so
   * the belt runs along the bottom. Either way the depot is made to fit the room there is.
   */
  private look() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, tall = h > w, [top, right, bottom, left] = this.ui.room, { camera } = this, { low, high } = PLACES
    const from = tall ? new Vector3(0, 0.93, 0.37) : new Vector3(-0.42, 0.9, 0), side = tall ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), up = tall ? new Vector3(0, 0, -1) : new Vector3(1, 0, 0)
    const mid = low.clone().add(high).multiplyScalar(0.5), p = new Vector3()
    let far = 60
    camera.updateProjectionMatrix()
    for (let i = 0; i < 12; i++) {
      camera.position.copy(mid).addScaledVector(from, far); camera.lookAt(mid); camera.updateMatrixWorld()
      let [l, r, b, t] = [9, -9, 9, -9]
      for (const x of [low.x, high.x]) for (const z of [low.z, high.z]) { p.set(x, x > 5 ? 2.2 : 1.6, z).project(camera); l = Math.min(l, p.x); r = Math.max(r, p.x); b = Math.min(b, p.y); t = Math.max(t, p.y) }
      const L = left / w * 2 - 1, R = 1 - right / w * 2, B = bottom / h * 2 - 1, T = 1 - top / h * 2, metres = Math.tan(FOV * Math.PI / 360) * far
      mid.addScaledVector(side, ((l + r) / 2 - (L + R) / 2) * metres * camera.aspect * 0.9).addScaledVector(up, ((b + t) / 2 - (B + T) / 2) * metres * 1.05)
      far *= Math.max((r - l) / (R - L), (t - b) / (T - B))
    }
    this.still.copy(camera.position)
    const spot = (v: Vector3): [number, number] => { p.copy(v).project(camera); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h] }, metre = Math.abs(spot(new Vector3(0, 1.6, 1))[tall ? 1 : 0] - spot(new Vector3(0, 1.6, 0))[tall ? 1 : 0])
    this.ui.place([0, 1, 2].map(i => spot(PLACES.board(i, tall))), spot(PLACES.chute(tall)), Math.min(26, Math.max(this.mode === 'title' ? 7 : 12.5, metre * (tall ? 0.72 : 0.62))), !tall)
  }
  private at(i: number, x = 3): [number, number] { const p = new Vector3(x, 2, i < 3 ? BAYS[i] : 15).project(this.camera); return [(p.x + 1) / 2 * this.canvas.clientWidth, (1 - p.y) / 2 * this.canvas.clientHeight] }
  private wake() { try { this.sound ??= new Sound(this.muted); this.sound.wake() } catch { /* sound is optional */ } }
  private load(night: Night) {
    this.night = night; this.depot.reset(night)
    this.accumulator = this.ending = this.shake = 0; this.last = performance.now()
  }
  /** The bot works behind the title. */
  title() {
    this.mode = 'title'; this.sound?.belt(0); this.haptics.stop()
    this.load(new Night(Math.floor(Math.random() * 1e6), 1)); this.bot = new Bot(this.night, 0.2)
    for (let t = 0; t < 19; t += STEP) { this.bot.step(STEP); this.night.step(STEP); this.catchUp() }
    this.ui.title(); this.ui.update(this.night); this.look()
  }
  /** Draws what has already happened, without the fuss. */
  private catchUp() {
    for (const e of this.night.events.splice(0)) if (e.type === 'arrive') this.depot.arrive(e.bay, this.night.bays[e.bay].truck!); else if (e.type === 'load') this.depot.load(e.parcel); else if (e.type === 'leave') this.depot.leave(e.bay, false); else if (e.type === 'chute') this.depot.chute(e.parcel)
    this.depot.update(this.night, STEP, 0, 0)
  }
  start(mode: Mode, seed = mode === 'rota' ? seedFor(today()) : Math.floor(Math.random() * 1e9), hour = 0) {
    this.mode = 'playing'; this.kind = mode; this.late = hour > 0; this.bot = undefined
    this.wake(); this.sound?.play('tap')
    this.load(new Night(seed, hour, LEVELS[mode])); this.ui.play(); this.ui.hint(''); this.ui.update(this.night); this.look()
    if (this.lesson < 9) { this.lesson = 0; this.teach() } else if (!this.night.rules.closes) this.ui.toast('Match the colour and the shape. The arms stay open')
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(); this.sound?.belt(0); this.haptics.stop() }
    else if (this.mode === 'paused') { this.mode = 'playing'; this.ui.resume(); this.last = performance.now() }
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** The first night only. */
  private teach() {
    const touch = document.body.classList.contains('touch'), n = this.night, i = n.bays.findIndex(b => b.state === 'here' || b.state === 'in'), t = n.bays[i]?.truck
    if (this.lesson === 0) this.ui.hint(t ? `${takesWords(t.takes)} go to ${t.district}. ${touch ? 'Tap that truck' : `Press ${i + 1}`} to open its arm` : 'Here come the parcels, and the trucks')
    else if (this.lesson === 1) this.ui.hint(n.rules.closes ? 'One parcel turns off, and then the arm closes by itself' : `The arm stays open. ${touch ? 'Tap' : 'Press'} again to close it before a parcel that doesn’t belong`)
    else if (this.lesson === 2) this.ui.hint(`${n.rules.closes ? `${touch ? 'Tap' : 'Press'} again for the next one. ` : ''}Whatever matches no truck goes down the chute by itself`)
    else this.ui.hint('')
  }
  private learn(e: NightEvent) {
    if (this.lesson > 2) return
    if (this.lesson === 0 && e.type === 'arrive') this.teach()
    if (e.type !== 'arm') return
    if (this.lesson === 0 && this.night.bays[e.bay].open) { this.lesson = 1; this.teach() }
    else if (this.lesson === 1 && !this.night.bays[e.bay].open) { this.lesson = 2; this.lessonEnds = this.night.time + 7; this.teach() }
  }
  private react() { for (const e of this.night.events.splice(0)) this.show(e) }
  private show(e: NightEvent) {
    const { night: n, depot, ui, sound: s } = this, quiet = this.mode === 'title', sound = (...a: Parameters<Sound['play']>) => { if (!quiet) s?.play(...a) }
    const pop = (text: string, i: number, kind = '', x = 3) => { if (!quiet) ui.pop(text, ...this.at(i, x), kind) }
    if (!quiet) this.learn(e)
    switch (e.type) {
      case 'arm': sound(n.bays[e.bay].open ? 'arm' : 'shut', e.bay); if (!quiet) this.haptics.play([18]); break
      case 'wait': if (!quiet) this.haptics.play([10]); break
      case 'locked': sound('locked'); break
      case 'arrive': depot.arrive(e.bay, n.bays[e.bay].truck!); sound('arrive'); break
      case 'turn': sound('turn'); break
      case 'miss': if (!quiet && n.streak > 1) pop('Missed', e.parcel.s > ARMS[2] - 1 ? 2 : e.parcel.s > ARMS[1] - 1 ? 1 : 0, 'bad', -4.5); sound('miss'); break
      case 'load': depot.load(e.parcel); sound('load', (n.run - 1) % 8); pop(`+${e.pay}`, e.bay, e.parcel.express ? 'big-one' : ''); break
      case 'chute': depot.chute(e.parcel); if (e.right) { sound('chute', (n.run - 1) % 8); pop(`+${e.pay}`, 3, '', -4) } break
      case 'wrong': depot.reject(e.parcel); sound('wrong'); pop('Wrong truck!', e.bay, 'bad'); this.strike(); break
      case 'leave':
        depot.leave(e.bay, e.full); sound('leave', n.bays[e.bay].truck!.loaded.length / 12)
        if (e.full) { sound('full'); pop(`Full! +${e.pay}`, e.bay, 'big-one', 7) } else if (e.light) { pop('Half empty!', e.bay, 'bad', 7); sound('wrong'); this.strike() } else pop('Gone', e.bay, '', 7)
        if (e.relit) { sound('relit'); if (!quiet) ui.toast('Three full trucks: a lamp is back on') }
        break
      case 'hour': sound('hour'); if (!quiet && NEWS[e.hour] && !(n.rules.plain && e.hour === 4)) ui.toast(NEWS[e.hour]); break
      case 'sunrise': if (!quiet) this.ending = 0.6; break
      case 'over': this.ending = 1.6; break
    }
  }
  private strike() { if (this.mode === 'title') return; this.shake = 1; this.haptics.play([200, 50, 120]); this.ui.flash() }
  private finish() {
    const { night: n } = this, stars = starsFor(n), { best, record } = this.late ? { best: 0, record: false } : saveBest(this.kind, n.score, stars)
    this.mode = 'results'; this.sound?.belt(0); this.sound?.play(n.phase === 'over' && !record ? 'over' : 'sunrise')
    this.ui.results(n, this.kind, stars, best, record, i => this.sound?.play('star', i))
  }
  private overtime() { if (this.night.phase === 'over') return; this.mode = 'playing'; this.ui.resume(); this.ui.toast('Overtime. It only gets faster'); this.last = performance.now() }
  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw), { night: n } = this
    this.last = now
    if (this.mode === 'paused' || this.mode === 'results' && n.phase !== 'over' || document.hidden) return
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) { this.bot?.step(STEP); n.step(STEP); this.accumulator -= STEP; this.react() }
    this.depot.update(n, dt, n.phase === 'over' ? 0 : this.accumulator * n.pace.speed, this.time)
    if (this.shake > 0.01) { this.shake *= Math.exp(-dt * 8); this.camera.position.copy(this.still).add(new Vector3((Math.random() - 0.5) * this.shake, 0, (Math.random() - 0.5) * this.shake)) }
    this.ui.update(n)
    if (this.mode === 'playing') {
      this.sound?.belt(n.phase === 'over' ? 0 : n.pace.speed)
      if (this.lesson === 2 && n.time > this.lessonEnds) { this.lesson = 9; saveTaught(); this.ui.hint('') }
      if (this.ending > 0 && (this.ending -= dt) <= 0) this.finish()
    } else if (this.mode === 'title' && (n.phase === 'over' || n.time > NIGHT)) this.title()
    this.draw(); this.adapt(raw)
  }
  private draw() { this.renderer.render(this.scene, this.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.resize() }
  }
  /** For artwork and screenshots: lets a bot work for this many seconds. */
  skip(seconds: number, ...skill: number[]) { const bot = new Bot(this.night, ...skill); for (let t = 0; t < seconds; t += STEP) { bot.step(STEP); this.night.step(STEP); this.catchUp() } }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.sound?.dispose(); this.renderer.dispose(); this.ui.root.remove() }
}

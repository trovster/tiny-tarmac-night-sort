import { BackSide, BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFShadowMap, PlaneGeometry, SpotLight, Vector3 } from 'three'
import type { BufferGeometry, Object3D, Scene, WebGLRenderer } from 'three'
import { CREAM, DARK, FLOOR, STEEL, truck, YELLOW } from '../models'
import { Batch, flat, seeded, shade } from '../Shapes'
import type { Kind } from './Deal'
import { ARMS, BRANCH, HOUR } from './Night'
import type { Night, Parcel, Truck } from './Night'
import { Puffs } from './Puffs'

/** Blue, amber, green and pink. */
export const COLOURS = [0x2f8fe0, 0xf0a51f, 0x3fae5a, 0xe0508f]
const DOCK = 0.9, BELT = DOCK + 0.75, EDGE = 5, TRUNK = -4.5, START = -19, SIZE = 1.5, LOADED = 1.28 / SIZE, PIT = 15.8
/** How far past the middle of its branch an arm's post is, so that the open arm ends on the branch's right-hand side. */
const POST = 2.77
/** Where along the depot a parcel this far along the main belt is. */
const at = (s: number) => START + s
export const BAYS = ARMS.map(at)
const hash = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1

/** One of the four shapes, flat, `r` across from its middle. */
function mark(b: Batch, shape: number, r: number, y: number, colour = 0xffffff) {
  if (shape === 0) return b.disc(colour, r, 0, 0, y, 24)
  if (shape === 1) return b.quad(colour, r * 1.7, r * 1.7, 0, 0, y)
  const n = shape === 3 ? 10 : 3
  return b.poly(colour, Array.from({ length: n }, (_, i): [number, number] => { const a = i / n * Math.PI * 2, q = n === 10 && i % 2 ? r * 0.5 : r * 1.12; return [Math.cos(a) * q, Math.sin(a) * q] }), { y, x: n === 3 ? -r * 0.2 : 0 })
}
/** A box in one of four colours, each with its own pattern of tape: plain, striped, dotted and checked. The shape is on top. */
function box({ colour, shape }: Kind) {
  const b = new Batch(), c = COLOURS[colour], s = SIZE, h = s * 0.72, dark = shade(c, 0.6), top = h + 0.012
  b.box(c, s, h, s)
  if (colour === 0) b.box(dark, s + 0.03, 0.1, s + 0.03, { y: h * 0.45 })
  if (colour === 1) for (const i of [-2, -1, 0, 1, 2]) b.quad(dark, 0.13, s, i * 0.3, 0, top).box(dark, 0.13, h, s + 0.03, { x: i * 0.3 })
  if (colour === 2) for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) { b.disc(dark, 0.13, x * 0.52, z * 0.52, top, 8); if (z === 0) b.box(dark, 0.2, 0.2, s + 0.03, { x: x * 0.5, y: h * 0.4 }).box(dark, s + 0.03, 0.2, 0.2, { z: x * 0.5, y: h * 0.4 }) }
  if (colour === 3) for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) if ((x + z) % 2) { b.quad(dark, s / 4, s / 4, (x - 1.5) * s / 4, (z - 1.5) * s / 4, top); if (z === 0) b.box(dark, s / 4, h / 2, s + 0.03, { x: (x - 1.5) * s / 4 }).box(dark, s + 0.03, h / 2, s / 4, { z: (x - 1.5) * s / 4 }) }
  // Pointing at the trucks, which is how it is seen from the belt's end and from the side.
  mark(b, shape, 0.56, h + 0.02, shade(c, 0.35).getHex()); mark(b, shape, 0.46, h + 0.03)
  return b.geometry()
}

interface Flight { mesh: Object3D; from: Vector3; to: Vector3; age: number; length: number; height: number; spin: number; end: number; bay?: number; done?: () => void }
interface Lorry { root: Group; load: Group; truck: Truck; leaving: number; sink: number }
interface Hour { sky: number; earth: number; fill: number; moon: number; power: number; back: number }
/** The light, hour by hour: the last is sunrise. */
const LIGHT: Hour[] = [
  { sky: 0x8090cc, earth: 0x3a3664, fill: 1.55, moon: 0x9db2f2, power: 1.35, back: 0x1b1f3c }, { sky: 0x7284c6, earth: 0x34305c, fill: 1.5, moon: 0x8fa8ee, power: 1.3, back: 0x181c3a }, { sky: 0x6a7ac0, earth: 0x302c58, fill: 1.45, moon: 0x86a0ea, power: 1.25, back: 0x15183a },
  { sky: 0x66749e, earth: 0x34344e, fill: 1.5, moon: 0x8a9cc8, power: 1, back: 0x1c2036 }, { sky: 0x6e78bc, earth: 0x35305c, fill: 1.5, moon: 0x8f9ee4, power: 1.25, back: 0x1b1c40 }, { sky: 0x7f80bc, earth: 0x40345c, fill: 1.55, moon: 0xa3a4e2, power: 1.35, back: 0x26224a },
  { sky: 0x9a8cb8, earth: 0x4c3a5c, fill: 1.6, moon: 0xc4a8d6, power: 1.6, back: 0x3a2c56 }, { sky: 0xc09ab4, earth: 0x64465c, fill: 1.65, moon: 0xf0b2b0, power: 2, back: 0x6a4666 }, { sky: 0xf0c0c0, earth: 0x866070, fill: 1.7, moon: 0xffd0a4, power: 2.8, back: 0xb8788a },
]
const tint = new Color(), v = new Vector3()

/** Everything that is drawn. It follows the night, and never changes it. */
export class Depot {
  readonly puffs = new Puffs()
  private scene: Scene
  private material = flat()
  /** Parcels glow a little, so that they read anywhere on the belt and at any hour. */
  private parcel = flat()
  private glow = new MeshBasicMaterial({ vertexColors: true })
  private boxes: BufferGeometry[] = []
  private live = new Map<number, Mesh>()
  private lorries: (Lorry | undefined)[] = [undefined, undefined, undefined]
  private away: Lorry[] = []
  private flights: Flight[] = []
  private arms: { pivot: Group; bulb: MeshBasicMaterial; bar: MeshLambertMaterial }[] = []
  private trims: { side: MeshLambertMaterial; arrows: MeshBasicMaterial; group: Mesh }[] = []
  private trunk: Mesh
  private lamps: SpotLight[] = []
  private moon = new DirectionalLight()
  private sky = new HemisphereLight()
  private fog: Mesh<PlaneGeometry, MeshBasicMaterial>
  private halo: Mesh
  private rolled = 0
  private hour = { ...LIGHT[0] }
  private from = new Color()

  constructor(scene: Scene, renderer: WebGLRenderer) {
    this.scene = scene
    this.parcel.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.42;') }
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
    const { moon } = this, c = moon.shadow.camera
    moon.position.set(-0.5, 1.1, -0.35).normalize().multiplyScalar(70); moon.castShadow = true; moon.shadow.mapSize.setScalar(2048); moon.shadow.normalBias = 0.05; moon.shadow.bias = -0.0004
    c.left = c.bottom = -28; c.right = c.top = 28; c.near = 1; c.far = 150
    scene.background = new Color(LIGHT[0].back); scene.add(moon, this.sky)
    const b = new Batch(), rand = seeded(23)
    // The yard, then the dock that the belts stand on.
    b.quad(0x3c3f52, 260, 260, 0, 0, -0.03)
    for (let x = -10; x < 60; x += 5) for (let z = -60; z < 60; z += 5) b.quad(shade(0x565a72, 0.93 + rand() * 0.12), 4.95, 4.95, x, z)
    b.box(0x77798c, 65, DOCK, 130, { x: EDGE - 32.5 })
    for (let x = -46; x < EDGE; x += 3) for (let z = -60; z < 60; z += 3) b.quad(shade(0x7d8094, 0.93 + rand() * 0.1), 2.95, 2.95, x + 0.5, z, DOCK + 0.01)
    for (let z = -60; z < 60; z++) b.box(z % 2 ? DARK : YELLOW, 0.5, 0.1, 1, { x: EDGE - 0.25, y: DOCK, z })
    // The main belt.
    const l = 13.2 + 40, mid = 13.2 - l / 2
    b.box(0x34353f, 1.9, 0.2, l, { x: TRUNK, y: BELT - 0.2, z: mid })
    for (const s of [-1, 1]) {
      b.box(STEEL, 0.16, 0.34, l, { x: TRUNK + s * 1.02, y: BELT - 0.2, z: mid }).box(0xd8d2c4, 0.18, 0.05, l, { x: TRUNK + s * 1.02, y: BELT + 0.14, z: mid })
      for (let z = -39; z < 13; z += 2.4) b.box(0x5d616b, 0.16, BELT - DOCK, 0.16, { x: TRUNK + s * 0.95, y: DOCK, z })
    }
    const arrows = (length: number) => { const g = new Batch(); for (let z = -length / 2; z < length / 2; z += 2.2) for (const s of [-1, 1]) g.box(0xffffff, 0.17, 0.02, 0.7, { x: s * 0.22, y: BELT + 0.02, z, ry: -s * 0.75 }); return g.geometry() }
    this.trunk = new Mesh(arrows(l - 2.4), new MeshBasicMaterial({ color: 0x7d7a8c })); this.trunk.position.set(TRUNK, 0, mid - 1); scene.add(this.trunk)
    BAYS.forEach(z => {
      const from = TRUNK + 1.1, to = EDGE + 0.6, long = to - from, x = (from + to) / 2, sides = new Batch()
      b.box(0x34353f, long, 0.2, 1.9, { x, y: BELT - 0.2, z })
      for (const s of [-1, 1]) { b.box(STEEL, long, 0.34, 0.16, { x, y: BELT - 0.2, z: z + s * 1.02 }); sides.box(0xffffff, long, 0.07, 0.2, { x, y: BELT + 0.14, z: z + s * 1.02 }); for (let u = from + 0.3; u < EDGE; u += 2.4) b.box(0x5d616b, 0.16, BELT - DOCK, 0.16, { x: u, y: DOCK, z: z + s * 0.95 }) }
      const side = new MeshLambertMaterial({ color: STEEL }), lit = new MeshBasicMaterial({ color: STEEL }), group = new Mesh(arrows(long - 2.4), lit)
      group.rotation.y = Math.PI / 2; group.position.set(x - 0.6, 0, z)
      scene.add(sides.mesh(side), group); this.trims.push({ side, arrows: lit, group })
      for (const s of [-1, 1]) b.quad(shade(YELLOW, 0.8), 11, 0.2, EDGE + 5.8, z + s * 2.5, 0.02)
      // The arm that turns parcels off. It swings from a post beside the belt.
      const pivot = new Group(), bar = new MeshLambertMaterial(), bulb = new MeshBasicMaterial({ color: 0xffffff }), arm = new Mesh(new BoxGeometry(0.24, 0.55, 2.75), bar), lamp = new Mesh(new Batch().blob(0xffffff, 0.34).geometry(), bulb)
      arm.position.set(0, BELT + 0.4, -1.3); arm.castShadow = true; lamp.position.y = BELT + 1.05
      pivot.position.set(TRUNK - 1.02, 0, z + POST); pivot.add(arm, lamp); scene.add(pivot)
      b.cylinder(0x5d616b, 0.3, 0.85, { x: TRUNK - 1.02, y: BELT - 0.1, z: z + POST })
      this.arms.push({ pivot, bulb, bar })
      const spot = new SpotLight(0xffd9a0, 4.6, 0, 0.5, 0.75, 0); spot.position.set(EDGE - 1, 17, z + 1); spot.target.position.set(EDGE + 1, 0, z); scene.add(spot, spot.target); this.lamps.push(spot)
    })
    // The chute, for whatever fits nowhere.
    b.box(0x23243a, 4.6, 0.12, 4.6, { x: TRUNK, y: DOCK, z: PIT })
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) b.box(0xb9a6e8, 0.1, 1.5, 0.1, { x: TRUNK - 2.3 + i * 0.575, y: DOCK, z: PIT + 2.3 }).box(0xb9a6e8, 0.1, 1.5, 0.1, { x: TRUNK + s * 2.3, y: DOCK, z: PIT - 2.3 + i * 0.575 })
    for (const [x, z] of [[17, -3.7], [17.6, 3.7], [16.4, 11]]) b.box(DARK, 0.8, 0.08, 0.8, { x, z }).cone(0xe5772e, 0.32, 0.95, { x, z, y: 0.08 }, 10).cylinder(CREAM, 0.23, 0.18, { x, z, y: 0.4 }, 10, 0.18)
    scene.add(b.mesh(this.material))
    for (let colour = 0; colour < 4; colour++) for (let shape = 0; shape < 4; shape++) this.boxes.push(box({ colour, shape }))
    for (let i = 0; i < 12; i++) { // waiting on pallets, out of the way
      const x = -11.5 - i % 3 * 3.4, z = -14 + Math.floor(i / 3) * 8 + i % 3 * 2, m = this.box({ colour: i * 7 % 4, shape: i * 3 % 4 }), pallet = new Batch().box(0x8a6b4c, 2, 0.2, 2, { x, z, y: DOCK }).mesh(this.material)
      m.position.set(x, DOCK + 0.2, z); m.rotation.y = rand() * 1.2; m.scale.setScalar(1.15); scene.add(m, pallet)
    }
    // Fog over the start of the belt.
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!; canvas.width = 32; canvas.height = 128
    const across = ctx.createLinearGradient(0, 0, 0, 128); across.addColorStop(0, '#fff'); across.addColorStop(0.72, '#fff'); across.addColorStop(1, '#fff0')
    ctx.fillStyle = across; ctx.fillRect(0, 0, 32, 128)
    this.fog = new Mesh(new PlaneGeometry(60, 22).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(canvas), color: 0x5a6488, transparent: true, opacity: 0, depthWrite: false }))
    this.fog.position.set(-12, 5, -19); scene.add(this.fog)
    this.halo = new Mesh(new BoxGeometry(SIZE + 0.4, SIZE * 0.72 + 0.4, SIZE + 0.4), new MeshBasicMaterial({ color: 0xffffff, side: BackSide })); this.halo.visible = false
    scene.add(this.halo, this.puffs.mesh)
  }
  private box(k: Kind, cast = true) { const m = new Mesh(this.boxes[k.colour * 4 + k.shape], this.parcel); m.castShadow = cast; m.receiveShadow = true; return m }

  reset(night: Night) {
    for (const l of [...this.away, ...this.lorries]) l?.root.removeFromParent()
    for (const m of this.live.values()) m.removeFromParent()
    for (const f of this.flights) f.mesh.removeFromParent()
    this.live.clear(); this.away = []; this.lorries = [undefined, undefined, undefined]; this.flights = []; this.lighten(night, 1)
  }
  /** A truck backs in. */
  arrive(i: number, t: Truck) {
    const root = truck({ colour: COLOURS[t.takes.colour], material: this.material }), load = new Group()
    root.rotation.y = Math.PI / 2; root.position.set(60, 0, BAYS[i]); load.rotation.y = -Math.PI / 2; root.children[1].add(load); this.scene.add(root)
    if (t.takes.shapes) t.takes.shapes.forEach((s, k) => { // what it takes, on the bonnet
      const g = new Batch(); mark(g, s, 0.52, 0, 0x26272d); mark(g, s, 0.42, 0.01)
      const m = g.mesh(this.glow, false); m.rotation.y = -Math.PI / 2; m.position.set((k - (t.takes.shapes!.length - 1) / 2) * 1.15, 3.27, 2.42); root.children[1].add(m)
    })
    this.lorries[i] = { root, load, truck: t, leaving: -1, sink: 0 }
    for (const k of t.loaded) this.stow(i, k)
  }
  /** Where the nth parcel goes on the back of the truck. */
  private slot(n: number) { const row = Math.floor(n % 6 / 2); return v.set(0.72 - row * 1.55 + (hash(n) - 0.5) * 0.1, FLOOR + (n < 6 ? 0 : SIZE * 0.72 * LOADED), (n % 2 ? 0.67 : -0.67) + (hash(n + 9) - 0.5) * 0.06).clone() }
  private stow(i: number, k: Kind) {
    const l = this.lorries[i]!, m = this.box(k), n = l.load.children.length
    m.position.copy(this.slot(n)); m.scale.setScalar(LOADED); m.rotation.y = (hash(n + 3) - 0.5) * 0.14; l.load.add(m); l.sink -= 0.12
  }
  load(p: Parcel) {
    const i = p.branch, l = this.lorries[i]!, m = this.live.get(p.id) ?? this.box(p.kind)
    this.live.delete(p.id); if (!m.parent) this.scene.add(m)
    const to = this.slot(l.load.children.length + this.flights.filter(f => f.bay === i).length)
    to.x += EDGE + 4.5; to.z += BAYS[i]
    this.flights.push({ mesh: m, from: m.position.clone(), to, age: 0, length: 0.32, height: 1.3, spin: 0, end: LOADED, bay: i, done: () => { if (this.lorries[i] === l) this.stow(i, p.kind) } })
  }
  /** Thrown back out, over the side. */
  reject(p: Parcel) {
    const m = this.live.get(p.id)
    if (!m) return
    this.live.delete(p.id)
    this.flights.push({ mesh: m, from: m.position.clone(), to: new Vector3(EDGE + 3 + Math.random() * 3, 0, BAYS[p.branch] + 3.4), age: 0, length: 0.85, height: 6, spin: 9, end: 0.9 })
    this.puffs.burst(EDGE, BELT + 1, BAYS[p.branch], [0xff5a48, CREAM, COLOURS[p.kind.colour]], 16, 0.24, 7)
  }
  chute(p: Parcel) {
    const m = this.live.get(p.id)
    if (!m) return
    this.live.delete(p.id)
    this.flights.push({ mesh: m, from: m.position.clone(), to: new Vector3(TRUNK + (hash(p.id) - 0.5) * 2, DOCK - 0.4, PIT + (hash(p.id + 5) - 0.5) * 2), age: 0, length: 0.5, height: 0.9, spin: 2.5, end: 0.35 })
  }
  leave(i: number, full: boolean) {
    const l = this.lorries[i]
    if (!l) return
    l.leaving = 0; this.away.push(l); this.lorries[i] = undefined
    if (full) this.puffs.burst(EDGE + 3, FLOOR + 2, BAYS[i], [...COLOURS, YELLOW], 36, 0.24, 9)
  }
  private lighten(night: Night, k: number) {
    const h = Math.min(8, night.time / HOUR), i = Math.floor(h), t = Math.max(0, (h - i - 0.75) * 4), a = LIGHT[i], b = LIGHT[Math.min(8, i + 1)], { hour } = this
    for (const c of ['sky', 'earth', 'moon', 'back'] as const) hour[c] = this.from.set(hour[c]).lerp(tint.set(a[c]).lerp(new Color(b[c]), t), k).getHex()
    for (const c of ['fill', 'power'] as const) hour[c] += (a[c] + (b[c] - a[c]) * t - hour[c]) * k
    this.sky.color.set(hour.sky); this.sky.groundColor.set(hour.earth); this.sky.intensity = hour.fill; this.moon.color.set(hour.moon); this.moon.intensity = hour.power; (this.scene.background as Color).set(hour.back)
    for (const l of this.lamps) l.intensity = night.dark ? 0.2 : 4.6 * (h < 7 ? 1 : Math.max(0.25, 8 - h))
    const mist = night.hour % 8 === 3 ? 0.93 : 0
    this.fog.material.opacity += (mist - this.fog.material.opacity) * Math.min(1, k * 1.5); this.fog.visible = this.fog.material.opacity > 0.01
  }

  /** `ahead` is how far the belt has run since the last step (m). */
  update(night: Night, dt: number, ahead: number, time: number) {
    this.lighten(night, 1 - Math.exp(-dt * 2))
    if (night.phase !== 'over') this.rolled = (this.rolled + night.pace.speed * dt) % 2.2
    this.trunk.position.z = 13.2 - (13.2 + 40) / 2 - 1 + this.rolled
    this.halo.visible = false
    for (const p of night.parcels) {
      let m = this.live.get(p.id)
      if (!m) { this.live.set(p.id, m = this.box(p.kind)); m.rotation.y = (hash(p.id) - 0.5) * 0.24; this.scene.add(m) }
      if (p.branch < 0) m.position.set(TRUNK, BELT, at(p.s + ahead)); else { const b = Math.min(BRANCH, p.b + ahead); m.position.set(TRUNK + b, BELT, BAYS[p.branch]); m.rotation.y = (hash(p.id) - 0.5) * 0.24 + Math.max(0, 1 - Math.abs(b - 0.8)) * 0.5 }
      if (p.express) { this.halo.visible = Math.sin(time * 14) > -0.3; this.halo.position.copy(m.position); this.halo.position.y += SIZE * 0.36; this.halo.rotation.copy(m.rotation) }
    }
    night.bays.forEach((b, i) => {
      const { pivot, bulb, bar } = this.arms[i], waiting = b.wanted !== b.open, trim = this.trims[i], to = b.open ? -0.86 : 0
      pivot.rotation.y += (to - pivot.rotation.y) * (1 - Math.exp(-dt * 24))
      const colour = b.truck && !night.dark ? COLOURS[b.truck.takes.colour] : 0x6c6f80
      trim.side.color.lerp(tint.set(colour), 1 - Math.exp(-dt * 8)); bulb.color.copy(waiting && Math.sin(time * 26) > 0 ? tint.set(0xffffff) : trim.side.color); bar.color.copy(trim.side.color); bar.emissive.copy(bar.color).multiplyScalar(0.55) // it's out of the lamplight
      trim.arrows.color.copy(trim.side.color).multiplyScalar(b.open ? 1 : 0.45); trim.group.position.x = (TRUNK + 1.1 + EDGE + 0.6) / 2 - 0.6 + this.rolled
      const l = this.lorries[i]
      if (l) {
        const t = b.state === 'in' ? 1 - Math.max(0, b.clock) / 2 : 1
        l.root.position.x = EDGE + 4.5 + 34 * (1 - t) ** 2.4; l.sink *= Math.exp(-dt * 9); l.root.children[1].position.y = l.sink - l.load.children.length * 0.012 + (b.state === 'due' ? Math.sin(time * 40) * 0.02 : 0)
      }
    })
    for (const l of this.away) { l.leaving += dt; l.root.position.x = EDGE + 4.5 + 16 * Math.max(0, l.leaving - 0.35) ** 2; if (Math.random() < dt * 20 && l.leaving > 0.2) this.puffs.add(l.root.position.x - 4 - Math.random(), 0.3 + Math.random() * 0.5, l.root.position.z + (Math.random() - 0.5) * 2, 0x8d8a98, 0.25 + Math.random() * 0.45, 0.8, -1, 1) }
    this.away = this.away.filter(l => l.leaving < 2.6 || (l.root.removeFromParent(), false))
    const landed: Flight[] = []
    this.flights = this.flights.filter(f => {
      f.age += dt
      const t = Math.min(1, f.age / f.length)
      f.mesh.position.lerpVectors(f.from, f.to, t); f.mesh.position.y += Math.sin(Math.PI * t) * f.height
      if (f.spin) f.mesh.rotation.set(f.spin * t, f.spin * t * 0.6, 0)
      f.mesh.scale.setScalar(1 + (f.end - 1) * t)
      if (t < 1) return true
      f.mesh.removeFromParent(); landed.push(f); return false
    })
    for (const f of landed) { f.done?.(); if (f.spin > 5) this.puffs.burst(f.to.x, 0.3, f.to.z, [CREAM, 0x8d8a98], 8, 0.25, 4) }
    this.puffs.update(dt)
  }
  /** Which bay is at this point on the dock: 0 to 2, 3 for the chute, or -1. */
  static bay(x: number, z: number) {
    if (x < TRUNK - 3.4) return -1
    if (z > BAYS[2] + 3.45) return 3
    return BAYS.findIndex(b => Math.abs(z - b) <= 3.45)
  }
}
/** What has to be in the picture, and where the boards go: beside each branch, or over each cab when the depot is seen from the side. */
export const PLACES = { low: new Vector3(-6.4, 0, START - 0.6), high: new Vector3(EDGE + 9.8, 2.6, PIT + 2.6), board: (i: number, tall: boolean) => tall ? new Vector3(1.2, BELT, BAYS[i] - 3.15) : new Vector3(EDGE + 7.3, 3, BAYS[i]), chute: (tall: boolean) => tall ? new Vector3(TRUNK + 2.6, DOCK, PIT) : new Vector3(TRUNK + 3.6, DOCK, PIT), level: BELT }

// The artwork: the depot at night, with a truck for each shape. Staged for scripts/artwork.mjs until the game can be photographed.
import { Color, MeshBasicMaterial, SpotLight } from 'three'
import { CREAM, DARK, FLOOR, STEEL, truck, YELLOW } from '../src/models.ts'
import { Batch, seeded, shade } from '../src/Shapes.ts'
import { ready, social, stage, words } from './stage.ts'

type Shape = 'circle' | 'square' | 'triangle' | 'star'
const COLOURS: Record<Shape, number> = { circle: 0x2f8fe0, square: 0xf0a51f, triangle: 0x3fae5a, star: 0xe0508f }
const BAYS: { z: number; shape: Shape; district: string; leaves: string; load: number }[] = [
  { z: -6.9, shape: 'circle', district: 'HARBOUR', leaves: '23:40', load: 4 },
  { z: 0, shape: 'square', district: 'AIRPORT', leaves: '23:55', load: 6 },
  { z: 6.9, shape: 'triangle', district: 'FARM', leaves: '00:10', load: 2 },
]
const DOCK = 0.9, BELT = DOCK + 0.75, EDGE = 5, TRUNK = -4.5, rand = seeded(23)

/** One of the four shapes, flat, `r` across from its middle. */
function mark(b: Batch, shape: Shape, r: number, x: number, z: number, y: number, colour = 0xffffff) {
  if (shape === 'circle') return b.disc(colour, r, x, z, y, 24)
  if (shape === 'square') return b.quad(colour, r * 1.7, r * 1.7, x, z, y)
  const n = shape === 'star' ? 10 : 3
  return b.poly(colour, Array.from({ length: n }, (_, i): [number, number] => { const a = -Math.PI / 2 + i / n * Math.PI * 2, q = n === 10 && i % 2 ? r * 0.5 : r * 1.12; return [Math.cos(a) * q, Math.sin(a) * q] }), { x, y, z: z + (n === 3 ? r * 0.2 : 0) })
}
function parcel(b: Batch, shape: Shape, x: number, z: number, y = BELT, ry = 0, s = 1.45) {
  const before = b.offset, c = COLOURS[shape]
  b.offset = { x, y, z, ry }
  b.box(c, s, s * 0.72, s).box(shade(c, 0.7), s + 0.03, 0.1, s + 0.03, { y: s * 0.31 })
  mark(b, shape, s * 0.31, 0, 0, s * 0.72 + 0.02)
  b.offset = before
}
/** A belt from (x0, z0) to (x1, z1), along x or z, with arrows showing which way it runs. */
function belt(b: Batch, lit: Batch, x0: number, z0: number, x1: number, z1: number, colour: number) {
  const l = Math.hypot(x1 - x0, z1 - z0), before = b.offset
  b.offset = lit.offset = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: Math.atan2(-(z1 - z0), x1 - x0) }
  b.box(0x34353f, l, 0.2, 1.9, { y: BELT - 0.2 })
  for (const s of [-1, 1]) {
    b.box(STEEL, l, 0.34, 0.16, { y: BELT - 0.2, z: s * 1.02 }).box(shade(colour, 0.9), l, 0.05, 0.18, { y: BELT + 0.14, z: s * 1.02 })
    for (let x = -l / 2 + 0.5; x <= l / 2; x += 2.4) b.box(0x5d616b, 0.16, BELT - DOCK, 0.16, { x, y: DOCK, z: s * 0.95 })
  }
  for (let x = -l / 2 + 0.3; x < l / 2; x += 0.6) b.box(0x44454f, 0.07, 0.03, 1.8, { x, y: BELT })
  for (let x = -l / 2 + 1.3; x < l / 2 - 0.6; x += 2.2) for (const s of [-1, 1]) lit.box(shade(colour, 0.85), 0.7, 0.02, 0.17, { x, y: BELT + 0.035, z: s * 0.22, ry: s * 0.75 })
  b.offset = before; lit.offset = undefined
}

ready(() => {
  const { scene, shoot } = stage({ sun: 0x8fa8ee, power: 1.25, from: [-0.5, 1.1, -0.35], sky: 0x6f80c0, earth: 0x34305c, fill: 1.5 }, 34)
  scene.background = new Color(0x1b1f3c)
  const b = new Batch(), lit = new Batch()
  // The yard, then the dock that the belts stand on.
  for (let x = -40; x < 40; x += 5) for (let z = -30; z < 30; z += 5) b.quad(shade(0x565a72, 0.93 + rand() * 0.12), 4.95, 4.95, x, z)
  b.quad(0x3c3f52, 90, 70, 0, 0, -0.02).box(0x77798c, 45, DOCK, 70, { x: EDGE - 22.5 })
  for (let x = -40; x < EDGE; x += 3) for (let z = -30; z < 30; z += 3) b.quad(shade(0x7d8094, 0.93 + rand() * 0.1), 2.95, 2.95, x + 0.5, z, DOCK + 0.01)
  for (let z = -30; z < 30; z += 1) b.box(Math.round(z) % 2 ? DARK : YELLOW, 0.5, 0.1, 1, { x: EDGE - 0.25, y: DOCK, z })
  // The trunk belt, a branch to each truck, and the chute for whatever fits nowhere.
  belt(b, lit, TRUNK, -26, TRUNK, 13, 0xd8d2c4)
  for (const { z, shape, load, district, leaves } of BAYS) {
    const c = COLOURS[shape]
    belt(b, lit, TRUNK + 1.1, z, EDGE + 0.6, z, c)
    b.box(c, 0.22, 0.5, 2.7, { x: TRUNK, y: BELT + 0.1, z: z + 0.95, ry: 0.8 }).cylinder(0x5d616b, 0.28, 0.75, { x: TRUNK - 0.95, y: BELT, z: z + 1.9 }) // the arm that turns parcels off
    lit.blob(c, 0.27, { x: TRUNK - 0.95, y: BELT + 0.95, z: z + 1.9 })
    const t = truck({ colour: c })
    t.rotation.y = Math.PI / 2; t.position.set(EDGE + 4.5, 0, z); scene.add(t)
    for (let i = 0; i < load; i++) parcel(b, shape, EDGE + 5.1 - Math.floor(i / 2) * 1.6 + (rand() - 0.5) * 0.1, z + (i % 2 ? 0.68 : -0.68), FLOOR, (rand() - 0.5) * 0.16, 1.28)
    for (const s of [-1, 1]) b.quad(shade(YELLOW, 0.8), 11, 0.2, EDGE + 5.8, z + s * 2.5, 0.012)
    // The board over each bay: its shape, where the truck is going, and when.
    const x = EDGE - 1.6, y = DOCK + 1.5, bz = z - 2.5
    for (const s of [-1, 1]) b.box(0x5d616b, 0.14, 1.6, 0.14, { x: x + s * 2.2, y: DOCK, z: bz - 0.12 })
    b.offset = { x, y, z: bz, rx: -0.55 }; b.box(DARK, 5.6, 1.7, 0.2).box(c, 5.6, 0.12, 0.24, { y: 1.62 }); b.offset = undefined
    const place = (m: ReturnType<typeof words>, dx: number, dy: number) => { m.position.set(x + dx, y + dy * Math.cos(0.55) + 0.14 * Math.sin(0.55), bz - dy * Math.sin(0.55) + 0.14 * Math.cos(0.55)); m.rotation.x = -0.55; scene.add(m) }
    const badge = new Batch(); mark(badge, shape, 0.5, 0, 0, 0, c)
    const m = badge.mesh(new MeshBasicMaterial({ vertexColors: true }), false); place(m as never, -2, 0.8); m.rotation.x = Math.PI / 2 - 0.55
    place(words(district, '#fff6e4', district.length * 0.44), 0.55, 1.16); place(words(leaves, '#ffbe3d', 1.7), 0.05, 0.46)
  }
  b.box(0x5d616b, 4.6, 0.12, 4.6, { x: TRUNK, y: DOCK, z: 15.8 })
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) b.box(COLOURS.star, 0.1, 1.5, 0.1, { x: TRUNK - 2.3 + i * 0.575, y: DOCK, z: 15.8 + s * 2.3 }).box(COLOURS.star, 0.1, 1.5, 0.1, { x: TRUNK + s * 2.3, y: DOCK, z: 13.5 + i * 0.575 })
  // Parcels on their way.
  const run: [Shape, number, number, number][] = [['circle', TRUNK, -13, 0.05], ['star', TRUNK, -10.2, -0.1], ['triangle', TRUNK, -4.3, 0.08], ['square', TRUNK, -1.9, -0.04], ['star', TRUNK, 4.2, 0.1], ['triangle', TRUNK, 6.6, 0.5], ['star', TRUNK, 11, -0.08],
    ['circle', -1.2, -6.9, 0.06], ['circle', 2.6, -6.9, -0.08], ['square', 0.4, 0, 0.05], ['square', 3.6, 0, -0.06], ['triangle', 1.8, 6.9, 0.07], ['star', TRUNK - 0.9, 15.4, 0.4], ['star', TRUNK + 0.8, 16.4, -0.3]]
  for (const [shape, x, z, ry] of run) parcel(b, shape, x, z, z > 13 ? DOCK + 0.1 : BELT, ry)
  // Odds and ends at the edge of the light.
  for (const [x, z] of [[17, -3.7], [17.6, 3.7], [16.4, 11]]) b.box(DARK, 0.8, 0.08, 0.8, { x, z }).cone(0xe5772e, 0.32, 0.95, { x, z, y: 0.08 }, 10).cylinder(CREAM, 0.23, 0.18, { x, z, y: 0.4 }, 10, 0.18)
  for (let i = 0; i < 5; i++) { const x = -12 - (i % 2) * 2.4, z = -9 + i * 4; b.box(0x8a6b4c, 2, 0.2, 2, { x, z, y: DOCK }); parcel(b, (['circle', 'triangle', 'square', 'star', 'circle'] as const)[i], x, z, DOCK + 0.2, i * 0.3, 1.7) }
  scene.add(b.mesh(), lit.mesh(new MeshBasicMaterial({ vertexColors: true }), false))
  // A lamp over each bay, and headlamps on the road.
  for (const { z } of BAYS) {
    const lamp = new SpotLight(0xffd9a0, 5.2, 0, 0.5, 0.75, 0); lamp.position.set(EDGE - 1, 17, z + 1); lamp.target.position.set(EDGE + 1, 0, z); scene.add(lamp, lamp.target)
    const beam = new SpotLight(0xfff0c4, 3.4, 0, 0.42, 0.8, 0); beam.position.set(EDGE + 8.4, 1.7, z); beam.target.position.set(EDGE + 16, 0, z); scene.add(beam, beam.target)
  }
  const x = social ? -4.2 : -3.4
  shoot({ from: [x, 40, 19], at: [x, 0, -0.8], fov: social ? 28 : 26.5 })
})

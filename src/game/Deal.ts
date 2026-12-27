import { seeded } from '../Shapes.ts'
import type { Bay, Night } from './Night.ts'

export interface Kind { colour: number; shape: number }
/** What a truck takes. Nothing said about colour or shape means any. */
export interface Takes { colour?: number; shapes?: number[] }
export const matches = (t: Takes, k: Kind) => (t.colour === undefined || t.colour === k.colour) && (!t.shapes || t.shapes.includes(k.shape))
export const KINDS: Kind[] = [0, 1, 2, 3].flatMap(colour => [0, 1, 2, 3].map(shape => ({ colour, shape })))
export const DISTRICTS = ['Harbour', 'Airport', 'Farm', 'Circus', 'Movie Studio', 'The Woods']
/** The most parcels in a row for one place. */
const ROW = 3, CHUTE = -1

/** Which parcels and trucks come next, from a seed. It deals what the trucks still need, so every one of them can be filled. */
export class Deal {
  private random: () => number
  private last: number[] = []
  private district = 0
  constructor(seed: number) { this.random = seeded(seed % 2147483646 + 1); this.random(); this.district = Math.floor(this.random() * DISTRICTS.length) }
  private pick<T>(list: T[]) { return list[Math.floor(this.random() * list.length)] }

  /** A truck for this hour. Every truck takes something that none of the others do, and there is always something left for the chute. */
  truck(hour: number, here: Takes[]): { takes: Takes; capacity: number; district: string } {
    const n = () => Math.floor(this.random() * 4)
    const sorts: (() => Takes)[] = [() => ({ colour: n(), shapes: [n()] }), () => ({ colour: n(), shapes: [n()] })]
    if (hour >= 1) sorts.push(() => ({ shapes: [n()] }))
    if (hour >= 2) sorts.push(() => ({ colour: n() }))
    if (hour >= 4) sorts.push(() => { const a = n(), b = (a + 1 + Math.floor(this.random() * 3)) % 4; return { shapes: [Math.min(a, b), Math.max(a, b)] } })
    let takes: Takes
    do takes = this.pick(sorts)()
    while ([...here, takes].some((_, i, all) => !KINDS.some(k => all.every((o, j) => matches(o, k) === (i === j)))) || KINDS.filter(k => [...here, takes].some(t => matches(t, k))).length > (here.length < 2 ? 12 : 13)) // one more exact truck always fits
    this.district = (this.district + 1 + Math.floor(this.random() * 2)) % DISTRICTS.length
    return { takes, capacity: hour < 1 ? 6 : 6 + Math.floor(this.random() * Math.min(7, 2 + hour)), district: DISTRICTS[this.district] }
  }
  /** The next parcel, and which bay it is meant for: -1 for the chute. Now and then there isn't one. */
  parcel(night: Night): { kind: Kind; bay: number; express: boolean } | undefined {
    const tired = this.last.length === ROW && this.last.every(b => b === this.last[0]) ? this.last[0] : undefined
    const here = night.bays.filter(b => b.truck), free = KINDS.filter(k => !here.some(b => matches(b.truck!.takes, k)))
    const hungry = night.bays.filter((b, i) => i !== tired && night.canCatch(b))
    if (tired === CHUTE && !hungry.length) return undefined
    let bay = CHUTE, express = false
    if (hungry.length && (tired === CHUTE || !free.length || this.random() >= night.pace.stray)) {
      const need = (b: Bay) => (b.truck!.capacity - b.dealt) / Math.max(2, b.truck!.leaves - night.time)
      let r = this.random() * hungry.reduce((a, b) => a + need(b), 0)
      const chosen = hungry.find(b => (r -= need(b)) <= 0) ?? hungry[0]
      bay = night.bays.indexOf(chosen)
      express = night.hour >= 5 && !night.parcels.some(p => p.express) && chosen.truck!.leaves - night.time < 22 && this.random() < 0.5
    }
    const mine = bay === CHUTE ? free : KINDS.filter(k => matches(night.bays[bay].truck!.takes, k)), alone = mine.filter(k => !here.some(b => b !== night.bays[bay] && matches(b.truck!.takes, k)))
    const kind = this.pick(alone.length ? alone : mine.length ? mine : KINDS)
    this.last = [...this.last, bay].slice(-ROW)
    return { kind, bay, express }
  }
}

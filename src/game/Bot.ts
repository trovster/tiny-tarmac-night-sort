import { matches } from './Deal.ts'
import { ARMS } from './Night.ts'
import type { Night, Parcel } from './Night.ts'

/** Runs the depot: behind the title, and in the tests. `delay` is how long it takes to react, and `wrong` how often it misreads a parcel. */
export class Bot {
  private night: Night
  private delay: number
  private wrong: number
  private hands: number
  private wait = 0
  private watching = [-1, -1, -1]
  private since = [0, 0, 0]
  constructor(night: Night, delay = 0, wrong = 0, hands = 0) { this.night = night; this.delay = delay; this.wrong = wrong; this.hands = hands }
  /** Whether this parcel looks like one for that truck. The same parcel always looks the same. */
  private sees(p: Parcel, i: number) {
    const right = matches(this.night.bays[i].truck!.takes, p.kind), dice = Math.abs(Math.sin((p.id + 1) * 91.7 + i * 47.3) * 43758.5) % 1
    return dice < this.wrong / 3 ? !right : right
  }
  step(dt: number) {
    const { night } = this
    this.wait -= dt
    // The arm with the least time left comes first.
    const next = night.bays.map((b, i) => ({ b, i, p: night.parcels.reduce<Parcel | undefined>((a, p) => p.branch < 0 && p.s < ARMS[i] - 0.1 && (!a || p.s > a.s) ? p : a, undefined) }))
      .sort((x, y) => (ARMS[x.i] - (x.p?.s ?? -99)) - (ARMS[y.i] - (y.p?.s ?? -99)))
    for (const { b, i, p } of next) {
      if (p && this.watching[i] !== p.id) { this.watching[i] = p.id; this.since[i] = night.time }
      if (!p || b.state !== 'here' || this.wait > 0 || night.time - this.since[i] < this.delay) continue
      const open = this.sees(p, i)
      if (open !== b.wanted && !(open && night.locked(b))) { night.toggle(i); this.wait = this.hands }
    }
  }
}

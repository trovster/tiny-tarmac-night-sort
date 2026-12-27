import { Deal, matches } from './Deal.ts'
import type { Kind, Takes } from './Deal.ts'
import type { Mode } from './Storage.ts'

/** Metres along the main belt: the three arms, and the chute at the end. A branch is this long too. */
export const ARMS = [12.1, 19, 25.9], END = 33, BRANCH = 9.4
export const STRIKES = 5, HOUR = 45, NIGHT = 8 * HOUR, STREAK = 8, MOST = 5, FULL_TRUCKS = 15
/** This many full trucks light a lamp again. */
export const RELIGHT = 3
/** How far before an arm's branch a parcel has the arm to itself, and how far after: along the belt, as the arm stands just past the branch, or up the branch. */
const PASS = 0.95, CLEAR = 3.5, TURNED = 1.5, IN = 2, OUT = 2

/** What sets a level apart: trucks that only mind the colour, arms that close after every parcel, and how many times faster it all comes. */
export interface Rules { plain?: boolean; closes?: boolean; rush?: number }
export const LEVELS: Record<Mode, Rules> = { night: { plain: true, closes: true }, rota: {}, peak: { rush: 1.25 } }

export interface Pace { speed: number; gap: number; stray: number; slack: number }
/** 22:00 to 05:00: how fast the belt runs (m/s), seconds between parcels, and how many match nothing. */
const HOURS: Pace[] = [
  { speed: 3, gap: 2.4, stray: 0.1, slack: 1.3 }, { speed: 3.4, gap: 2.1, stray: 0.2, slack: 1.25 }, { speed: 3.8, gap: 1.9, stray: 0.25, slack: 1.2 }, { speed: 4.2, gap: 1.7, stray: 0.25, slack: 1.15 },
  { speed: 4.6, gap: 1.5, stray: 0.25, slack: 1.1 }, { speed: 5, gap: 1.3, stray: 0.3, slack: 1.05 }, { speed: 5.4, gap: 1.2, stray: 0.3, slack: 1 }, { speed: 6, gap: 1, stray: 0.25, slack: 1 },
]
/** After sunrise it goes on getting faster. */
export const paceFor = (hour: number): Pace => HOURS[hour] ?? { ...HOURS[7], speed: 6 + (hour - 7) * 0.4, gap: 0.94 ** (hour - 7) }

export interface Parcel { id: number; kind: Kind; express: boolean; bay: number; s: number; branch: number; b: number; missed: boolean }
export interface Truck { takes: Takes; capacity: number; district: string; loaded: Kind[]; arrived: number; leaves: number }
export interface Bay { state: 'empty' | 'in' | 'here' | 'due' | 'out'; clock: number; truck?: Truck; open: boolean; wanted: boolean; coming: number; dealt: number }
export type NightEvent =
  | { type: 'arm' | 'wait' | 'locked' | 'arrive'; bay: number } | { type: 'turn' | 'miss'; parcel: Parcel }
  | { type: 'load'; bay: number; parcel: Parcel; pay: number } | { type: 'wrong'; bay: number; parcel: Parcel }
  | { type: 'chute'; parcel: Parcel; right: boolean; pay: number } | { type: 'leave'; bay: number; full: boolean; light: boolean; pay: number; relit: boolean }
  | { type: 'hour'; hour: number } | { type: 'sunrise' | 'over' }

/** A night at the depot: belt, arms, trucks, strikes and score. No meshes, so the tests can play whole nights. */
export class Night {
  readonly bays: Bay[]
  readonly parcels: Parcel[] = []
  events: NightEvent[] = []
  time: number
  score = 0
  strikes = 0
  /** Every one there has been, even if its lamp was lit again. */
  mistakes = 0
  full = 0
  sent = 0
  right = 0
  run = 0
  best = 0
  phase: 'night' | 'over' = 'night'
  overtime = false
  readonly rules: Rules
  private deal: Deal
  private next = 0.4
  private id = 0
  constructor(seed = 1, hour = 0, rules: Rules = {}) {
    this.rules = rules; this.deal = new Deal(seed); this.time = hour * HOUR
    this.bays = [0, 1, 2].map(i => ({ state: 'empty', clock: hour || i < 2 ? 0.01 + i * 0.35 : HOUR, open: false, wanted: false, coming: 0, dealt: 0 }))
  }
  get hour() { return Math.floor(this.time / HOUR) }
  get pace() { const p = paceFor(this.hour), { rush = 1 } = this.rules; return { ...p, speed: p.speed * rush, gap: p.gap / rush } }
  /** 04:00: a power cut. The boards and the lamps go out for five seconds. */
  get dark() { const t = this.time - 6 * HOUR; return t > 12 && t < 17 }
  get streak() { return Math.min(MOST, 1 + Math.floor(this.run / STREAK)) }
  /** Whether the arm can't be opened: no truck, or no more room. */
  locked(b: Bay) { return b.state !== 'here' || b.truck!.loaded.length + b.coming >= b.truck!.capacity }
  /** Whether a parcel that starts now can still get to this truck. */
  canCatch(b: Bay) {
    if (!b.truck || b.state !== 'here' && b.state !== 'in' || b.dealt >= b.truck.capacity) return false
    const there = ARMS[this.bays.indexOf(b)] / this.pace.speed
    return this.time + there + 0.5 < b.truck.leaves && (b.state === 'here' || b.clock < there - 0.5)
  }
  private passing(i: number) { return this.parcels.some(p => p.branch < 0 ? p.s > ARMS[i] - PASS && p.s < ARMS[i] + CLEAR : p.branch === i && p.b < TURNED) }
  /** Opens or closes an arm. If a parcel is going past it, the change waits. */
  toggle(i: number) {
    const b = this.bays[i]
    if (this.phase === 'over') return
    if (!b.wanted && this.locked(b)) { this.events.push({ type: 'locked', bay: i }); return }
    b.wanted = !b.wanted
    if (this.passing(i) && b.wanted !== b.open) this.events.push({ type: 'wait', bay: i })
    this.settle(i)
  }
  closeAll() { this.bays.forEach((b, i) => { if (b.wanted) this.toggle(i) }) }
  private settle(i: number) { const b = this.bays[i]; if (b.open !== b.wanted && !this.passing(i)) { b.open = b.wanted; this.events.push({ type: 'arm', bay: i }) } }
  private shut(i: number) { const b = this.bays[i]; if (b.wanted || b.open) { b.wanted = b.open = false; this.events.push({ type: 'arm', bay: i }) } }
  private earn(pay: number) { this.run++; this.right++; this.best = Math.max(this.best, this.run); this.score += pay; return pay }

  step(dt: number) {
    if (this.phase === 'over') return
    const before = this.hour
    this.time += dt
    if (this.hour !== before) {
      this.events.push({ type: 'hour', hour: this.hour })
      if (this.time >= NIGHT && !this.overtime) { this.overtime = true; this.events.push({ type: 'sunrise' }) }
    }
    const { speed, gap } = this.pace
    if ((this.next -= dt) <= 0) {
      this.next += gap
      const d = this.deal.parcel(this)
      if (d && d.bay >= 0) this.bays[d.bay].dealt++
      if (d) this.parcels.push({ id: this.id++, kind: d.kind, express: d.express, bay: d.bay, s: 0, branch: -1, b: 0, missed: false })
    }
    for (let i = this.parcels.length - 1; i >= 0; i--) if (this.carry(this.parcels[i], speed * dt)) this.parcels.splice(i, 1)
    this.bays.forEach((_, i) => { this.settle(i); this.dock(i, dt) })
  }
  /** Moves a parcel along. True when it has gone. */
  private carry(p: Parcel, by: number) {
    if (p.branch >= 0) { if ((p.b += by) < BRANCH) return false; this.arrive(p); return true }
    const from = p.s; p.s += by
    for (const [i, at] of ARMS.entries()) if (from < at && p.s >= at) {
      const b = this.bays[i]
      if (b.open && !this.locked(b)) {
        p.branch = i; p.b = p.s - at; b.coming++; this.events.push({ type: 'turn', parcel: p })
        if (p.bay >= 0 && p.bay !== i) this.bays[p.bay].dealt-- // another will have to do
        if (this.rules.closes || this.locked(b)) b.wanted = false // once this one is out of its way
        return false
      }
      if (!this.locked(b) && matches(b.truck!.takes, p.kind)) { p.missed = true; this.events.push({ type: 'miss', parcel: p }) }
      if (p.bay === i) { b.dealt--; p.bay = -1 }
    }
    if (p.s < END) return false
    const pay = p.missed ? 0 : this.earn(5 * this.streak)
    if (p.missed) this.run = 0
    this.events.push({ type: 'chute', parcel: p, right: !p.missed, pay })
    return true
  }
  private arrive(p: Parcel) {
    const b = this.bays[p.branch], truck = b.truck!
    b.coming--
    if (!matches(truck.takes, p.kind)) {
      if (p.bay === p.branch) b.dealt--
      this.events.push({ type: 'wrong', bay: p.branch, parcel: p }); this.strike()
      return
    }
    if (p.bay !== p.branch) b.dealt++
    truck.loaded.push(p.kind)
    this.events.push({ type: 'load', bay: p.branch, parcel: p, pay: this.earn(10 * this.streak + (p.express ? 50 : 0)) })
  }
  /** A lamp goes out: a parcel in the wrong truck, or a truck that left less than half full. */
  private strike() {
    this.run = 0; this.strikes++; this.mistakes++
    if (this.strikes >= STRIKES) { this.phase = 'over'; this.events.push({ type: 'over' }) }
  }
  /** Trucks come, wait and go. */
  private dock(i: number, dt: number) {
    const b = this.bays[i], { truck } = b
    if (b.state === 'here' && this.time >= truck!.leaves) { b.state = 'due'; this.shut(i) }
    if ((b.state === 'here' || b.state === 'due') && !b.coming) {
      const full = truck!.loaded.length === truck!.capacity
      if (full || b.state === 'due') {
        const pay = full ? 100 + 2 * Math.max(0, Math.round(truck!.leaves - this.time)) : 0, light = truck!.loaded.length < truck!.capacity / 2
        this.score += pay; this.sent++
        if (full) this.full++
        const relit = full && this.full % RELIGHT === 0 && this.strikes > 0
        if (relit) this.strikes--
        this.shut(i); b.state = 'out'; b.clock = OUT; this.events.push({ type: 'leave', bay: i, full, light, pay, relit })
        if (light) this.strike()
      }
      return
    }
    if (b.state !== 'empty' && b.state !== 'in' && b.state !== 'out' || (b.clock -= dt) > 0) return
    if (b.state === 'in') { b.state = 'here'; return }
    b.truck = undefined
    const here = this.bays.flatMap(o => o.truck ? [o.truck.takes] : []), { gap, slack } = this.pace, t = this.deal.truck(this.hour, here, this.rules.plain)
    b.truck = { ...t, loaded: [], arrived: this.time, leaves: this.time + IN + 3 + t.capacity * gap * 4 * slack }
    b.state = 'in'; b.clock = IN; b.dealt = b.coming = 0; this.events.push({ type: 'arrive', bay: i })
  }
}
/** Sunrise, fifteen full trucks, and not a lamp lost. */
export const starsFor = (n: Night) => [n.overtime, n.overtime && n.full >= FULL_TRUCKS, n.overtime && !n.mistakes]
/** The time by the depot's clock: 22:00 when the night starts. */
export const clockAt = (time: number) => { const m = Math.floor((22 * 60 + time / HOUR * 60) % 1440 / 5) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

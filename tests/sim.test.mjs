import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { modules } from './harness.mjs'

const { server, result: [N, { Deal, matches, KINDS }, { Bot }] } = await modules(['game/Night', 'game/Deal', 'game/Bot'])
after(() => server.close())
const { Night, NIGHT, HOUR, ARMS, LEVELS, STRIKES, starsFor, clockAt } = N, DT = 1 / 30
const play = (seed, skill = [], look = () => {}, until = NIGHT, rules = {}) => {
  const n = new Night(seed, 0, rules), bot = new Bot(n, ...skill)
  while (n.phase !== 'over' && n.time < until) { bot.step(DT); n.step(DT); look(n, n.events.splice(0)) }
  return n
}

test('a parcel goes where the arms are when it gets there', () => {
  const n = new Night(2)
  while (n.bays[0].state !== 'here') n.step(DT)
  n.toggle(0)
  const put = s => { const p = { id: 900 + s, kind: KINDS[0], express: false, bay: -1, s, branch: -1, b: 0, missed: false }; n.parcels.push(p); return p }
  const a = put(ARMS[0] - 2)
  while (a.branch < 0) n.step(DT)
  assert.equal(a.branch, 0)
  n.toggle(0)
  for (let i = 0; i < 60; i++) n.step(DT)
  assert.equal(n.bays[0].open, false)
  const c = put(ARMS[0] - 2)
  for (let i = 0; i < 40; i++) n.step(DT)
  assert.ok(c.branch < 0 && c.s > ARMS[0])
})
test('an arm never moves under a parcel, and moves as soon as it has gone', () => {
  const n = new Night(2)
  while (n.bays[0].state !== 'here') n.step(DT)
  n.parcels.length = 0
  n.parcels.push({ id: 99, kind: KINDS[0], express: false, bay: -1, s: ARMS[0] - 0.3, branch: -1, b: 0, missed: false })
  n.toggle(0)
  assert.equal(n.bays[0].open, false); assert.equal(n.events.at(-1).type, 'wait')
  while (n.parcels[0].s < ARMS[0] + 3.4) { n.step(DT); assert.equal(n.bays[0].open, false) } // the arm stands past the branch
  for (let i = 0; i < 3; i++) n.step(DT)
  assert.equal(n.bays[0].open, true); assert.ok(n.parcels[0].branch < 0)
})
test('on the first level an arm closes after one parcel, unless it is pressed again', () => {
  for (const [rules, again, open] of [[LEVELS.night, false, false], [LEVELS.night, true, true], [LEVELS.rota, false, true], [LEVELS.peak, false, true]]) {
    const n = new Night(2, 0, rules)
    while (n.bays[0].state !== 'here') n.step(DT)
    n.parcels.length = 0
    const p = { id: 99, kind: KINDS[0], express: false, bay: -1, s: ARMS[0] - 2, branch: -1, b: 0, missed: false }
    n.toggle(0); n.parcels.push(p)
    while (p.branch < 0) n.step(DT)
    assert.equal(n.bays[0].open, true) // not while the parcel is still turning
    if (again) n.toggle(0)
    for (let i = 0; i < 20; i++) n.step(DT)
    assert.equal(n.bays[0].open, open)
  }
})
test('trucks are never overfilled, wait for what is on its way, and leave when they are full or due', () => {
  let left = 0
  for (let seed = 0; seed < 12; seed++) for (const skill of [[], [0.6, 0.2, 0.2]]) {
    const before = [null, null, null]
    play(seed, skill, (n, events) => {
      for (const e of events) if (e.type === 'leave') {
        const t = before[e.bay]; left++
        assert.equal(n.bays[e.bay].coming, 0)
        assert.ok(e.full ? t.loaded.length === t.capacity : n.time >= t.leaves)
      }
      n.bays.forEach((b, i) => {
        before[i] = b.truck
        if (b.truck) assert.ok(b.truck.loaded.length + b.coming <= b.truck.capacity)
        if (b.state !== 'here') assert.equal(b.open, false)
        assert.ok(!b.truck || b.truck.loaded.every(k => matches(b.truck.takes, k)))
      })
      for (const p of n.parcels) assert.ok(p.branch < 0 || n.bays[p.branch].truck)
    })
  }
  assert.ok(left > 300)
})
test('the same seed deals the same night', () => {
  const night = seed => { const seen = []; play(seed, [], (_, events) => { for (const e of events) if (e.type === 'load' || e.type === 'chute') seen.push(`${e.type}${e.parcel.kind.colour}${e.parcel.kind.shape}`) }); return seen.join() }
  assert.equal(night(5), night(5)); assert.notEqual(night(5), night(6))
})
test('never more than three in a row for one place, never two trucks alike, and always something for the chute', () => {
  for (let seed = 0; seed < 30; seed++) {
    const n = new Night(seed), bot = new Bot(n), row = [], parcel = Deal.prototype.parcel
    let last = -1
    while (n.time < NIGHT) {
      bot.step(DT); n.step(DT)
      const p = n.parcels.at(-1)
      if (p && p.id !== last) { last = p.id; row.push(p.bay) }
      const takes = n.bays.filter(b => b.truck).map(b => b.truck.takes)
      assert.equal(new Set(takes.map(t => JSON.stringify(t))).size, takes.length)
      assert.ok(KINDS.some(k => !takes.some(t => matches(t, k))))
    }
    assert.ok(parcel); for (let i = 3; i < row.length; i++) assert.ok(new Set(row.slice(i - 3, i + 1)).size > 1, `seed ${seed}: ${row.slice(i - 3, i + 1)}`)
  }
})
test('a perfect night is possible on 200 seeds, with nearly every truck full', () => {
  let full = 0, sent = 0
  for (let seed = 0; seed < 200; seed++) { const n = play(seed); assert.equal(n.mistakes, 0, `seed ${seed}`); assert.ok(n.time >= NIGHT); assert.deepEqual(starsFor(n), [true, true, true]); full += n.full; sent += n.sent }
  assert.ok(full / sent > 0.9, `${full}/${sent}`)
})
test('slips cost: a careful worker gets there, a clumsy one mostly doesn’t', () => {
  const dawn = skill => { let n = 0; for (let seed = 0; seed < 60; seed++) n += play(seed, skill).time >= NIGHT; return n / 60 }
  assert.ok(dawn([0.6, 0.03, 0.3]) > 0.9)
  const middling = dawn([0.65, 0.05, 0.35]), clumsy = dawn([0.7, 0.06, 0.4])
  assert.ok(middling > 0.35 && middling < 0.95, `${middling}`); assert.ok(clumsy < 0.45, `${clumsy}`)
})
test('the first level is sorted by colour, and the others by colour and shape', () => {
  for (const [rules, shapes] of [[LEVELS.night, false], [LEVELS.rota, true], [LEVELS.peak, true]]) for (let seed = 0; seed < 10; seed++) play(seed, [], n => {
    const takes = n.bays.filter(b => b.truck).map(b => b.truck.takes)
    for (const t of takes) { assert.ok(t.colour >= 0 && t.colour < 4); assert.equal(!!t.shapes?.length, shapes) }
    if (!shapes) assert.equal(new Set(takes.map(t => t.colour)).size, takes.length)
  }, NIGHT, rules)
})
test('the first level is easier, the third is harder, and a perfect night is possible on both', () => {
  const dawn = (rules, skill, seeds = 60) => { let n = 0; for (let seed = 0; seed < seeds; seed++) n += play(seed, skill, undefined, NIGHT, rules).time >= NIGHT; return n / seeds }
  const clumsy = [0.7, 0.06, 0.4], slow = [0.6, 0.03, 0.3]
  assert.ok(dawn(LEVELS.night, clumsy) > dawn(LEVELS.rota, clumsy) + 0.3)
  assert.ok(dawn(LEVELS.peak, slow) < 0.4)
  for (const rules of [LEVELS.night, LEVELS.peak]) for (let seed = 0; seed < 60; seed++) assert.equal(play(seed, [], undefined, NIGHT, rules).mistakes, 0, `seed ${seed}`)
})
test('doing nothing loses, and quickly', () => {
  for (let seed = 0; seed < 30; seed++) { const n = play(seed, [1e9]); assert.equal(n.phase, 'over'); assert.ok(n.time < NIGHT * 0.7 && n.score < 250) }
})
test('every night ends, even in overtime', () => {
  const n = play(3, [0.45, 0.03, 0.2], undefined, HOUR * 60)
  assert.equal(n.phase, 'over'); assert.ok(n.overtime); assert.equal(n.strikes, STRIKES)
})
test('the clock runs from 22:00 to 06:00', () => { assert.deepEqual([0, HOUR, 2 * HOUR, NIGHT].map(clockAt), ['22:00', '23:00', '00:00', '06:00']) })

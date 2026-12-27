// Lets bots work whole nights, and prints how each did: node tests/play.mjs [seeds]
import { modules } from './harness.mjs'
const { server, result: [{ LEVELS, Night, NIGHT, STRIKES }, { Bot }] } = await modules(['game/Night', 'game/Bot'])
const seeds = Number(process.argv[2] ?? 60), DT = 1 / 30
for (const [level, rules] of Object.entries(LEVELS)) for (const [name, ...skill] of [['perfect'], ['quick', 0.3, 0.02, 0.2], ['slow', 0.6, 0.03, 0.3], ['clumsy', 0.7, 0.06, 0.4], ['asleep', 1e9]]) {
  const nights = Array.from({ length: seeds }, (_, seed) => { const n = new Night(seed, 0, rules), bot = new Bot(n, ...skill); while (n.phase !== 'over' && n.time < NIGHT) { bot.step(DT); n.step(DT); n.events = [] } return n })
  const mean = f => (nights.reduce((a, n) => a + f(n), 0) / nights.length)
  console.log(level.padEnd(5), name.padEnd(8), `sunrise ${Math.round(mean(n => +(n.time >= NIGHT)) * 100)}%`.padEnd(13), `until ${(22 + mean(n => n.time) / 45).toFixed(1)}h`, `£${mean(n => n.score).toFixed(0)}`.padStart(7), `full ${mean(n => n.full).toFixed(1)} of ${mean(n => n.sent).toFixed(1)}`, `mistakes ${mean(n => n.mistakes).toFixed(1)}`, `strikes ${mean(n => n.strikes).toFixed(1)}/${STRIKES}`, `best run ${mean(n => n.best).toFixed(0)}`)
}
await server.close()

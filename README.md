![Tiny Tarmac: Night Sort. Three trucks backed up to a depot at night, with conveyors carrying coloured parcels to each.](public/assets/img/og-image.jpg)

# Tiny Tarmac: Night Sort

> **Sort it out.**

[![Play Tiny Tarmac: Night Sort](play-the-game.svg)](https://tiny-tarmac-night-sort.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/night-sort/)

You don't drive this one. You run the depot at night. Parcels come down the conveyor, and you turn each one off to the right truck by its colour and shape. Three trucks wait at a time, each with its own district, its own capacity and its own time to leave. When one is full it goes, and another backs in. Whatever fits nowhere goes down the chute. Send too many to the wrong place and your night is over.

One of the Tiny Tarmac **Arcade** games: different games from the main series, set in the same small world as [Tiny Tarmac](https://github.com/trovster/tiny-tarmac).

## How to play

Each truck has an arm across the belt, in the colour that the truck takes. Open it, and the next parcel turns off to that truck. On the night shift the arm then closes by itself. On the other levels it stays open, and every parcel turns off there until you close it. The board by each truck shows what it takes, how full it is and when it leaves.

- **Five lamps.** A parcel in the wrong truck puts one out, and so does a truck that leaves less than half full. When they are all out, so are you. Every third full truck lights one again.
- **No match? Leave it.** With the arms closed, a parcel goes down the chute by itself, and that pays too.
- **A run pays more.** Every eight right in a row adds one to the multiplier, up to five. A full truck pays a bonus.
- **Every hour is different:** a third truck at eleven, fog at one, trucks that take two shapes at two (not on the night shift), express parcels at three, a power cut at four, and the rush before sunrise.
- **Every colour has its own pattern,** so you never have to tell the colours apart.

| Level | |
| --- | --- |
| **Night shift** | The easiest: only the colour has to match, and each arm closes after one parcel. 22:00 to 06:00, about six minutes, with three stars to earn. Then overtime, for as long as you last |
| **Tonight's rota** | Colour and shape both have to match. The same parcels and trucks for everyone that day, and a score to share |
| **Peak season** | The hardest: colour and shape again, and everything comes a quarter faster, all night |

| | Keyboard | Touch |
| --- | --- | --- |
| Open or close an arm | 1 2 3 | Tap the truck, its belt or its board |
| Close them all | Space | Tap the chute |
| Pause / mute | P or Escape / M | Buttons |

It runs offline once it has loaded, and can be added to a phone's home screen.

## Development

```bash
npm install
npm run dev              # http://localhost:5173/
npm test                 # the rules, hundreds of nights worked by bots, and the brand files
node tests/play.mjs      # bots from perfect to asleep, and how each one's night goes on each level
npm run build
npm run artwork          # icons, logo, artwork, social card and launch images: see docs/artwork.md
```

`?mode=night`, `rota` or `peak` starts straight away, `?hour=3` starts at 01:00 (and doesn't count as a best), and `?seed=5` picks the parcels and trucks.

The rules are in `src/game/Night.ts` and `Deal.ts`, and draw nothing. `Bot.ts` plays by them, in the tests and behind the title. `Depot.ts` draws whatever the night is doing. Three.js, TypeScript and Vite; every model and sound is made in code.

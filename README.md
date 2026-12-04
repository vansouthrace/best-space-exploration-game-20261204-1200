# Starlight Survey

[![best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/vansouthrace/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/vansouthrace/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

**Starlight Survey** is an original 2D space exploration game for the make.fun best-space-exploration-game bounty. Pilot the survey ship **Kestrel** across sector Kestrel-9: fly a star map of nine hand-named worlds, scan each one to reveal what it hides, mine its resources, and bring the cargo home to Hearth Station — while fuel and the passing sols make every route a decision.

## How to play

- **W / ↑** — thrust (burns fuel, and the ship keeps drifting)
- **A / D / ← / →** — steer
- **S / ↓** — brake
- **SPACE** — scan the nearest world in range (reveals its resource, pays survey data)
- **E** — mine a scanned world, scoop a nearby asteroid, or dock at Hearth Station to sell cargo and refuel
- **Click a planet** — set a course (dashed route line); **click empty space** — drop a nav marker
- **M** — mute · **R** — fly again after a run ends

## The loop

Fuel is the decision. Thrusting burns it, scanning and mining cost it, and only Hearth Station refills it — so a long hop to a rich gas giant has to be worth the tank. Scanned worlds pay survey data; mined cargo sells at the station for credits; credits buy fuel. Survey all nine worlds and the sector is mapped. Drift too far on an empty tank and the run ends stranded.

## Running it

No build step, no network: every file the game loads lives under `game/`.

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Open it in a desktop browser and fly. Screenshots in `screenshots/` are real renders of this game running in Chromium — the title screen at Hearth Station, a mid-flight burn toward Ishara, and a discovery at Ishara with the survey log filling up.

## Why it is fun

The map rewards going further: the richest worlds (gas giants with Helium-3, the anomaly with Xenocrystal) sit far from the station, and every burn spends fuel you cannot get back out there. A scan answers immediately — ring pulse, log entry, survey payout — and a mined world changes the next move, because the hold fills and the station is the only place that pays.

## Structure

- `game/index.html` — page shell
- `game/src/config.js` — tuning, palette, planet kinds, prices
- `game/src/world.js` — seeded sector generation (planets, station, asteroids, stars)
- `game/src/ship.js` — thrust / drift / fuel flight model
- `game/src/render.js` — canvas drawing: sector, ship, HUD, survey log, minimap
- `game/src/log.js` — the survey log
- `game/src/audio.js` — synthesized WebAudio bleeps and engine hum
- `game/src/main.js` — game loop, input, scan / mine / dock, win and stranded states
- `main.ts` — the entry program: copies `game/` + `screenshots/` to the output and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).

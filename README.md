# Starlight Voyage

[![Make the best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/nmlyz/starlight-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/nmlyz/starlight-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A 2D space exploration game for the desktop browser. Pilot the survey ship Kestrel across eight star systems, chart unknown worlds on a tight budget of fuel, hull and supplies, and find the Beacon waiting in the far system.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is static files only and makes no network requests.

## How to play

- **W A S D / arrow keys** — thrust and steer (the ship drifts; plan your burns)
- **Click** — autopilot to that point, or to a system from the sector map
- **E** — scan nearby space to reveal worlds and anomalies (costs fuel)
- **F** — survey: hold still beside a world until the ring completes (costs 1 supply, pays science)
- **Space** — brake
- **M** — sector map · **P** — pause · **H** — help · **U** — sound on/off

Fuel, hull and supplies all run out, and any one of them ends the expedition. Skim a star's corona to refuel at the cost of hull. Derelict hulks carry fuel and salvage, strange signals point at the Beacon, and old ruins pay science with a risk to the hull. Survey five systems to triangulate the Beacon's system, or follow a signal's bearing — then survey the Beacon itself to finish.

## Structure

- `game/index.html` — the page, `game/styles.css` — page chrome
- `game/src/boot.js` — canvas, game loop and key/click wiring
- `game/src/sector.js` — the eight-system sector, grown from one seed
- `game/src/random.js` — seeded random numbers · `game/src/names.js` — system and world names
- `game/src/physics.js` — thrust, drift and autopilot
- `game/src/input.js` — keyboard and mouse · `game/src/audio.js` — synthesized sound
- `game/src/expedition.js` — budgets, scanning, surveying, anomalies, winning
- `game/src/render.js` — everything drawn on the canvas
- `game/src/shots.js` — the four staged scenes used for the screenshots
- `main.ts` — writes the submission output (`game/`, `screenshots/`, `dossier.json`)
- `serve.ts` — local static server

## License

MIT — see [LICENSE](LICENSE).

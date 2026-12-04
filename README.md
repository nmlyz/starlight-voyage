# starlight-voyage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/nmlyz/starlight-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/nmlyz/starlight-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Voyage is a 2D space exploration game that runs offline in a desktop browser. You fly the survey ship SS Meridian across the Veil Sector — eight procedurally generated star systems — scanning worlds, surveying planets, visiting anomalies, and managing fuel, hull and supplies against the clock to find the Beacon of the First Cartographers.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## How it plays

- **Fly** with W A S D or the arrow keys (thrust and steer with real drift), or click anywhere to plot a course and let the autopilot fly it.
- **Scan** with E: a pulse reveals the worlds in range, their type and their survey value. Scanning costs fuel.
- **Survey** with F: hold near a world to survey it. Surveying earns science and costs a sol of supplies.
- **Decide your route**: fuel, hull and supplies are all finite. Skim a star's corona to refuel at the cost of hull; the derelict SS Kestrel carries fuel; the ruins of the First Cartographers carry science and risk.
- **Find the Beacon**: follow the Long Signal, or chart five systems to triangulate its bearing, then survey Beacon Prime in the Veyl's End system to complete the expedition.
- **Sector map** with M shows every system, what is charted, and where your ship is. P pauses, H opens the field manual, X mutes.

Everything — the sector, the planets, the anomalies, the sounds — is generated in code from a single seed, so the same seed always builds the same sector. No network request is made at any point; all art is drawn on canvas and all sound is synthesised with the Web Audio API.

## Layout

- `game/` — the playable game as static files (`index.html`, `styles.css`, `src/`)
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes the dossier
- `screenshots/` — captures of the game running in a desktop browser
- `serve.ts` — a small static server for local play

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=23ae7fx0&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)</sub>

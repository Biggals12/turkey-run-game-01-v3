# ROAST OR RUN — A Turkey's Great Escape

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Biggals12/turkey-run-game-01-v3/rank.svg)](https://make.fun/c/turkey-run-game-01/leaderboard)
[![reward](https://make.fun/badge/turkey-run-game-01/Biggals12/turkey-run-game-01-v3/reward.svg)](https://make.fun/c/turkey-run-game-01)

Thanksgiving is at 6. Dinner is YOU. Run 1,500 metres as Wattle the turkey through six legs — Farmyard, Cornfield, Big Red Barn, Farmhouse Kitchen, Feast Hall and Wildwood — dodging fences, crates, ovens and pine trees, hiding in haystacks, and surviving three bosses: Tractor Otis, Knife Storm Mabel and the Oven Gauntlet.

## How to play

- **← → / A D** — switch lane · **SPACE** — jump (press again mid-air to flap)
- **↓ / S** — duck · **SHIFT** — sprint (stamina) · **H** — hide in a haystack
- **P** — pause · **M** — mute

Collect corn to build a combo multiplier (up to ×2.00), grab golden corn on the risky lanes, and pick 1 of 3 relics at the end of each leg (12 relics: Lucky Feather, Corn Magnet, Wing Wax, Second Wind…). The farmer stalks you from behind — keep the gap open or hear "SPOTTED!". Three modes: Farm Stroll, Thanksgiving Day, Well Done.

## Run it

Static files, no build step, no network requests:

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome. Three.js (r186) is vendored under `game/vendor/three.min.js`.

## Structure

`game/src/` is split into single-job modules: `config` (tuning, legs, relics), `random` (seeded RNG), `audio` (procedural WebAudio), `input`, `turkey` (detailed bird model + animation), `world` (scenery, spawner, collision data), `farmer` (AI + vision cone), `bosses` (3 telegraphed boss sequences), `relics` (12 upgrades + choice), `particles`, `render3d` (camera, lights, sky per leg), `overlay` (HUD + screens), `shots` (deterministic screenshot scenes), `main` (loop + rules + autopilot selftest).

Selftest: open `game/index.html?selftest=1` — the autopilot plays the whole run and reports ESCAPED/CAUGHT.

## License

MIT — see [LICENSE](LICENSE).

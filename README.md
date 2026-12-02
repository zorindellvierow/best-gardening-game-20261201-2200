[![Sunpatch Acres](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/zorindellvierow/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/zorindellvierow/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

# Sunpatch Acres

A 28-day gardening game for the make.fun competition
[Make the best gardening game](https://make.fun/c/best-gardening-game-20261201-2200).
Till the beds, plant seeds, water the crops, harvest and sell — bank **500 coins
by the end of day 28** to win the season.

Four crops (Sunpetal, Carrot, Moonberry, Pumpkin) grow at their own pace and pay
best in their own season across four 7-day seasons: Spring, Summer, Autumn,
Winter. Rain waters the beds for free; a dry crop wilts after two dry days;
weeds take over empty tilled beds. Nothing grows in Winter, so the season is
won in Spring, Summer and Autumn.

## Play

Open `game/index.html` in a browser, or serve it locally:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

- **WASD / arrows** — walk the gardener (or click a plot to walk there)
- **Space** — use the selected tool · **1–4** — pick a tool (hoe, seeds,
  watering can, basket) · **Q / E** — cycle seed · **X** — sell the harvest ·
  **N** — end the day · **M** — mute · **P** — pause
- `?seed=N` fixes the weather and weeds; `?shot=start|play|end&seed=1` stages
  the three screenshot scenes.

## Files

- `game/` — the game: `index.html` plus `src/` (`world.js` rules, `render.js`
  canvas painting, `main.js` boot + loop, `input.js`, `shots.js` screenshot
  staging, `config.js` tuning, `random.js` seeded RNG, `audio.js` synth sound)
- `main.ts` — builds the entry dossier (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `serve.ts` — tiny static server for local play (stdlib only)
- `shots.json` — the three screenshot scenes · `screenshots/` — the shots
- `vendor/makefun-game.ts` — the kit's game shim, unchanged

## Verification (this session)

- Node logic tests: 37/37 pass (`verify-garden-test.mjs` — till/plant/water/
  grow/harvest/sell, error cases, wilt, Winter, full-season autopilot wins
  781 coins on seed 1 and seed 7, lazy player loses at 20)
- Screenshot staging tests: 16/16 pass; end scene banks 781 coins
  (planted 209 · watered 502 · harvested 185 · sold 1151)
- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0; dossier `makefun/dossier/v1`
  with 3 images matching `screenshots/`
- Headless Chromium re-play of all three `?shot` scenes: 0 console errors,
  0 exceptions; scenes read back visually

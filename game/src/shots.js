// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed stretch, steered by a simple autopilot (walk to the plot
// that needs work next — ripe crops first, then thirsty ones, then empty tilled beds, then
// untilled grass — and use the right tool there), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { CROP_ORDER, CROPS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 10;
/** Long enough to cross one night: day-2 beds show sprouts and bushes beside fresh seeds. */
const PLAY_SECONDS = 95;
const END_LIMIT_SECONDS = 3000;
/** How close the gardener must stand to a plot before the autopilot uses its tool. */
const REACH = 30;

/** The seed the pilot prefers: the current season's crop when it has stock, else the cheapest in stock. */
function pickSeed(state, seasonName) {
  const inSeason = CROP_ORDER.find((k) => CROPS[k].season === seasonName && state.seeds[k] > 0);
  if (inSeason) return inSeason;
  return CROP_ORDER.find((k) => state.seeds[k] > 0) ?? CROP_ORDER[0];
}

/**
 * One autopilot decision: the plot to walk to and the tool to use there, or null when the
 * garden needs nothing right now. Ripe crops first, then thirsty crops, then planting, then
 * tilling, then weeding.
 */
function chooseJob(state, seasonName) {
  for (let i = 0; i < state.plots.length; i += 1) {
    const p = state.plots[i];
    if (p.crop && p.growth >= 100) return { index: i, tool: 'basket' };
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    const p = state.plots[i];
    if (p.crop && !p.watered && !p.wilted) return { index: i, tool: 'water' };
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    const p = state.plots[i];
    if (p.tilled && !p.crop && !p.weed && CROP_ORDER.some((k) => state.seeds[k] > 0)) {
      return { index: i, tool: 'seed', seed: pickSeed(state, seasonName) };
    }
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    const p = state.plots[i];
    if (!p.tilled && !p.weed) return { index: i, tool: 'hoe' };
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    if (state.plots[i].weed) return { index: i, tool: 'hoe' };
  }
  return null;
}

/** Walk the gardener one step toward the job's plot; use the tool once close enough. */
function autopilotStep(world, now, seasonName) {
  const state = world.state;
  // Keep the seed shelf stocked while the bank allows it.
  if (CROP_ORDER.every((k) => state.seeds[k] === 0)) {
    const affordable = CROP_ORDER.find((k) => state.coins >= CROPS[k].seedPrice * 5);
    if (affordable) world.buySeeds(affordable);
  }
  const job = chooseJob(state, seasonName);
  if (!job) return world.step(STEP, 0, 0, now);
  const rect = world.plotRect(job.index);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const dx = cx - state.gardener.x;
  const dy = cy - state.gardener.y;
  const dist = Math.hypot(dx, dy);
  if (dist > REACH) {
    return world.step(STEP, dx / dist, dy / dist, now);
  }
  state.gardener.tool = job.tool;
  if (job.seed) state.gardener.seed = job.seed;
  world.useTool(job.index, now);
  if (world.harvestValue() > 0) world.sellAll(now);
  return world.step(STEP, 0, 0, now);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  let now = 0;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      autopilotStep(world, now, world.seasonName());
      now += STEP;
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = autopilotStep(world, now, world.seasonName());
    now += STEP;
    if (world.state.over) break;
    void events;
  }
  const over = world.state.over;
  if (!over && name === 'play') {
    // Pose the gardener with the watering can for the play shot: it is the tool the
    // game opens with, and the shot must show it in hand.
    world.state.gardener.tool = 'water';
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? world.state.coins : 0 };
}

// Sunpatch Acres: the garden's rules. The world knows nothing about the canvas or
// the keyboard; it holds the plots, the gardener, the days and the seasons, and
// answers every action with events the loop turns into sound and messages.

import { BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON, DAY_SECONDS, GOAL_COINS, SEASONS, TOTAL_DAYS } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_TILL = 2;
export const EVENT_WATER = 4;
export const EVENT_HARVEST = 8;
export const EVENT_COIN = 16;
export const EVENT_DAY = 32;
export const EVENT_OVER = 64;
export const EVENT_ERROR = 128;
export const EVENT_WEED = 256;

export const TOOL_HOE = 'hoe';
export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_BASKET = 'basket';

/** Growth points a watered crop gains in one day: 100 over its listed days. */
function dailyGrowth(crop, seasonName) {
  if (seasonName === 'Winter') return 0;
  const base = 100 / crop.days;
  return crop.season === seasonName ? base * 1.5 : base;
}

function freshPlot() {
  return { tilled: false, crop: null, growth: 0, watered: false, dryDays: 0, wilted: false, weed: false };
}

export function createWorld(random) {
  const state = {
    day: 1,
    timeLeft: DAY_SECONDS,
    weather: 'clear',
    coins: 20,
    earnedTotal: 0,
    seeds: { sunpetal: 5, carrot: 5, moonberry: 3, pumpkin: 2 },
    harvest: { sunpetal: 0, carrot: 0, moonberry: 0, pumpkin: 0 },
    plots: [],
    gardener: { x: BEDS.x + 80, y: BEDS.y + BEDS.rows * (BEDS.plotH + BEDS.gapY), tool: TOOL_WATER, seed: 'sunpetal', facing: 1 },
    over: false,
    won: false,
    planted: 0,
    wateredCount: 0,
    harvestedCount: 0,
    soldTotal: 0,
    toast: '',
    toastUntil: 0,
  };
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) state.plots.push(freshPlot());

  function seasonName() {
    return SEASONS[Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON))].name;
  }

  function seasonDay() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }

  function say(message, now) {
    state.toast = message;
    state.toastUntil = now + 2.5;
  }

  function plotRect(index) {
    const col = index % BEDS.cols;
    const row = Math.floor(index / BEDS.cols);
    return {
      x: BEDS.x + col * (BEDS.plotW + BEDS.gapX),
      y: BEDS.y + row * (BEDS.plotH + BEDS.gapY),
      w: BEDS.plotW,
      h: BEDS.plotH,
    };
  }

  function plotAt(px, py) {
    for (let i = 0; i < state.plots.length; i += 1) {
      const r = plotRect(i);
      if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return i;
    }
    return -1;
  }

  function nearestPlot(x, y) {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < state.plots.length; i += 1) {
      const r = plotRect(i);
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      const d = (cx - x) * (cx - x) + (cy - y) * (cy - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  /** Growth stage 0..4 of a plot's crop: seed, sprout, growing, bush, ready. */
  function stageOf(plot) {
    if (!plot.crop) return -1;
    if (plot.growth >= 100) return 4;
    if (plot.growth >= 70) return 3;
    if (plot.growth >= 40) return 2;
    if (plot.growth >= 12) return 1;
    return 0;
  }

  function useTool(index, now) {
    const plot = state.plots[index];
    if (!plot) return { events: EVENT_ERROR, message: '' };
    const tool = state.gardener.tool;
    if (tool === TOOL_HOE) {
      if (plot.weed) {
        plot.weed = false;
        return { events: EVENT_TILL | EVENT_WEED, message: 'Weed pulled.' };
      }
      if (plot.crop) return { events: EVENT_ERROR, message: 'Something is growing there.' };
      if (plot.tilled) return { events: EVENT_ERROR, message: 'Already tilled.' };
      plot.tilled = true;
      return { events: EVENT_TILL, message: 'Soil tilled, ready for seed.' };
    }
    if (tool === TOOL_SEED) {
      if (plot.weed) return { events: EVENT_ERROR, message: 'Pull the weed first (hoe).' };
      if (!plot.tilled) return { events: EVENT_ERROR, message: 'Till the soil first (hoe).' };
      if (plot.crop) return { events: EVENT_ERROR, message: 'Already planted here.' };
      const kind = state.gardener.seed;
      if (state.seeds[kind] <= 0) return { events: EVENT_ERROR, message: `No ${CROPS[kind].name} seeds left — buy more.` };
      state.seeds[kind] -= 1;
      plot.crop = kind;
      plot.growth = 0;
      plot.watered = false;
      plot.dryDays = 0;
      plot.wilted = false;
      state.planted += 1;
      return { events: EVENT_PLANT, message: `${CROPS[kind].name} planted.` };
    }
    if (tool === TOOL_WATER) {
      if (!plot.crop) return { events: EVENT_ERROR, message: 'Nothing to water here.' };
      if (plot.watered) return { events: EVENT_ERROR, message: 'Already watered today.' };
      plot.watered = true;
      plot.wilted = false;
      state.wateredCount += 1;
      return { events: EVENT_WATER, message: 'Watered. It will grow overnight.' };
    }
    // Basket: harvest.
    if (!plot.crop) return { events: EVENT_ERROR, message: 'Nothing to harvest here.' };
    if (plot.growth < 100) return { events: EVENT_ERROR, message: 'Not ripe yet — keep watering.' };
    const kind = plot.crop;
    state.harvest[kind] += 1;
    state.harvestedCount += 1;
    plot.crop = null;
    plot.growth = 0;
    plot.watered = false;
    plot.dryDays = 0;
    plot.wilted = false;
    return { events: EVENT_HARVEST, message: `${CROPS[kind].name} harvested! Sell it with X.` };
  }

  function buySeeds(kind) {
    const price = CROPS[kind].seedPrice * 5;
    if (state.coins < price) return { ok: false, message: `Need ${price} coins for 5 ${CROPS[kind].name} seeds.` };
    state.coins -= price;
    state.seeds[kind] += 5;
    return { ok: true, message: `Bought 5 ${CROPS[kind].name} seeds.` };
  }

  function harvestValue() {
    return CROP_ORDER.reduce((sum, kind) => sum + state.harvest[kind] * CROPS[kind].sellPrice, 0);
  }

  function sellAll(now) {
    const value = harvestValue();
    if (value <= 0) {
      say('Basket is empty — nothing to sell.', now);
      return { events: EVENT_ERROR, value: 0 };
    }
    state.coins += value;
    state.earnedTotal += value;
    state.soldTotal += value;
    for (const kind of CROP_ORDER) state.harvest[kind] = 0;
    return { events: EVENT_COIN, value };
  }

  function pickWeather() {
    const season = seasonName();
    if (season === 'Winter') return random.chance(0.35) ? 'snow' : 'clear';
    const seasonDef = SEASONS.find((s) => s.name === season);
    return random.chance(seasonDef.rain) ? 'rain' : 'clear';
  }

  function endDay(now) {
    const season = seasonName();
    // Overnight growth: only watered crops grow; a dry crop wilts after two dry days.
    for (const plot of state.plots) {
      if (!plot.crop) continue;
      if (plot.watered) {
        plot.growth = Math.min(100, plot.growth + dailyGrowth(CROPS[plot.crop], season));
        plot.dryDays = 0;
      } else {
        plot.dryDays += 1;
        if (plot.dryDays >= 2) plot.wilted = true;
      }
      plot.watered = false;
    }
    // New weeds on tilled, empty beds.
    const empty = state.plots.map((p, i) => (p.tilled && !p.crop && !p.weed ? i : -1)).filter((i) => i >= 0);
    const weedCount = random.range(0, 2);
    for (let n = 0; n < weedCount && empty.length > 0; n += 1) {
      const slot = random.int(empty.length);
      state.plots[empty.splice(slot, 1)[0]].weed = true;
    }
    state.day += 1;
    state.timeLeft = DAY_SECONDS;
    state.weather = pickWeather();
    if (state.weather === 'rain' || state.weather === 'snow') {
      for (const plot of state.plots) if (plot.crop) plot.watered = true;
    }
    if (state.day > TOTAL_DAYS) {
      // The season is over: sell whatever is still in the basket, then judge the bank.
      const value = harvestValue();
      state.coins += value;
      state.earnedTotal += value;
      state.soldTotal += value;
      for (const kind of CROP_ORDER) state.harvest[kind] = 0;
      state.over = true;
      state.won = state.coins >= GOAL_COINS;
      return { events: EVENT_DAY | EVENT_OVER, message: '' };
    }
    const weatherNote = state.weather === 'rain' ? ' Rain is coming — beds water themselves.'
      : state.weather === 'snow' ? ' Snow today — nothing grows.' : '';
    return { events: EVENT_DAY, message: `Day ${state.day} — ${seasonName()} ${seasonDay()}.${weatherNote}` };
  }

  function reset() {
    state.day = 1;
    state.timeLeft = DAY_SECONDS;
    state.weather = 'clear';
    state.coins = 20;
    state.earnedTotal = 0;
    state.seeds = { sunpetal: 5, carrot: 5, moonberry: 3, pumpkin: 2 };
    state.harvest = { sunpetal: 0, carrot: 0, moonberry: 0, pumpkin: 0 };
    state.plots = [];
    for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) state.plots.push(freshPlot());
    state.gardener = { x: BEDS.x + 80, y: BEDS.y + BEDS.rows * (BEDS.plotH + BEDS.gapY), tool: TOOL_WATER, seed: 'sunpetal', facing: 1 };
    state.over = false;
    state.won = false;
    state.planted = 0;
    state.wateredCount = 0;
    state.harvestedCount = 0;
    state.soldTotal = 0;
    state.toast = '';
    state.toastUntil = 0;
  }

  return {
    state,
    seasonName,
    seasonDay,
    plotRect,
    plotAt,
    nearestPlot,
    stageOf,
    useTool,
    buySeeds,
    sellAll,
    harvestValue,
    endDay,
    reset,
    say,
    /** Advance the day clock and move the gardener; returns events for the loop. */
    step(dt, moveX, moveY, now) {
      if (state.over) return EVENT_NONE;
      const g = state.gardener;
      const speed = 260;
      g.x += moveX * speed * dt;
      g.y += moveY * speed * dt;
      if (moveX !== 0) g.facing = moveX > 0 ? 1 : -1;
      g.x = Math.max(BEDS.x - 20, Math.min(BEDS.x + BEDS.cols * (BEDS.plotW + BEDS.gapX), g.x));
      g.y = Math.max(BEDS.y - 30, Math.min(BEDS.y + BEDS.rows * (BEDS.plotH + BEDS.gapY) + 30, g.y));
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        const done = endDay(now);
        if (done.message) say(done.message, now);
        return done.events;
      }
      return EVENT_NONE;
    },
  };
}

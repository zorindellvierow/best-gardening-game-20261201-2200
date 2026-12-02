// Sunpatch Acres: boot and the one loop. Input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the weather and weeds. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import {
  BEST_KEY, BEDS, CROP_ORDER, FIELD, PANEL, STEP, TOOL_ORDER,
} from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_COIN, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER,
  EVENT_PLANT, EVENT_TILL, EVENT_WATER, EVENT_WEED,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_CYCLE_SEED_NEXT, ACTION_CYCLE_SEED_PREV, ACTION_END_DAY,
  ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** The seed panel's rows, in logical coordinates — the same rows the renderer paints. */
const SEED_ROW_TOP = PANEL.y + 42;
const SEED_ROW_H = 34;
const SEED_ROW_STRIDE = 38;
/** The tool bar's slots, in logical coordinates — the same slots the renderer paints. */
const TOOL_BAR_Y = 668;
const TOOL_BAR_X = BEDS.x + (BEDS.cols * (BEDS.plotW + BEDS.gapX) - 10 - (4 * 150 + 3 * 10)) / 2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function resize() {
  canvas.width = Math.max(1, Math.floor(window.innerWidth));
  canvas.height = Math.max(1, Math.floor(window.innerHeight));
}
window.addEventListener('resize', resize);
resize();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    // A late clock: toasts from staging have expired, and the animation is fixed.
    renderer.draw(world.state, scene.screen, scene.best, 10000.0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, FIELD.width, FIELD.height);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let now = 0;
  /** Where a mouse click is sending the gardener, or null. */
  let walkTarget = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each result.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_PLANT) sound.plant();
    if (events & EVENT_TILL) sound.till();
    if (events & EVENT_WATER) sound.water();
    if (events & EVENT_HARVEST) sound.harvest();
    if (events & EVENT_COIN) sound.coin();
    if (events & EVENT_WEED) sound.weed();
    if (events & EVENT_DAY) sound.dayEnd();
    if (events & EVENT_ERROR) sound.error();
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    walkTarget = null;
    screen = SCREEN_PLAY;
    announce('Playing. Till a bed, plant a seed, water it, harvest and sell.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.coins > best) {
      best = world.state.coins;
      saveBest(best);
    }
    if (world.state.won) sound.win();
    announce(world.state.won
      ? `Harvest Festival! You banked ${world.state.coins} coins. Best ${best}.`
      : `Season over. You banked ${world.state.coins} coins. Best ${best}.`);
  }

  function useToolAt(index) {
    const result = world.useTool(index, now);
    if (result.message) world.say(result.message, now);
    playEvents(result.events);
  }

  function endDayEarly() {
    const done = world.endDay(now);
    if (done.message) world.say(done.message, now);
    playEvents(done.events);
    if (done.events & EVENT_OVER) endGame();
    else announce(done.message);
  }

  function clickSeedRow(p) {
    if (p.x < PANEL.x || p.x > PANEL.x + PANEL.w) return false;
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const top = SEED_ROW_TOP + i * SEED_ROW_STRIDE;
      if (p.y >= top && p.y < top + SEED_ROW_H) {
        const bought = world.buySeeds(CROP_ORDER[i]);
        world.say(bought.message, now);
        if (!bought.ok) sound.error();
        else sound.coin();
        return true;
      }
    }
    return false;
  }

  function clickToolBar(p) {
    if (p.y < TOOL_BAR_Y || p.y > TOOL_BAR_Y + 44) return false;
    for (let i = 0; i < TOOL_ORDER.length; i += 1) {
      const slotX = TOOL_BAR_X + i * 160;
      if (p.x >= slotX && p.x < slotX + 150) {
        world.state.gardener.tool = TOOL_ORDER[i];
        return true;
      }
    }
    return false;
  }

  function handleClick(p) {
    if (screen !== SCREEN_PLAY) return;
    if (clickSeedRow(p)) return;
    if (clickToolBar(p)) return;
    const index = world.plotAt(p.x, p.y);
    if (index >= 0) {
      const rect = world.plotRect(index);
      walkTarget = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, plot: index };
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      world.say(muted ? 'Sound off.' : 'Sound on.', now);
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        useToolAt(world.nearestPlot(world.state.gardener.x, world.state.gardener.y));
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_END_DAY) endDayEarly();
      if (actions & ACTION_SELL) {
        const sold = world.sellAll(now);
        playEvents(sold.events);
        if (sold.value > 0) announce(`Sold the harvest for ${sold.value} coins.`);
      }
      if (actions & ACTION_CYCLE_SEED_NEXT || actions & ACTION_CYCLE_SEED_PREV) {
        const order = CROP_ORDER;
        const at = order.indexOf(world.state.gardener.seed);
        const next = (at + (actions & ACTION_CYCLE_SEED_NEXT ? 1 : order.length - 1)) % order.length;
        world.state.gardener.seed = order[next];
        world.state.gardener.tool = 'seed';
      }
      const toolKey = input.takeToolKey();
      if (toolKey !== null) {
        const tool = TOOL_ORDER[Number(toolKey) - 1];
        if (tool) world.state.gardener.tool = tool;
      }
      for (const click of input.takeClicks()) handleClick(click);
    } else {
      input.takeToolKey();
      // A click on the title or game-over screen starts a season, as the overlay says.
      const clicks = input.takeClicks();
      if (clicks.length > 0 && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
        sound.unlock();
        startGame();
      }
    }
  }

  function step() {
    const dir = input.direction();
    let moveX = dir.x;
    let moveY = dir.y;
    if (moveX !== 0 || moveY !== 0) walkTarget = null;
    else if (walkTarget) {
      const g = world.state.gardener;
      const dx = walkTarget.x - g.x;
      const dy = walkTarget.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 26) {
        const plot = walkTarget.plot;
        walkTarget = null;
        useToolAt(plot);
        return;
      }
      moveX = dx / dist;
      moveY = dy / dist;
    }
    const events = world.step(STEP, moveX, moveY, now);
    now += STEP;
    playEvents(events);
    if (events & EVENT_DAY) announce(world.state.toast);
    if (events & EVENT_OVER) endGame();
  }

  function frame(time) {
    requestAnimationFrame(frame);
    accumulator += Math.min((time - last) / 1000, MAX_FRAME);
    last = time;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) {
          // The title garden stands still behind its overlay; only the clock runs.
          now += STEP;
          accumulator -= STEP;
        } else {
          step();
          accumulator -= STEP;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now);
  }

  // Leaving the tab pauses a running game rather than letting daylight burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

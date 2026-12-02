// Sunpatch Acres: every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of daylight in one game day; the day can also be ended early with N. */
export const DAY_SECONDS = 75;

/** Days in each season, and the whole season run the game lasts. */
export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = 28;

/** Coins the gardener must bank by the end of day 28 to win the season. */
export const GOAL_COINS = 500;

/** Garden beds: 4 rows of 6 plots. */
export const BEDS = { cols: 6, rows: 4, x: 250, y: 100, plotW: 150, plotH: 125, gapX: 14, gapY: 14 };

/** The left-hand panel: seed and harvest inventories. */
export const PANEL = { x: 8, y: 72, w: 230, h: 640 };

export const GARDENER = { speed: 260, radius: 22 };

/** Growth stages: 0 seed, 1 sprout, 2 growing, 3 bush, 4 ready to harvest. */
export const STAGES = 5;

export const CROPS = {
  sunpetal: {
    name: 'Sunpetal', kind: 'sunpetal', flower: true,
    days: 3, seedPrice: 2, sellPrice: 6,
    season: 'Spring', blurb: 'Bright petals, quick to bloom.',
    petal: '#ffb62e', centre: '#7a4a12', leaf: '#3f9e4d',
  },
  carrot: {
    name: 'Carrot', kind: 'carrot', flower: false,
    days: 2, seedPrice: 1, sellPrice: 5,
    season: 'Autumn', blurb: 'Sweet roots, patient soil.',
    petal: '#ff7a2e', centre: '#c24e12', leaf: '#57a83e',
  },
  moonberry: {
    name: 'Moonberry', kind: 'moonberry', flower: false,
    days: 4, seedPrice: 4, sellPrice: 12,
    season: 'Summer', blurb: 'Night berries, worth the wait.',
    petal: '#8f7bff', centre: '#3d2f8f', leaf: '#2f7d5b',
  },
  pumpkin: {
    name: 'Pumpkin', kind: 'pumpkin', flower: false,
    days: 5, seedPrice: 6, sellPrice: 20,
    season: 'Autumn', blurb: 'Big and slow, the autumn prize.',
    petal: '#ff8c1a', centre: '#a34d00', leaf: '#2e7d32',
  },
};
export const CROP_ORDER = ['sunpetal', 'carrot', 'moonberry', 'pumpkin'];

export const SEASONS = [
  { name: 'Spring', sky: ['#bfe8ff', '#e8f7d9'], ground: '#7fae5a', tint: '#9ed07e', rain: 0.25 },
  { name: 'Summer', sky: ['#ffe9a8', '#fff6cf'], ground: '#8fae4a', tint: '#b5d67a', rain: 0.2 },
  { name: 'Autumn', sky: ['#ffd9a0', '#ffeecf'], ground: '#a8873f', tint: '#d9a85e', rain: 0.3 },
  { name: 'Winter', sky: ['#dfe9f5', '#f4f7fb'], ground: '#c9d4de', tint: '#e8eef4', rain: 0 },
];

export const TOOLS = {
  hoe: { name: 'Hoe', key: '1', verb: 'Till the soil' },
  seed: { name: 'Seeds', key: '2', verb: 'Plant a seed' },
  water: { name: 'Watering can', key: '3', verb: 'Water the bed' },
  basket: { name: 'Basket', key: '4', verb: 'Harvest ripe crops' },
};
export const TOOL_ORDER = ['hoe', 'seed', 'water', 'basket'];

export const PALETTE = {
  panel: '#2c2118',
  panelEdge: '#6b4a2f',
  text: '#fff8ea',
  muted: '#d8c9a8',
  gold: '#ffcf4d',
  soil: '#5d3d24',
  soilWet: '#3f2a18',
  soilDry: '#7a5233',
  bedEdge: '#8a5a33',
  grass: '#69a84f',
  button: '#4c7a3d',
  buttonEdge: '#2e4d24',
  danger: '#e5534b',
  water: '#4fc3f7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best banked total is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-acres.best-coins';

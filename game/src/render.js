// Sunpatch Acres: everything the eye sees. The renderer owns the canvas and nothing
// else: given a world state, a screen and a clock, it paints the garden, the gardener,
// the inventories, the season calendar and the overlays. It never changes the world.

import {
  BEDS, CROPS, CROP_ORDER, DAY_SECONDS, DAYS_PER_SEASON, FIELD, FONT, GOAL_COINS,
  GARDENER, PALETTE, PANEL, SEASONS, TOOLS, TOOL_ORDER, TOTAL_DAYS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TOP_BAR = 64;
const TOOL_BAR_Y = 668;
const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** Season index (0..3) for a day number. */
function seasonIndex(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // Fixed speckles on the grass so the lawn does not look flat; seeded once.
  const speckles = [];
  {
    let s = 0x12345678;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 160; i += 1) {
      speckles.push({ x: 250 + next() * 970, y: 80 + next() * 580, r: 1 + next() * 2.2, a: 0.08 + next() * 0.14 });
    }
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align = 'left', weight = '400') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function coinIcon(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#a87e1a';
    ctx.stroke();
    text('C', x, y + r * 0.45, r * 1.1, '#7a5a10', 'center', '700');
  }

  /** A small drawing of a tool, centred on (x, y), about `size` pixels across. */
  function drawToolIcon(tool, x, y, size, t) {
    const s = size / 40;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    if (tool === 'hoe') {
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-12, 14);
      ctx.lineTo(10, -10);
      ctx.stroke();
      ctx.fillStyle = '#b9c2cc';
      ctx.beginPath();
      ctx.moveTo(8, -14);
      ctx.lineTo(18, -4);
      ctx.lineTo(10, 2);
      ctx.lineTo(2, -8);
      ctx.closePath();
      ctx.fill();
    } else if (tool === 'seed') {
      ctx.fillStyle = '#a9763f';
      rr(-11, -6, 22, 24, 6);
      ctx.fill();
      ctx.strokeStyle = '#7a5233';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, 2);
      ctx.lineTo(11, 2);
      ctx.stroke();
      ctx.fillStyle = '#5d3d24';
      for (const [dx, dy] of [[-5, -1], [0, -3], [5, -1], [-2, 6], [4, 7]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#7a5233';
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.quadraticCurveTo(0, -16, 6, -6);
      ctx.stroke();
    } else if (tool === 'water') {
      // The watering can: teal body, angled spout with a rose, loop handle.
      ctx.fillStyle = '#2f8f9e';
      rr(-13, -8, 24, 22, 5);
      ctx.fill();
      ctx.strokeStyle = '#2f8f9e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(11, -2);
      ctx.lineTo(20, -12);
      ctx.stroke();
      ctx.fillStyle = '#57b8c7';
      ctx.beginPath();
      ctx.arc(21, -13, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f6a78';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-13, -4);
      ctx.quadraticCurveTo(-21, -4, -20, 4);
      ctx.quadraticCurveTo(-19, 10, -13, 10);
      ctx.stroke();
      if (t !== undefined) {
        // Falling drops under the rose, so the can reads as watering.
        ctx.fillStyle = 'rgba(79, 195, 247, 0.9)';
        for (let i = 0; i < 3; i += 1) {
          const dy = ((t * 60 + i * 9) % 22);
          ctx.beginPath();
          ctx.arc(21 + (i - 1) * 2, -8 + dy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Basket: woven brown bowl, with a crop or two when it holds a harvest.
      ctx.fillStyle = '#a9763f';
      ctx.beginPath();
      ctx.moveTo(-14, -2);
      ctx.lineTo(14, -2);
      ctx.lineTo(10, 14);
      ctx.lineTo(-10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7a5233';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.lineTo(12, 4);
      ctx.moveTo(-11, 9);
      ctx.lineTo(11, 9);
      ctx.stroke();
      ctx.strokeStyle = '#7a5233';
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.quadraticCurveTo(0, -12, 8, -2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** One crop at a growth stage, rooted at (x, y) — the soil line under it. */
  function drawCrop(kind, stage, x, y, wilted, t) {
    const crop = CROPS[kind];
    const sway = Math.sin(t * 1.4 + x * 0.05) * (stage >= 2 ? 2 : 0);
    ctx.save();
    ctx.translate(x + sway, y);
    if (wilted) ctx.globalAlpha = 0.75;
    const leaf = wilted ? '#8a7a55' : crop.leaf;
    const fruit = wilted ? '#9a8a6a' : crop.petal;
    if (stage === 0) {
      ctx.fillStyle = wilted ? '#9a8a6a' : '#4a2f1a';
      for (const dx of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.arc(dx, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage === 1) {
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -12);
      ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.ellipse(-7, -10, 7, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(7, -10, 7, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (stage === 2) {
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      ctx.stroke();
      ctx.fillStyle = leaf;
      for (const [lx, ly, rot] of [[-11, -16, -0.6], [11, -16, 0.6], [-8, -26, -0.4], [8, -26, 0.4]]) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, 9, 4, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const tall = kind === 'pumpkin';
      const h = stage === 3 ? 34 : 40;
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -h);
      ctx.stroke();
      ctx.fillStyle = leaf;
      for (const [lx, ly, rot, rw] of [[-14, -14, -0.6, 12], [14, -14, 0.6, 12], [-12, -28, -0.4, 10], [12, -28, 0.4, 10], [0, -h - 4, 0, 11]]) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, rw, 5, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      if (stage === 4) {
        if (kind === 'sunpetal') {
          for (let i = 0; i < 3; i += 1) {
            const fx = [-16, 4, 16][i];
            const fy = [-h - 8, -h - 16, -h - 6][i];
            drawFlower(fx, fy, fruit, crop.centre, 9);
          }
        } else if (kind === 'pumpkin') {
          ctx.fillStyle = fruit;
          ctx.beginPath();
          ctx.arc(0, -10, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = crop.centre;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -26);
          ctx.lineTo(0, 4);
          ctx.moveTo(-10, -22);
          ctx.quadraticCurveTo(-14, -10, -10, 2);
          ctx.moveTo(10, -22);
          ctx.quadraticCurveTo(14, -10, 10, 2);
          ctx.stroke();
        } else if (kind === 'carrot') {
          ctx.fillStyle = fruit;
          for (const dx of [-12, 0, 12]) {
            ctx.beginPath();
            ctx.moveTo(dx - 5, -4);
            ctx.lineTo(dx + 5, -4);
            ctx.lineTo(dx, 12);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          // Moonberry: a cluster of purple berries.
          ctx.fillStyle = fruit;
          for (const [bx, by] of [[-12, -30], [0, -38], [12, -30], [-6, -22], [8, -20]]) {
            ctx.beginPath();
            ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#d9ccff';
            ctx.beginPath();
            ctx.arc(bx - 1.5, by - 1.5, 1.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = fruit;
          }
        }
      } else if (crop.flower) {
        drawFlower(0, -h - 6, fruit, crop.centre, 6);
      }
    }
    ctx.restore();
  }

  function drawFlower(x, y, petal, centre, r) {
    ctx.fillStyle = petal;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = centre;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWeed(x, y) {
    ctx.strokeStyle = '#2e5d23';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [dx, h, lean] of [[-10, 22, -6], [-3, 30, -1], [5, 26, 3], [12, 18, 7]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y);
      ctx.quadraticCurveTo(x + dx + lean / 2, y - h * 0.6, x + dx + lean, y - h);
      ctx.stroke();
    }
    ctx.fillStyle = '#f4f1e4';
    ctx.beginPath();
    ctx.arc(x + 2, y - 26, 2.5, 0, Math.PI * 2);
    ctx.arc(x - 8, y - 18, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlot(plot, index, season, t) {
    const col = index % BEDS.cols;
    const row = Math.floor(index / BEDS.cols);
    const x = BEDS.x + col * (BEDS.plotW + BEDS.gapX);
    const y = BEDS.y + row * (BEDS.plotH + BEDS.gapY);
    const cx = x + BEDS.plotW / 2;
    const soilY = y + BEDS.plotH - 18;
    rr(x, y, BEDS.plotW, BEDS.plotH, 10);
    ctx.fillStyle = plot.tilled ? (plot.watered ? PALETTE.soilWet : PALETTE.soil) : season.ground;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.bedEdge;
    ctx.stroke();
    if (plot.tilled) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i += 1) {
        const fy = y + (BEDS.plotH / 4) * i;
        ctx.beginPath();
        ctx.moveTo(x + 10, fy);
        ctx.lineTo(x + BEDS.plotW - 10, fy);
        ctx.stroke();
      }
    } else {
      // Untilled grass: a few blades and a speck of clover.
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      for (const [bx, by] of [[x + 24, y + 30], [x + 120, y + 60], [x + 60, y + 96]]) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 3, by - 8);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 3, by - 8);
        ctx.stroke();
      }
    }
    if (plot.weed) drawWeed(cx, soilY);
    else if (plot.crop) {
      const stage = plot.growth >= 100 ? 4 : plot.growth >= 70 ? 3 : plot.growth >= 40 ? 2 : plot.growth >= 12 ? 1 : 0;
      drawCrop(plot.crop, stage, cx, soilY, plot.wilted, t);
    }
    // The stage number, small, so growth is readable at a glance.
    if (plot.crop) {
      const stage = plot.growth >= 100 ? 4 : plot.growth >= 70 ? 3 : plot.growth >= 40 ? 2 : plot.growth >= 12 ? 1 : 0;
      text(`stage ${stage + 1}/5`, x + 10, y + 20, 12, 'rgba(255,248,234,0.85)');
      if (plot.watered) {
        ctx.fillStyle = PALETTE.water;
        ctx.beginPath();
        ctx.arc(x + BEDS.plotW - 16, y + 16, 6, 0, Math.PI * 2);
        ctx.fill();
        text('~', x + BEDS.plotW - 16, y + 20, 11, '#0b3d5c', 'center', '700');
      }
      if (plot.wilted) text('wilted — water it', cx, y + BEDS.plotH - 4, 12, '#ffd27a', 'center', '700');
    }
  }

  function drawGardener(g, harvestTotal, t) {
    const bob = Math.sin(t * 6) * 0; // standing still reads calmer than a bob
    void bob;
    const x = g.x;
    const y = g.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 20, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs and overalls.
    ctx.fillStyle = '#3d5a80';
    rr(x - 12, y - 2, 10, 22, 4);
    ctx.fill();
    rr(x + 2, y - 2, 10, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#4c7a3d';
    rr(x - 15, y - 26, 30, 28, 8);
    ctx.fill();
    // Head and straw hat.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x, y - 36, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath();
    ctx.ellipse(x, y - 44, 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 46, 9, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#a87e1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 45);
    ctx.lineTo(x + 9, y - 45);
    ctx.stroke();
    // The tool in hand, on the facing side — the watering can is the default.
    const hx = x + g.facing * 20;
    drawToolIcon(g.tool, hx, y - 8, 44, g.tool === 'water' ? t : undefined);
    if (g.tool === 'basket' && harvestTotal > 0) {
      ctx.fillStyle = '#ffb62e';
      ctx.beginPath();
      ctx.arc(hx - 4, y - 14, 4, 0, Math.PI * 2);
      ctx.arc(hx + 5, y - 12, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // A straw ring on the ground marks the gardener: no text tag, so nothing ever
    // collides with a plot's stage label overhead.
    ctx.strokeStyle = 'rgba(232,200,90,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 20, 28, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawTopBar(state, season) {
    ctx.fillStyle = 'rgba(20, 26, 16, 0.92)';
    ctx.fillRect(0, 0, FIELD.width, TOP_BAR);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(34, 32, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a10';
    ctx.beginPath();
    ctx.arc(34, 32, 6, 0, Math.PI * 2);
    ctx.fill();
    text('Sunpatch Acres', 54, 40, 26, PALETTE.text, 'left', '700');
    const dayLabel = state.over
      ? `Season over — Day ${TOTAL_DAYS}`
      : `Day ${state.day} of ${TOTAL_DAYS} · ${season.name} · day ${((state.day - 1) % DAYS_PER_SEASON) + 1} of ${DAYS_PER_SEASON}`;
    text(dayLabel, 400, 30, 17, PALETTE.text, 'left', '600');
    const weather = state.weather === 'rain' ? 'Rain — beds water themselves'
      : state.weather === 'snow' ? 'Snow — nothing grows today' : 'Clear skies';
    text(weather, 400, 52, 14, PALETTE.muted);
    // Daylight left in the day.
    ctx.fillStyle = '#3a2f22';
    rr(760, 18, 150, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    const frac = Math.max(0, Math.min(1, state.timeLeft / DAY_SECONDS));
    if (frac > 0) {
      rr(760, 18, 150 * frac, 12, 6);
      ctx.fill();
    }
    text('daylight', 760, 48, 12, PALETTE.muted);
    // Coins and the goal.
    coinIcon(980, 32, 13);
    text(`${state.coins}`, 1000, 39, 22, PALETTE.text, 'left', '700');
    text(`/ ${GOAL_COINS} goal`, 1000 + String(state.coins).length * 13 + 8, 39, 15, PALETTE.muted);
    ctx.fillStyle = '#3a2f22';
    rr(1120, 24, 140, 10, 5);
    ctx.fill();
    ctx.fillStyle = state.coins >= GOAL_COINS ? '#7ed07a' : PALETTE.gold;
    rr(1120, 24, 140 * Math.min(1, state.coins / GOAL_COINS), 10, 5);
    ctx.fill();
  }

  function drawPanel(state, season) {
    const { x, y, w, h } = PANEL;
    ctx.fillStyle = PALETTE.panel;
    rr(x, y, w, h, 12);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    let cy = y + 26;
    text('SEEDS — click a row to buy 5', x + 12, cy, 13, PALETTE.gold, 'left', '700');
    cy += 12;
    for (const kind of CROP_ORDER) {
      const crop = CROPS[kind];
      const selected = state.gardener.seed === kind && state.gardener.tool === 'seed';
      const rowY = cy + 4;
      if (selected) {
        ctx.fillStyle = 'rgba(255, 207, 77, 0.16)';
        rr(x + 6, rowY, w - 12, 34, 6);
        ctx.fill();
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = crop.petal;
      ctx.beginPath();
      ctx.arc(x + 22, rowY + 17, 7, 0, Math.PI * 2);
      ctx.fill();
      text(crop.name, x + 36, rowY + 15, 14, PALETTE.text, 'left', '600');
      text(`${crop.days}d · ${season.name === crop.season ? 'in season!' : crop.season}`, x + 36, rowY + 30, 11, PALETTE.muted);
      text(`x${state.seeds[kind]}`, x + w - 52, rowY + 22, 15, PALETTE.text, 'right', '700');
      text(`${crop.seedPrice * 5}c`, x + w - 12, rowY + 22, 12, PALETTE.muted, 'right');
      cy += 38;
    }
    cy += 10;
    text('HARVEST — press X to sell', x + 12, cy, 13, PALETTE.gold, 'left', '700');
    cy += 12;
    let totalValue = 0;
    for (const kind of CROP_ORDER) {
      const crop = CROPS[kind];
      const rowY = cy + 4;
      ctx.fillStyle = crop.petal;
      ctx.beginPath();
      ctx.arc(x + 22, rowY + 15, 7, 0, Math.PI * 2);
      ctx.fill();
      text(crop.name, x + 36, rowY + 20, 14, PALETTE.text, 'left', '600');
      text(`x${state.harvest[kind]}`, x + w - 52, rowY + 20, 15, PALETTE.text, 'right', '700');
      text(`${crop.sellPrice}c`, x + w - 12, rowY + 20, 12, PALETTE.muted, 'right');
      totalValue += state.harvest[kind] * crop.sellPrice;
      cy += 32;
    }
    text(`Basket value: ${totalValue} coins`, x + 12, cy + 16, 13, totalValue > 0 ? PALETTE.gold : PALETTE.muted, 'left', '700');
    cy += 34;
    // The season calendar: 4 seasons x 7 days, today ringed in gold.
    text('SEASON CALENDAR', x + 12, cy, 13, PALETTE.gold, 'left', '700');
    cy += 10;
    const cell = 22;
    const gap = 3;
    const labelW = 48;
    const calX = x + 12;
    for (let s = 0; s < 4; s += 1) {
      const rowY = cy + 6 + s * (cell + 5);
      text(SEASON_NAMES[s].slice(0, 3), calX, rowY + 16, 12, s === seasonIndex(state.day) ? PALETTE.text : PALETTE.muted, 'left', '700');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayNum = s * DAYS_PER_SEASON + d + 1;
        const cellX = calX + labelW + d * (cell + gap);
        const isToday = dayNum === Math.min(state.day, TOTAL_DAYS);
        const isPast = dayNum < state.day;
        ctx.fillStyle = isToday ? PALETTE.gold : isPast ? '#4a3a28' : '#5d4a33';
        rr(cellX, rowY, cell, cell, 4);
        ctx.fill();
        if (isToday) {
          ctx.strokeStyle = '#fff8ea';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        text(String(dayNum), cellX + cell / 2, rowY + 15, 11, isToday ? '#3a2a10' : PALETTE.text, 'center', isToday ? '700' : '400');
      }
    }
    cy += 4 * (cell + 5) + 14;
    text('WASD / arrows — walk', x + 12, cy, 12, PALETTE.muted);
    text('Space / click — use tool', x + 12, cy + 16, 12, PALETTE.muted);
    text('1-4 tools · Q/E seed · X sell', x + 12, cy + 32, 12, PALETTE.muted);
    text('N end day · M mute · P pause', x + 12, cy + 48, 12, PALETTE.muted);
  }

  function drawToolBar(state) {
    const barW = 4 * 150 + 3 * 10;
    const barX = BEDS.x + (BEDS.cols * (BEDS.plotW + BEDS.gapX) - 10 - barW) / 2;
    for (let i = 0; i < TOOL_ORDER.length; i += 1) {
      const tool = TOOL_ORDER[i];
      const slotX = barX + i * 160;
      const selected = state.gardener.tool === tool;
      ctx.fillStyle = selected ? '#6b4a2f' : 'rgba(20, 26, 16, 0.9)';
      rr(slotX, TOOL_BAR_Y, 150, 44, 8);
      ctx.fill();
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      ctx.stroke();
      drawToolIcon(tool, slotX + 26, TOOL_BAR_Y + 22, 36, undefined);
      text(`${TOOLS[tool].key} ${TOOLS[tool].name}`, slotX + 48, TOOL_BAR_Y + 20, 14, PALETTE.text, 'left', '700');
      text(TOOLS[tool].verb, slotX + 48, TOOL_BAR_Y + 36, 11, PALETTE.muted);
    }
    if (state.gardener.tool === 'seed') {
      const crop = CROPS[state.gardener.seed];
      text(`Seeds: ${crop.name} — Q/E to change`, barX + barW + 16, TOOL_BAR_Y + 28, 13, crop.petal, 'left', '700');
    }
  }

  function drawWeather(state, t) {
    if (state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(180, 210, 240, 0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 48; i += 1) {
        const rx = (i * 173 + t * 420) % FIELD.width;
        const ry = (i * 97 + t * 760) % FIELD.height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 14);
        ctx.stroke();
      }
    } else if (state.weather === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 60; i += 1) {
        const sx = (i * 211 + t * 40) % FIELD.width;
        const sy = (i * 131 + t * 60) % FIELD.height;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawGarden(state, t, now) {
    const season = SEASONS[seasonIndex(state.day)];
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, season.sky[0]);
    sky.addColorStop(1, season.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Lawn.
    ctx.fillStyle = season.ground;
    ctx.fillRect(0, TOP_BAR, FIELD.width, FIELD.height - TOP_BAR);
    for (const s of speckles) {
      ctx.fillStyle = `rgba(0,0,0,${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // A fence around the beds, for a garden feel.
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.strokeRect(BEDS.x - 14, BEDS.y - 14, BEDS.cols * (BEDS.plotW + BEDS.gapX) - BEDS.gapX + 28, BEDS.rows * (BEDS.plotH + BEDS.gapY) - BEDS.gapY + 28);
    for (let i = 0; i < state.plots.length; i += 1) drawPlot(state.plots[i], i, season, t);
    const harvestTotal = CROP_ORDER.reduce((sum, k) => sum + state.harvest[k], 0);
    drawGardener(state.gardener, harvestTotal, t);
    drawWeather(state, t);
    drawTopBar(state, season);
    drawPanel(state, season);
    drawToolBar(state);
    if (state.toast && now < state.toastUntil) {
      ctx.font = `600 16px ${FONT}`;
      const w = ctx.measureText(state.toast).width + 32;
      ctx.fillStyle = 'rgba(20, 26, 16, 0.9)';
      rr((FIELD.width - w) / 2, 636, w, 30, 15);
      ctx.fill();
      text(state.toast, FIELD.width / 2, 656, 16, PALETTE.text, 'center', '600');
    }
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(16, 20, 14, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 640;
    const h = 120 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    rr(x, y, w, h, 16);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    ctx.stroke();
    text(title, FIELD.width / 2, y + 52, 34, accent, 'center', '800');
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, y + 92 + i * 30, 17, line.color ?? PALETTE.text, 'center', line.bold ? '700' : '400');
    });
  }

  return {
    /** Paint one frame. `now` is seconds on the game's clock (toast timing, animation). */
    draw(state, screen, best, now) {
      const t = now;
      const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
      const ox = (canvas.width - FIELD.width * scale) / 2;
      const oy = (canvas.height - FIELD.height * scale) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#241a12';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      drawGarden(state, t, now);
      if (screen === SCREEN_TITLE) {
        drawOverlay('Sunpatch Acres', [
          { text: 'A 28-day garden: till, plant, water, harvest, sell.', color: PALETTE.text },
          { text: `Bank ${GOAL_COINS} coins by the end of day ${TOTAL_DAYS} to win the season.`, color: PALETTE.gold, bold: true },
          { text: 'WASD walk · Space use tool · 1-4 tools · Q/E seed · X sell · N end day', color: PALETTE.muted },
          ...(best > 0 ? [{ text: `Best banked so far: ${best} coins`, color: PALETTE.text }] : []),
          { text: 'Press Space or click to start', color: PALETTE.text, bold: true },
        ], PALETTE.gold);
      } else if (screen === SCREEN_PAUSED) {
        drawOverlay('Paused', [
          { text: 'The garden waits for you.', color: PALETTE.muted },
          { text: 'Press P or Space to keep gardening', color: PALETTE.text, bold: true },
        ], PALETTE.muted);
      } else if (screen === SCREEN_OVER) {
        const won = state.won;
        drawOverlay(won ? 'Harvest Festival!' : 'Season Over', [
          { text: won ? `You banked ${state.coins} coins — past the ${GOAL_COINS} goal!` : `You banked ${state.coins} coins — the goal was ${GOAL_COINS}.`, color: won ? '#7ed07a' : PALETTE.text, bold: true },
          { text: `Planted ${state.planted} · watered ${state.wateredCount} · harvested ${state.harvestedCount} · sold ${state.soldTotal} coins`, color: PALETTE.muted },
          ...(best > 0 ? [{ text: `Best banked so far: ${best} coins`, color: PALETTE.text }] : []),
          { text: 'Press Space to plant a new season', color: PALETTE.text, bold: true },
        ], won ? '#7ed07a' : PALETTE.danger);
      }
    },
  };
}

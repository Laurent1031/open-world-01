// hud.js — everything the courier reads: the quest panel, compass,
// minimap, the full map of the vale, prompts, toasts, and the title,
// pause and festival screens. The map is drawn from the same road graph
// and geography as the world, so it can never lie about the land.

import {
  WORLD_W, WORLD_H, LANDMARKS, EDGES, FIELDS, riverCenterX, coastX,
  landmarkById, clamp,
} from './world.js';
import { QUEST_TITLE, QUEST_STEPS, currentStep, litLandmarks } from './quests.js';
import { VIEW_W, VIEW_H, roundRect } from './render.js';
import { weatherLabel } from './weather.js';

const INK = '#fff6dd';
const GOLD = '#ffd94d';
const PANEL = 'rgba(22,36,28,0.86)';
const PANEL_EDGE = 'rgba(255,217,77,0.5)';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY + lineHeight;
}

const metres = (worldUnits) => `${Math.round(worldUnits / 10)} m`;

// ------------------------------------------------------------- main HUD

export function drawHud(ctx, state) {
  drawQuestPanel(ctx, state);
  drawCompass(ctx, state);
  drawSkyChip(ctx, state);
  drawMinimap(ctx, state);
  drawStatusBar(ctx, state);
  if (state.dialogue && state.elapsed < state.dialogue.until) {
    drawSpeechBubble(ctx, state);
  }
  if (state.promptText) drawPrompt(ctx, state.promptText);
  if (state.toast && state.elapsed < state.toast.until) drawToast(ctx, state.toast.text);
  drawObjectiveArrow(ctx, state);
}

// Time of day, weather and sound state on one small chip under the
// compass: a sun/moon arc dot, the clock, and what the sky is doing.
function drawSkyChip(ctx, state) {
  const cx = VIEW_W / 2 + 24;
  panel(ctx, cx - 118, 84, 236, 36, 18);
  const hour = state.clock;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  const clockText = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const isDay = hour > 6.2 && hour < 18.6;
  ctx.fillStyle = isDay ? GOLD : '#cdd8ff';
  ctx.beginPath();
  ctx.arc(cx - 88, 102, 8, 0, Math.PI * 2);
  ctx.fill();
  if (!isDay) {
    ctx.fillStyle = 'rgba(22,36,28,0.92)';
    ctx.beginPath();
    ctx.arc(cx - 84, 99, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${clockText} · ${weatherLabel(state)} · ${state.soundOn ? '♪ on' : '♪ off'}`,
    cx - 70, 103,
  );
  ctx.textBaseline = 'alphabetic';
}

// A villager's words, in a bubble over their head with their name.
function drawSpeechBubble(ctx, state) {
  const d = state.dialogue;
  const cam = state.camera;
  const sx = (d.x - cam.x) * cam.zoom + VIEW_W / 2;
  const sy = (d.y - cam.y) * cam.zoom + VIEW_H / 2;
  ctx.font = '16.5px Georgia, serif';
  const maxW = 330;
  // Measure wrapped height first so the bubble fits its words.
  const words = d.text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW - 36 && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  const w = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 40);
  const h = 34 + lines.length * 21;
  const x = clamp(sx - w / 2, 16, VIEW_W - w - 16);
  const y = clamp(sy - 118 - h, 130, VIEW_H - h - 120);
  ctx.fillStyle = 'rgba(255,250,235,0.96)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,84,32,0.75)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  // Tail down toward the speaker.
  ctx.fillStyle = 'rgba(255,250,235,0.96)';
  ctx.beginPath();
  ctx.moveTo(clamp(sx, x + 24, x + w - 24) - 9, y + h - 2);
  ctx.lineTo(clamp(sx, x + 24, x + w - 24) + 9, y + h - 2);
  ctx.lineTo(clamp(sx, x + 24, x + w - 24), y + h + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5a08';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(d.name.toUpperCase(), x + 18, y + 24);
  ctx.fillStyle = '#2c2416';
  ctx.font = '16.5px Georgia, serif';
  lines.forEach((l, i) => ctx.fillText(l, x + 18, y + 48 + i * 21));
}

function drawQuestPanel(ctx, state) {
  const step = currentStep(state);
  panel(ctx, 22, 22, 424, step ? 190 : 150);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`◆ ${QUEST_TITLE.toUpperCase()}`, 44, 54);
  if (!step) {
    ctx.fillStyle = INK;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('The vale is lit, end to end.', 44, 96);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = '#d8e6c8';
    ctx.fillText('Free roam: glow-stars, roads and dusk are yours.', 44, 126);
    return;
  }
  ctx.fillStyle = INK;
  ctx.font = 'bold 25px Georgia, serif';
  const afterTitle = wrapText(ctx, step.title, 44, 88, 384, 30);
  ctx.font = '16.5px Georgia, serif';
  ctx.fillStyle = '#d8e6c8';
  wrapText(ctx, step.detail, 44, afterTitle + 4, 384, 21);
  // Progress pips and the distance still to travel, along the roads.
  const pipY = 186;
  QUEST_STEPS.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(56 + i * 30, pipY, i === state.questIndex ? 10 : 7, 0, Math.PI * 2);
    ctx.fillStyle = i < state.questIndex ? GOLD : i === state.questIndex ? '#ffb84d' : 'rgba(255,246,221,0.3)';
    ctx.fill();
    if (i === state.questIndex) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${state.questIndex + 1} / ${QUEST_STEPS.length} · ${metres(state.routeDistance)} by road`, 424, pipY + 7);
  ctx.textAlign = 'left';
}

// A compass strip: landmark initials sit at their true bearing from the
// courier, the golden diamond is the objective.
function drawCompass(ctx, state) {
  const cx = VIEW_W / 2 + 24;
  const w = 372;
  panel(ctx, cx - w / 2, 22, w, 52, 26);
  const heading = state.heading; // radians, 0 = east
  const toStrip = (angle) => {
    let rel = angle - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    return rel; // -PI..PI, 0 = straight ahead
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cardinals = [[-Math.PI / 2, 'N'], [0, 'E'], [Math.PI / 2, 'S'], [Math.PI, 'W']];
  for (const [angle, label] of cardinals) {
    const rel = toStrip(angle);
    if (Math.abs(rel) > 1.45) continue;
    const x = cx + (rel / 1.45) * (w / 2 - 26);
    ctx.fillStyle = label === 'N' ? '#ff9e7a' : INK;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(label, x, 49);
  }
  const step = currentStep(state);
  for (const lm of LANDMARKS) {
    const angle = Math.atan2(lm.y - state.player.y, lm.x - state.player.x);
    const rel = toStrip(angle);
    if (Math.abs(rel) > 1.45) continue;
    const x = cx + (rel / 1.45) * (w / 2 - 26);
    const isTarget = step && step.landmark === lm.id;
    ctx.fillStyle = isTarget ? GOLD : 'rgba(216,230,200,0.85)';
    ctx.beginPath();
    if (isTarget) {
      ctx.moveTo(x, 34); ctx.lineTo(x + 8, 48); ctx.lineTo(x, 62); ctx.lineTo(x - 8, 48);
      ctx.closePath();
    } else {
      ctx.arc(x, 48, 4, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(cx, 30); ctx.lineTo(cx - 6, 40); ctx.lineTo(cx + 6, 40);
  ctx.closePath();
  ctx.fill();
}

// ------------------------------------------------------------------- maps

// Draws the vale into a rectangle: sea, river, forest, highland, fields,
// roads, landmarks, route, waypoint, cart and courier. Used at two
// sizes — the corner minimap and the full map — so both always agree.
function drawValeMap(ctx, state, x, y, w, h, detailed) {
  const sx = (wx) => x + (wx / WORLD_W) * w;
  const sy = (wy) => y + (wy / WORLD_H) * h;
  ctx.save();
  roundRect(ctx, x, y, w, h, detailed ? 14 : 12);
  ctx.clip();

  ctx.fillStyle = '#7fb95c';
  ctx.fillRect(x, y, w, h);
  // Forest and highland washes.
  ctx.fillStyle = 'rgba(62,110,62,0.55)';
  ctx.beginPath(); ctx.ellipse(sx(950), sy(640), w * 0.27, h * 0.26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(176,158,112,0.75)';
  ctx.beginPath(); ctx.ellipse(sx(3020), sy(2180), w * 0.2, h * 0.21, 0, 0, Math.PI * 2); ctx.fill();
  // Fields.
  ctx.fillStyle = 'rgba(217,164,65,0.8)';
  for (const f of FIELDS) ctx.fillRect(sx(f.x), sy(f.y), (f.w / WORLD_W) * w, (f.h / WORLD_H) * h);
  if (detailed) {
    // Tree-dots in the forest and crags on the highland, so the map's
    // empty washes read as places.
    ctx.fillStyle = 'rgba(38,84,44,0.8)';
    for (let i = 0; i < 150; i++) {
      const fx = 240 + ((i * 733) % 1650);
      const fy = 200 + ((i * 389) % 1080);
      ctx.beginPath();
      ctx.moveTo(sx(fx), sy(fy) - 7);
      ctx.lineTo(sx(fx) - 5, sy(fy) + 5);
      ctx.lineTo(sx(fx) + 5, sy(fy) + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(110,104,92,0.85)';
    for (let i = 0; i < 46; i++) {
      const hx = 2520 + ((i * 521) % 980);
      const hy = 1720 + ((i * 307) % 780);
      ctx.beginPath();
      ctx.moveTo(sx(hx), sy(hy) - 8);
      ctx.lineTo(sx(hx) - 8, sy(hy) + 6);
      ctx.lineTo(sx(hx) + 8, sy(hy) + 6);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Sea and shore.
  ctx.beginPath();
  ctx.moveTo(sx(coastX(0)), y);
  for (let wy = 0; wy <= WORLD_H; wy += 90) ctx.lineTo(sx(coastX(wy)), sy(wy));
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fillStyle = '#3d84a8';
  ctx.fill();
  // River.
  ctx.beginPath();
  for (let wy = 0; wy <= WORLD_H; wy += 60) {
    const px = sx(riverCenterX(wy));
    if (wy === 0) ctx.moveTo(px, sy(wy)); else ctx.lineTo(px, sy(wy));
  }
  ctx.strokeStyle = '#4d9db8';
  ctx.lineWidth = detailed ? 13 : 7;
  ctx.lineCap = 'round';
  ctx.stroke();
  if (detailed) {
    ctx.fillStyle = 'rgba(255,246,221,0.92)';
    ctx.font = 'italic bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(sx(riverCenterX(1500)) - 26, sy(1500));
    ctx.rotate(Math.PI / 2 - 0.12);
    ctx.fillText('River Liss', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(sx(3620), sy(1350));
    ctx.rotate(Math.PI / 2);
    ctx.fillText('the Shimmering Sea', 0, 0);
    ctx.restore();
    // Region names carry a pale halo so tree-dots never eat the words.
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(240,246,220,0.75)';
    ctx.fillStyle = 'rgba(30,66,36,0.97)';
    ctx.strokeText('Pinewood', sx(430), sy(1080));
    ctx.fillText('Pinewood', sx(430), sy(1080));
    ctx.fillStyle = 'rgba(84,70,44,0.97)';
    ctx.strokeText('the Highland', sx(2950), sy(2590));
    ctx.fillText('the Highland', sx(2950), sy(2590));
  }
  // Roads.
  ctx.strokeStyle = '#e8d09e';
  ctx.lineWidth = detailed ? 6 : 3.4;
  for (const e of EDGES) {
    ctx.beginPath();
    ctx.moveTo(sx(e.a.x), sy(e.a.y));
    ctx.lineTo(sx(e.b.x), sy(e.b.y));
    ctx.stroke();
  }
  // The golden route to the objective.
  if (state.route && state.route.length > 1 && state.mode !== 'complete') {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = detailed ? 7 : 4;
    ctx.setLineDash(detailed ? [14, 10] : [8, 6]);
    ctx.lineDashOffset = -state.elapsed * 30;
    ctx.beginPath();
    state.route.forEach((p, i) => {
      if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Waypoint flag.
  if (state.waypoint) {
    ctx.fillStyle = '#35b6d9';
    const wx = sx(state.waypoint.x), wy = sy(state.waypoint.y);
    ctx.beginPath();
    ctx.moveTo(wx, wy - 12); ctx.lineTo(wx + 13, wy - 7); ctx.lineTo(wx, wy - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(wx - 1.5, wy - 12, 3, 14);
  }
  // Landmarks: lit ones gold, the objective ringed and pulsing.
  const lit = litLandmarks(state);
  const step = currentStep(state);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const lm of LANDMARKS) {
    const px = sx(lm.x), py = sy(lm.y);
    const isTarget = step && step.landmark === lm.id;
    if (isTarget) {
      const pulse = 1 + Math.sin(state.elapsed * 3) * 0.18;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(px, py, (detailed ? 17 : 12) * pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = lit.has(lm.id) ? GOLD : isTarget ? '#ffb84d' : '#fff6dd';
    ctx.strokeStyle = 'rgba(60,40,10,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, detailed ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (detailed) {
      // Hand-tuned label seats so neighbours never collide: the
      // lighthouse label sits below its dot, clear of Starfall's.
      const seat = {
        beacon: [6, 34], starfall: [-16, -28], pagoda: [0, -30],
        sunfield: [0, -30], emberwick: [-8, -30],
      }[lm.id] || [0, -28];
      const found = !state.discovered || state.discovered.has(lm.id);
      const label = found ? lm.name : `${lm.name} ?`;
      ctx.font = 'bold 19px Georgia, serif';
      const labelW = ctx.measureText(label).width + 18;
      const labelX = clamp(px + seat[0], x + labelW / 2 + 4, x + w - labelW / 2 - 4);
      const labelY = clamp(py + seat[1], y + 18, y + h - 18);
      ctx.fillStyle = isTarget
        ? 'rgba(122,74,8,0.96)'
        : found ? 'rgba(24,38,30,0.88)' : 'rgba(70,76,66,0.82)';
      roundRect(ctx, labelX - labelW / 2, labelY - 14, labelW, 28, 14);
      ctx.fill();
      ctx.fillStyle = isTarget ? '#ffe9a8' : found ? INK : '#d5dbc8';
      ctx.fillText(label, labelX, labelY + 1);
    }
  }
  // Cart and courier.
  if (!state.cart.riding) {
    ctx.fillStyle = '#b5502f';
    ctx.beginPath(); ctx.arc(sx(state.cart.x), sy(state.cart.y), detailed ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
  }
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.heading + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1d4e5e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, detailed ? -13 : -10);
  ctx.lineTo(detailed ? 9 : 7, detailed ? 10 : 8);
  ctx.lineTo(0, detailed ? 4 : 3);
  ctx.lineTo(detailed ? -9 : -7, detailed ? 10 : 8);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();

  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, detailed ? 14 : 12);
  ctx.stroke();
}

function drawMinimap(ctx, state) {
  const w = 252, h = 180;
  const x = VIEW_W - w - 22, y = 22;
  panel(ctx, x - 8, y - 8, w + 16, h + 44, 16);
  drawValeMap(ctx, state, x, y, w, h, false);
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN VALE', x + 2, y + h + 28);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.fillText('M — full map', x + w - 2, y + h + 28);
  ctx.textAlign = 'left';
  // North arrow.
  ctx.fillStyle = '#ff9e7a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('N ↑', x + 10, y + 24);
}

// The full map: the vale, the route, and the festival ledger beside it.
export function drawBigMap(ctx, state) {
  // Near-opaque: the world behind must not ghost through the map.
  ctx.fillStyle = 'rgba(10,19,14,0.96)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#16241c'; // solid under the panel: no ghosting
  roundRect(ctx, 56, 40, VIEW_W - 112, VIEW_H - 80, 22);
  ctx.fill();
  panel(ctx, 56, 40, VIEW_W - 112, VIEW_H - 80, 22);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Map of Lantern Vale', 92, 96);
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Golden dashes: your road route.  Click the world to set a waypoint flag.', 92, 124);

  drawValeMap(ctx, state, 92, 144, 760, 540, true);

  // Festival ledger.
  const lx = 892;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(QUEST_TITLE.toUpperCase(), lx, 172);
  QUEST_STEPS.forEach((step, i) => {
    const y = 208 + i * 58;
    const done = i < state.questIndex;
    const active = i === state.questIndex;
    ctx.beginPath();
    ctx.arc(lx + 12, y - 6, 11, 0, Math.PI * 2);
    ctx.fillStyle = done ? GOLD : active ? '#ffb84d' : 'rgba(255,246,221,0.22)';
    ctx.fill();
    ctx.fillStyle = '#22301f';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : String(i + 1), lx + 12, y - 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = done ? '#a9c48e' : active ? INK : '#b9c8ab';
    ctx.font = active ? 'bold 18.5px Georgia, serif' : '17px Georgia, serif';
    wrapText(ctx, step.title, lx + 36, y, 252, 21);
  });
  const legendY = 208 + QUEST_STEPS.length * 58 + 14;
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '16.5px Georgia, serif';
  ctx.fillText(`★ Glow-stars found: ${state.starsCollected.size} / 18`, lx, legendY);
  const foundCount = state.discovered ? state.discovered.size : 7;
  ctx.fillText(`◆ Landmarks discovered: ${foundCount} / 7`, lx, legendY + 28);
  ctx.fillText(
    state.cart.riding ? 'Riding the lantern cart' : 'On foot — cart waits where you left it',
    lx, legendY + 56,
  );
  // Scale bar under the map: 100 m of road, honest to the graph.
  const barW = (1000 / WORLD_W) * 760;
  ctx.strokeStyle = '#d8e6c8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(92, 712);
  ctx.lineTo(92 + barW, 712);
  ctx.moveTo(92, 704); ctx.lineTo(92, 720);
  ctx.moveTo(92 + barW, 704); ctx.lineTo(92 + barW, 720);
  ctx.stroke();
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('100 m', 100 + barW, 718);
  ctx.fillText(`Sky: ${weatherLabel(state)}`, 92 + barW + 90, 718);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('M or Esc — back to the road', lx, VIEW_H - 76);
}

// ------------------------------------------------------------ status & co

function drawStatusBar(ctx, state) {
  panel(ctx, 22, VIEW_H - 92, 430, 70, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(`★ ${state.starsCollected.size} / 18`, 44, VIEW_H - 50);
  ctx.fillStyle = INK;
  ctx.font = '17px Georgia, serif';
  const step = currentStep(state);
  const carrying = step ? step.carry : 'Festival complete';
  const travel = state.cart.riding
    ? (state.onRoadNow ? 'Cart · fast on roads' : 'Cart · slow off-road')
    : 'On foot';
  ctx.fillText(`${travel} · ${carrying}`, 140, VIEW_H - 50);
  // Stamina for sprinting on foot.
  ctx.fillStyle = 'rgba(255,246,221,0.22)';
  roundRect(ctx, 44, VIEW_H - 38, 250, 9, 5);
  ctx.fill();
  ctx.fillStyle = state.stamina > 0.25 ? '#7bc950' : '#e4572e';
  roundRect(ctx, 44, VIEW_H - 38, 250 * clamp(state.stamina, 0, 1), 9, 5);
  ctx.fill();
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText('stamina', 306, VIEW_H - 29);

  panel(ctx, VIEW_W - 452, VIEW_H - 92, 430, 70, 16);
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '16.5px Georgia, serif';
  ctx.fillText('WASD move · Shift sprint · E talk / cart / light', VIEW_W - 430, VIEW_H - 58);
  ctx.fillText('M map · Click waypoint · Wheel zoom · N sound · P pause', VIEW_W - 430, VIEW_H - 32);
}

function drawPrompt(ctx, text) {
  ctx.font = 'bold 22px Georgia, serif';
  const w = ctx.measureText(text).width + 64;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H - 168;
  panel(ctx, x, y, w, 54, 27);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, y + 28);
  ctx.textBaseline = 'alphabetic';
}

function drawToast(ctx, text) {
  ctx.font = 'bold 23px Georgia, serif';
  const w = Math.min(ctx.measureText(text).width + 72, VIEW_W - 160);
  const x = VIEW_W / 2 - w / 2;
  panel(ctx, x, 92, w, 56, 28);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, 121);
  ctx.textBaseline = 'alphabetic';
}

// When the objective is off-screen, a golden arrow at the frame's edge
// keeps the courier oriented without forcing the map open.
function drawObjectiveArrow(ctx, state) {
  const step = currentStep(state);
  if (!step || state.mode !== 'play') return;
  const target = landmarkById(step.landmark);
  const cam = state.camera;
  const sx = (target.x - cam.x) * cam.zoom + VIEW_W / 2;
  const sy = (target.y - cam.y) * cam.zoom + VIEW_H / 2;
  if (sx > 70 && sx < VIEW_W - 70 && sy > 70 && sy < VIEW_H - 70) return;
  const angle = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
  const ex = clamp(sx, 118, VIEW_W - 118); // label stays inside the frame
  let ey = clamp(sy, 150, VIEW_H - 130);
  if (ex > VIEW_W - 300 && ey < 300) ey = 312; // never hide under the minimap
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = '#8a5a08';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${target.short} · ${metres(state.routeDistance)}`, ex, ey + 38);
}

// ---------------------------------------------------------------- screens

export function drawTitle(ctx, state) {
  const gradient = ctx.createLinearGradient(0, 0, 720, 0);
  gradient.addColorStop(0, 'rgba(16,30,22,0.93)');
  gradient.addColorStop(0.78, 'rgba(16,30,22,0.82)');
  gradient.addColorStop(1, 'rgba(16,30,22,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 760, VIEW_H);

  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('A N   O P E N - W O R L D   C O U R I E R   A D V E N T U R E', 64, 108);
  ctx.fillStyle = INK;
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('Lantern Vale', 60, 182);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#d8e6c8';
  wrapText(ctx,
    'One valley, six landmarks, a crate of unlit festival lanterns — and dusk coming on. ' +
    'Cross the vale on foot or by lantern cart, choose your roads, and light every landmark before the festival.',
    64, 228, 560, 28);

  ctx.fillStyle = GOLD;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('THE FESTIVAL ROUTE', 64, 348);
  ctx.font = '18px Georgia, serif';
  const stops = ['Emberwick Village', 'Pinewatch Tower', 'Windmill Crossroads',
    'Beacon Point Lighthouse', 'Lantern Pagoda', 'Sunfield Farm'];
  stops.forEach((name, i) => {
    ctx.fillStyle = '#d8e6c8';
    ctx.fillText(`${i + 1}.  ${name}`, 84, 382 + i * 30);
  });

  ctx.fillStyle = GOLD;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('HOW TO TRAVEL', 64, 586);
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('WASD / arrows — walk        Shift — sprint', 64, 618);
  ctx.fillText('E — talk, light, ride the cart    M — map', 64, 648);
  ctx.fillText('Click — set a waypoint flag    Wheel — zoom', 64, 678);

  const pulse = 0.72 + 0.28 * Math.sin(state.elapsed * 2.6);
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('Click or press Enter to begin  →', 64, 744);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(12,22,17,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 270, VIEW_H / 2 - 170, 540, 340, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2 - 92);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#d8e6c8';
  const lines = [
    'WASD / arrows — walk · Shift — sprint',
    'E — talk, light beacons, ride the cart',
    'M — map of the vale · Click — waypoint',
    'Wheel — zoom · P / Esc — resume',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 34 + i * 36));
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('Press P to keep travelling', VIEW_W / 2, VIEW_H / 2 + 132);
}

export function drawComplete(ctx, state) {
  ctx.fillStyle = 'rgba(14,20,34,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 340, 150, 680, 430, 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('✦  T H E   F E S T I V A L   O F   L A N T E R N S  ✦', VIEW_W / 2, 216);
  ctx.fillStyle = INK;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The vale is lit!', VIEW_W / 2, 282);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#d8e6c8';
  wrapTextCentered(ctx,
    'From Pinewatch to Beacon Point, every landmark you visited ' +
    'now answers the others with light. Emberwick dances tonight because you crossed the valley.',
    VIEW_W / 2, 330, 560, 29);
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  ctx.fillStyle = INK;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText(
    `★ ${state.starsCollected.size} / 18 glow-stars    ·    ${minutes}:${String(seconds).padStart(2, '0')} on the road`,
    VIEW_W / 2, 452,
  );
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Enter — new festival run      Esc — keep exploring', VIEW_W / 2, 522);
}

function wrapTextCentered(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, cursorY);
}

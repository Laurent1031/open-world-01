// weather.js — the vale's sky at work: cloud shadows drifting over the
// meadows, a shower cell that wanders the valley and rains where it
// passes, a flock of birds crossing in a loose V, and butterflies
// working the flowers by day. Weather is a route choice too: rain
// slows the cart off-road and sends the birds quiet, so the roads
// earn their keep. Everything is a function of elapsed time, so the
// staged screenshots show the same sky every render.

import { WORLD_W, WORLD_H, clamp, makeRng } from './world.js';

export function makeWeather() {
  return { rain: 0, showerX: 2400, showerY: 900, label: 'Fair' };
}

// One shower cell circles the vale on a slow Lissajous; rain falls
// when the courier stands inside it. Fair most of the day.
export function updateWeather(state) {
  const t = state.elapsed;
  const w = state.weather;
  w.showerX = WORLD_W / 2 + Math.sin(t * 0.011) * 1350;
  w.showerY = WORLD_H / 2 + Math.cos(t * 0.0083) * 850;
  const dx = state.player.x - w.showerX;
  const dy = state.player.y - w.showerY;
  const inside = clamp(1 - Math.hypot(dx, dy) / 780, 0, 1);
  const breathing = 0.55 + 0.45 * Math.sin(t * 0.05);
  w.rain = state.rainOverride !== undefined
    ? state.rainOverride
    : clamp(inside * breathing * 1.4, 0, 1);
  w.label = w.rain > 0.55 ? 'Rain shower'
    : w.rain > 0.18 ? 'Light rain'
      : state.warmth > 0.45 ? 'Golden dusk'
        : state.darkness > 0.6 ? 'Clear night' : 'Fair';
  return w;
}

export function weatherLabel(state) {
  return state.weather ? state.weather.label : 'Fair';
}

// Cloud shadows: soft dark ellipses sliding east, offset from where
// the clouds would be so the light feels slanted. World space.
export function drawCloudShadows(ctx, state, left, top, w, h) {
  if (state.darkness > 0.55) return;
  const rng = makeRng(20261226);
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const speed = 26 + rng() * 22;
    const span = WORLD_W + 1400;
    const x = ((rng() * span + state.elapsed * speed) % span) - 700;
    const y = rng() * WORLD_H + Math.sin(state.elapsed * 0.05 + i * 2.1) * 60;
    const rx = 300 + rng() * 380;
    const ry = rx * 0.42;
    if (x < left - rx || x > left + w + rx || y < top - ry || y > top + h + ry) continue;
    const shade = ctx.createRadialGradient(x, y, rx * 0.15, x, y, rx);
    const strength = 0.16 * (1 - state.darkness);
    shade.addColorStop(0, `rgba(38,58,44,${strength})`);
    shade.addColorStop(1, 'rgba(38,58,44,0)');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// A flock crossing the vale in a loose V, wings beating; gone in rain
// and after dark. World space, drawn over the ground, under the HUD.
export function drawBirdFlock(ctx, state, left, top, w, h) {
  if (state.darkness > 0.4 || (state.weather && state.weather.rain > 0.4)) return;
  const t = state.elapsed;
  const cycle = (t * 95 + 3860) % (WORLD_W + 1600);
  const leadX = cycle - 800;
  const leadY = 950 + Math.sin(t * 0.16) * 260;
  ctx.save();
  ctx.strokeStyle = 'rgba(34,44,40,0.78)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const side = i === 0 ? 0 : (i % 2 ? 1 : -1);
    const rank = Math.ceil(i / 2);
    const x = leadX - rank * 54;
    const y = leadY + side * rank * 38 + Math.sin(t * 2.2 + i * 1.7) * 5;
    if (x < left - 60 || x > left + w + 60 || y < top - 60 || y > top + h + 60) continue;
    const flap = Math.sin(t * 9 + i * 1.3) * 9;
    ctx.beginPath();
    ctx.moveTo(x - 15, y - flap);
    ctx.quadraticCurveTo(x - 5, y + 3, x, y);
    ctx.quadraticCurveTo(x + 5, y + 3, x + 15, y - flap);
    ctx.stroke();
  }
  ctx.restore();
}

// Butterflies over the flower meadows by day: two wings, a wandering
// path, colours from the festival bunting.
export function drawButterflies(ctx, state, left, top, w, h) {
  if (state.darkness > 0.3) return;
  const rng = makeRng(8181);
  const colours = ['#e4572e', '#7a3b6e', '#2e8e9e', '#e8a13a'];
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const homeX = 300 + rng() * (WORLD_W - 700);
    const homeY = 300 + rng() * (WORLD_H - 600);
    const phase = rng() * Math.PI * 2;
    const x = homeX + Math.sin(state.elapsed * 0.6 + phase) * 85;
    const y = homeY + Math.cos(state.elapsed * 0.83 + phase * 1.4) * 55 - 18;
    if (x < left - 40 || x > left + w + 40 || y < top - 40 || y > top + h + 40) continue;
    const wing = 4 + Math.abs(Math.sin(state.elapsed * 11 + phase * 5)) * 7;
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.ellipse(x - wing * 0.6, y, wing, 5.5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(x + wing * 0.6, y, wing, 5.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Rain streaks in screen space, slanted by the wind, plus a cool wash
// so a shower reads at a glance. Called after the light veil.
export function drawRain(ctx, state, viewW, viewH) {
  const rain = state.weather ? state.weather.rain : 0;
  if (rain < 0.04) return;
  ctx.save();
  ctx.fillStyle = `rgba(70,96,120,${rain * 0.16})`;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.strokeStyle = `rgba(205,228,245,${0.25 + rain * 0.4})`;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const drops = Math.floor(rain * 150);
  const rng = makeRng(4242);
  ctx.beginPath();
  for (let i = 0; i < drops; i++) {
    const seedX = rng() * (viewW + 200);
    const seedY = rng() * viewH;
    const fall = (state.elapsed * (620 + rng() * 260) + seedY * 3) % (viewH + 60);
    const x = seedX - fall * 0.16;
    const y = fall - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 19);
  }
  ctx.stroke();
  ctx.restore();
}

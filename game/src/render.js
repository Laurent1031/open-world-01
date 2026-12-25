// render.js — all of the vale's painting. The ground (meadows, river,
// roads, fields, shore) is pre-rendered once onto an offscreen canvas;
// everything with height or a heartbeat — trees, houses, towers, people,
// the cart, beacons of light — is drawn fresh each frame, sorted by
// depth so the world overlaps the way a place should. No images, no
// fonts beyond the system serif: every pixel is procedural.

import {
  WORLD_W, WORLD_H, LANDMARKS, HOUSES, TREES, ROCKS, STARS, LANTERNS,
  SIGNPOSTS, FIELDS, EDGES, BRIDGES, riverCenterX, coastX, isWater,
  distanceToRoad, highlandAmount, makeRng, clamp, dist,
} from './world.js';
import { currentStep, litLandmarks } from './quests.js';
import {
  drawCloudShadows, drawBirdFlock, drawButterflies, drawRain,
} from './weather.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const GROUND_SCALE = 0.5;
let groundCanvas = null;

// ------------------------------------------------------------ ground layer

function paintGround() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W * GROUND_SCALE;
  canvas.height = WORLD_H * GROUND_SCALE;
  const g = canvas.getContext('2d');
  g.scale(GROUND_SCALE, GROUND_SCALE);
  const rng = makeRng(424242);

  // Meadow base, warmer to the south.
  const base = g.createLinearGradient(0, 0, 0, WORLD_H);
  base.addColorStop(0, '#6fae56');
  base.addColorStop(0.55, '#7fb95c');
  base.addColorStop(1, '#93bd5f');
  g.fillStyle = base;
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // Soft meadow patches so no field of grass is one flat colour.
  const patchColours = ['#86c165', '#74b257', '#9cc46a', '#6aa84f', '#a8c86e'];
  for (let i = 0; i < 520; i++) {
    g.fillStyle = patchColours[i % patchColours.length];
    g.globalAlpha = 0.16 + rng() * 0.2;
    g.beginPath();
    g.ellipse(rng() * WORLD_W, rng() * WORLD_H, 90 + rng() * 300, 50 + rng() * 160, rng() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // Forest floor in the north-west, deep green under the pines.
  for (let i = 0; i < 260; i++) {
    const x = 120 + rng() * 1850;
    const y = 110 + rng() * 1220;
    g.fillStyle = i % 3 ? '#4e7d43' : '#5d8a4a';
    g.globalAlpha = 0.2 + rng() * 0.25;
    g.beginPath();
    g.ellipse(x, y, 80 + rng() * 190, 46 + rng() * 110, rng() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // The south-east highland: dry grass giving way to bare rock.
  for (let i = 0; i < 300; i++) {
    const x = 2250 + rng() * 1450;
    const y = 1450 + rng() * 1180;
    const amount = highlandAmount(x, y);
    if (amount < 0.08) continue;
    g.fillStyle = amount > 0.62 ? '#a99a80' : amount > 0.35 ? '#b3a878' : '#a9b06b';
    g.globalAlpha = 0.25 + amount * 0.5;
    g.beginPath();
    g.ellipse(x, y, 70 + rng() * 200, 42 + rng() * 120, rng() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // Sunfield's crop fields with furrows.
  for (const field of FIELDS) {
    g.fillStyle = field.crop;
    roundRect(g, field.x, field.y, field.w, field.h, 18);
    g.fill();
    g.strokeStyle = 'rgba(90,60,20,0.35)';
    g.lineWidth = 5;
    for (let x = field.x + 22; x < field.x + field.w - 10; x += 34) {
      g.beginPath();
      g.moveTo(x, field.y + 14);
      g.lineTo(x + 8, field.y + field.h - 14);
      g.stroke();
    }
    g.strokeStyle = '#7a5a34';
    g.lineWidth = 7;
    roundRect(g, field.x, field.y, field.w, field.h, 18);
    g.stroke();
  }

  // Emberwick's village green and stone plaza.
  g.fillStyle = '#8fc46a';
  g.beginPath(); g.ellipse(680, 1480, 330, 250, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#cbb98f';
  g.beginPath(); g.ellipse(680, 1480, 150, 104, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(120,96,58,0.4)';
  g.lineWidth = 4;
  for (let r = 34; r < 150; r += 34) {
    g.beginPath(); g.ellipse(680, 1480, r, r * 0.7, 0, 0, Math.PI * 2); g.stroke();
  }

  paintSea(g, rng);
  paintRiver(g);
  paintRoads(g);
  for (const bridge of BRIDGES) paintBridge(g, bridge);
  paintGroundDetail(g, rng);
  paintBorderMountains(g, rng);
  return canvas;
}

function paintSea(g, rng) {
  // Sand first, then the sea over its eastern half.
  g.beginPath();
  g.moveTo(coastX(0) - 90, -20);
  for (let y = 0; y <= WORLD_H; y += 60) g.lineTo(coastX(y) - 90, y);
  g.lineTo(WORLD_W + 20, WORLD_H + 20);
  g.lineTo(WORLD_W + 20, -20);
  g.closePath();
  g.fillStyle = '#e6cf9a';
  g.fill();

  const sea = g.createLinearGradient(3300, 0, WORLD_W, 0);
  sea.addColorStop(0, '#4d9db8');
  sea.addColorStop(1, '#2e6f96');
  g.beginPath();
  g.moveTo(coastX(0), -20);
  for (let y = 0; y <= WORLD_H; y += 60) g.lineTo(coastX(y), y);
  g.lineTo(WORLD_W + 20, WORLD_H + 20);
  g.lineTo(WORLD_W + 20, -20);
  g.closePath();
  g.fillStyle = sea;
  g.fill();

  // Foam scallops along the waterline and a few whitecaps out at sea.
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 6;
  for (let y = 30; y < WORLD_H; y += 86) {
    g.beginPath();
    g.arc(coastX(y) + 26, y, 30, Math.PI * 0.55, Math.PI * 1.45);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 5;
  for (let i = 0; i < 90; i++) {
    const y = rng() * WORLD_H;
    const x = coastX(y) + 90 + rng() * 260;
    if (x > WORLD_W - 30) continue;
    g.beginPath();
    g.arc(x, y, 16 + rng() * 22, Math.PI * 1.08, Math.PI * 1.72);
    g.stroke();
  }
}

function riverPath(g, offset) {
  g.beginPath();
  for (let y = -40; y <= WORLD_H + 40; y += 40) {
    const x = riverCenterX(y) + offset;
    if (y === -40) g.moveTo(x, y); else g.lineTo(x, y);
  }
}

function paintRiver(g) {
  g.lineCap = 'round';
  riverPath(g, 0);
  g.strokeStyle = '#dfc491'; // sandy banks
  g.lineWidth = 216;
  g.stroke();
  riverPath(g, 0);
  g.strokeStyle = '#3f8fb5';
  g.lineWidth = 176;
  g.stroke();
  riverPath(g, -18);
  g.strokeStyle = '#5caec9';
  g.lineWidth = 104;
  g.stroke();
  riverPath(g, -34);
  g.strokeStyle = 'rgba(210,240,250,0.55)';
  g.lineWidth = 26;
  g.setLineDash([90, 130]);
  g.stroke();
  g.setLineDash([]);
}

function paintRoads(g) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const trace = () => {
    for (const e of EDGES) {
      g.beginPath();
      g.moveTo(e.a.x, e.a.y);
      g.lineTo(e.b.x, e.b.y);
      g.stroke();
    }
  };
  g.strokeStyle = '#c3a26a'; g.lineWidth = 78; trace();
  g.strokeStyle = '#dec08d'; g.lineWidth = 64; trace();
  g.strokeStyle = '#e8d09e'; g.lineWidth = 44; trace();
  // Worn centre stones.
  g.strokeStyle = 'rgba(160,128,78,0.55)';
  g.lineWidth = 7;
  g.setLineDash([4, 42]);
  trace();
  g.setLineDash([]);
}

function paintBridge(g, bridge) {
  const { x, y } = bridge;
  g.save();
  g.translate(x, y);
  // Stone piers in the water.
  g.fillStyle = '#8d8578';
  for (const px of [-150, 0, 150]) {
    g.beginPath(); g.ellipse(px, 58, 34, 20, 0, 0, Math.PI * 2); g.fill();
  }
  // Plank deck.
  g.fillStyle = '#a97c4c';
  roundRect(g, -212, -50, 424, 100, 10);
  g.fill();
  g.strokeStyle = 'rgba(90,58,28,0.55)';
  g.lineWidth = 4;
  for (let px = -200; px <= 200; px += 32) {
    g.beginPath(); g.moveTo(px, -48); g.lineTo(px, 48); g.stroke();
  }
  g.strokeStyle = '#7c5527';
  g.lineWidth = 10;
  g.beginPath(); g.moveTo(-212, -50); g.lineTo(212, -50); g.stroke();
  g.beginPath(); g.moveTo(-212, 50); g.lineTo(212, 50); g.stroke();
  // Rail posts.
  g.fillStyle = '#6e4a22';
  for (let px = -204; px <= 204; px += 51) {
    g.fillRect(px - 5, -62, 10, 26);
    g.fillRect(px - 5, 36, 10, 26);
  }
  g.restore();
}

function paintGroundDetail(g, rng) {
  // Grass tufts and wildflowers, kept off roads and water.
  for (let i = 0; i < 2400; i++) {
    const x = 90 + rng() * (WORLD_W - 180);
    const y = 90 + rng() * (WORLD_H - 180);
    if (isWater(x, y) || distanceToRoad(x, y) < 44) continue;
    if (rng() < 0.72) {
      g.strokeStyle = rng() < 0.5 ? 'rgba(70,130,52,0.8)' : 'rgba(112,168,72,0.8)';
      g.lineWidth = 3;
      for (let blade = -1; blade <= 1; blade++) {
        g.beginPath();
        g.moveTo(x + blade * 5, y);
        g.quadraticCurveTo(x + blade * 8, y - 12, x + blade * 11, y - 18 - rng() * 8);
        g.stroke();
      }
    } else {
      const colours = ['#ffffff', '#ffd94d', '#ff9ec4', '#c4a6ff'];
      g.fillStyle = colours[Math.floor(rng() * colours.length)];
      for (let petal = 0; petal < 5; petal++) {
        const a = (petal / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#f5a623';
      g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
    }
  }
}

function paintBorderMountains(g, rng) {
  // The vale is ringed by mountains (and the sea): the world's edge is a
  // place, not a wall. Drawn into the ground so they sit behind play.
  const peak = (x, y, s) => {
    g.fillStyle = '#7e8b96';
    g.beginPath();
    g.moveTo(x - 95 * s, y + 60 * s);
    g.lineTo(x, y - 110 * s);
    g.lineTo(x + 95 * s, y + 60 * s);
    g.closePath(); g.fill();
    g.fillStyle = '#67737f';
    g.beginPath();
    g.moveTo(x, y - 110 * s);
    g.lineTo(x + 95 * s, y + 60 * s);
    g.lineTo(x + 18 * s, y + 60 * s);
    g.closePath(); g.fill();
    g.fillStyle = '#f4f8fb';
    g.beginPath();
    g.moveTo(x - 30 * s, y - 62 * s);
    g.lineTo(x, y - 110 * s);
    g.lineTo(x + 30 * s, y - 62 * s);
    g.lineTo(x + 12 * s, y - 74 * s);
    g.lineTo(x, y - 58 * s);
    g.lineTo(x - 14 * s, y - 76 * s);
    g.closePath(); g.fill();
  };
  for (let x = 60; x < WORLD_W - 320; x += 150) peak(x + rng() * 40, 66 + rng() * 26, 0.95 + rng() * 0.5);
  for (let x = 60; x < WORLD_W - 320; x += 150) peak(x + rng() * 40, WORLD_H - 56 - rng() * 26, 0.95 + rng() * 0.5);
  for (let y = 200; y < WORLD_H - 160; y += 150) peak(58 + rng() * 26, y + rng() * 40, 0.9 + rng() * 0.5);
}

export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

// ----------------------------------------------------------- dynamic scene

// state: the whole game (see main.js). camera: {x, y, zoom} centre.
// Everything drawn here is in world coordinates until the light pass.
export function drawScene(ctx, state, camera) {
  if (!groundCanvas) groundCanvas = paintGround();
  const viewW = VIEW_W / camera.zoom;
  const viewH = VIEW_H / camera.zoom;
  const left = camera.x - viewW / 2;
  const top = camera.y - viewH / 2;

  ctx.fillStyle = '#5d9450';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-left, -top);

  ctx.drawImage(
    groundCanvas,
    left * GROUND_SCALE, top * GROUND_SCALE, viewW * GROUND_SCALE, viewH * GROUND_SCALE,
    left, top, viewW, viewH,
  );

  drawCloudShadows(ctx, state, left, top, viewW, viewH);
  drawRouteLine(ctx, state);
  drawWaypoint(ctx, state);
  drawGlowStars(ctx, state, left, top, viewW, viewH);
  drawLanternPosts(ctx, state, left, top, viewW, viewH);
  drawDepthSortedWorld(ctx, state, left, top, viewW, viewH);
  // Signposts are information, not scenery: their boards paint after
  // the depth sort so a windmill sail can never swallow the words.
  drawSignposts(ctx, state, left, top, viewW, viewH);
  drawObjectiveBeacon(ctx, state);
  drawLandmarkPlates(ctx, state, left, top, viewW, viewH);
  drawButterflies(ctx, state, left, top, viewW, viewH);
  drawBirdFlock(ctx, state, left, top, viewW, viewH);
  drawFireflies(ctx, state, left, top, viewW, viewH);

  ctx.restore();
  paintLight(ctx, state, camera);
  drawRain(ctx, state, VIEW_W, VIEW_H);
}

function inView(x, y, left, top, w, h, pad = 220) {
  return x > left - pad && x < left + w + pad && y > top - pad && y < top + h + pad;
}

// The golden dotted route along the roads to the current objective.
function drawRouteLine(ctx, state) {
  const points = state.route;
  if (!points || points.length < 2 || state.mode === 'complete') return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(90,52,8,0.45)';
  ctx.lineWidth = 13;
  ctx.setLineDash([2, 30]);
  ctx.lineDashOffset = -state.elapsed * 46;
  trace();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 9;
  trace();
  ctx.restore();
}

function drawWaypoint(ctx, state) {
  const wp = state.waypoint;
  if (!wp) return;
  const bob = Math.sin(state.elapsed * 3.2) * 5;
  ctx.save();
  ctx.translate(wp.x, wp.y);
  ctx.strokeStyle = 'rgba(30,110,140,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 + Math.sin(state.elapsed * 3.2) * 5, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(-3, -64 + bob, 6, 64);
  ctx.fillStyle = '#35b6d9';
  ctx.beginPath();
  ctx.moveTo(3, -64 + bob);
  ctx.lineTo(44, -52 + bob);
  ctx.lineTo(3, -40 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function starPath(ctx, x, y, r, turn) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.46;
    const a = turn + (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawGlowStars(ctx, state, left, top, w, h) {
  for (const star of STARS) {
    if (state.starsCollected.has(star.id)) continue;
    if (!inView(star.x, star.y, left, top, w, h, 90)) continue;
    const bobY = star.y - 26 + Math.sin(state.elapsed * 2.4 + star.id * 1.7) * 7;
    const glow = ctx.createRadialGradient(star.x, bobY, 2, star.x, bobY, 46);
    glow.addColorStop(0, 'rgba(255,224,120,0.85)');
    glow.addColorStop(1, 'rgba(255,224,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(star.x, bobY, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    ctx.strokeStyle = '#b97e10';
    ctx.lineWidth = 3;
    starPath(ctx, star.x, bobY, 19, state.elapsed * 0.9 + star.id);
    ctx.fill(); ctx.stroke();
  }
}

function drawLanternPosts(ctx, state, left, top, w, h) {
  const lit = state.darkness > 0.12;
  for (const post of LANTERNS) {
    if (!inView(post.x, post.y, left, top, w, h, 120)) continue;
    if (lit) {
      const glow = ctx.createRadialGradient(post.x, post.y - 52, 2, post.x, post.y - 52, 74);
      glow.addColorStop(0, `rgba(255,190,90,${0.5 * state.darkness + 0.18})`);
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(post.x, post.y - 52, 74, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(post.x - 3, post.y - 54, 6, 54);
    ctx.fillRect(post.x - 12, post.y - 66, 24, 7);
    ctx.fillStyle = lit ? '#ffd98a' : '#e8e2cc';
    roundRect(ctx, post.x - 9, post.y - 59, 18, 22, 5);
    ctx.fill();
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 2.5;
    roundRect(ctx, post.x - 9, post.y - 59, 18, 22, 5);
    ctx.stroke();
  }
}

// Everything that stands up, painted back-to-front by its ground line.
function drawDepthSortedWorld(ctx, state, left, top, w, h) {
  const drawables = [];
  const add = (y, draw) => drawables.push({ y, draw });

  for (const tree of TREES) {
    if (inView(tree.x, tree.y, left, top, w, h)) add(tree.y, () => drawTree(ctx, tree, state));
  }
  for (const rock of ROCKS) {
    if (inView(rock.x, rock.y, left, top, w, h)) add(rock.y, () => drawRock(ctx, rock));
  }
  for (const house of HOUSES) {
    if (inView(house.x + house.w / 2, house.y + house.h, left, top, w, h, 320)) {
      add(house.y + house.h, () => drawHouse(ctx, house, state));
    }
  }
  for (const landmark of LANDMARKS) {
    if (!inView(landmark.x, landmark.y, left, top, w, h, 460)) continue;
    add(landmark.y + 30, () => drawLandmark(ctx, landmark, state));
  }
  for (const npc of state.npcs) {
    if (inView(npc.x, npc.y, left, top, w, h)) {
      add(npc.y, () => drawPerson(ctx, npc.x, npc.y, npc, state));
    }
  }
  for (const animal of state.animals) {
    if (inView(animal.x, animal.y, left, top, w, h)) {
      add(animal.y, () => drawAnimal(ctx, animal, state));
    }
  }
  add(state.cart.y + 16, () => drawCart(ctx, state));
  if (!state.cart.riding) {
    add(state.player.y, () => drawPerson(ctx, state.player.x, state.player.y, state.player, state));
  }

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(30,50,26,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.22, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, tree, state) {
  const sway = Math.sin(state.elapsed * 1.1 + tree.sway) * 2.4;
  shadow(ctx, tree.x, tree.y + 4, 34 * tree.s, 11 * tree.s);
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(tree.x - 5 * tree.s, tree.y - 30 * tree.s, 10 * tree.s, 32 * tree.s);
  if (tree.pine) {
    const greens = ['#2e5d3a', '#37704a', '#428355'];
    for (let tier = 0; tier < 3; tier++) {
      const baseY = tree.y - (26 + tier * 34) * tree.s;
      const halfW = (52 - tier * 13) * tree.s;
      const topY = baseY - 58 * tree.s;
      ctx.fillStyle = greens[tier];
      ctx.beginPath();
      ctx.moveTo(tree.x - halfW, baseY);
      ctx.quadraticCurveTo(tree.x + sway, baseY - 16 * tree.s, tree.x + sway * 1.6, topY);
      ctx.quadraticCurveTo(tree.x + sway, baseY - 16 * tree.s, tree.x + halfW, baseY);
      ctx.quadraticCurveTo(tree.x, baseY + 13 * tree.s, tree.x - halfW, baseY);
      ctx.fill();
    }
  } else {
    const palette = tree.amber
      ? ['#c96a2e', '#dd8438', '#eda54c']
      : ['#4d8a3f', '#5da34b', '#74b95c'];
    const blobs = [[0, -78, 42], [-34, -56, 32], [34, -56, 32], [-14, -96, 30], [18, -92, 28]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(tree.x + dx * tree.s + sway, tree.y + dy * tree.s, r * tree.s, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(tree.x - 14 * tree.s + sway, tree.y - 92 * tree.s, 17 * tree.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, rock) {
  shadow(ctx, rock.x, rock.y + 6, 30 * rock.s, 10 * rock.s);
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.turn * 0.2);
  ctx.fillStyle = '#8d97a1';
  ctx.beginPath();
  ctx.moveTo(-30 * rock.s, 8 * rock.s);
  ctx.lineTo(-16 * rock.s, -22 * rock.s);
  ctx.lineTo(8 * rock.s, -32 * rock.s);
  ctx.lineTo(30 * rock.s, -8 * rock.s);
  ctx.lineTo(24 * rock.s, 10 * rock.s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a7b2bc';
  ctx.beginPath();
  ctx.moveTo(-16 * rock.s, -22 * rock.s);
  ctx.lineTo(8 * rock.s, -32 * rock.s);
  ctx.lineTo(12 * rock.s, -4 * rock.s);
  ctx.lineTo(-8 * rock.s, 2 * rock.s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHouse(ctx, house, state) {
  const { x, y, w, h } = house;
  const wallTop = y - 34;
  shadow(ctx, x + w / 2, y + h + 8, w * 0.62, 16);
  // Front wall, lifted so the roof reads as height.
  ctx.fillStyle = house.wall;
  roundRect(ctx, x, wallTop, w, h + 34, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,90,52,0.55)';
  ctx.lineWidth = 3;
  roundRect(ctx, x, wallTop, w, h + 34, 6);
  ctx.stroke();
  // Timber beams.
  ctx.strokeStyle = 'rgba(110,74,42,0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 4, wallTop + 26); ctx.lineTo(x + w - 4, wallTop + 26);
  ctx.moveTo(x + w / 2, wallTop); ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  // Roof: two slopes meeting at a ridge.
  const ridgeY = wallTop - h * 0.62;
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - 14, wallTop + 8);
  ctx.lineTo(x + w * 0.5, ridgeY);
  ctx.lineTo(x + w + 14, wallTop + 8);
  ctx.lineTo(x + w - 6, wallTop + 30);
  ctx.lineTo(x + 6, wallTop + 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(x - 14, wallTop + 8);
  ctx.lineTo(x + w * 0.5, ridgeY);
  ctx.lineTo(x + w * 0.5, wallTop + 30);
  ctx.lineTo(x + 6, wallTop + 30);
  ctx.closePath();
  ctx.fill();
  // Chimney with a curl of smoke.
  ctx.fillStyle = '#9a8d80';
  ctx.fillRect(x + w * 0.72, ridgeY - 6, 16, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let i = 0; i < 3; i++) {
    const rise = ((state.elapsed * 11 + i * 18 + x) % 54);
    ctx.beginPath();
    ctx.arc(x + w * 0.72 + 8 + Math.sin(state.elapsed + i) * 6, ridgeY - 12 - rise, 4 + rise * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  // Door and glowing windows.
  ctx.fillStyle = '#6e4a22';
  roundRect(ctx, x + w / 2 - 14, y + h - 52, 28, 52, 12);
  ctx.fill();
  const windowGlow = state.darkness > 0.1 ? '#ffd98a' : '#bfe0ea';
  for (const wx of [x + 16, x + w - 40]) {
    ctx.fillStyle = windowGlow;
    roundRect(ctx, wx, wallTop + 44, 24, 28, 4);
    ctx.fill();
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 3;
    roundRect(ctx, wx, wallTop + 44, 24, 28, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + 12, wallTop + 44); ctx.lineTo(wx + 12, wallTop + 72);
    ctx.stroke();
  }
  if (house.barn) {
    ctx.strokeStyle = '#f2e3c2';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 26, y + h - 66); ctx.lineTo(x + w / 2 + 26, y + h - 4);
    ctx.moveTo(x + w / 2 + 26, y + h - 66); ctx.lineTo(x + w / 2 - 26, y + h - 4);
    ctx.stroke();
  }
}

function drawSignposts(ctx, state, left, top, w, h) {
  for (const sign of SIGNPOSTS) {
    if (inView(sign.x, sign.y, left, top, w, h)) drawSignpost(ctx, sign);
  }
}

function drawSignpost(ctx, sign) {
  shadow(ctx, sign.x, sign.y + 4, 20, 7);
  ctx.fillStyle = '#6e4a22';
  ctx.fillRect(sign.x - 4, sign.y - 74, 8, 74);
  ctx.font = 'bold 17px Georgia, serif';
  sign.lines.forEach((line, i) => {
    const w = ctx.measureText(line).width + 26;
    const by = sign.y - 104 + i * 30;
    ctx.fillStyle = '#a97c4c';
    roundRect(ctx, sign.x - w / 2, by, w, 26, 6);
    ctx.fill();
    ctx.strokeStyle = '#7c5527';
    ctx.lineWidth = 2.5;
    roundRect(ctx, sign.x - w / 2, by, w, 26, 6);
    ctx.stroke();
    ctx.fillStyle = '#fff6dd';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line, sign.x, by + 14);
  });
}

// ------------------------------------------------------- landmark structures

function drawLandmark(ctx, landmark, state) {
  const lit = litLandmarks(state).has(landmark.id);
  // The two tallest structures are drawn a touch smaller so their lamps
  // stay in frame when the camera pulls back to show the horizon.
  const scale = landmark.kind === 'lighthouse' || landmark.kind === 'pagoda' ? 0.9 : 1;
  ctx.save();
  ctx.translate(landmark.x, landmark.y);
  ctx.scale(scale, scale);
  ctx.translate(-landmark.x, -landmark.y);
  switch (landmark.kind) {
    case 'village': drawVillageWell(ctx, landmark, state); break;
    case 'tower': drawWatchtower(ctx, landmark, state, lit); break;
    case 'windmill': drawWindmill(ctx, landmark, state, lit); break;
    case 'lighthouse': drawLighthouse(ctx, landmark, state, lit); break;
    case 'pagoda': drawPagoda(ctx, landmark, state, lit); break;
    case 'ruins': drawRuins(ctx, landmark, state); break;
    case 'farm': drawFarmyard(ctx, landmark, state); break;
  }
  ctx.restore();
}

function festivalLantern(ctx, x, y, state, lit, scale = 1) {
  if (lit || state.darkness > 0.15) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44 * scale);
    glow.addColorStop(0, 'rgba(255,196,96,0.55)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 44 * scale, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffb84d' : '#e8dcc0';
  ctx.beginPath();
  ctx.ellipse(x, y, 13 * scale, 16 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a86a1e';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(x, y, 7 * scale, 16 * scale, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#8a4d16';
  ctx.fillRect(x - 6 * scale, y - 20 * scale, 12 * scale, 5 * scale);
  ctx.fillRect(x - 6 * scale, y + 15 * scale, 12 * scale, 5 * scale);
}

function drawVillageWell(ctx, lm, state) {
  const { x, y } = lm;
  // Bunting strung over the plaza.
  const poles = [[x - 190, y - 60], [x + 190, y - 60], [x - 170, y + 120], [x + 170, y + 120]];
  ctx.strokeStyle = 'rgba(90,58,28,0.7)';
  ctx.lineWidth = 3;
  const flagColours = ['#e4572e', '#ffd94d', '#35b6d9', '#ff9ec4', '#7bc950'];
  for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) {
    const [ax, ay] = poles[a];
    const [bx, by] = poles[b];
    ctx.beginPath();
    ctx.moveTo(ax, ay - 92);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 58, bx, by - 92);
    ctx.stroke();
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      const fx = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * ((ax + bx) / 2) + t * t * bx;
      const fy = (1 - t) * (1 - t) * (ay - 92) + 2 * (1 - t) * t * ((ay + by) / 2 - 58) + t * t * (by - 92);
      ctx.fillStyle = flagColours[i % flagColours.length];
      ctx.beginPath();
      ctx.moveTo(fx - 11, fy);
      ctx.lineTo(fx + 11, fy);
      ctx.lineTo(fx, fy + 24);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const [px, py] of poles) {
    ctx.fillStyle = '#6e4a22';
    ctx.fillRect(px - 4, py - 96, 8, 96);
    festivalLantern(ctx, px, py - 108, state, state.questIndex > 0, 0.9);
  }
  // The well at the plaza's heart.
  shadow(ctx, x, y + 26, 52, 15);
  ctx.fillStyle = '#9aa3ab';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 46, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7e8b96';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 46, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e6f96';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 32, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4a22';
  ctx.fillRect(x - 50, y - 74, 8, 78);
  ctx.fillRect(x + 42, y - 74, 8, 78);
  ctx.fillStyle = '#b5502f';
  ctx.beginPath();
  ctx.moveTo(x - 66, y - 70);
  ctx.lineTo(x, y - 112);
  ctx.lineTo(x + 66, y - 70);
  ctx.lineTo(x + 52, y - 58);
  ctx.lineTo(x - 52, y - 58);
  ctx.closePath();
  ctx.fill();
}

function drawWatchtower(ctx, lm, state, lit) {
  const { x, y } = lm;
  shadow(ctx, x, y + 30, 74, 18);
  // Stone base, timber shaft, open gallery, pointed roof.
  ctx.fillStyle = '#9aa3ab';
  ctx.beginPath();
  ctx.moveTo(x - 52, y + 28); ctx.lineTo(x - 38, y - 70);
  ctx.lineTo(x + 38, y - 70); ctx.lineTo(x + 52, y + 28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a97c4c';
  ctx.fillRect(x - 34, y - 168, 68, 102);
  ctx.strokeStyle = '#7c5527';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 34, y - 168); ctx.lineTo(x + 34, y - 70);
  ctx.moveTo(x + 34, y - 168); ctx.lineTo(x - 34, y - 70);
  ctx.stroke();
  ctx.fillStyle = '#6e4a22';
  ctx.fillRect(x - 58, y - 184, 116, 18);
  for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 24 - 3, y - 216, 6, 34);
  ctx.fillRect(x - 58, y - 220, 116, 8);
  ctx.fillStyle = '#3f6b4f';
  ctx.beginPath();
  ctx.moveTo(x - 72, y - 216);
  ctx.lineTo(x, y - 292);
  ctx.lineTo(x + 72, y - 216);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  const wave = Math.sin(state.elapsed * 3) * 4;
  ctx.beginPath();
  ctx.moveTo(x, y - 292);
  ctx.lineTo(x + 40, y - 282 + wave);
  ctx.lineTo(x, y - 270);
  ctx.closePath(); ctx.fill();
  festivalLantern(ctx, x, y - 196, state, lit, 1.15);
  ctx.fillStyle = '#5b3a1e';
  roundRect(ctx, x - 14, y - 24, 28, 50, 12); ctx.fill();
}

function drawWindmill(ctx, lm, state, lit) {
  const { x, y } = lm;
  shadow(ctx, x, y + 34, 84, 20);
  ctx.fillStyle = '#f0e2c4';
  ctx.beginPath();
  ctx.moveTo(x - 58, y + 30); ctx.lineTo(x - 36, y - 150);
  ctx.lineTo(x + 36, y - 150); ctx.lineTo(x + 58, y + 30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(122,90,52,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 146);
  ctx.lineTo(x, y - 196);
  ctx.lineTo(x + 48, y - 146);
  ctx.closePath(); ctx.fill();
  // Four sails, turning slowly over the crossroads.
  const hubX = x, hubY = y - 158;
  const turn = state.elapsed * 0.32;
  for (let blade = 0; blade < 4; blade++) {
    const a = turn + (blade * Math.PI) / 2;
    const tipX = hubX + Math.cos(a) * 118;
    const tipY = hubY + Math.sin(a) * 118;
    const sideX = Math.cos(a + Math.PI / 2) * 26;
    const sideY = Math.sin(a + Math.PI / 2) * 26;
    ctx.fillStyle = '#fdf6e0';
    ctx.strokeStyle = '#a97c4c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + sideX, tipY + sideY);
    ctx.lineTo(hubX + sideX * 0.4, hubY + sideY * 0.4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c3a26a';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hubX, hubY); ctx.lineTo(tipX, tipY); ctx.stroke();
  }
  ctx.fillStyle = '#6e4a22';
  ctx.beginPath(); ctx.arc(hubX, hubY, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = state.darkness > 0.1 ? '#ffd98a' : '#bfe0ea';
  roundRect(ctx, x - 13, y - 104, 26, 32, 5); ctx.fill();
  ctx.fillStyle = '#6e4a22';
  roundRect(ctx, x - 15, y - 26, 30, 54, 13); ctx.fill();
  festivalLantern(ctx, x + 52, y - 44, state, lit, 1.05);
  // Sacks of grain by the door.
  ctx.fillStyle = '#d9bd8a';
  for (const [sx, sy] of [[-72, 16], [-48, 26], [66, 22]]) {
    ctx.beginPath(); ctx.ellipse(x + sx, y + sy, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLighthouse(ctx, lm, state, lit) {
  const { x, y } = lm;
  // Rocky point and surf.
  ctx.fillStyle = '#8d97a1';
  ctx.beginPath(); ctx.ellipse(x + 30, y + 44, 150, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a7b2bc';
  ctx.beginPath(); ctx.ellipse(x + 6, y + 30, 108, 38, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x + 40, y + 58, 150 + i * 34 + Math.sin(state.elapsed * 1.6 + i) * 6, 46 + i * 15, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
  }
  shadow(ctx, x, y + 34, 66, 17);
  // Striped tower.
  const bands = ['#f7f2e4', '#d94f35', '#f7f2e4', '#d94f35', '#f7f2e4'];
  bands.forEach((colour, i) => {
    const bandY = y + 28 - i * 52;
    const halfBottom = 46 - i * 4;
    const halfTop = 46 - (i + 1) * 4;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x - halfBottom, bandY);
    ctx.lineTo(x - halfTop, bandY - 52);
    ctx.lineTo(x + halfTop, bandY - 52);
    ctx.lineTo(x + halfBottom, bandY);
    ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = '#37424e';
  ctx.fillRect(x - 40, y - 248, 80, 16);
  // Lamp room; once lit (or at dusk) the beam sweeps the sea.
  const lampOn = lit || state.darkness > 0.25;
  if (lampOn) {
    const beamAngle = state.elapsed * 0.45;
    for (const flip of [0, Math.PI]) {
      const a = beamAngle + flip;
      const gradient = ctx.createLinearGradient(x, y - 268, x + Math.cos(a) * 460, y - 268 + Math.sin(a) * 150);
      gradient.addColorStop(0, 'rgba(255,226,150,0.5)');
      gradient.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(x, y - 268);
      ctx.lineTo(x + Math.cos(a - 0.1) * 460, y - 268 + Math.sin(a - 0.1) * 150);
      ctx.lineTo(x + Math.cos(a + 0.1) * 460, y - 268 + Math.sin(a + 0.1) * 150);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = lampOn ? '#ffe9a8' : '#bfe0ea';
  roundRect(ctx, x - 24, y - 292, 48, 46, 6); ctx.fill();
  ctx.strokeStyle = '#37424e';
  ctx.lineWidth = 5;
  roundRect(ctx, x - 24, y - 292, 48, 46, 6); ctx.stroke();
  ctx.fillStyle = '#d94f35';
  ctx.beginPath();
  ctx.moveTo(x - 36, y - 292);
  ctx.lineTo(x, y - 340);
  ctx.lineTo(x + 36, y - 292);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#37424e';
  roundRect(ctx, x - 13, y - 22, 26, 50, 11); ctx.fill();
}

function drawPagoda(ctx, lm, state, lit) {
  const { x, y } = lm;
  shadow(ctx, x, y + 40, 118, 24);
  ctx.fillStyle = '#9aa3ab';
  ctx.beginPath(); ctx.ellipse(x, y + 34, 128, 34, 0, 0, Math.PI * 2); ctx.fill();
  // Five shrinking tiers, each roof wider than its walls.
  for (let tier = 0; tier < 5; tier++) {
    const wallW = 132 - tier * 20;
    const wallY = y + 30 - tier * 62;
    ctx.fillStyle = tier % 2 ? '#f2e3c2' : '#e9d3a8';
    ctx.fillRect(x - wallW / 2, wallY - 44, wallW, 46);
    ctx.fillStyle = state.darkness > 0.08 || lit ? '#ffd98a' : '#8a5a33';
    const windows = 3 - Math.floor(tier / 2);
    for (let i = 0; i < windows; i++) {
      const wx = x + (i - (windows - 1) / 2) * (wallW / (windows + 0.4));
      roundRect(ctx, wx - 10, wallY - 36, 20, 26, 4); ctx.fill();
    }
    const roofW = wallW + 74;
    const roofY = wallY - 44;
    ctx.fillStyle = tier % 2 ? '#7a3b4f' : '#8c4457';
    ctx.beginPath();
    ctx.moveTo(x - roofW / 2, roofY + 6);
    ctx.quadraticCurveTo(x - roofW / 4, roofY - 26, x, roofY - 34);
    ctx.quadraticCurveTo(x + roofW / 4, roofY - 26, x + roofW / 2, roofY + 6);
    ctx.quadraticCurveTo(x + roofW / 4, roofY - 4, x, roofY - 2);
    ctx.quadraticCurveTo(x - roofW / 4, roofY - 4, x - roofW / 2, roofY + 6);
    ctx.fill();
    // Lanterns at the eave corners.
    festivalLantern(ctx, x - roofW / 2 + 8, roofY + 22, state, lit, 0.72);
    festivalLantern(ctx, x + roofW / 2 - 8, roofY + 22, state, lit, 0.72);
  }
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y - 312); ctx.lineTo(x, y - 352);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(x, y - 358, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5b3a1e';
  roundRect(ctx, x - 17, y - 24, 34, 56, 14); ctx.fill();
}

function drawRuins(ctx, lm, state) {
  const { x, y } = lm;
  shadow(ctx, x, y + 34, 130, 24);
  ctx.fillStyle = '#b9bfae';
  ctx.beginPath(); ctx.ellipse(x, y + 26, 150, 42, 0, 0, Math.PI * 2); ctx.fill();
  const pillars = [[-110, 0, 120], [-58, 14, 168], [58, 14, 150], [112, 2, 96], [0, 26, 60]];
  for (const [dx, dy, height] of pillars) {
    ctx.fillStyle = '#a8b09a';
    ctx.fillRect(x + dx - 15, y + dy - height, 30, height);
    ctx.fillStyle = '#c2c9b2';
    ctx.fillRect(x + dx - 15, y + dy - height, 11, height);
    ctx.fillStyle = '#8f9a80';
    ctx.fillRect(x + dx - 20, y + dy - height - 10, 40, 12);
    ctx.fillRect(x + dx - 20, y + dy - 8, 40, 10);
    // Moss.
    ctx.fillStyle = 'rgba(90,140,70,0.65)';
    ctx.beginPath(); ctx.ellipse(x + dx + 8, y + dy - height * 0.55, 9, 20, 0.2, 0, Math.PI * 2); ctx.fill();
  }
  // Fallen lintel.
  ctx.save();
  ctx.translate(x + 6, y + 40);
  ctx.rotate(0.08);
  ctx.fillStyle = '#a8b09a';
  roundRect(ctx, -86, -13, 172, 26, 8); ctx.fill();
  ctx.restore();
  // A ring of standing stones that hums with glow-stars.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    const sx = x + Math.cos(a) * 168;
    const sy = y + 20 + Math.sin(a) * 62;
    ctx.fillStyle = '#97a48a';
    roundRect(ctx, sx - 10, sy - 34, 20, 38, 7); ctx.fill();
  }
}

function drawFarmyard(ctx, lm, state) {
  const { x, y } = lm;
  // Hay bales and a fenced paddock beside the barn.
  for (const [dx, dy] of [[-190, 70], [-130, 110], [210, 84], [262, 40]]) {
    shadow(ctx, x + dx, y + dy + 14, 30, 9);
    ctx.fillStyle = '#e3c26a';
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b98f3a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 17, 0.4, 5.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 8, 1.2, 6.2); ctx.stroke();
  }
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 6;
  const fence = [[-300, 130], [-60, 130], [-60, 230], [-300, 230]];
  ctx.beginPath();
  fence.forEach(([dx, dy], i) => {
    if (i === 0) ctx.moveTo(x + dx, y + dy); else ctx.lineTo(x + dx, y + dy);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#6e4a22';
  for (let i = 0; i <= 6; i++) {
    ctx.fillRect(x - 304 + i * 40, y + 112, 8, 34);
    ctx.fillRect(x - 304 + i * 40, y + 212, 8, 34);
  }
  festivalLantern(ctx, x, y - 128, state, state.questIndex > 5, 1.0);
}

// ------------------------------------------------------------- people & cart

// A traveller: hooded cloak, swinging legs, scarf in the wind, and — for
// the courier — the festival lantern that lights the road at dusk.
// person: {face (-1|1), walkPhase, moving, cloak, trim, skin, hair, lantern}
export function drawPerson(ctx, x, y, person, state) {
  const face = person.face || 1;
  const moving = person.moving;
  const bob = moving ? Math.abs(Math.sin(person.walkPhase)) * 4.5 : Math.sin(state.elapsed * 1.8 + x * 0.01) * 1.2;
  const swing = moving ? Math.sin(person.walkPhase) * 11 : 0;
  shadow(ctx, x, y + 3, 21, 7);
  ctx.save();
  ctx.translate(x, y - bob);

  // Legs and boots.
  ctx.strokeStyle = '#4a3b2c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, -20); ctx.lineTo(-5 + swing * 0.7, -2);
  ctx.moveTo(6, -20); ctx.lineTo(6 - swing * 0.7, -2);
  ctx.stroke();
  ctx.fillStyle = '#5b3a1e';
  ctx.beginPath(); ctx.ellipse(-5 + swing * 0.7 + face * 3, -1, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6 - swing * 0.7 + face * 3, -1, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  // Cloak body, wider at the hem, leaning into the walk.
  const lean = moving ? face * 3 : 0;
  ctx.fillStyle = person.cloak;
  ctx.beginPath();
  ctx.moveTo(-16, -14);
  ctx.quadraticCurveTo(-19, -44, -10 + lean, -56);
  ctx.quadraticCurveTo(0 + lean, -63, 11 + lean, -56);
  ctx.quadraticCurveTo(19, -42, 16, -14);
  ctx.quadraticCurveTo(0, -7, -16, -14);
  ctx.fill();
  ctx.fillStyle = person.trim;
  ctx.fillRect(-15, -22, 30, 6); // belt
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(-4, -22, 8, 6);   // buckle

  // Satchel.
  ctx.fillStyle = '#8a5a33';
  roundRect(ctx, -face * 17 - 8, -40, 16, 18, 4);
  ctx.fill();

  // Head with hood or hair.
  ctx.fillStyle = person.skin;
  ctx.beginPath(); ctx.arc(lean, -68, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = person.hair;
  ctx.beginPath();
  ctx.arc(lean - face * 2, -72, 13.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(lean - face * 14, -58, lean - face * 9, -56);
  ctx.quadraticCurveTo(lean, -66, lean + face * 12, -60);
  ctx.closePath();
  ctx.fill();
  // Eyes look the way they walk.
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(lean + face * 6, -67, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(lean + face * 11, -67, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(240,140,110,0.55)';
  ctx.beginPath(); ctx.arc(lean + face * 9, -61, 3.6, 0, Math.PI * 2); ctx.fill();

  // Scarf streaming behind.
  const flutter = Math.sin(state.elapsed * 6 + person.walkPhase) * 4;
  ctx.fillStyle = person.trim;
  ctx.beginPath();
  ctx.moveTo(lean - face * 6, -57);
  ctx.quadraticCurveTo(lean - face * 26, -54 + flutter, lean - face * 34, -44 + flutter * 1.6);
  ctx.quadraticCurveTo(lean - face * 20, -46, lean - face * 4, -48);
  ctx.closePath();
  ctx.fill();

  // Arm, and the courier's lantern swinging at its end.
  const armSwing = moving ? -swing * 0.55 : Math.sin(state.elapsed * 1.8) * 2;
  ctx.strokeStyle = person.cloak;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(face * 11 + lean, -50);
  ctx.lineTo(face * 19 + armSwing * 0.4, -32);
  ctx.stroke();
  if (person.lantern) {
    const lx = face * 22 + armSwing * 0.5;
    const ly = -24 + Math.abs(Math.sin(person.walkPhase)) * 3;
    if (state.darkness > 0.06) {
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 62);
      glow.addColorStop(0, `rgba(255,196,96,${0.3 + state.darkness * 0.32})`);
      glow.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, ly, 62, 0, Math.PI * 2); ctx.fill();
    }
    festivalLantern(ctx, lx, ly, state, true, 0.78);
  }
  ctx.restore();
}

function drawAnimal(ctx, animal, state) {
  const face = animal.face || 1;
  const bob = animal.moving ? Math.abs(Math.sin(animal.walkPhase)) * 2.5 : 0;
  shadow(ctx, animal.x, animal.y + 3, 24, 8);
  ctx.save();
  ctx.translate(animal.x, animal.y - bob);
  ctx.scale(face, 1);
  if (animal.kind === 'sheep') {
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const step = animal.moving ? Math.sin(animal.walkPhase) * 6 : 0;
    ctx.beginPath();
    ctx.moveTo(-13, -12); ctx.lineTo(-13 + step, 0);
    ctx.moveTo(13, -12); ctx.lineTo(13 - step, 0);
    ctx.stroke();
    ctx.fillStyle = '#f7f2e4';
    for (const [dx, dy, r] of [[-16, -24, 15], [0, -30, 18], [16, -24, 15], [-6, -18, 14], [10, -17, 13]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#4a3b2c';
    ctx.beginPath(); ctx.ellipse(30, -26, 10, 8, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(33, -28, 2.2, 0, Math.PI * 2); ctx.fill();
  } else { // deer
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const step = animal.moving ? Math.sin(animal.walkPhase) * 8 : 0;
    ctx.beginPath();
    ctx.moveTo(-16, -18); ctx.lineTo(-16 + step, 0);
    ctx.moveTo(16, -18); ctx.lineTo(16 - step, 0);
    ctx.stroke();
    ctx.fillStyle = '#a06a3c';
    ctx.beginPath(); ctx.ellipse(0, -30, 27, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c08a52';
    ctx.beginPath(); ctx.ellipse(-2, -24, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a06a3c';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(20, -36); ctx.lineTo(34, -56); ctx.stroke();
    ctx.fillStyle = '#a06a3c';
    ctx.beginPath(); ctx.ellipse(40, -58, 11, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(34, -64); ctx.lineTo(28, -82);
    ctx.moveTo(30, -74); ctx.lineTo(20, -78);
    ctx.moveTo(40, -65); ctx.lineTo(38, -84);
    ctx.moveTo(39, -76); ctx.lineTo(48, -82);
    ctx.stroke();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(44, -59, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// The lantern cart: pony, shafts, plank bed, crate of lanterns, and big
// spoked wheels that turn with the road. Faster than walking — much
// faster on a road than across a field, which is the point of roads.
function drawCart(ctx, state) {
  const cart = state.cart;
  const speed = Math.hypot(cart.vx, cart.vy);
  const trot = speed > 12 ? Math.sin(state.elapsed * (4 + speed * 0.02)) : 0;
  shadow(ctx, cart.x, cart.y + 20, 86, 20);
  ctx.save();
  ctx.translate(cart.x, cart.y);
  ctx.rotate(cart.angle);
  // Local +x is the direction of travel; the pony leads.
  const ponyX = 78;
  const graze = speed <= 12 ? Math.sin(state.elapsed * 0.7) * 6 + 8 : 0;

  // Shafts from cart to pony.
  ctx.strokeStyle = '#7c5527';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(18, -22); ctx.lineTo(ponyX - 18, -15);
  ctx.moveTo(18, 22); ctx.lineTo(ponyX - 18, 15);
  ctx.stroke();

  // Pony legs.
  ctx.strokeStyle = '#6b4a30';
  ctx.lineWidth = 7;
  const legSwing = trot * 13;
  ctx.beginPath();
  ctx.moveTo(ponyX + 24, -12); ctx.lineTo(ponyX + 24 + legSwing, 16);
  ctx.moveTo(ponyX + 24, 12); ctx.lineTo(ponyX + 24 - legSwing, 16);
  ctx.moveTo(ponyX - 26, -12); ctx.lineTo(ponyX - 26 - legSwing, 16);
  ctx.moveTo(ponyX - 26, 12); ctx.lineTo(ponyX - 26 + legSwing, 16);
  ctx.stroke();
  // Pony body, neck, head, mane, tail.
  ctx.fillStyle = '#8a5f3d';
  ctx.beginPath(); ctx.ellipse(ponyX, -8, 42, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9c6f47';
  ctx.beginPath(); ctx.ellipse(ponyX - 4, -14, 34, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5f3d';
  ctx.lineWidth = 19;
  ctx.beginPath();
  ctx.moveTo(ponyX + 30, -16);
  ctx.lineTo(ponyX + 56, -34 + graze);
  ctx.stroke();
  ctx.fillStyle = '#8a5f3d';
  ctx.save();
  ctx.translate(ponyX + 66, -36 + graze);
  ctx.rotate(0.5 + graze * 0.02);
  ctx.beginPath(); ctx.ellipse(0, 0, 19, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a30';
  ctx.beginPath(); ctx.ellipse(13, 3, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -8); ctx.lineTo(-8, -22); ctx.lineTo(-2, -9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(4, -4, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.moveTo(ponyX + 24, -30);
  ctx.quadraticCurveTo(ponyX + 44, -52 + graze * 0.6, ponyX + 60, -44 + graze);
  ctx.quadraticCurveTo(ponyX + 40, -34, ponyX + 30, -18);
  ctx.closePath(); ctx.fill();
  const tailWave = Math.sin(state.elapsed * 2.6) * 7;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(ponyX - 40, -16);
  ctx.quadraticCurveTo(ponyX - 56, 2, ponyX - 50 + tailWave, 24);
  ctx.stroke();
  // Harness straps and a bell.
  ctx.strokeStyle = '#b5502f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ponyX - 8, -30); ctx.lineTo(ponyX - 8, 12);
  ctx.moveTo(ponyX + 22, -28); ctx.lineTo(ponyX + 22, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(ponyX + 34, -8 + trot * 2, 5.5, 0, Math.PI * 2); ctx.fill();

  // Cart bed with plank sides.
  ctx.fillStyle = '#a97c4c';
  roundRect(ctx, -58, -34, 88, 68, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,28,0.6)';
  ctx.lineWidth = 3.5;
  for (let px = -44; px < 30; px += 18) {
    ctx.beginPath(); ctx.moveTo(px, -32); ctx.lineTo(px, 32); ctx.stroke();
  }
  ctx.strokeStyle = '#7c5527';
  ctx.lineWidth = 6;
  roundRect(ctx, -58, -34, 88, 68, 8);
  ctx.stroke();
  // Cargo: the crate of festival lanterns.
  ctx.fillStyle = '#8a5a33';
  roundRect(ctx, -52, -26, 42, 52, 5);
  ctx.fill();
  ctx.strokeStyle = '#6e4a22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-52, -26); ctx.lineTo(-10, 26);
  ctx.moveTo(-10, -26); ctx.lineTo(-52, 26);
  ctx.stroke();
  // A cream-and-rust blanket over the crate, so the cart reads at dusk.
  ctx.fillStyle = '#f2e3c2';
  roundRect(ctx, -54, -30, 48, 14, 5);
  ctx.fill();
  ctx.fillStyle = '#b5502f';
  ctx.fillRect(-54, -22, 48, 5);
  festivalLantern(ctx, -40, -4, state, true, 0.62);
  festivalLantern(ctx, -22, 14, state, true, 0.62);
  // Driver's bench.
  ctx.fillStyle = '#7c5527';
  roundRect(ctx, 2, -28, 24, 56, 6);
  ctx.fill();

  // Big spoked wheels, turning with distance travelled.
  for (const wy of [-42, 42]) {
    ctx.save();
    ctx.translate(-16, wy);
    ctx.scale(1, 0.52); // wheels seen from above: ellipses, not circles
    ctx.fillStyle = 'rgba(40,28,16,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 16, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5b3a1e';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 4.5;
    for (let spoke = 0; spoke < 6; spoke++) {
      const a = cart.wheel + (spoke * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // The courier on the bench, drawn upright over the rotated cart.
  if (cart.riding) {
    const seatX = cart.x + Math.cos(cart.angle) * 14;
    const seatY = cart.y + Math.sin(cart.angle) * 14 - 8;
    const rider = { ...state.player, moving: false, face: Math.cos(cart.angle) >= 0 ? 1 : -1 };
    drawPerson(ctx, seatX, seatY + 16, rider, state);
  }
}

// ------------------------------------------------------- markers & weather

const PLATE_LIFT = {
  village: 150, tower: 330, windmill: 300, lighthouse: 348,
  pagoda: 364, ruins: 220, farm: 196,
};

// Name plates over landmarks: the world labels itself as you approach.
function drawLandmarkPlates(ctx, state, left, top, w, h) {
  const step = currentStep(state);
  ctx.save();
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const lm of LANDMARKS) {
    const px = lm.x;
    const py = lm.y - PLATE_LIFT[lm.kind];
    if (!inView(px, py, left, top, w, h, 60)) continue;
    const isTarget = step && step.landmark === lm.id;
    // Undiscovered places keep their mystery until the courier arrives
    // (the objective always names itself, so the route stays readable).
    const known = isTarget || !state.discovered || state.discovered.has(lm.id)
      || dist(state.player.x, state.player.y, lm.x, lm.y) < 420;
    if (!known) continue;
    // Never let a plate slide under the HUD furniture at the top.
    const cam = state.camera;
    const screenX = (px - cam.x) * cam.zoom + VIEW_W / 2;
    const screenY = (py - cam.y) * cam.zoom + VIEW_H / 2;
    if (screenY < 138) continue;
    if (screenX > VIEW_W - 300 && screenY < 270) continue; // minimap
    if (screenX < 480 && screenY < 240) continue; // quest panel
    const text = isTarget ? `◆ ${lm.name}` : lm.name;
    const width = ctx.measureText(text).width + 34;
    ctx.fillStyle = isTarget ? 'rgba(122,74,8,0.92)' : 'rgba(24,38,30,0.78)';
    roundRect(ctx, px - width / 2, py - 19, width, 38, 19);
    ctx.fill();
    ctx.strokeStyle = isTarget ? '#ffd94d' : 'rgba(255,246,221,0.55)';
    ctx.lineWidth = isTarget ? 3.5 : 2;
    roundRect(ctx, px - width / 2, py - 19, width, 38, 19);
    ctx.stroke();
    ctx.fillStyle = isTarget ? '#ffe9a8' : '#fff6dd';
    ctx.fillText(text, px, py + 1);
  }
  ctx.restore();
}

// A pillar of golden light over the current objective, visible across
// the valley — landmarks pull you forward, this tells you which one.
function drawObjectiveBeacon(ctx, state) {
  const step = currentStep(state);
  if (!step || state.mode === 'complete') return;
  const target = LANDMARKS.find((l) => l.id === step.landmark);
  if (!target) return;
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2.6);
  const gradient = ctx.createLinearGradient(0, target.y - 430, 0, target.y);
  gradient.addColorStop(0, 'rgba(255,217,77,0)');
  gradient.addColorStop(1, `rgba(255,217,77,${0.3 + pulse * 0.18})`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(target.x - 30, target.y);
  ctx.lineTo(target.x - 13, target.y - 430);
  ctx.lineTo(target.x + 13, target.y - 430);
  ctx.lineTo(target.x + 30, target.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(255,217,77,${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y + 16, 76 + pulse * 16, 26 + pulse * 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  const diamondY = target.y - PLATE_LIFT[target.kind] - 62 + Math.sin(state.elapsed * 2.6) * 9;
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = '#b97e10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(target.x, diamondY - 20);
  ctx.lineTo(target.x + 15, diamondY);
  ctx.lineTo(target.x, diamondY + 20);
  ctx.lineTo(target.x - 15, diamondY);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
}

function drawFireflies(ctx, state, left, top, w, h) {
  if (state.darkness < 0.18) return;
  const rng = makeRng(777);
  ctx.save();
  for (let i = 0; i < 130; i++) {
    const baseX = rng() * WORLD_W;
    const baseY = rng() * WORLD_H;
    const phase = rng() * Math.PI * 2;
    const x = baseX + Math.sin(state.elapsed * 0.7 + phase) * 42;
    const y = baseY + Math.cos(state.elapsed * 0.55 + phase * 1.3) * 30 - 24;
    if (!inView(x, y, left, top, w, h, 40)) continue;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(state.elapsed * 1.7 + phase * 3));
    ctx.fillStyle = `rgba(255,240,160,${twinkle * state.darkness})`;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Dusk warmth, night fall, and the courier's pool of lantern light.
// Screen-space, after the world: darkness is a veil, not a repaint.
function paintLight(ctx, state, camera) {
  if (state.warmth > 0.01 && state.darkness < 0.72) {
    ctx.fillStyle = `rgba(255,138,61,${state.warmth * 0.13})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.darkness > 0.01) {
    // Deep blue night, not grey wash: a multiply pass darkens the
    // ground's own colours toward blue, then a thin veil on top.
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const depth = Math.round(255 - state.darkness * 150);
    ctx.fillStyle = `rgb(${depth - 46},${depth - 28},${depth + 34})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
    ctx.fillStyle = `rgba(11,16,50,${state.darkness * 0.22})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const px = (state.player.x - camera.x) * camera.zoom + VIEW_W / 2;
    const py = (state.player.y - camera.y) * camera.zoom + VIEW_H / 2;
    const pool = ctx.createRadialGradient(px, py, 10, px, py, 300 * camera.zoom);
    pool.addColorStop(0, `rgba(255,190,100,${state.darkness * 0.34})`);
    pool.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
  // A gentle vignette to hold the frame.
  const vignette = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.52, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98,
  );
  vignette.addColorStop(0, 'rgba(10,20,14,0)');
  vignette.addColorStop(1, 'rgba(10,20,14,0.26)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export { clamp, dist };

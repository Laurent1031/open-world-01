// main.js — Lantern Vale's heartbeat (v2): state, movement with weight,
// the cart, the quest, villagers who talk, landmarks worth discovering,
// weather over the roads, procedural sound, the day turning to dusk,
// the camera, and the staged screenshot scenes (?shot=1..4).

import {
  WORLD_W, WORLD_H, STARS, LANDMARKS, landmarkById, routeBetween, routeLength,
  moveWithCollision, onRoad, isWater, clamp, dist,
} from './world.js';
import { QUEST_STEPS, currentStep } from './quests.js';
import { Input } from './input.js';
import { drawScene, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawBigMap, drawTitle, drawPause, drawComplete } from './hud.js';
import { ValeAudio } from './sound.js';
import { makeWeather, updateWeather } from './weather.js';
import { talkLine } from './dialogue.js';

const audio = new ValeAudio();

const canvas = document.getElementById('vale');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = new Input(canvas);

// ------------------------------------------------------------------- state

function makeVillagers() {
  const folk = [
    { name: 'Mira', x: 742, y: 1518, homeX: 742, homeY: 1518, roam: 26, cloak: '#7a3b6e', trim: '#ffd94d', skin: '#f2c49b', hair: '#3a2418', lantern: false },
    { name: 'Old Tam', x: 590, y: 1420, homeX: 620, homeY: 1450, roam: 130, cloak: '#5d6e46', trim: '#e8dcc0', skin: '#d9a06b', hair: '#d8d8d8', lantern: false },
    { name: 'Pell', x: 820, y: 1520, homeX: 800, homeY: 1500, roam: 150, cloak: '#b5502f', trim: '#fff6dd', skin: '#f2c49b', hair: '#201510', lantern: false },
    { name: 'Sanna', x: 660, y: 1600, homeX: 680, homeY: 1580, roam: 140, cloak: '#2e6f8e', trim: '#ffd94d', skin: '#8a5a3b', hair: '#14100c', lantern: false },
    { name: 'Miller Bram', x: 1490, y: 1330, homeX: 1500, homeY: 1310, roam: 90, cloak: '#8a6d3b', trim: '#f2e3c2', skin: '#e8b088', hair: '#6e4a2a', lantern: false },
    { name: 'Keeper Wren', x: 3090, y: 730, homeX: 3090, homeY: 720, roam: 80, cloak: '#37424e', trim: '#ffd94d', skin: '#f2c49b', hair: '#b5502f', lantern: true },
    { name: 'Sister Lio', x: 2830, y: 2140, homeX: 2840, homeY: 2130, roam: 90, cloak: '#8c4457', trim: '#ffe9a8', skin: '#e8b088', hair: '#241812', lantern: true },
    { name: 'Farmer June', x: 1180, y: 2180, homeX: 1160, homeY: 2190, roam: 170, cloak: '#4d7a3a', trim: '#ffd94d', skin: '#8a5a3b', hair: '#201510', lantern: false },
    { name: 'Warden Ash', x: 980, y: 560, homeX: 980, homeY: 560, roam: 90, cloak: '#2e5d3a', trim: '#e8dcc0', skin: '#d9a06b', hair: '#3a2418', lantern: true },
  ];
  return folk.map((person, i) => ({
    ...person,
    face: i % 2 ? -1 : 1,
    walkPhase: i * 1.3,
    moving: false,
    targetX: person.x,
    targetY: person.y,
    wait: i * 0.7,
    seed: i * 37.7,
  }));
}

function makeAnimals() {
  const sheep = [[880, 2300], [950, 2360], [820, 2380], [1010, 2280], [920, 2240]]
    .map(([x, y], i) => ({ kind: 'sheep', x, y, homeX: x, homeY: y, roam: 70, face: 1, walkPhase: i, moving: false, targetX: x, targetY: y, wait: i, seed: i * 13.1 }));
  const deer = [[1250, 700], [1420, 560], [2050, 620], [2680, 1560]]
    .map(([x, y], i) => ({ kind: 'deer', x, y, homeX: x, homeY: y, roam: 190, face: -1, walkPhase: i * 2, moving: false, targetX: x, targetY: y, wait: i * 1.4, seed: i * 29.3 }));
  return [...sheep, ...deer];
}

function freshState() {
  return {
    mode: 'title', // title | play | map | pause | complete
    elapsed: 0,
    clock: 15.2, // hour of day; dusk falls as the festival nears
    darkness: 0,
    warmth: 0,
    player: {
      x: 700, y: 1545, vx: 0, vy: 0, face: 1, walkPhase: 0, moving: false,
      cloak: '#1d6e6e', trim: '#e4572e', skin: '#f2c49b', hair: '#2b1c10', lantern: true,
    },
    cart: { x: 812, y: 1562, vx: 0, vy: 0, angle: -0.12, wheel: 0, riding: false },
    npcs: makeVillagers(),
    animals: makeAnimals(),
    questIndex: 0,
    starsCollected: new Set(),
    stamina: 1,
    waypoint: null,
    route: [],
    routeDistance: 0,
    routeTimer: 0,
    heading: -0.5,
    onRoadNow: true,
    promptText: '',
    toast: null,
    bursts: [],
    dialogue: null, // { name, text, x, y, until } speech bubble
    talkCounts: {},
    discovered: new Set(['emberwick']),
    weather: makeWeather(),
    rainOverride: undefined,
    soundOn: true,
    camera: { x: 760, y: 1460, zoom: 0.92 },
    shotMode: 0,
  };
}

const state = freshState();
window.__vale = state; // handy for play-testing from the console

function toast(text, seconds = 4.2) {
  state.toast = { text, until: state.elapsed + seconds };
  statusLine.textContent = text;
}

// --------------------------------------------------------------- day cycle

function updateLight() {
  const sun = Math.sin(((state.clock - 6) / 12) * Math.PI); // 1 at noon
  // Dusk is a gradient, not a switch: half-dark at sunset, full
  // night an hour later, clear daylight through the afternoon.
  state.darkness = clamp((0.35 - sun) / 0.75, 0, 1) * 0.92;
  const toSunset = Math.abs(state.clock - 18.35);
  const toSunrise = Math.abs(state.clock - 6.4);
  state.warmth = clamp(1 - Math.min(toSunset, toSunrise) / 1.5, 0, 1);
}

// ------------------------------------------------------------------- quest

function refreshRoute() {
  const step = currentStep(state);
  if (!step) {
    state.route = [];
    state.routeDistance = 0;
    return;
  }
  const target = landmarkById(step.landmark);
  state.route = routeBetween(state.player.x, state.player.y, target.x, target.y);
  state.routeDistance = routeLength(state.route);
}

function burst(x, y) {
  state.bursts.push({ x, y, born: state.elapsed });
}

function completeQuestStep() {
  const step = currentStep(state);
  if (!step) return;
  const target = landmarkById(step.landmark);
  burst(target.x, target.y - 60);
  burst(state.player.x, state.player.y - 50);
  audio.chime('quest');
  state.questIndex += 1;
  toast(step.done, 5.5);
  refreshRoute();
  if (state.questIndex >= QUEST_STEPS.length) {
    state.mode = 'complete';
    state.clock = 19.4; // festival night
  }
}

function interactTarget() {
  const step = currentStep(state);
  if (step) {
    const target = landmarkById(step.landmark);
    if (dist(state.player.x, state.player.y, target.x, target.y) < 165) {
      return { kind: 'quest', label: `[E]  ${step.action}` };
    }
  }
  if (state.cart.riding) return { kind: 'dismount', label: '[E]  Step down from the cart' };
  // Villagers teach the geography: talk before riding, they are closer.
  let nearest = null;
  let nearestDist = 105;
  for (const npc of state.npcs) {
    const d = dist(state.player.x, state.player.y, npc.x, npc.y);
    if (d < nearestDist) { nearest = npc; nearestDist = d; }
  }
  if (nearest) return { kind: 'talk', npc: nearest, label: `[E]  Talk to ${nearest.name}` };
  if (dist(state.player.x, state.player.y, state.cart.x, state.cart.y) < 120) {
    return { kind: 'ride', label: '[E]  Ride the lantern cart' };
  }
  return null;
}

function talkTo(npc) {
  const nth = state.talkCounts[npc.name] || 0;
  state.talkCounts[npc.name] = nth + 1;
  npc.face = state.player.x >= npc.x ? 1 : -1;
  npc.wait = Math.max(npc.wait, 4.5); // they stop and chat
  state.dialogue = {
    name: npc.name,
    text: talkLine(npc.name, nth),
    x: npc.x,
    y: npc.y,
    until: state.elapsed + 5.2,
  };
  statusLine.textContent = `${npc.name}: ${state.dialogue.text}`;
  audio.chime('talk');
}

// Arriving somewhere new is an event: banner, burst, chime, and the
// landmark's name plate and map label switch on for good.
function checkDiscovery() {
  for (const lm of LANDMARKS) {
    if (state.discovered.has(lm.id)) continue;
    if (dist(state.player.x, state.player.y, lm.x, lm.y) < 320) {
      state.discovered.add(lm.id);
      burst(lm.x, lm.y - 90);
      audio.chime('discover');
      toast(`Discovered ${lm.name} — ${state.discovered.size} of 7. ${lm.blurb}`, 5);
    }
  }
}

function doInteract() {
  const target = interactTarget();
  if (!target) return;
  if (target.kind === 'quest') {
    completeQuestStep();
  } else if (target.kind === 'talk') {
    talkTo(target.npc);
  } else if (target.kind === 'ride') {
    state.cart.riding = true;
    toast('The pony knows the roads. Carts fly on roads, crawl off them.', 3.6);
  } else if (target.kind === 'dismount') {
    state.cart.riding = false;
    state.cart.vx = 0;
    state.cart.vy = 0;
    const side = state.cart.angle + Math.PI / 2;
    state.player.x = state.cart.x + Math.cos(side) * 62;
    state.player.y = state.cart.y + Math.sin(side) * 62;
    state.player.vx = 0;
    state.player.vy = 0;
  }
}

// ---------------------------------------------------------------- movement

function updatePlayer(dt) {
  const dir = input.direction();
  const cart = state.cart;
  const player = state.player;
  state.onRoadNow = onRoad(player.x, player.y);

  if (cart.riding) {
    // The cart has weight: it gathers speed, coasts, and hates fields.
    // Rain turns fields to soup — in a shower the road is worth more.
    const rain = state.weather ? state.weather.rain : 0;
    const topSpeed = state.onRoadNow ? 545 : 315 * (1 - rain * 0.38);
    cart.vx += dir.x * 980 * dt;
    cart.vy += dir.y * 980 * dt;
    const drag = Math.exp(-dt * (dir.x || dir.y ? 0.55 : 1.5));
    cart.vx *= drag;
    cart.vy *= drag;
    const speed = Math.hypot(cart.vx, cart.vy);
    if (speed > topSpeed) {
      cart.vx *= topSpeed / speed;
      cart.vy *= topSpeed / speed;
    }
    const moved = moveWithCollision(cart.x, cart.y, cart.vx * dt, cart.vy * dt, 30);
    if (moved.x === cart.x && moved.y === cart.y && speed > 60) {
      cart.vx *= 0.25;
      cart.vy *= 0.25;
    }
    cart.x = moved.x;
    cart.y = moved.y;
    if (speed > 24) {
      const wanted = Math.atan2(cart.vy, cart.vx);
      let turn = wanted - cart.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      cart.angle += turn * Math.min(1, dt * 5.2);
      state.heading = cart.angle;
    }
    cart.wheel += (speed * dt) / 29;
    player.x = cart.x;
    player.y = cart.y;
    player.moving = false;
    player.face = Math.cos(cart.angle) >= 0 ? 1 : -1;
    state.stamina = clamp(state.stamina + dt * 0.22, 0, 1);
    return;
  }

  const sprinting = input.sprinting && state.stamina > 0.02 && (dir.x || dir.y);
  const topSpeed = sprinting ? 352 : 228;
  player.vx += dir.x * 1650 * dt;
  player.vy += dir.y * 1650 * dt;
  const drag = Math.exp(-dt * (dir.x || dir.y ? 2.1 : 7.5));
  player.vx *= drag;
  player.vy *= drag;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > topSpeed) {
    player.vx *= topSpeed / speed;
    player.vy *= topSpeed / speed;
  }
  const moved = moveWithCollision(player.x, player.y, player.vx * dt, player.vy * dt, 14);
  player.x = moved.x;
  player.y = moved.y;
  player.moving = speed > 26;
  if (player.moving) {
    player.walkPhase += dt * (4.6 + speed * 0.022);
    if (Math.abs(player.vx) > 18) player.face = player.vx > 0 ? 1 : -1;
    state.heading = Math.atan2(player.vy, player.vx);
  }
  state.stamina = clamp(
    state.stamina + (sprinting ? -dt * 0.34 : dt * 0.2), 0, 1,
  );
}

// Villagers and animals amble around their homes, pause, amble again.
function updateWanderers(list, dt, speed) {
  for (const creature of list) {
    const dx = creature.targetX - creature.x;
    const dy = creature.targetY - creature.y;
    const remaining = Math.hypot(dx, dy);
    if (remaining < 12) {
      creature.moving = false;
      creature.wait -= dt;
      if (creature.wait <= 0) {
        const angle = Math.sin(state.elapsed * 0.37 + creature.seed) * Math.PI * 2
          + Math.cos(state.elapsed * 0.11 + creature.seed * 2) * 2;
        const radius = creature.roam * (0.35 + 0.65 * Math.abs(Math.sin(creature.seed + state.elapsed * 0.05)));
        creature.targetX = creature.homeX + Math.cos(angle) * radius;
        creature.targetY = creature.homeY + Math.sin(angle) * radius * 0.72;
        creature.wait = 1.6 + Math.abs(Math.sin(creature.seed * 3 + state.elapsed)) * 3.4;
      }
      continue;
    }
    creature.moving = true;
    creature.x += (dx / remaining) * speed * dt;
    creature.y += (dy / remaining) * speed * dt;
    creature.walkPhase += dt * 6.4;
    if (Math.abs(dx) > 6) creature.face = dx > 0 ? 1 : -1;
  }
}

function collectStars() {
  for (const star of STARS) {
    if (state.starsCollected.has(star.id)) continue;
    if (dist(state.player.x, state.player.y, star.x, star.y) < 52) {
      state.starsCollected.add(star.id);
      burst(star.x, star.y - 26);
      audio.chime('star');
      toast(`Glow-star found — ${state.starsCollected.size} of 18. The vale rewards wandering.`, 3.4);
    }
  }
}

// ------------------------------------------------------------------ camera

function updateCamera(dt) {
  const cam = state.camera;
  const lead = state.cart.riding ? 0.42 : 0.3;
  const vx = state.cart.riding ? state.cart.vx : state.player.vx;
  const vy = state.cart.riding ? state.cart.vy : state.player.vy;
  const targetX = state.player.x + vx * lead;
  const targetY = state.player.y + vy * lead - 26;
  const ease = 1 - Math.exp(-dt * 3.6);
  cam.x += (targetX - cam.x) * ease;
  cam.y += (targetY - cam.y) * ease;
  const viewW = VIEW_W / cam.zoom;
  const viewH = VIEW_H / cam.zoom;
  cam.x = viewW >= WORLD_W ? WORLD_W / 2 : clamp(cam.x, viewW / 2 - 120, WORLD_W - viewW / 2 + 120);
  cam.y = viewH >= WORLD_H ? WORLD_H / 2 : clamp(cam.y, viewH / 2 - 120, WORLD_H - viewH / 2 + 120);
}

function screenToWorld(sx, sy) {
  const cam = state.camera;
  return {
    x: cam.x + (sx - VIEW_W / 2) / cam.zoom,
    y: cam.y + (sy - VIEW_H / 2) / cam.zoom,
  };
}

// ------------------------------------------------------------- staged shots
// ?shot=1..4 places the courier in a composed scene for screenshots:
// the same game, the same rendering, a chosen moment of the journey.

function applyShot(shot) {
  state.shotMode = shot;
  state.mode = 'play';
  state.elapsed = 42;
  const place = (px, py, cx, cy, zoom, clock, questIndex) => {
    state.player.x = px;
    state.player.y = py;
    state.camera.x = cx;
    state.camera.y = cy;
    state.camera.zoom = zoom;
    state.clock = clock;
    state.questIndex = questIndex;
  };
  if (shot === 1) {
    // Cover: on the road between Emberwick and the Windmill Crossroads,
    // Miller Bram mid-sentence about the road ahead, cart alongside,
    // the golden route running east toward the bridges.
    place(1262, 1362, 1330, 1280, 0.78, 15.7, 3);
    state.player.face = 1;
    state.player.moving = true;
    state.player.walkPhase = 1.15;
    state.player.vx = 190;
    state.heading = -0.14;
    state.cart.x = 1096;
    state.cart.y = 1442;
    state.cart.angle = -0.12;
    state.starsCollected = new Set([0, 11, 16]);
    state.discovered = new Set(['emberwick', 'pinewatch', 'windmill']);
    const bram = state.npcs.find((n) => n.name === 'Miller Bram');
    bram.x = 1372; bram.y = 1408; bram.face = -1;
    state.dialogue = {
      name: 'Miller Bram',
      text: talkLine('Miller Bram', 0),
      x: bram.x, y: bram.y, until: state.elapsed + 999,
    };
    state.rainOverride = 0;
  } else if (shot === 2) {
    // The full map at the crossroads, route crossing the North Bridge.
    place(1560, 1320, 1560, 1240, 0.9, 15.0, 3);
    state.cart.x = 1470;
    state.cart.y = 1360;
    state.cart.angle = 0.2;
    state.heading = -0.4;
    state.starsCollected = new Set([0, 11, 16, 12]);
    state.discovered = new Set(['emberwick', 'pinewatch', 'windmill', 'starfall']);
    state.rainOverride = 0;
    state.mode = 'map';
  } else if (shot === 3) {
    // Dusk on the North Bridge, riding east; camera pulled west and
    // down so the whole lighthouse stands clear of compass and minimap.
    place(2345, 980, 2820, 840, 0.64, 18.5, 3);
    state.cart.x = 2345;
    state.cart.y = 980;
    state.cart.angle = 0;
    state.cart.vx = 430;
    state.cart.riding = true;
    state.heading = 0;
    state.starsCollected = new Set([0, 11, 16, 12, 2]);
    state.discovered = new Set(['emberwick', 'pinewatch', 'windmill', 'starfall']);
    state.rainOverride = 0;
  } else if (shot === 4) {
    // Deep night at the lit pagoda, one lantern still to deliver;
    // cart parked clear of the trees on the highland road.
    place(2740, 2265, 2890, 2050, 0.84, 19.7, 5);
    state.player.face = 1;
    state.player.moving = true;
    state.player.walkPhase = 2.2;
    state.heading = 0.3;
    state.cart.x = 2565;
    state.cart.y = 2195;
    state.cart.angle = 0.1;
    state.starsCollected = new Set([0, 11, 16, 12, 2, 6, 14]);
    state.discovered = new Set(['emberwick', 'pinewatch', 'windmill', 'starfall', 'beacon', 'pagoda']);
    state.rainOverride = 0;
  }
  updateLight();
  updateWeather(state);
  refreshRoute();
}

// -------------------------------------------------------------------- loop

function handleInput() {
  const click = input.takeClick();
  if (click || input.anyPressed()) audio.ensure(); // first gesture wakes sound
  if (input.wasPressed('n')) {
    audio.ensure();
    state.soundOn = audio.toggle();
    toast(state.soundOn ? 'Sound on — birds, wind and chimes.' : 'Sound off.', 2.4);
  }
  const wheel = input.takeWheel();
  if (wheel !== 0 && (state.mode === 'play' || state.mode === 'title')) {
    state.camera.zoom = clamp(state.camera.zoom - wheel * 0.09, 0.7, 1.32);
  }

  if (state.mode === 'title') {
    if (click || input.wasPressed('enter') || input.wasPressed(' ')) {
      state.mode = 'play';
      toast('Mira waits by the well — press E to collect the lanterns.', 5);
      refreshRoute();
    }
    return;
  }
  if (state.mode === 'complete') {
    if (input.wasPressed('enter')) {
      const keepShot = state.shotMode;
      const keepSound = state.soundOn;
      Object.assign(state, freshState());
      state.soundOn = keepSound;
      state.mode = 'play';
      state.shotMode = keepShot;
      refreshRoute();
    } else if (input.wasPressed('escape')) {
      state.mode = 'play';
    }
    return;
  }
  if (input.wasPressed('m')) {
    state.mode = state.mode === 'map' ? 'play' : 'map';
    return;
  }
  if (input.wasPressed('p') || (input.wasPressed('escape') && state.mode !== 'map')) {
    state.mode = state.mode === 'pause' ? 'play' : 'pause';
    return;
  }
  if (input.wasPressed('escape') && state.mode === 'map') {
    state.mode = 'play';
    return;
  }
  if (state.mode !== 'play') {
    if (click && state.mode === 'map') {
      // Clicking the big map flags a waypoint there.
      const mapX = 92, mapY = 144, mapW = 760, mapH = 540;
      if (click.x > mapX && click.x < mapX + mapW && click.y > mapY && click.y < mapY + mapH) {
        state.waypoint = {
          x: ((click.x - mapX) / mapW) * WORLD_W,
          y: ((click.y - mapY) / mapH) * WORLD_H,
        };
        toast('Waypoint flagged. Follow the blue flag on your map.', 3);
      }
    }
    return;
  }
  if (input.wasPressed('e')) doInteract();
  if (click) {
    const world = screenToWorld(click.x, click.y);
    if (isWater(world.x, world.y)) {
      toast('No flagging the river — the bridges are the way across.', 3);
    } else {
      state.waypoint = world;
      toast('Waypoint flagged. Click again to move it.', 2.6);
    }
  }
}

function update(dt) {
  state.elapsed += dt;
  if (state.shotMode) {
    // Staged scenes hold their pose; only light and animation breathe.
    updateLight();
    updateWeather(state);
    return;
  }
  handleInput();
  if (state.mode === 'play') {
    state.clock = (state.clock + dt / 95) % 24; // a day in ~38 minutes
    updatePlayer(dt);
    updateWanderers(state.npcs, dt, 62);
    updateWanderers(state.animals, dt, 44);
    collectStars();
    checkDiscovery();
    if (state.dialogue && state.elapsed > state.dialogue.until) state.dialogue = null;
    state.routeTimer -= dt;
    if (state.routeTimer <= 0) {
      state.routeTimer = 0.45;
      refreshRoute();
    }
    const target = interactTarget();
    state.promptText = target ? target.label : '';
    if (state.waypoint &&
        dist(state.player.x, state.player.y, state.waypoint.x, state.waypoint.y) < 56) {
      state.waypoint = null;
      toast('Waypoint reached.', 2.6);
    }
  } else if (state.mode === 'title') {
    updateWanderers(state.npcs, dt, 62);
    updateWanderers(state.animals, dt, 44);
    // A slow drift over the village behind the title.
    state.camera.x = 820 + Math.sin(state.elapsed * 0.07) * 130;
    state.camera.y = 1420 + Math.cos(state.elapsed * 0.05) * 60;
  }
  if (state.mode === 'play' || state.mode === 'map' || state.mode === 'complete') {
    updateCamera(dt);
  }
  updateLight();
  updateWeather(state);
  audio.update(state);
  state.bursts = state.bursts.filter((b) => state.elapsed - b.born < 1.5);
}

// Golden sparks where a lantern was lit or a glow-star found.
function drawBursts() {
  const cam = state.camera;
  for (const burstItem of state.bursts) {
    const age = state.elapsed - burstItem.born;
    const sx = (burstItem.x - cam.x) * cam.zoom + VIEW_W / 2;
    const sy = (burstItem.y - cam.y) * cam.zoom + VIEW_H / 2;
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + burstItem.x * 0.01;
      const radius = age * 150 * (0.5 + ((i * 37) % 10) / 14);
      const px = sx + Math.cos(angle) * radius;
      const py = sy + Math.sin(angle) * radius - age * 46;
      ctx.fillStyle = `rgba(255,217,77,${Math.max(0, 1 - age / 1.5)})`;
      ctx.beginPath();
      ctx.arc(px, py, 3.6 - age * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function draw() {
  drawScene(ctx, state, state.camera);
  drawBursts();
  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else if (state.mode === 'map') {
    drawBigMap(ctx, state); // the map replaces the HUD, never ghosts under it
  } else {
    drawHud(ctx, state);
    if (state.mode === 'pause') drawPause(ctx);
    if (state.mode === 'complete') drawComplete(ctx, state);
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) applyShot(clamp(parseInt(shotParam, 10) || 1, 1, 4));
else refreshRoute();
updateLight();
requestAnimationFrame(frame);

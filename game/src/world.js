// world.js — the vale itself: geography, landmarks, the road graph,
// scattered nature, and the questions the rest of the game asks about a
// point ("is this water?", "is this on a road?", "can I stand here?").
// Everything is deterministic: a seeded generator lays the same valley
// down on every visit, so the map always matches the world.

export const WORLD_W = 3800;
export const WORLD_H = 2700;

// A tiny seeded generator (mulberry32) so forests and meadows are stable.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- geography

// The River Liss runs north to south through the middle of the vale.
export function riverCenterX(y) {
  return 2280 + 170 * Math.sin(y / 540) + 60 * Math.sin(y / 210);
}
export const RIVER_HALF = 88;

// The eastern shore: open sea beyond this line.
export function coastX(y) {
  return 3400 + 110 * Math.sin(y / 680 + 0.6);
}

// The two wooden bridges over the Liss — the only dry crossings.
export const BRIDGES = [
  { name: 'North Bridge', y: 980, x: riverCenterX(980) },
  { name: 'South Bridge', y: 1840, x: riverCenterX(1840) },
];

export function onBridge(x, y) {
  return BRIDGES.some((b) => Math.abs(y - b.y) < 52 && Math.abs(x - b.x) < 205);
}

export function isWater(x, y) {
  if (onBridge(x, y)) return false;
  if (Math.abs(x - riverCenterX(y)) < RIVER_HALF) return true;
  return x > coastX(y);
}

// The rocky highland in the south-east, where the pagoda stands.
export function highlandAmount(x, y) {
  const dx = (x - 3020) / 780;
  const dy = (y - 2180) / 580;
  return clamp(1 - (dx * dx + dy * dy), 0, 1);
}

// Sunfield's crop fields, south-west.
export const FIELDS = [
  { x: 760, y: 2050, w: 420, h: 240, crop: '#d9a441' },
  { x: 1220, y: 2080, w: 380, h: 220, crop: '#8fae4e' },
  { x: 820, y: 2340, w: 520, h: 210, crop: '#b7c25e' },
  { x: 1400, y: 2340, w: 340, h: 200, crop: '#c97e3d' },
];

// --------------------------------------------------------------- landmarks

export const LANDMARKS = [
  { id: 'emberwick', name: 'Emberwick Village', short: 'Emberwick', x: 680, y: 1480, kind: 'village', blurb: 'Home. Mira keeps the festival lanterns.' },
  { id: 'pinewatch', name: 'Pinewatch Tower', short: 'Pinewatch', x: 920, y: 470, kind: 'tower', blurb: 'A watchtower above the pine forest.' },
  { id: 'windmill', name: 'Windmill Crossroads', short: 'Windmill', x: 1560, y: 1240, kind: 'windmill', blurb: 'Every road in the vale meets here.' },
  { id: 'starfall', name: 'Starfall Ruins', short: 'Starfall', x: 2620, y: 420, kind: 'ruins', blurb: 'Old stones where glow-stars gather.' },
  { id: 'beacon', name: 'Beacon Point Lighthouse', short: 'Beacon Point', x: 3180, y: 640, kind: 'lighthouse', blurb: 'Its lamp guides boats past the rocks.' },
  { id: 'pagoda', name: 'Lantern Pagoda', short: 'Pagoda', x: 2920, y: 2080, kind: 'pagoda', blurb: 'Five roofs of light on the highland.' },
  { id: 'sunfield', name: 'Sunfield Farm', short: 'Sunfield', x: 1080, y: 2220, kind: 'farm', blurb: 'Wheat, sheep, and the harvest cart.' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// -------------------------------------------------------------- road graph
// Nodes are junctions and bends; edges are the roads between them. The
// route line, the cart's road bonus and the big map all read this graph,
// so the map can never disagree with the ground.

const N = (id, x, y) => ({ id, x, y });
export const NODES = [
  N('village', 680, 1480), N('villageEast', 1060, 1400), N('crossroads', 1560, 1240),
  N('villageNorth', 760, 1060), N('forestBend', 820, 750), N('pinewatch', 920, 470),
  N('forestCut', 1260, 830), N('millNorth', 1440, 1040),
  N('farmRoad', 850, 1920), N('sunfield', 1080, 2220), N('southCross', 1660, 2060),
  N('millSouth', 1610, 1680),
  N('bridgeNWest', riverCenterX(980) - 230, 980), N('bridgeNEast', riverCenterX(980) + 230, 980),
  N('millEast', 1920, 1090), N('beaconRoad', 2790, 830), N('beacon', 3180, 640),
  N('ruinsRoad', 2560, 640), N('starfall', 2620, 420), N('coastNorth', 2960, 470),
  N('bridgeSWest', riverCenterX(1840) - 230, 1840), N('bridgeSEast', riverCenterX(1840) + 230, 1840),
  N('pagodaRoad', 2690, 1970), N('pagoda', 2920, 2080),
  N('coastMid', 3190, 1080), N('coastSouth', 3170, 1640),
];
const nodeById = new Map(NODES.map((n) => [n.id, n]));

export const EDGES = [
  ['village', 'villageEast'], ['villageEast', 'crossroads'],
  ['village', 'villageNorth'], ['villageNorth', 'forestBend'], ['forestBend', 'pinewatch'],
  ['forestBend', 'forestCut'], ['forestCut', 'millNorth'], ['millNorth', 'crossroads'],
  ['village', 'farmRoad'], ['farmRoad', 'sunfield'], ['sunfield', 'southCross'],
  ['southCross', 'millSouth'], ['millSouth', 'crossroads'],
  ['crossroads', 'millEast'], ['millEast', 'bridgeNWest'], ['bridgeNWest', 'bridgeNEast'],
  ['bridgeNEast', 'beaconRoad'], ['beaconRoad', 'beacon'],
  ['bridgeNEast', 'ruinsRoad'], ['ruinsRoad', 'starfall'], ['starfall', 'coastNorth'],
  ['coastNorth', 'beacon'],
  ['southCross', 'bridgeSWest'], ['bridgeSWest', 'bridgeSEast'],
  ['bridgeSEast', 'pagodaRoad'], ['pagodaRoad', 'pagoda'],
  ['pagoda', 'coastSouth'], ['coastSouth', 'coastMid'], ['coastMid', 'beacon'],
].map(([a, b]) => ({ a: nodeById.get(a), b: nodeById.get(b) }));

function segmentDistance(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - a.x) * vx + (py - a.y) * vy) / len2, 0, 1);
  return dist(px, py, a.x + vx * t, a.y + vy * t);
}

export function distanceToRoad(x, y) {
  let best = Infinity;
  for (const e of EDGES) best = Math.min(best, segmentDistance(x, y, e.a, e.b));
  return best;
}

export const onRoad = (x, y) => distanceToRoad(x, y) < 46;

// Dijkstra over the road graph: the dotted route the courier follows.
// Returns world points from the traveller to the goal, roads all the way.
export function routeBetween(fromX, fromY, toX, toY) {
  const nearest = (x, y) => NODES.reduce((best, n) =>
    (dist(x, y, n.x, n.y) < dist(x, y, best.x, best.y) ? n : best), NODES[0]);
  const start = nearest(fromX, fromY);
  const goal = nearest(toX, toY);
  const cost = new Map(NODES.map((n) => [n.id, Infinity]));
  const cameFrom = new Map();
  const open = new Set(NODES.map((n) => n.id));
  cost.set(start.id, 0);
  while (open.size > 0) {
    let current = null;
    for (const id of open) {
      if (current === null || cost.get(id) < cost.get(current)) current = id;
    }
    if (current === goal.id) break;
    open.delete(current);
    const here = nodeById.get(current);
    for (const e of EDGES) {
      const other = e.a.id === current ? e.b : e.b.id === current ? e.a : null;
      if (!other || !open.has(other.id)) continue;
      const step = cost.get(current) + dist(here.x, here.y, other.x, other.y);
      if (step < cost.get(other.id)) {
        cost.set(other.id, step);
        cameFrom.set(other.id, current);
      }
    }
  }
  const chain = [];
  let cursor = goal.id;
  while (cursor && cursor !== start.id) {
    chain.unshift(nodeById.get(cursor));
    cursor = cameFrom.get(cursor);
  }
  chain.unshift(start);
  return [{ x: fromX, y: fromY }, ...chain.map((n) => ({ x: n.x, y: n.y })), { x: toX, y: toY }];
}

export function routeLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  }
  return total;
}

// ---------------------------------------------------------------- buildings

// Houses are drawn with height in render.js; here they are footprints.
export const HOUSES = [
  { x: 560, y: 1380, w: 118, h: 92, roof: '#b5502f', wall: '#f2e3c2' },
  { x: 800, y: 1360, w: 104, h: 84, roof: '#8a5a33', wall: '#efe0bd' },
  { x: 545, y: 1575, w: 108, h: 86, roof: '#96502e', wall: '#f6e8c8' },
  { x: 815, y: 1585, w: 122, h: 94, roof: '#a8432a', wall: '#f2e3c2' },
  { x: 680, y: 1310, w: 96, h: 78, roof: '#7c4a2d', wall: '#ead9b4' },
  { x: 430, y: 1485, w: 92, h: 76, roof: '#8a5a33', wall: '#efe0bd' },
  { x: 940, y: 1480, w: 90, h: 74, roof: '#b5502f', wall: '#f6e8c8' },
  { x: 1080, y: 2130, w: 150, h: 104, roof: '#9c3f28', wall: '#e8d3a8', barn: true },
  { x: 1280, y: 2240, w: 100, h: 80, roof: '#7c4a2d', wall: '#f2e3c2' },
  { x: 1450, y: 1330, w: 92, h: 74, roof: '#8a5a33', wall: '#efe0bd' },
];

// ------------------------------------------------------- scattered nature

function clearOfLife(x, y, margin) {
  if (isWater(x, y)) return false;
  if (distanceToRoad(x, y) < margin) return false;
  for (const l of LANDMARKS) if (dist(x, y, l.x, l.y) < 150) return false;
  for (const h of HOUSES) {
    if (x > h.x - 70 && x < h.x + h.w + 70 && y > h.y - 70 && y < h.y + h.h + 70) return false;
  }
  for (const f of FIELDS) {
    if (x > f.x - 24 && x < f.x + f.w + 24 && y > f.y - 24 && y < f.y + f.h + 24) return false;
  }
  return true;
}

function scatter(count, seed, place) {
  const rng = makeRng(seed);
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const item = place(rng);
    if (item) out.push(item);
  }
  return out;
}

// Pines crowd the north-west; round trees and amber trees elsewhere.
export const TREES = scatter(385, 20261225, (rng) => {
  const forestBias = rng() < 0.55;
  const x = forestBias ? 180 + rng() * 1750 : 160 + rng() * (WORLD_W - 320);
  const y = forestBias ? 150 + rng() * 1150 : 150 + rng() * (WORLD_H - 300);
  if (!clearOfLife(x, y, 64)) return null;
  if (highlandAmount(x, y) > 0.55 && rng() < 0.8) return null;
  const pine = y < 1250 && x < 2050 ? rng() < 0.82 : rng() < 0.18;
  const amber = !pine && x > 2400 && rng() < 0.45;
  return { x, y, pine, amber, s: 0.66 + rng() * 0.42, sway: rng() * Math.PI * 2 };
});

export const ROCKS = scatter(92, 9917, (rng) => {
  const high = rng() < 0.7;
  const x = high ? 2350 + rng() * 1250 : 200 + rng() * (WORLD_W - 400);
  const y = high ? 1500 + rng() * 1050 : 180 + rng() * (WORLD_H - 360);
  if (!clearOfLife(x, y, 58)) return null;
  if (!high && highlandAmount(x, y) < 0.1 && rng() < 0.6) return null;
  return { x, y, s: 0.42 + rng() * 0.85, turn: rng() * Math.PI };
});

// Glow-stars: optional collectibles that reward leaving the road.
export const STARS = [
  [420, 900], [1150, 620], [1750, 700], [2050, 1500], [2620, 300], [2740, 540],
  [3050, 1050], [3300, 1500], [2500, 2350], [1950, 2450], [620, 2450], [350, 1950],
  [1500, 1750], [1850, 350], [2950, 1800], [1250, 1050], [700, 350], [3350, 2250],
].map(([x, y], i) => ({ id: i, x, y }));

// Lantern posts line the roads; at dusk they become the route home.
export const LANTERNS = (() => {
  const posts = [];
  let side = 1;
  for (const e of EDGES) {
    const length = dist(e.a.x, e.a.y, e.b.x, e.b.y);
    const steps = Math.floor(length / 360);
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const x = lerp(e.a.x, e.b.x, t);
      const y = lerp(e.a.y, e.b.y, t);
      const nx = -(e.b.y - e.a.y) / length;
      const ny = (e.b.x - e.a.x) / length;
      side = -side;
      const px = x + nx * 52 * side;
      const py = y + ny * 52 * side;
      if (!isWater(px, py)) posts.push({ x: px, y: py });
    }
  }
  return posts;
})();

export const SIGNPOSTS = [
  { x: 1428, y: 1148, lines: ['Pinewatch ↑', 'Beacon →', 'Emberwick ←'] },
  { x: 1120, y: 1345, lines: ['Windmill →', 'Sunfield ↓'] },
  { x: 2050, y: 905, lines: ['North Bridge →', 'Starfall ↗'] },
  { x: 3050, y: 1990, lines: ['Pagoda ←', 'Beacon ↑'] },
];

// ---------------------------------------------------------------- collision

const STRUCTURE_RADIUS = {
  tower: 46, windmill: 52, lighthouse: 50, pagoda: 74, ruins: 40,
};

// Can a traveller of radius r stand at (x, y)? Water, walls, tree trunks,
// rocks and landmark stonework say no; bridges say yes.
export function blockedAt(x, y, r = 14) {
  if (x < 84 + r || y < 84 + r || x > WORLD_W - 84 - r || y > WORLD_H - 84 - r) return true;
  if (isWater(x, y)) return true;
  for (const h of HOUSES) {
    if (x > h.x - r && x < h.x + h.w + r && y > h.y - r && y < h.y + h.h + r) return true;
  }
  for (const l of LANDMARKS) {
    const sr = STRUCTURE_RADIUS[l.kind];
    if (sr && dist(x, y, l.x, l.y) < sr + r) return true;
  }
  for (const t of TREES) {
    if (Math.abs(t.x - x) < 40 && Math.abs(t.y - y) < 40 && dist(x, y, t.x, t.y) < 15 + r) return true;
  }
  for (const rock of ROCKS) {
    if (Math.abs(rock.x - x) < 60 && Math.abs(rock.y - y) < 60 &&
        dist(x, y, rock.x, rock.y) < 16 * rock.s + r) return true;
  }
  return false;
}

// Slide along obstacles instead of sticking to them: try the full step,
// then each axis alone. Returns the position actually reached.
export function moveWithCollision(x, y, dx, dy, r = 14) {
  if (!blockedAt(x + dx, y + dy, r)) return { x: x + dx, y: y + dy };
  if (!blockedAt(x + dx, y, r)) return { x: x + dx, y };
  if (!blockedAt(x, y + dy, r)) return { x, y: y + dy };
  return { x, y };
}

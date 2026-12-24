// Embervale world data: one hand-placed valley, generated decoration.
// The vale is 3400 x 2500 paces. West is pine forest and the village of
// Emberwick, the middle is Mirror Lake and Windmill Hill, the north-east
// holds the Sunken Court ruins, and the east edge falls away to the sea
// and the Lantern Point lighthouse.
'use strict';

const VALE = { w: 3400, h: 2500 };
const LAKE = { x: 1980, y: 1520, rx: 545, ry: 352 };
const PLACES = {
  village:   { x: 620,  y: 1780, name: 'Emberwick Village' },
  shrine:    { x: 620,  y: 455,  name: 'Moonpetal Shrine' },
  forest:    { x: 640,  y: 640,  name: 'Whisperpine Forest' },
  windmill:  { x: 1680, y: 470,  name: 'Windmill Hill' },
  ruins:     { x: 2720, y: 520,  name: 'The Sunken Court' },
  dock:      { x: 1475, y: 1575, name: 'Mirror Lake Dock' },
  farm:      { x: 1170, y: 2155, name: 'Barleyhollow Farm' },
  lighthouse:{ x: 3055, y: 1275, name: 'Lantern Point' },
  coast:     { x: 2980, y: 1750, name: 'Gullcry Shore' },
};

// The lantern road: packed-earth routes joining every landmark.
const ROADS = [
  [[620,1780],[1050,1705],[1460,1610],[1720,1955],[2260,1985],[2660,1760],[2945,1460],[3050,1315]],
  [[620,1780],[905,1355],[1255,905],[1670,545],[2150,435],[2710,520]],
  [[620,1780],[565,1300],[600,855],[620,480]],
  [[620,1780],[905,1985],[1160,2145]],
  [[1670,545],[1520,1010],[1445,1320],[1465,1560]],
  [[2710,520],[2940,905],[3050,1245]],
  [[1160,2145],[1750,2210],[2450,2090],[2945,1760]],
];

function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shoreX(y) { return 3135 + Math.sin(y * 0.0042) * 70 + Math.sin(y * 0.013) * 22; }
function inLake(x, y, pad) {
  const dx = (x - LAKE.x) / (LAKE.rx + (pad || 0));
  const dy = (y - LAKE.y) / (LAKE.ry + (pad || 0));
  return dx * dx + dy * dy < 1;
}
function inSea(x, y) { return x > shoreX(y); }
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  const ex = ax + dx * t - px, ey = ay + dy * t - py;
  return Math.hypot(ex, ey);
}
function distToRoad(x, y) {
  let best = 1e9;
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++)
      best = Math.min(best, distToSegment(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return best;
}

// Village houses: [x, y, w, h, roof colour, wall colour, label]
const HOUSES = [
  [430, 1645, 150, 108, '#b5533c', '#f2e3c2', ''],
  [640, 1625, 176, 122, '#8a4b6e', '#f6ecd4', 'The Ember Inn'],
  [855, 1655, 140, 104, '#3f6d8e', '#efe0bd', ''],
  [405, 1905, 138, 100, '#4e7a4a', '#f2e3c2', 'Bakery'],
  [845, 1915, 150, 106, '#c07a2e', '#f6ecd4', 'Smithy'],
  [520, 2050, 132, 96,  '#7a5aa0', '#efe0bd', ''],
  [760, 2065, 142, 100, '#b5533c', '#f2e3c2', ''],
  [300, 1785, 120, 92,  '#3f6d8e', '#f6ecd4', ''],
  [960, 1790, 126, 94,  '#4e7a4a', '#efe0bd', 'Post House'],
  [1130, 2085, 150, 104,'#a03d3d', '#f2e3c2', 'Barn'],
  [1305, 2195, 118, 88, '#c07a2e', '#f6ecd4', ''],
];

function buildWorld() {
  const rnd = seededRandom(20261224);
  const trees = [], rocks = [], flowers = [], tufts = [], reeds = [], solids = [];
  const clear = (x, y, roadGap) =>
    x > 60 && y > 60 && x < VALE.w - 60 && y < VALE.h - 60 &&
    !inLake(x, y, 26) && !inSea(x + 30, y) && distToRoad(x, y) > roadGap &&
    Math.hypot(x - PLACES.village.x, y - PLACES.village.y) > 330 &&
    Math.hypot(x - PLACES.farm.x, y - PLACES.farm.y) > 210 &&
    Math.hypot(x - PLACES.ruins.x, y - PLACES.ruins.y) > 240 &&
    Math.hypot(x - PLACES.windmill.x, y - PLACES.windmill.y) > 190 &&
    Math.hypot(x - PLACES.shrine.x, y - PLACES.shrine.y) > 150;

  // Whisperpine forest: dense pines in the north-west.
  for (let i = 0; i < 900 && trees.length < 300; i++) {
    const x = 90 + rnd() * 1250, y = 90 + rnd() * 1050;
    const density = 1 - Math.hypot(x - 620, y - 560) / 780;
    if (rnd() > density + 0.25) continue;
    if (!clear(x, y, 62)) continue;
    trees.push({ x, y, s: 0.85 + rnd() * 0.7, kind: 'pine', tone: rnd() });
  }
  // Scattered broadleaf trees across the meadows.
  for (let i = 0; i < 700 && trees.length < 470; i++) {
    const x = 80 + rnd() * 3000, y = 80 + rnd() * 2340;
    if (!clear(x, y, 70)) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 74)) continue;
    trees.push({ x, y, s: 0.8 + rnd() * 0.65, kind: rnd() < 0.3 ? 'pine' : 'leaf', tone: rnd() });
  }
  for (const t of trees) solids.push({ x: t.x, y: t.y + 6, r: 13 * t.s });

  for (let i = 0; i < 260 && rocks.length < 90; i++) {
    const x = 80 + rnd() * 3020, y = 80 + rnd() * 2340;
    if (!clear(x, y, 52)) continue;
    const r = 12 + rnd() * 26;
    rocks.push({ x, y, r, tone: rnd(), seed: rnd() * 9 });
    if (r > 20) solids.push({ x, y, r: r * 0.8 });
  }
  for (let i = 0; i < 2400 && flowers.length < 650; i++) {
    const x = 50 + rnd() * 3080, y = 50 + rnd() * 2400;
    if (inLake(x, y, 8) || inSea(x, y) || distToRoad(x, y) < 34) continue;
    flowers.push({ x, y, c: ['#ffd95e', '#ff9ec4', '#ffffff', '#b79ced', '#ff8a5c'][Math.floor(rnd() * 5)], s: 0.7 + rnd() * 0.8 });
  }
  for (let i = 0; i < 3200 && tufts.length < 900; i++) {
    const x = 40 + rnd() * 3100, y = 40 + rnd() * 2420;
    if (inLake(x, y, 4) || inSea(x, y)) continue;
    tufts.push({ x, y, s: 0.7 + rnd() * 1.1, lean: rnd() * 2 - 1 });
  }
  // Reeds and lilies around Mirror Lake.
  for (let i = 0; i < 150; i++) {
    const a = rnd() * Math.PI * 2;
    const x = LAKE.x + Math.cos(a) * (LAKE.rx - 6 - rnd() * 26);
    const y = LAKE.y + Math.sin(a) * (LAKE.ry - 6 - rnd() * 20);
    reeds.push({ x, y, s: 0.8 + rnd() * 0.7, lean: rnd() * 2 - 1 });
  }
  const lilies = [];
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.82;
    lilies.push({ x: LAKE.x + Math.cos(a) * LAKE.rx * d, y: LAKE.y + Math.sin(a) * LAKE.ry * d, s: 0.7 + rnd() * 0.9, bloom: rnd() < 0.4 });
  }

  for (const h of HOUSES) solids.push({ x: h[0], y: h[1] + 8, r: Math.max(h[2], h[3]) * 0.46 });
  solids.push({ x: PLACES.windmill.x, y: PLACES.windmill.y, r: 52 });
  solids.push({ x: PLACES.lighthouse.x, y: PLACES.lighthouse.y, r: 46 });
  solids.push({ x: PLACES.village.x, y: PLACES.village.y + 6, r: 34 }); // the well

  // Sunken Court pillars: a broken ring and fallen columns.
  const pillars = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = PLACES.ruins.x + Math.cos(a) * 185, y = PLACES.ruins.y + Math.sin(a) * 140;
    const hgt = [86, 40, 92, 18, 78, 88, 30, 84, 55, 90][i];
    pillars.push({ x, y, h: hgt });
    solids.push({ x, y, r: 20 });
  }

  const shards = [
    [330, 1150], [980, 760], [1500, 300], [2050, 700], [2560, 300], [2960, 760],
    [2620, 1320], [1980, 1185], [1330, 1830], [700, 2280], [1850, 2320], [2790, 2050],
  ].map(([x, y], i) => ({ x, y, id: i, taken: false }));

  const petals = [
    { x: 505, y: 375, taken: false }, { x: 745, y: 395, taken: false }, { x: 625, y: 585, taken: false },
  ];

  const npcs = [
    { name: 'Elder Mara', x: 668, y: 1748, home: [668, 1748], hue: '#7a4b9e', hat: '#ffd95e', role: 'elder', phase: 0 },
    { name: 'Tobin the baker', x: 470, y: 1845, home: [470, 1845], hue: '#c07a2e', hat: '#ffffff', role: 'wander', phase: 1.7 },
    { name: 'Pell the smith', x: 800, y: 1855, home: [800, 1855], hue: '#4a5568', hat: '#8a4b3c', role: 'wander', phase: 3.1 },
    { name: 'Sanna', x: 560, y: 1965, home: [560, 1965], hue: '#3f8e6d', hat: '#ff9ec4', role: 'wander', phase: 4.4 },
    { name: 'Old Bram', x: 715, y: 1935, home: [715, 1935], hue: '#8e3f3f', hat: '#5b7a4a', role: 'wander', phase: 2.2 },
    { name: 'Keeper Wren', x: 1615, y: 560, home: [1615, 560], hue: '#3f6d8e', hat: '#ffd95e', role: 'keeper', phase: 0.9 },
    { name: 'Fisher Aldo', x: 1505, y: 1625, home: [1505, 1625], hue: '#2e7d8c', hat: '#e8dcc0', role: 'wander', phase: 5.3 },
    { name: 'Farmer June', x: 1105, y: 2050, home: [1105, 2050], hue: '#b5533c', hat: '#f2d38a', role: 'wander', phase: 2.8 },
  ];

  const sheep = [];
  for (let i = 0; i < 9; i++)
    sheep.push({ x: 1000 + rnd() * 420, y: 2260 + rnd() * 150, phase: rnd() * 9, flip: rnd() < 0.5 });
  const deer = [];
  for (let i = 0; i < 6; i++)
    deer.push({ x: 1050 + rnd() * 500, y: 980 + rnd() * 320, phase: rnd() * 9, flip: rnd() < 0.5 });

  const carts = [
    { x: 1065, y: 1728, angle: -0.18, colour: '#c0392b', name: 'Emberwick roadster' },
    { x: 1408, y: 1695, angle: 2.6, colour: '#2471a3', name: 'Dockside roadster' },
    { x: 2765, y: 700, angle: 1.9, colour: '#7d5ba6', name: 'Court roadster' },
  ];

  return { trees, rocks, flowers, tufts, reeds, lilies, solids, pillars, shards, petals, npcs, sheep, deer, carts };
}

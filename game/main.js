// Embervale — The Lantern Road: game state, input, movement, driving,
// the five-step quest chain and the main loop. Rendering lives in
// render.js, the valley itself in world.js, sound in audio.js.
'use strict';

const QUESTS = [
  { title: 'A Word with Elder Mara', detail: 'Find Elder Mara by the Emberwick well (E to talk)' },
  { title: 'Moonpetals of Whisperpine', detail: 'Gather 3 glowing moonpetals near the shrine' },
  { title: 'The Keeper of Windmill Hill', detail: 'Carry the moonpetals to Keeper Wren' },
  { title: 'The Sunkey of the Sunken Court', detail: 'Claim the sunkey from the court altar (E)' },
  { title: 'Relight Lantern Point', detail: 'Take the sunkey to the lighthouse and light it (E)' },
  { title: 'Keeper of the Lantern Road', detail: 'The vale is lit — explore freely, find every star shard' },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const g = {
  mode: 'title',           // title | play | pause | win
  mapOpen: false,
  shotMode: Boolean(shotName),
  world: buildWorld(),
  player: { x: 620, y: 1885, angle: -Math.PI / 2, facing: 1, walkPhase: 0, stamina: 100, moving: false },
  camera: { x: PLACES.village.x, y: PLACES.village.y, zoom: 0.95 },
  driving: null,
  questStep: 0,
  petalsHeld: 0,
  shardsHeld: 0,
  objective: null,
  waypoint: null,
  prompt: '',
  toast: null,
  banner: null,
  particles: [],
  fireworks: [],
  elapsed: 0,
  distance: 0,
  zone: '',
  startBtn: null,
  mapTransform: null,
  time: 0,
};
window.EMBER_GAME = g;

const keys = new Set();
let interactQueued = false;

function toast(text, seconds) {
  g.toast = { text, until: g.time + (seconds || 3.6) };
}

function burst(x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random() * 0.7) * (speed || 90);
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.7 + Math.random() * 0.5, maxLife: 1.2,
      size: 3 + Math.random() * 4, colour,
    });
  }
}

function currentObjective() {
  const elder = g.world.npcs[0], keeper = g.world.npcs[5];
  switch (g.questStep) {
    case 0: return { x: elder.x, y: elder.y, label: 'Elder Mara, Emberwick' };
    case 1: {
      const left = g.world.petals.filter(p => !p.taken);
      if (!left.length) return { x: PLACES.shrine.x, y: PLACES.shrine.y, label: 'Moonpetal Shrine' };
      left.sort((a, b) =>
        Math.hypot(a.x - g.player.x, a.y - g.player.y) - Math.hypot(b.x - g.player.x, b.y - g.player.y));
      return { x: left[0].x, y: left[0].y, label: 'Glowing moonpetal' };
    }
    case 2: return { x: keeper.x, y: keeper.y, label: 'Keeper Wren, Windmill Hill' };
    case 3: return { x: PLACES.ruins.x, y: PLACES.ruins.y - 30, label: 'Sunken Court altar' };
    case 4: return { x: PLACES.lighthouse.x, y: PLACES.lighthouse.y + 30, label: 'Lantern Point lighthouse' };
    default: return null;
  }
}

function blockedAt(x, y, radius) {
  if (x < 46 + radius || y < 46 + radius || x > VALE.w - 46 - radius || y > VALE.h - 46 - radius) return true;
  const onDock = x > 1436 && x < 1600 && y > 1544 && y < 1606;
  if (!onDock && inLake(x, y, -14 - radius * 0.4)) return true;
  if (x > shoreX(y) - 16 - radius * 0.4) return true;
  for (const s of g.world.solids) {
    const dx = x - s.x, dy = y - s.y, rr = s.r + radius;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  return false;
}

// Move with axis-separated sliding so walls and shorelines feel kind.
function moveEntity(e, dx, dy, radius) {
  let moved = 0;
  if (!blockedAt(e.x + dx, e.y, radius)) { e.x += dx; moved += Math.abs(dx); }
  if (!blockedAt(e.x, e.y + dy, radius)) { e.y += dy; moved += Math.abs(dy); }
  return moved;
}

function nearestCart() {
  let best = null, bestD = 92;
  for (const cart of g.world.carts) {
    const d = Math.hypot(cart.x - g.player.x, cart.y - g.player.y);
    if (d < bestD) { best = cart; bestD = d; }
  }
  return best;
}

function nearestNpc() {
  let best = null, bestD = 86;
  for (const npc of g.world.npcs) {
    const d = Math.hypot(npc.x - g.player.x, npc.y - g.player.y);
    if (d < bestD) { best = npc; bestD = d; }
  }
  return best;
}

const NPC_LINES = {
  'Tobin the baker': 'Tobin: "Fresh ember-buns at dawn — mind the roadster by the inn!"',
  'Pell the smith': 'Pell: "Roadsters run best on the lantern road. Off-road, take it slow."',
  'Sanna': 'Sanna: "Star shards twinkle all over the vale. Twelve, if you can find them!"',
  'Old Bram': 'Old Bram: "In my day we walked to Lantern Point. Uphill. Both ways."',
  'Fisher Aldo': 'Aldo: "Mirror Lake is calmest at first light. The dock cart is yours to borrow."',
  'Farmer June': 'June: "Sheep in the barley again… the farm road joins the south route."',
  'Keeper Wren': 'Wren: "The sails turn, the hill remembers. Mind the view from up here."',
  'Elder Mara': 'Elder Mara: "The lantern road keeps us together, Wren. Walk it well."',
};

function interact() {
  if (g.driving) {
    const cart = g.driving;
    g.driving = null;
    ValeAudio.door(); ValeAudio.setEngine(false, 0);
    g.player.x = cart.x + Math.cos(cart.angle + Math.PI / 2) * 58;
    g.player.y = cart.y + Math.sin(cart.angle + Math.PI / 2) * 58;
    if (blockedAt(g.player.x, g.player.y, 16)) {
      g.player.x = cart.x - Math.cos(cart.angle + Math.PI / 2) * 58;
      g.player.y = cart.y - Math.sin(cart.angle + Math.PI / 2) * 58;
    }
    toast('You hop out of the roadster. The vale is yours on foot.');
    return;
  }
  const npc = nearestNpc();
  if (npc && npc.role === 'elder' && g.questStep === 0) {
    g.questStep = 1;
    ValeAudio.questDone();
    toast('Elder Mara: "The Lantern Point light has gone dark. Gather 3 moonpetals at the Whisperpine shrine, child."', 5.2);
    burst(npc.x, npc.y - 60, '#ffcf4d', 18, 80);
    return;
  }
  if (npc && npc.role === 'keeper' && g.questStep === 2) {
    g.questStep = 3;
    ValeAudio.questDone();
    toast('Keeper Wren: "Moonpetals! The windmill lanterns will glow again. Now — the sunkey sleeps at the Sunken Court."', 5.2);
    burst(npc.x, npc.y - 60, '#c9a8ff', 22, 90);
    return;
  }
  if (g.questStep === 3 && Math.hypot(g.player.x - PLACES.ruins.x, g.player.y - (PLACES.ruins.y - 30)) < 110) {
    g.questStep = 4;
    ValeAudio.questDone();
    toast('You lift the sunkey — warm as morning. East now, to Lantern Point!', 4.6);
    burst(PLACES.ruins.x, PLACES.ruins.y - 60, '#ffcf4d', 30, 120);
    return;
  }
  if (g.questStep === 4 && Math.hypot(g.player.x - PLACES.lighthouse.x, g.player.y - (PLACES.lighthouse.y + 30)) < 120) {
    g.questStep = 5;
    g.mode = 'win';
    ValeAudio.win();
    launchFireworks();
    return;
  }
  const cart = nearestCart();
  if (cart) {
    g.driving = cart;
    cart.speed = cart.speed || 0;
    ValeAudio.door();
    toast(`You climb into the ${cart.name}. W/S to drive, A/D to steer, E to hop out.`, 4.2);
    return;
  }
  if (npc) {
    ValeAudio.talk();
    toast(NPC_LINES[npc.name] || `${npc.name} waves hello.`, 4.2);
  }
}

function launchFireworks() {
  const colours = ['#ffcf4d', '#ff8ab0', '#7fd4ff', '#a8e88a', '#c9a8ff'];
  for (let burstI = 0; burstI < 7; burstI++) {
    const cx = 220 + Math.random() * (VIEW_W - 440);
    const cy = 90 + Math.random() * 240;
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2, v = 60 + Math.random() * 130;
      g.fireworks.push({
        x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 1.4 + Math.random(), maxLife: 2.2,
        size: 2.5 + Math.random() * 2.5,
        colour: colours[burstI % colours.length],
      });
    }
  }
}

function updatePrompt() {
  g.prompt = '';
  if (g.mode !== 'play' || g.mapOpen) return;
  if (g.driving) { g.prompt = 'E — hop out of the roadster'; return; }
  const npc = nearestNpc();
  if (npc && npc.role === 'elder' && g.questStep === 0) g.prompt = 'E — talk to Elder Mara';
  else if (npc && npc.role === 'keeper' && g.questStep === 2) g.prompt = 'E — give Keeper Wren the moonpetals';
  else if (g.questStep === 3 && Math.hypot(g.player.x - PLACES.ruins.x, g.player.y - (PLACES.ruins.y - 30)) < 110)
    g.prompt = 'E — claim the sunkey';
  else if (g.questStep === 4 && Math.hypot(g.player.x - PLACES.lighthouse.x, g.player.y - (PLACES.lighthouse.y + 30)) < 120)
    g.prompt = 'E — light the lantern with the sunkey';
  else if (nearestCart()) g.prompt = `E — drive the ${nearestCart().name}`;
  else if (npc) g.prompt = `E — talk to ${npc.name}`;
}

function updateOnFoot(dt) {
  const p = g.player;
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0;
  if (!p.moving) {
    p.stamina = Math.min(100, p.stamina + dt * 16);
    return;
  }
  dx /= len; dy /= len;
  const sprinting = (keys.has('shift')) && p.stamina > 1;
  const speed = sprinting ? 372 : 238;
  if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 26);
  else p.stamina = Math.min(100, p.stamina + dt * 9);
  p.angle = Math.atan2(dy, dx);
  if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
  p.walkPhase += dt * (sprinting ? 13 : 9.5);
  const moved = moveEntity(p, dx * speed * dt, dy * speed * dt, 15);
  g.distance += moved;
  if (sprinting && Math.random() < 0.35)
    g.particles.push({ x: p.x, y: p.y + 4, vx: -dx * 30, vy: -dy * 30 - 8, life: 0.45, maxLife: 0.45, size: 4, colour: 'rgba(220,205,170,0.8)' });
}

function updateDriving(dt) {
  const cart = g.driving;
  const onRoad = distToRoad(cart.x, cart.y) < 46;
  const topSpeed = onRoad ? 660 : 390;
  if (keys.has('w') || keys.has('arrowup')) cart.speed += 430 * dt;
  else if (keys.has('s') || keys.has('arrowdown')) cart.speed -= (cart.speed > 0 ? 620 : 260) * dt;
  else cart.speed -= cart.speed * Math.min(1, dt * (onRoad ? 0.55 : 1.15));
  if (keys.has(' ')) cart.speed -= cart.speed * Math.min(1, dt * 3.2);
  cart.speed = Math.max(-215, Math.min(topSpeed, cart.speed));
  const steer = (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  if (steer !== 0 && Math.abs(cart.speed) > 6)
    cart.angle += steer * dt * 1.85 * Math.min(1, Math.abs(cart.speed) / 300) * Math.sign(cart.speed);
  const dx = Math.cos(cart.angle) * cart.speed * dt;
  const dy = Math.sin(cart.angle) * cart.speed * dt;
  const beforeX = cart.x, beforeY = cart.y;
  const moved = moveEntity(cart, dx, dy, 34);
  g.distance += moved;
  if (moved < Math.hypot(dx, dy) * 0.35 && Math.abs(cart.speed) > 130) {
    cart.speed *= 0.32;
    burst(cart.x + Math.cos(cart.angle) * 46, cart.y + Math.sin(cart.angle) * 46, '#d8cbae', 10, 70);
  }
  cart.wheelSpin = (cart.wheelSpin || 0) + cart.speed * dt * 0.045;
  g.player.x = cart.x; g.player.y = cart.y;
  g.player.angle = cart.angle;
  g.player.facing = Math.cos(cart.angle) >= 0 ? 1 : -1;
  if (Math.abs(cart.speed) > 120 && Math.random() < 0.75)
    g.particles.push({
      x: cart.x - Math.cos(cart.angle) * 48 + (Math.random() - 0.5) * 26,
      y: cart.y - Math.sin(cart.angle) * 48 + (Math.random() - 0.5) * 26,
      vx: -Math.cos(cart.angle) * 40, vy: -Math.sin(cart.angle) * 40 - 12,
      life: 0.65, maxLife: 0.65, size: 5 + Math.random() * 6, colour: 'rgba(222,206,172,0.75)',
    });
  ValeAudio.setEngine(true, cart.speed / 660);
  void beforeX; void beforeY;
}

function updatePickups() {
  for (const shard of g.world.shards) {
    if (!shard.taken && Math.hypot(shard.x - g.player.x, shard.y - g.player.y) < 46) {
      shard.taken = true;
      g.shardsHeld++;
      ValeAudio.pickup();
      burst(shard.x, shard.y - 18, '#ffcf4d', 16, 85);
      toast(`Star shard found! ${g.shardsHeld} of 12 twinkle in your satchel.`);
    }
  }
  if (g.questStep === 1) {
    for (const petal of g.world.petals) {
      if (!petal.taken && Math.hypot(petal.x - g.player.x, petal.y - g.player.y) < 52) {
        petal.taken = true;
        g.petalsHeld++;
        ValeAudio.petal();
        burst(petal.x, petal.y - 14, '#c9a8ff', 20, 90);
        if (g.petalsHeld >= 3) {
          g.questStep = 2;
          ValeAudio.questDone();
          toast('Three moonpetals gathered! Carry them south-east to Keeper Wren on Windmill Hill.', 5);
        } else {
          toast(`Moonpetal gathered (${g.petalsHeld} / 3). The shrine glows nearby.`);
        }
      }
    }
  }
}

function updateNpcs(dt) {
  for (const npc of g.world.npcs) {
    const wander = npc.role === 'wander' ? 62 : 16;
    const tx = npc.home[0] + Math.sin(g.time * 0.24 + npc.phase) * wander;
    const ty = npc.home[1] + Math.cos(g.time * 0.19 + npc.phase * 1.3) * wander * 0.62;
    const dx = tx - npc.x, dy = ty - npc.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      npc.x += (dx / d) * Math.min(d, 46 * dt);
      npc.y += (dy / d) * Math.min(d, 46 * dt);
      npc.walkPhase = (npc.walkPhase || 0) + dt * 7;
      npc.facing = dx >= 0 ? 1 : -1;
    }
  }
  for (const s of g.world.sheep) {
    s.x += Math.sin(g.time * 0.11 + s.phase) * dt * 7;
    s.y += Math.cos(g.time * 0.09 + s.phase) * dt * 5;
  }
  for (const d of g.world.deer) {
    const away = Math.hypot(d.x - g.player.x, d.y - g.player.y);
    if (away < 210) {
      const a = Math.atan2(d.y - g.player.y, d.x - g.player.x);
      d.x += Math.cos(a) * dt * 120;
      d.y += Math.sin(a) * dt * 120;
      d.flip = Math.cos(a) < 0;
    }
  }
}

function updateZoneBanner() {
  let nearest = '', bestD = 1e9;
  for (const key of Object.keys(PLACES)) {
    const p = PLACES[key];
    const d = Math.hypot(p.x - g.player.x, p.y - g.player.y);
    if (d < bestD) { bestD = d; nearest = p.name; }
  }
  if (bestD < 330 && nearest !== g.zone) {
    g.zone = nearest;
    g.banner = { text: nearest, from: g.time, until: g.time + 3.2 };
  } else if (bestD >= 460) {
    g.zone = '';
  }
}

function update(dt) {
  g.time += dt;
  ValeAudio.tick();
  for (const list of [g.particles, g.fireworks]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (list === g.fireworks ? 55 : -14) * dt;
      p.life -= dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  }
  if (g.mode === 'title') {
    // A slow aerial drift over the vale behind the title.
    const t = g.time * 0.045;
    g.camera.x = 1700 + Math.cos(t) * 980;
    g.camera.y = 1250 + Math.sin(t * 1.3) * 620;
    g.camera.zoom = 0.62;
    updateNpcs(dt);
    return;
  }
  if (g.mode !== 'play') return;
  g.elapsed += dt;
  if (interactQueued) { interactQueued = false; interact(); }
  if (!g.mapOpen) {
    if (g.shotMode) { /* staged scene: hold positions */ }
    else if (g.driving) updateDriving(dt);
    else { updateOnFoot(dt); ValeAudio.setEngine(false, 0); }
    updatePickups();
    updateNpcs(dt);
    updateZoneBanner();
  }
  g.objective = currentObjective();
  if (!g.shotMode) updatePrompt();
  if (g.shotMode) return; // staged screenshot framing stays put
  // Camera follows, looking a little ahead while driving.
  const lookX = g.driving ? Math.cos(g.driving.angle) * 90 : 0;
  const lookY = g.driving ? Math.sin(g.driving.angle) * 90 : 0;
  const k = Math.min(1, dt * 4.2);
  g.camera.x += (g.player.x + lookX - g.camera.x) * k;
  g.camera.y += (g.player.y + lookY - g.camera.y) * k;
  const halfW = VIEW_W / 2 / g.camera.zoom, halfH = VIEW_H / 2 / g.camera.zoom;
  g.camera.x = Math.max(halfW - 160, Math.min(VALE.w - halfW + 160, g.camera.x));
  g.camera.y = Math.max(halfH - 120, Math.min(VALE.h - halfH + 120, g.camera.y));
}

function resetGame() {
  const fresh = buildWorld();
  g.world = fresh;
  g.player = { x: 620, y: 1885, angle: -Math.PI / 2, facing: 1, walkPhase: 0, stamina: 100, moving: false };
  g.driving = null;
  g.questStep = 0;
  g.petalsHeld = 0;
  g.shardsHeld = 0;
  g.waypoint = null;
  g.particles = [];
  g.fireworks = [];
  g.elapsed = 0;
  g.distance = 0;
  g.zone = '';
  g.mapOpen = false;
  g.mode = 'play';
  g.camera = { x: g.player.x, y: g.player.y, zoom: 0.95 };
  toast('A new morning in Emberwick. Elder Mara waits by the well.', 4.2);
}

// ---- Input ---------------------------------------------------------------

window.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  ValeAudio.unlock();
  if (e.repeat) return;
  keys.add(key === 'shift' ? 'shift' : key);
  if (key === 'enter') {
    if (g.mode === 'title') { g.mode = 'play'; snapCamera(); toast('Elder Mara waits by the Emberwick well — follow the gold marker.', 4.6); }
    else if (g.mode === 'win') { g.mode = 'play'; toast('Free roam: hunt the remaining star shards, or press R to restart.'); }
  }
  if (key === 'e' && g.mode === 'play' && !g.mapOpen) interactQueued = true;
  if (key === 'm' && (g.mode === 'play')) g.mapOpen = !g.mapOpen;
  if (key === 'p' || key === 'escape') {
    if (g.mapOpen) g.mapOpen = false;
    else if (g.mode === 'play') g.mode = 'pause';
    else if (g.mode === 'pause') g.mode = 'play';
  }
  if (key === 'r' && g.mode !== 'title') resetGame();
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

function snapCamera() {
  g.camera.x = g.player.x; g.camera.y = g.player.y; g.camera.zoom = 0.95;
}

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * VIEW_W,
    y: (e.clientY - rect.top) / rect.height * VIEW_H,
  };
}

canvas.addEventListener('pointerdown', e => {
  ValeAudio.unlock();
  const pt = canvasPoint(e);
  if (g.mode === 'title' && g.startBtn &&
      pt.x >= g.startBtn.x && pt.x <= g.startBtn.x + g.startBtn.w &&
      pt.y >= g.startBtn.y && pt.y <= g.startBtn.y + g.startBtn.h) {
    g.mode = 'play'; snapCamera();
    toast('Elder Mara waits by the Emberwick well — follow the gold marker.', 4.6);
    return;
  }
  if (g.mode === 'win') { g.mode = 'play'; return; }
  if (g.mode !== 'play') return;
  if (g.mapOpen && g.mapTransform) {
    const { mx0, my0, mw, mh } = g.mapTransform;
    if (pt.x >= mx0 && pt.x <= mx0 + mw && pt.y >= my0 && pt.y <= my0 + mh) {
      g.waypoint = { x: (pt.x - mx0) / mw * VALE.w, y: (pt.y - my0) / mh * VALE.h };
      toast('Waypoint set — the blue flag marks your route.');
    }
    return;
  }
  g.waypoint = {
    x: g.camera.x + (pt.x - VIEW_W / 2) / g.camera.zoom,
    y: g.camera.y + (pt.y - VIEW_H / 2) / g.camera.zoom,
  };
});

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (g.mode !== 'play') return;
  g.camera.zoom = Math.max(0.52, Math.min(1.55, g.camera.zoom * (e.deltaY < 0 ? 1.09 : 0.92)));
}, { passive: false });

// ---- Screenshot scenes (?shot=cover|village|vehicle|map) ------------------
// Deterministic staging so the four hand-in screenshots are real renders of
// the game's own code: fixed positions, quest states and camera framing.

function stageShot(name) {
  g.mode = 'play';
  g.time = 14.25;
  if (name === 'cover') {
    g.questStep = 1; g.petalsHeld = 1; g.shardsHeld = 3;
    g.world.petals[0].taken = true;
    g.player.x = 1022; g.player.y = 1712; g.player.facing = 1; g.player.angle = -0.35;
    g.camera = { x: 1140, y: 1475, zoom: 0.6 };
  } else if (name === 'village') {
    g.questStep = 0; g.shardsHeld = 1;
    g.player.x = 598; g.player.y = 1852; g.player.facing = 1; g.player.angle = -0.5;
    g.camera = { x: 625, y: 1772, zoom: 1.12 };
  } else if (name === 'vehicle') {
    g.questStep = 3; g.petalsHeld = 3; g.shardsHeld = 6;
    const cart = g.world.carts[0];
    cart.x = 2185; cart.y = 1980; cart.angle = 0.04; cart.speed = 540; cart.wheelSpin = 3.1;
    g.driving = cart;
    g.player.x = cart.x; g.player.y = cart.y;
    g.camera = { x: 2225, y: 1912, zoom: 0.92 };
    for (let i = 0; i < 26; i++)
      g.particles.push({
        x: cart.x - 55 - i * 9, y: cart.y + (i % 5 - 2) * 9,
        vx: -30, vy: -8, life: 4.5, maxLife: 4.6,
        size: 5 + (i % 4) * 2.4, colour: 'rgba(222,206,172,0.75)',
      });
    g.banner = { text: 'Mirror Lake', from: 13.8, until: 17.5 };
  } else if (name === 'map') {
    g.questStep = 2; g.petalsHeld = 3; g.shardsHeld = 5;
    g.player.x = 1255; g.player.y = 905; g.player.facing = 1;
    g.camera = { x: 1255, y: 905, zoom: 0.95 };
    g.mapOpen = true;
  }
  g.objective = currentObjective();
  updatePrompt();
  if (name === 'village') g.prompt = 'E — talk to Elder Mara';
  if (name === 'vehicle') g.prompt = 'Driving the Emberwick roadster — E to hop out';
}
if (shotName) { document.getElementById('hint').style.display = 'none'; stageShot(shotName); }

// ---- Main loop -------------------------------------------------------------

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!g.shotMode || g.mode === 'play') update(g.shotMode ? Math.min(dt, 0.016) : dt);
  drawWorld(ctx, g, g.time);
  if (g.mode === 'play' || g.mode === 'pause' || g.mode === 'win') drawHud(ctx, g, g.time);
  if (g.mapOpen && g.mode === 'play') drawFullMap(ctx, g, g.time);
  if (g.mode === 'title') drawTitle(ctx, g, g.time);
  if (g.mode === 'pause') drawPause(ctx, g);
  if (g.mode === 'win') drawWin(ctx, g, g.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Embervale rendering: painterly top-down canvas art, all drawn in code.
// Ground zones, the lantern road, water, buildings, trees and characters
// are layered with soft shadows so the vale reads at a glance, then the
// HUD (quest tracker, minimap with route line, stamina) sits on top.
'use strict';

const VIEW_W = 1280, VIEW_H = 720;

const groundPatches = (() => {
  const rnd = seededRandom(777);
  const list = [];
  for (let i = 0; i < 240; i++)
    list.push({ x: rnd() * VALE.w, y: rnd() * VALE.h, rx: 90 + rnd() * 260, ry: 50 + rnd() * 130, tone: rnd() });
  return list;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

let viewRect = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 };
const onScreen = (x, y, pad) => x > viewRect.x0 - pad && x < viewRect.x1 + pad && y > viewRect.y0 - pad && y < viewRect.y1 + pad;

function drawGround(ctx, g, t) {
  // Meadow base with soft tonal patches.
  ctx.fillStyle = '#7fae57'; ctx.fillRect(0, 0, VALE.w, VALE.h);
  for (const p of groundPatches) {
    if (!onScreen(p.x, p.y, 420)) continue;
    ctx.fillStyle = p.tone < 0.5 ? 'rgba(146,190,96,0.35)' : 'rgba(104,152,74,0.32)';
    ellipse(ctx, p.x, p.y, p.rx, p.ry);
  }
  // Forest floor, hill shading and the farm fields.
  ctx.fillStyle = 'rgba(62,102,58,0.55)'; ellipse(ctx, 630, 580, 720, 560);
  ctx.fillStyle = 'rgba(170,196,110,0.5)'; ellipse(ctx, 1680, 470, 430, 300);
  ctx.fillStyle = 'rgba(196,178,110,0.45)'; ellipse(ctx, 2720, 520, 430, 320);
  const fieldCols = ['#d9b95c', '#a8bf5a', '#c98f4e', '#8fae4e'];
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(1010 + i * 150, 2325); ctx.rotate(-0.06);
    ctx.fillStyle = fieldCols[i]; ctx.fillRect(-72, -95, 144, 190);
    ctx.strokeStyle = 'rgba(120,90,40,0.35)'; ctx.lineWidth = 3;
    for (let r = -80; r < 90; r += 16) { ctx.beginPath(); ctx.moveTo(-72, r); ctx.lineTo(72, r); ctx.stroke(); }
    ctx.restore();
  }
  // Sandy shore, then the sea with drifting foam.
  ctx.beginPath();
  ctx.moveTo(shoreX(0) - 90, -40);
  for (let y = -40; y <= VALE.h + 40; y += 60) ctx.lineTo(shoreX(y) - 90, y);
  ctx.lineTo(VALE.w + 60, VALE.h + 60); ctx.lineTo(VALE.w + 60, -60); ctx.closePath();
  ctx.fillStyle = '#e8d29a'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(shoreX(0), -40);
  for (let y = -40; y <= VALE.h + 40; y += 60) ctx.lineTo(shoreX(y), y);
  ctx.lineTo(VALE.w + 60, VALE.h + 60); ctx.lineTo(VALE.w + 60, -60); ctx.closePath();
  const seaGrad = ctx.createLinearGradient(3050, 0, VALE.w, 0);
  seaGrad.addColorStop(0, '#3d8fa8'); seaGrad.addColorStop(1, '#1f5f83');
  ctx.fillStyle = seaGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const y = (i * 103 + (t * 14) % 103) % (VALE.h + 80) - 40;
    const x = shoreX(y) + 26 + Math.sin(t * 1.3 + i) * 12;
    ctx.beginPath(); ctx.arc(x, y, 20, Math.PI * 0.4, Math.PI * 1.1); ctx.stroke();
  }
  // Mirror Lake: sandy rim, animated water, sparkle, lilies, reeds.
  ctx.fillStyle = '#e3cd94'; ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx + 30, LAKE.ry + 26);
  const lakeGrad = ctx.createRadialGradient(LAKE.x - 140, LAKE.y - 110, 80, LAKE.x, LAKE.y, LAKE.rx);
  lakeGrad.addColorStop(0, '#7fc4d4'); lakeGrad.addColorStop(0.6, '#4a9db8'); lakeGrad.addColorStop(1, '#2f7d9c');
  ctx.fillStyle = lakeGrad; ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399, d = 0.18 + (i % 7) * 0.11;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * d + Math.sin(t * 1.6 + i * 2) * 9;
    const y = LAKE.y + Math.sin(a) * LAKE.ry * d;
    ctx.beginPath(); ctx.arc(x, y, 15 + (i % 3) * 7, Math.PI * 0.15, Math.PI * 0.75); ctx.stroke();
  }
  for (const l of g.world.lilies) {
    ctx.fillStyle = '#4e9a5a'; ellipse(ctx, l.x, l.y, 15 * l.s, 10 * l.s);
    if (l.bloom) { ctx.fillStyle = '#ffb7d5'; ellipse(ctx, l.x + 4, l.y - 3, 6, 5); }
  }
  // The lantern road: pale casing, packed earth, dashed centre line.
  const traceRoads = (width, style, dash) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash(dash || []);
    for (const road of ROADS) {
      ctx.beginPath(); ctx.moveTo(road[0][0], road[0][1]);
      for (let i = 1; i < road.length; i++) ctx.lineTo(road[i][0], road[i][1]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };
  traceRoads(52, '#c9b183');
  traceRoads(42, '#dec49a');
  traceRoads(5, 'rgba(255,250,230,0.85)', [26, 30]);
  // Village plaza and the lake dock.
  ctx.fillStyle = '#dcc49c'; ellipse(ctx, PLACES.village.x, PLACES.village.y, 235, 175);
  ctx.strokeStyle = 'rgba(160,130,85,0.5)'; ctx.lineWidth = 4;
  for (const r of [70, 125, 180]) { ctx.beginPath(); ctx.ellipse(PLACES.village.x, PLACES.village.y, r * 1.25, r * 0.92, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#9a6b42'; ctx.fillRect(1442, 1552, 150, 46);
  ctx.strokeStyle = 'rgba(70,45,25,0.6)'; ctx.lineWidth = 3;
  for (let x = 1454; x < 1590; x += 18) { ctx.beginPath(); ctx.moveTo(x, 1552); ctx.lineTo(x, 1598); ctx.stroke(); }
  // Grass tufts and wildflowers.
  ctx.strokeStyle = 'rgba(84,138,62,0.8)'; ctx.lineWidth = 2.4;
  for (const tuft of g.world.tufts) {
    if (!onScreen(tuft.x, tuft.y, 30)) continue;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + tuft.lean * 5, tuft.y - 9 * tuft.s);
    ctx.moveTo(tuft.x + 4, tuft.y);
    ctx.lineTo(tuft.x + 4 - tuft.lean * 4, tuft.y - 7 * tuft.s);
    ctx.stroke();
  }
  for (const f of g.world.flowers) {
    if (!onScreen(f.x, f.y, 30)) continue;
    ctx.fillStyle = f.c;
    ellipse(ctx, f.x, f.y, 3.4 * f.s, 3.4 * f.s);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ellipse(ctx, f.x - 1, f.y - 1, 1.4 * f.s, 1.4 * f.s);
  }
  ctx.strokeStyle = '#5d8a4e'; ctx.lineWidth = 3;
  for (const r of g.world.reeds) {
    if (!onScreen(r.x, r.y, 60)) continue;
    ctx.beginPath(); ctx.moveTo(r.x, r.y);
    ctx.quadraticCurveTo(r.x + r.lean * 6, r.y - 16 * r.s, r.x + r.lean * 11, r.y - 30 * r.s); ctx.stroke();
    ctx.fillStyle = '#8a5a33'; ellipse(ctx, r.x + r.lean * 11, r.y - 32 * r.s, 3.4, 7);
  }
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(30,50,30,0.28)';
  ellipse(ctx, x + rx * 0.35, y + ry * 0.4, rx, ry);
}

function drawTree(ctx, tree, t) {
  const sway = Math.sin(t * 1.1 + tree.x * 0.02) * 2;
  shadow(ctx, tree.x, tree.y + 8, 30 * tree.s, 11 * tree.s);
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(tree.x - 4 * tree.s, tree.y - 12 * tree.s, 8 * tree.s, 20 * tree.s);
  if (tree.kind === 'pine') {
    const greens = ['#2e5d3a', '#35704a', '#3f8255'];
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * tree.s, topY = tree.y - (78 - i * 24) * tree.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(tree.x + sway * (i + 1) * 0.4, topY);
      ctx.lineTo(tree.x - w / 2, topY + 40 * tree.s);
      ctx.lineTo(tree.x + w / 2, topY + 40 * tree.s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const cols = tree.tone < 0.25 ? ['#d98a3d', '#e8a34e', '#f0b45e'] : ['#4e8a44', '#5da050', '#74b45e'];
    const blobs = [[0, -46, 30], [-24, -30, 22], [24, -30, 22], [0, -24, 24]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = cols[i % 3];
      ellipse(ctx, tree.x + dx * tree.s + sway, tree.y + dy * tree.s, r * tree.s, r * 0.86 * tree.s);
    });
    ctx.fillStyle = 'rgba(255,255,220,0.35)';
    ellipse(ctx, tree.x - 12 * tree.s + sway, tree.y - 52 * tree.s, 13 * tree.s, 9 * tree.s);
  }
}

function drawHouse(ctx, h) {
  const [x, y, w, hh, roof, wall, label] = h;
  shadow(ctx, x, y + hh / 2, w * 0.58, hh * 0.3);
  ctx.fillStyle = wall; roundRect(ctx, x - w / 2, y - hh / 2, w, hh, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(110,80,50,0.45)'; ctx.lineWidth = 3; ctx.stroke();
  // Pitched roof with ridge, gable and chimney.
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - hh / 2 + 8);
  ctx.lineTo(x, y - hh / 2 - 44);
  ctx.lineTo(x + w / 2 + 12, y - hh / 2 + 8);
  ctx.lineTo(x + w / 2 - 6, y - hh / 2 + 26);
  ctx.lineTo(x - w / 2 + 6, y - hh / 2 + 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2.4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + i * 4, y - hh / 2 + 8 - i * 0 + (i * -9) + 26);
    ctx.lineTo(x + w / 2 - i * 4, y - hh / 2 + 8 + (i * -9) + 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#9a8d84'; ctx.fillRect(x + w * 0.24, y - hh / 2 - 52, 16, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ellipse(ctx, x + w * 0.24 + 10, y - hh / 2 - 62, 9, 6);
  ellipse(ctx, x + w * 0.24 + 18, y - hh / 2 - 76, 12, 8);
  // Door, glowing windows, flower box.
  ctx.fillStyle = '#6d4a2f'; roundRect(ctx, x - 13, y + hh / 2 - 44, 26, 44, 10); ctx.fill();
  ctx.fillStyle = '#ffd95e';
  roundRect(ctx, x - w / 2 + 16, y - 6, 24, 26, 4); ctx.fill();
  roundRect(ctx, x + w / 2 - 40, y - 6, 24, 26, 4); ctx.fill();
  ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 2.4;
  ctx.strokeRect(x - w / 2 + 16, y - 6, 24, 26);
  ctx.strokeRect(x + w / 2 - 40, y - 6, 24, 26);
  ctx.fillStyle = '#ff9ec4';
  for (let i = 0; i < 4; i++) ellipse(ctx, x - w / 2 + 20 + i * 7, y + 26, 3.4, 3.4);
  if (label) {
    ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(58,38,22,0.9)';
    ctx.fillText(label, x, y + hh / 2 + 22);
  }
}

function drawPerson(ctx, x, y, opts) {
  const { tunic, hat, skin, walk, facing, scale, lantern } = opts;
  const s = scale || 1;
  const bob = Math.abs(Math.sin(walk)) * 3 * s;
  shadow(ctx, x, y + 4, 15 * s, 6 * s);
  const legSwing = Math.sin(walk) * 8 * s;
  ctx.strokeStyle = '#4a3a5e'; ctx.lineWidth = 6.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 12 * s - bob); ctx.lineTo(x - 4 * s + legSwing * facing, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4 * s, y - 12 * s - bob); ctx.lineTo(x + 4 * s - legSwing * facing, y); ctx.stroke();
  // Tunic body with belt and satchel.
  ctx.fillStyle = tunic;
  roundRect(ctx, x - 11 * s, y - 36 * s - bob, 22 * s, 27 * s, 8 * s); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x - 11 * s, y - 18 * s - bob, 22 * s, 5 * s);
  ctx.fillStyle = '#a9743f'; roundRect(ctx, x + 6 * s * facing, y - 24 * s - bob, 11 * s, 13 * s, 3 * s); ctx.fill();
  // Arms; the front hand carries the lantern when asked.
  ctx.strokeStyle = tunic; ctx.lineWidth = 6 * s;
  ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 32 * s - bob);
  ctx.lineTo(x - 15 * s, y - 16 * s - bob + legSwing * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 10 * s, y - 32 * s - bob);
  ctx.lineTo(x + 16 * s * facing, y - 18 * s - bob - legSwing * 0.4); ctx.stroke();
  if (lantern) {
    const lx = x + 19 * s * facing, ly = y - 14 * s - bob;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46 * s);
    glow.addColorStop(0, 'rgba(255,214,110,0.75)'); glow.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = glow; ellipse(ctx, lx, ly, 46 * s, 46 * s);
    ctx.fillStyle = '#5b4632'; roundRect(ctx, lx - 5 * s, ly - 8 * s, 10 * s, 14 * s, 3 * s); ctx.fill();
    ctx.fillStyle = '#ffe9a3'; roundRect(ctx, lx - 3 * s, ly - 5 * s, 6 * s, 8 * s, 2 * s); ctx.fill();
  }
  // Head, hair, hat brim and a cheerful face.
  ctx.fillStyle = skin || '#f2c79b';
  ellipse(ctx, x, y - 45 * s - bob, 10.5 * s, 11.5 * s);
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(x, y - 52 * s - bob, 15 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - 57 * s - bob, 9.5 * s, 7.5 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33302e';
  ellipse(ctx, x + 3.5 * s * facing, y - 45 * s - bob, 1.6 * s, 2.1 * s);
  ctx.strokeStyle = '#a85f3d'; ctx.lineWidth = 1.8 * s;
  ctx.beginPath(); ctx.arc(x + 2 * s * facing, y - 41 * s - bob, 3.6 * s, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
}

function drawCart(ctx, cart, t, driving) {
  ctx.save();
  ctx.translate(cart.x, cart.y); ctx.rotate(cart.angle);
  shadow(ctx, 4, 12, 52, 20);
  if (driving) {
    const beam = ctx.createLinearGradient(46, 0, 190, 0);
    beam.addColorStop(0, 'rgba(255,233,163,0.4)'); beam.addColorStop(1, 'rgba(255,233,163,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(46, -12); ctx.lineTo(195, -52); ctx.lineTo(195, 52); ctx.lineTo(46, 12); ctx.closePath(); ctx.fill();
  }
  // Wheels with spinning spokes.
  for (const [wx, wy] of [[-30, -24], [30, -24], [-30, 24], [30, 24]]) {
    ctx.fillStyle = '#2e2a33'; ellipse(ctx, wx, wy, 13, 13);
    ctx.strokeStyle = '#c9c2b8'; ctx.lineWidth = 3;
    const a = (cart.wheelSpin || 0) + wx;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(a) * 9, wy + Math.sin(a) * 9);
    ctx.lineTo(wx - Math.cos(a) * 9, wy - Math.sin(a) * 9);
    ctx.moveTo(wx + Math.cos(a + 1.57) * 9, wy + Math.sin(a + 1.57) * 9);
    ctx.lineTo(wx - Math.cos(a + 1.57) * 9, wy - Math.sin(a + 1.57) * 9);
    ctx.stroke();
    ctx.fillStyle = '#e8e2d4'; ellipse(ctx, wx, wy, 4, 4);
  }
  // Rounded body, cream cabin, windscreen, lamps and grille.
  ctx.fillStyle = cart.colour; roundRect(ctx, -50, -27, 100, 54, 20); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; roundRect(ctx, -46, -24, 92, 18, 14); ctx.fill();
  ctx.fillStyle = '#f6ecd4'; roundRect(ctx, -26, -22, 44, 44, 13); ctx.fill();
  ctx.fillStyle = '#9fd4e8'; roundRect(ctx, 2, -18, 15, 36, 7); ctx.fill();
  roundRect(ctx, -23, -18, 13, 36, 6); ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ellipse(ctx, 48, -16, 6, 6); ellipse(ctx, 48, 16, 6, 6);
  ctx.fillStyle = '#3a3a44'; roundRect(ctx, 42, -8, 8, 16, 3); ctx.fill();
  ctx.fillStyle = '#ff6b5e'; ellipse(ctx, -48, -15, 4.5, 4.5); ellipse(ctx, -48, 15, 4.5, 4.5);
  ctx.restore();
}

function drawWindmill(ctx, t) {
  const { x, y } = PLACES.windmill;
  shadow(ctx, x, y + 52, 66, 20);
  ctx.fillStyle = '#f2e3c2';
  ctx.beginPath(); ctx.moveTo(x - 42, y + 58); ctx.lineTo(x - 24, y - 66); ctx.lineTo(x + 24, y - 66); ctx.lineTo(x + 42, y + 58); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,80,50,0.4)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#8a4b3c';
  ctx.beginPath(); ctx.moveTo(x - 34, y - 62); ctx.lineTo(x, y - 104); ctx.lineTo(x + 34, y - 62); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6d4a2f'; roundRect(ctx, x - 12, y + 18, 24, 40, 9); ctx.fill();
  ctx.fillStyle = '#ffd95e'; roundRect(ctx, x - 9, y - 34, 18, 20, 4); ctx.fill();
  // Four lattice sails turning slowly.
  ctx.save(); ctx.translate(x, y - 66); ctx.rotate(t * 0.35);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -104); ctx.stroke();
    ctx.fillStyle = 'rgba(250,243,220,0.92)';
    ctx.fillRect(3, -102, 30, 74);
    ctx.strokeStyle = 'rgba(122,90,58,0.6)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(3, -102, 30, 74);
    for (let r = -84; r < -30; r += 18) { ctx.beginPath(); ctx.moveTo(3, r); ctx.lineTo(33, r); ctx.stroke(); }
  }
  ctx.restore();
  ctx.fillStyle = '#5b4632'; ellipse(ctx, x, y - 66, 9, 9);
  ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(58,38,22,0.9)'; ctx.fillText('Windmill Hill', x, y + 88);
}

function drawLighthouse(ctx, g, t) {
  const { x, y } = PLACES.lighthouse;
  shadow(ctx, x, y + 48, 52, 17);
  for (let i = 0; i < 5; i++) {
    const wTop = 26 - i * 2.4, wBot = 28.4 - i * 2.4, yTop = y + 48 - (i + 1) * 34, yBot = y + 48 - i * 34;
    ctx.fillStyle = i % 2 ? '#f6ecd4' : '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x - wBot, yBot); ctx.lineTo(x - wTop, yTop); ctx.lineTo(x + wTop, yTop); ctx.lineTo(x + wBot, yBot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#3a3a44'; ctx.fillRect(x - 24, y - 132, 48, 10);
  const lit = g.questStep >= 5;
  if (lit) {
    const sweep = Math.sin(t * 0.7) * 0.9;
    for (const dir of [0, Math.PI]) {
      const beam = ctx.createLinearGradient(x, y - 142, x + Math.cos(sweep + dir) * 430, y - 142 + Math.sin(sweep + dir) * 430);
      beam.addColorStop(0, 'rgba(255,233,163,0.5)'); beam.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(x, y - 142);
      ctx.lineTo(x + Math.cos(sweep + dir - 0.13) * 430, y - 142 + Math.sin(sweep + dir - 0.13) * 430);
      ctx.lineTo(x + Math.cos(sweep + dir + 0.13) * 430, y - 142 + Math.sin(sweep + dir + 0.13) * 430);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = lit ? '#ffe9a3' : '#9fd4e8'; roundRect(ctx, x - 15, y - 156, 30, 26, 5); ctx.fill();
  ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.moveTo(x - 22, y - 154); ctx.lineTo(x, y - 184); ctx.lineTo(x + 22, y - 154); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6d4a2f'; roundRect(ctx, x - 10, y + 14, 20, 34, 8); ctx.fill();
  ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(58,38,22,0.9)'; ctx.fillText('Lantern Point', x, y + 78);
}

function drawShrineAndRuins(ctx, g, t) {
  const s = PLACES.shrine;
  shadow(ctx, s.x, s.y + 26, 70, 18);
  ctx.fillStyle = '#b8ab94'; ellipse(ctx, s.x, s.y + 18, 78, 30);
  ctx.fillStyle = '#cfc2a8'; ellipse(ctx, s.x, s.y + 12, 62, 24);
  for (const dx of [-44, 44]) {
    ctx.fillStyle = '#a99a80'; ctx.fillRect(s.x + dx - 8, s.y - 58, 16, 74);
    ctx.fillStyle = '#8f8168'; ctx.fillRect(s.x + dx - 12, s.y - 66, 24, 10);
  }
  ctx.fillStyle = '#8f8168'; ctx.fillRect(s.x - 58, s.y - 82, 116, 14);
  const glow = ctx.createRadialGradient(s.x, s.y - 18, 4, s.x, s.y - 18, 70);
  glow.addColorStop(0, 'rgba(190,160,255,0.65)'); glow.addColorStop(1, 'rgba(190,160,255,0)');
  ctx.fillStyle = glow; ellipse(ctx, s.x, s.y - 18, 70, 70);
  ctx.fillStyle = '#e6dcff';
  ctx.beginPath(); ctx.arc(s.x, s.y - 22 + Math.sin(t * 1.8) * 4, 15, Math.PI * 0.35, Math.PI * 1.65); ctx.fill();
  ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,34,60,0.92)'; ctx.fillText('Moonpetal Shrine', s.x, s.y + 66);

  const r = PLACES.ruins;
  ctx.fillStyle = '#cbbd9c'; ellipse(ctx, r.x, r.y + 26, 265, 185);
  ctx.strokeStyle = 'rgba(140,120,85,0.55)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(r.x, r.y + 20, 215, 148, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r.x, r.y + 20, 140, 94, 0, 0, Math.PI * 2); ctx.stroke();
  for (const p of g.world.pillars) {
    shadow(ctx, p.x, p.y + 8, 22, 8);
    ctx.fillStyle = '#d8cbae'; ctx.fillRect(p.x - 13, p.y - p.h, 26, p.h);
    ctx.strokeStyle = 'rgba(130,110,80,0.5)'; ctx.lineWidth = 2;
    for (let yy = p.y - p.h + 14; yy < p.y - 6; yy += 16) { ctx.beginPath(); ctx.moveTo(p.x - 13, yy); ctx.lineTo(p.x + 13, yy); ctx.stroke(); }
    ctx.fillStyle = '#b8a888'; ctx.fillRect(p.x - 17, p.y - p.h - 8, 34, 10);
    ctx.fillStyle = 'rgba(94,140,74,0.75)';
    ellipse(ctx, p.x + 8, p.y - p.h * 0.55, 8, 15);
  }
  // The sun altar at the court centre.
  shadow(ctx, r.x, r.y + 14, 46, 14);
  ctx.fillStyle = '#a99a80'; roundRect(ctx, r.x - 38, r.y - 22, 76, 38, 6); ctx.fill();
  ctx.fillStyle = '#cfc2a8'; roundRect(ctx, r.x - 44, r.y - 32, 88, 14, 5); ctx.fill();
  const sunGlow = ctx.createRadialGradient(r.x, r.y - 52, 3, r.x, r.y - 52, 58);
  sunGlow.addColorStop(0, 'rgba(255,205,80,0.8)'); sunGlow.addColorStop(1, 'rgba(255,205,80,0)');
  ctx.fillStyle = sunGlow; ellipse(ctx, r.x, r.y - 52, 58, 58);
  ctx.fillStyle = '#ffcf4d'; ellipse(ctx, r.x, r.y - 52 + Math.sin(t * 2) * 3, 13, 13);
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = 'rgba(58,44,22,0.92)'; ctx.fillText('The Sunken Court', r.x, r.y + 225);
}

function drawVillageProps(ctx, g, t) {
  const v = PLACES.village;
  // The well at the plaza heart.
  shadow(ctx, v.x, v.y + 16, 40, 13);
  ctx.fillStyle = '#9a8d84'; ellipse(ctx, v.x, v.y + 6, 38, 24);
  ctx.fillStyle = '#3d6d8c'; ellipse(ctx, v.x, v.y + 2, 27, 16);
  ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(v.x - 30, v.y + 4); ctx.lineTo(v.x - 30, v.y - 44);
  ctx.moveTo(v.x + 30, v.y + 4); ctx.lineTo(v.x + 30, v.y - 44); ctx.stroke();
  ctx.fillStyle = '#b5533c';
  ctx.beginPath(); ctx.moveTo(v.x - 42, v.y - 40); ctx.lineTo(v.x, v.y - 68); ctx.lineTo(v.x + 42, v.y - 40); ctx.closePath(); ctx.fill();
  // Market stalls with striped awnings.
  const stalls = [[492, 1738, '#c0392b'], [748, 1730, '#2471a3'], [620, 1908, '#7d5ba6']];
  for (const [x, y, col] of stalls) {
    shadow(ctx, x, y + 22, 46, 13);
    ctx.fillStyle = '#a9743f'; ctx.fillRect(x - 40, y - 4, 80, 30);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f6ecd4' : col;
      ctx.beginPath();
      ctx.moveTo(x - 48 + i * 16, y - 34); ctx.lineTo(x - 32 + i * 16, y - 34);
      ctx.lineTo(x - 28 + i * 16, y - 6); ctx.lineTo(x - 44 + i * 16, y - 6);
      ctx.closePath(); ctx.fill();
    }
    const goods = ['#e74c3c', '#f39c12', '#27ae60', '#f1c40f'];
    goods.forEach((c, i) => { ctx.fillStyle = c; ellipse(ctx, x - 27 + i * 18, y + 8, 7, 7); });
  }
  // Lantern posts around the plaza.
  for (const [x, y] of [[455, 1700], [790, 1700], [455, 1870], [790, 1870], [620, 1668]]) {
    ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.lineTo(x, y - 30); ctx.stroke();
    const glow = ctx.createRadialGradient(x, y - 36, 2, x, y - 36, 40);
    glow.addColorStop(0, 'rgba(255,214,110,0.7)'); glow.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = glow; ellipse(ctx, x, y - 36, 40, 40);
    ctx.fillStyle = '#ffe9a3'; roundRect(ctx, x - 7, y - 44, 14, 17, 4); ctx.fill();
    ctx.fillStyle = '#4a3a2a';
    ctx.beginPath(); ctx.moveTo(x - 11, y - 43); ctx.lineTo(x, y - 54); ctx.lineTo(x + 11, y - 43); ctx.closePath(); ctx.fill();
  }
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(58,38,22,0.92)';
  ctx.fillText('Emberwick Village', v.x, v.y - 238);
}

function drawAnimals(ctx, g, t) {
  for (const s of g.world.sheep) {
    const graze = Math.sin(t * 0.7 + s.phase) > 0.2;
    shadow(ctx, s.x, s.y + 8, 22, 8);
    ctx.fillStyle = '#f4f1e8';
    for (const [dx, dy, r] of [[-12, -8, 13], [2, -13, 15], [14, -8, 12], [0, -4, 14]])
      ellipse(ctx, s.x + dx, s.y + dy, r, r * 0.82);
    ctx.fillStyle = '#4a423c';
    ellipse(ctx, s.x + (s.flip ? -24 : 24), s.y + (graze ? 2 : -10), 8, 7);
    ctx.strokeStyle = '#4a423c'; ctx.lineWidth = 4;
    for (const dx of [-12, 10]) { ctx.beginPath(); ctx.moveTo(s.x + dx, s.y + 2); ctx.lineTo(s.x + dx, s.y + 11); ctx.stroke(); }
  }
  for (const d of g.world.deer) {
    const dir = d.flip ? -1 : 1;
    shadow(ctx, d.x, d.y + 10, 26, 8);
    ctx.fillStyle = '#b07a4a'; ellipse(ctx, d.x, d.y - 12, 27, 15);
    ctx.fillStyle = '#f2e3c2'; ellipse(ctx, d.x - 4, d.y - 8, 16, 9);
    ctx.strokeStyle = '#9a683c'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(d.x + 20 * dir, d.y - 18); ctx.lineTo(d.x + 32 * dir, d.y - 38); ctx.stroke();
    ctx.fillStyle = '#b07a4a'; ellipse(ctx, d.x + 36 * dir, d.y - 42, 11, 8);
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(d.x + 32 * dir, d.y - 48); ctx.lineTo(d.x + 26 * dir, d.y - 64);
    ctx.moveTo(d.x + 29 * dir, d.y - 56); ctx.lineTo(d.x + 20 * dir, d.y - 60);
    ctx.moveTo(d.x + 38 * dir, d.y - 48); ctx.lineTo(d.x + 40 * dir, d.y - 66);
    ctx.stroke();
    ctx.strokeStyle = '#9a683c'; ctx.lineWidth = 5;
    for (const dx of [-16, -8, 12, 19]) { ctx.beginPath(); ctx.moveTo(d.x + dx, d.y - 2); ctx.lineTo(d.x + dx, d.y + 12); ctx.stroke(); }
    ctx.fillStyle = '#33302e'; ellipse(ctx, d.x + 41 * dir, d.y - 44, 2, 2);
  }
  // Birds drifting over the lake and shore.
  ctx.strokeStyle = 'rgba(40,50,60,0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 430 + t * (26 + i * 3)) % (VALE.w + 300)) - 150;
    const by = 320 + (i % 4) * 260 + Math.sin(t * 1.4 + i * 2) * 16;
    const flap = Math.sin(t * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

function drawPickups(ctx, g, t) {
  for (const shard of g.world.shards) {
    if (shard.taken) continue;
    const bobY = Math.sin(t * 2.4 + shard.id) * 5;
    const glow = ctx.createRadialGradient(shard.x, shard.y - 18 + bobY, 2, shard.x, shard.y - 18 + bobY, 34);
    glow.addColorStop(0, 'rgba(255,225,130,0.8)'); glow.addColorStop(1, 'rgba(255,225,130,0)');
    ctx.fillStyle = glow; ellipse(ctx, shard.x, shard.y - 18 + bobY, 34, 34);
    ctx.fillStyle = '#ffcf4d';
    ctx.save(); ctx.translate(shard.x, shard.y - 18 + bobY); ctx.rotate(Math.sin(t * 1.6 + shard.id) * 0.35);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 6 : 14, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const petal of g.world.petals) {
    if (petal.taken || g.questStep !== 1) continue;
    const bobY = Math.sin(t * 2.2 + petal.x) * 4;
    const glow = ctx.createRadialGradient(petal.x, petal.y - 14 + bobY, 2, petal.x, petal.y - 14 + bobY, 42);
    glow.addColorStop(0, 'rgba(200,170,255,0.85)'); glow.addColorStop(1, 'rgba(200,170,255,0)');
    ctx.fillStyle = glow; ellipse(ctx, petal.x, petal.y - 14 + bobY, 42, 42);
    ctx.fillStyle = '#c9a8ff';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + t * 0.6;
      ellipse(ctx, petal.x + Math.cos(a) * 9, petal.y - 14 + bobY + Math.sin(a) * 7, 7, 5);
    }
    ctx.fillStyle = '#fff3c4'; ellipse(ctx, petal.x, petal.y - 14 + bobY, 5, 5);
  }
}

function drawObjectiveBeacon(ctx, g, t) {
  const obj = g.objective;
  if (!obj || g.mode !== 'play') return;
  const pulse = 1 + Math.sin(t * 3.2) * 0.16;
  const grad = ctx.createLinearGradient(0, obj.y - 190, 0, obj.y);
  grad.addColorStop(0, 'rgba(255,214,110,0)');
  grad.addColorStop(1, 'rgba(255,214,110,0.45)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(obj.x - 16 * pulse, obj.y); ctx.lineTo(obj.x - 5, obj.y - 190);
  ctx.lineTo(obj.x + 5, obj.y - 190); ctx.lineTo(obj.x + 16 * pulse, obj.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,80,0.9)'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(obj.x, obj.y + 4, 30 * pulse, 13 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffcf4d';
  ctx.save(); ctx.translate(obj.x, obj.y - 74 + Math.sin(t * 2.6) * 6);
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(-11, -4); ctx.lineTo(11, -4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawWorld(ctx, g, t) {
  const cam = g.camera;
  viewRect = {
    x0: cam.x - VIEW_W / 2 / cam.zoom, x1: cam.x + VIEW_W / 2 / cam.zoom,
    y0: cam.y - VIEW_H / 2 / cam.zoom, y1: cam.y + VIEW_H / 2 / cam.zoom,
  };
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, g, t);
  drawPickups(ctx, g, t);
  drawObjectiveBeacon(ctx, g, t);
  if (g.waypoint) {
    ctx.strokeStyle = 'rgba(90,200,255,0.95)'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(g.waypoint.x, g.waypoint.y, 20 + Math.sin(t * 4) * 4, 9, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#5ac8ff';
    ctx.beginPath(); ctx.moveTo(g.waypoint.x, g.waypoint.y - 34); ctx.lineTo(g.waypoint.x - 8, g.waypoint.y - 52); ctx.lineTo(g.waypoint.x + 8, g.waypoint.y - 52); ctx.closePath(); ctx.fill();
  }

  // Everything with height, sorted back-to-front by its ground line.
  const sprites = [];
  for (const tree of g.world.trees) if (onScreen(tree.x, tree.y, 130)) sprites.push({ y: tree.y, draw: () => drawTree(ctx, tree, t) });
  for (const rock of g.world.rocks) if (onScreen(rock.x, rock.y, 90)) sprites.push({ y: rock.y, draw: () => {
    shadow(ctx, rock.x, rock.y + rock.r * 0.4, rock.r, rock.r * 0.4);
    ctx.fillStyle = rock.tone < 0.5 ? '#9a968c' : '#aca69a';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rock.seed;
      const rr = rock.r * (0.78 + ((i * 37) % 10) / 28);
      const px = rock.x + Math.cos(a) * rr, py = rock.y + Math.sin(a) * rr * 0.72 - rock.r * 0.3;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ellipse(ctx, rock.x - rock.r * 0.3, rock.y - rock.r * 0.55, rock.r * 0.4, rock.r * 0.22);
  }});
  for (const h of HOUSES) sprites.push({ y: h[1] + h[3] / 2, draw: () => drawHouse(ctx, h) });
  sprites.push({ y: PLACES.windmill.y + 58, draw: () => drawWindmill(ctx, t) });
  sprites.push({ y: PLACES.lighthouse.y + 48, draw: () => drawLighthouse(ctx, g, t) });
  sprites.push({ y: PLACES.shrine.y + 30, draw: () => drawShrineAndRuins(ctx, g, t) });
  sprites.push({ y: PLACES.village.y + 40, draw: () => drawVillageProps(ctx, g, t) });
  sprites.push({ y: 9999, draw: () => drawAnimals(ctx, g, t) });
  for (const npc of g.world.npcs) sprites.push({ y: npc.y, draw: () => {
    drawPerson(ctx, npc.x, npc.y, { tunic: npc.hue, hat: npc.hat, walk: npc.walkPhase, facing: npc.facing, scale: 0.96 });
    if (Math.hypot(npc.x - g.player.x, npc.y - g.player.y) < 330 || g.shotMode) {
      ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center';
      const w = ctx.measureText(npc.name).width + 16;
      ctx.fillStyle = 'rgba(38,30,20,0.72)'; roundRect(ctx, npc.x - w / 2, npc.y - 92, w, 22, 11); ctx.fill();
      ctx.fillStyle = '#ffe9c4'; ctx.fillText(npc.name, npc.x, npc.y - 77);
    }
    if ((npc.role === 'elder' && g.questStep === 0) || (npc.role === 'keeper' && g.questStep === 2)) {
      ctx.fillStyle = '#ffcf4d'; ellipse(ctx, npc.x, npc.y - 108 + Math.sin(t * 3) * 4, 13, 13);
      ctx.fillStyle = '#5b3a12'; ctx.font = 'bold 18px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('!', npc.x, npc.y - 102 + Math.sin(t * 3) * 4);
    }
  }});
  for (const cart of g.world.carts)
    if (cart !== g.driving) sprites.push({ y: cart.y + 20, draw: () => drawCart(ctx, cart, t, false) });
  if (g.driving) sprites.push({ y: g.driving.y + 22, draw: () => {
    drawCart(ctx, g.driving, t, true);
    // Wren's head and scarf above the cabin while driving.
    ctx.fillStyle = '#f2c79b'; ellipse(ctx, g.driving.x, g.driving.y - 16, 10, 11);
    ctx.fillStyle = '#2e7d6b';
    ctx.beginPath(); ctx.ellipse(g.driving.x, g.driving.y - 23, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(g.driving.x, g.driving.y - 28, 9, 7, 0, Math.PI, Math.PI * 2); ctx.fill();
  }});
  else sprites.push({ y: g.player.y, draw: () => {
    // A soft ring so the hero is easy to spot in a busy scene.
    ctx.strokeStyle = 'rgba(255,233,163,0.85)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(g.player.x, g.player.y + 3, 21, 9, 0, 0, Math.PI * 2); ctx.stroke();
    drawPerson(ctx, g.player.x, g.player.y, {
      tunic: '#2e7d6b', hat: '#e8b64c', walk: g.player.walkPhase,
      facing: g.player.facing, scale: 1.08, lantern: true,
    });
  }});
  sprites.sort((a, b) => a.y - b.y);
  for (const s of sprites) s.draw();

  // Particles: cart dust, pickup sparkles, celebration sparks.
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ellipse(ctx, p.x, p.y, p.size, p.size * 0.8);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Warm day tint and a gentle vignette.
  const tint = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  tint.addColorStop(0, 'rgba(255,214,140,0.10)');
  tint.addColorStop(0.55, 'rgba(255,214,140,0)');
  tint.addColorStop(1, 'rgba(46,80,60,0.14)');
  ctx.fillStyle = tint; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.55, VIEW_W / 2, VIEW_H / 2, VIEW_H * 1.05);
  vig.addColorStop(0, 'rgba(20,34,24,0)'); vig.addColorStop(1, 'rgba(20,34,24,0.3)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ---- HUD -----------------------------------------------------------------

function parchmentPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(38,30,20,0.55)'; roundRect(ctx, x + 3, y + 4, w, h, 14); ctx.fill();
  ctx.fillStyle = 'rgba(250,240,214,0.94)'; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#a9743f'; ctx.lineWidth = 2.6; ctx.stroke();
}

function drawQuestTracker(ctx, g) {
  const quest = QUESTS[Math.min(g.questStep, QUESTS.length - 1)];
  parchmentPanel(ctx, 18, 16, 392, 108);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8a5a2a'; ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('QUEST · THE LANTERN ROAD', 36, 42);
  ctx.fillStyle = '#3a2a18'; ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(quest.title, 36, 70);
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#5b4632';
  const detail = g.questStep === 1
    ? `Moonpetals gathered: ${g.petalsHeld} / 3 — follow the violet glow`
    : quest.detail;
  ctx.fillText(detail, 36, 94);
  if (g.objective) {
    const d = Math.round(Math.hypot(g.objective.x - g.player.x, g.objective.y - g.player.y) / 10);
    ctx.fillStyle = '#b07a1e'; ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`◆ ${g.objective.label} · ${d} paces`, 36, 116);
  }
}

function drawMinimap(ctx, g, t) {
  const cx = VIEW_W - 122, cy = 122, r = 104;
  ctx.fillStyle = 'rgba(38,30,20,0.55)'; ellipse(ctx, cx + 3, cy + 5, r + 6, r + 6);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#8fbc68'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const mx = x => cx - r + (x / VALE.w) * r * 2;
  const my = y => cy - r + (y / VALE.h) * r * 2;
  ctx.fillStyle = '#5d8a4e'; ellipse(ctx, mx(630), my(580), 46, 46);
  ctx.fillStyle = '#cbbd9c'; ellipse(ctx, mx(2720), my(520), 28, 24);
  ctx.fillStyle = '#4a9db8'; ellipse(ctx, mx(LAKE.x), my(LAKE.y), LAKE.rx / VALE.w * r * 2, LAKE.ry / VALE.h * r * 2);
  ctx.fillStyle = '#2f7d9c';
  ctx.beginPath(); ctx.moveTo(mx(shoreX(0)), cy - r);
  for (let y = 0; y <= VALE.h; y += 200) ctx.lineTo(mx(shoreX(y)), my(y));
  ctx.lineTo(cx + r, cy + r); ctx.lineTo(cx + r, cy - r); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8d9ae'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath(); ctx.moveTo(mx(road[0][0]), my(road[0][1]));
    for (let i = 1; i < road.length; i++) ctx.lineTo(mx(road[i][0]), my(road[i][1]));
    ctx.stroke();
  }
  // Dashed route line from the player to the objective.
  if (g.objective) {
    ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.moveTo(mx(g.player.x), my(g.player.y));
    ctx.lineTo(mx(g.objective.x), my(g.objective.y)); ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 6 + Math.sin(t * 4) * 2;
    ctx.fillStyle = '#ffcf4d'; ellipse(ctx, mx(g.objective.x), my(g.objective.y), pulse, pulse);
    ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 2; ctx.stroke();
  }
  if (g.waypoint) { ctx.fillStyle = '#5ac8ff'; ellipse(ctx, mx(g.waypoint.x), my(g.waypoint.y), 5, 5); }
  for (const key of Object.keys(PLACES)) {
    const p = PLACES[key];
    ctx.fillStyle = '#5b3a12'; ellipse(ctx, mx(p.x), my(p.y), 3.4, 3.4);
  }
  // Player arrow.
  const px = mx(g.player.x), py = my(g.player.y);
  const ang = g.driving ? g.driving.angle : g.player.angle;
  ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, -6); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2e7d6b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = '#a9743f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f6ecd4'; ellipse(ctx, cx, cy - r - 2, 15, 15);
  ctx.strokeStyle = '#a9743f'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#8a5a2a'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 4);
  ctx.font = 'bold 13px Georgia, serif'; ctx.fillStyle = 'rgba(246,236,212,0.95)';
  ctx.fillText('M — full map', cx, cy + r + 24);
}

function drawStatusBar(ctx, g) {
  parchmentPanel(ctx, 18, VIEW_H - 92, 330, 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8a5a2a'; ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(g.driving ? `DRIVING · ${g.driving.name.toUpperCase()}` : 'WREN OF EMBERWICK', 36, VIEW_H - 66);
  // Stamina (or speed while driving).
  ctx.fillStyle = 'rgba(90,70,40,0.3)'; roundRect(ctx, 36, VIEW_H - 56, 190, 14, 7); ctx.fill();
  const ratio = g.driving ? Math.min(1, Math.abs(g.driving.speed) / 640) : g.player.stamina / 100;
  ctx.fillStyle = g.driving ? '#e8843c' : '#58a05a';
  if (ratio > 0.02) { roundRect(ctx, 36, VIEW_H - 56, 190 * ratio, 14, 7); ctx.fill(); }
  ctx.fillStyle = '#5b4632'; ctx.font = '13px Georgia, serif';
  ctx.fillText(g.driving ? `${Math.round(Math.abs(g.driving.speed) / 9)} mph` : 'stamina (Shift to sprint)', 234, VIEW_H - 44);
  ctx.fillStyle = '#ffcf4d'; ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('★', 36, VIEW_H - 26);
  ctx.fillStyle = '#3a2a18'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`Star shards ${g.shardsHeld} / 12`, 58, VIEW_H - 26);
  if (g.petalsHeld > 0) {
    ctx.fillStyle = '#8a5ac0';
    ctx.fillText(`✿ Moonpetals ${g.petalsHeld} / 3`, 205, VIEW_H - 26);
  }
}

function drawHud(ctx, g, t) {
  drawQuestTracker(ctx, g);
  drawMinimap(ctx, g, t);
  drawStatusBar(ctx, g);
  if (g.prompt) {
    ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(g.prompt).width + 44;
    ctx.fillStyle = 'rgba(38,30,20,0.82)'; roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 118, w, 40, 20); ctx.fill();
    ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#ffe9c4'; ctx.fillText(g.prompt, VIEW_W / 2, VIEW_H - 92);
  }
  if (g.toast && g.toast.until > t) {
    const alpha = Math.min(1, (g.toast.until - t) / 0.5);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(g.toast.text).width + 48;
    parchmentPanel(ctx, VIEW_W / 2 - w / 2, 138, w, 46);
    ctx.fillStyle = '#3a2a18'; ctx.fillText(g.toast.text, VIEW_W / 2, 168);
    ctx.globalAlpha = 1;
  }
  if (g.banner && g.banner.until > t) {
    const alpha = Math.min(1, (g.banner.until - t) / 0.6, (t - g.banner.from) / 0.4);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillStyle = 'rgba(38,30,20,0.75)';
    ctx.fillText(g.banner.text, VIEW_W / 2 + 2, 96);
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText(g.banner.text, VIEW_W / 2, 94);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'right'; ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(246,236,212,0.92)';
  ctx.fillText('WASD move · E interact/drive · M map · click = waypoint · wheel zoom · P pause', VIEW_W - 18, VIEW_H - 14);
}

// ---- Full map ------------------------------------------------------------

function drawFullMap(ctx, g, t) {
  ctx.fillStyle = 'rgba(24,34,26,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const mx0 = 90, my0 = 44, mw = VIEW_W - 180, mh = VIEW_H - 150;
  parchmentPanel(ctx, mx0 - 16, my0 - 16, mw + 32, mh + 92);
  ctx.save();
  roundRect(ctx, mx0, my0, mw, mh, 10); ctx.clip();
  ctx.fillStyle = '#9cc473'; ctx.fillRect(mx0, my0, mw, mh);
  const X = x => mx0 + (x / VALE.w) * mw;
  const Y = y => my0 + (y / VALE.h) * mh;
  g.mapTransform = { X, Y, mx0, my0, mw, mh };
  ctx.fillStyle = 'rgba(62,102,58,0.6)'; ellipse(ctx, X(630), Y(580), 150, 118);
  ctx.fillStyle = 'rgba(196,178,110,0.55)'; ellipse(ctx, X(2720), Y(520), 92, 66);
  ctx.fillStyle = '#e3cd94'; ellipse(ctx, X(LAKE.x), Y(LAKE.y), (LAKE.rx + 30) / VALE.w * mw, (LAKE.ry + 26) / VALE.h * mh);
  ctx.fillStyle = '#4a9db8'; ellipse(ctx, X(LAKE.x), Y(LAKE.y), LAKE.rx / VALE.w * mw, LAKE.ry / VALE.h * mh);
  ctx.fillStyle = '#e8d29a';
  ctx.beginPath(); ctx.moveTo(X(shoreX(0) - 90), my0);
  for (let y = 0; y <= VALE.h; y += 160) ctx.lineTo(X(shoreX(y) - 90), Y(y));
  ctx.lineTo(mx0 + mw, my0 + mh); ctx.lineTo(mx0 + mw, my0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2f7d9c';
  ctx.beginPath(); ctx.moveTo(X(shoreX(0)), my0);
  for (let y = 0; y <= VALE.h; y += 160) ctx.lineTo(X(shoreX(y)), Y(y));
  ctx.lineTo(mx0 + mw, my0 + mh); ctx.lineTo(mx0 + mw, my0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9b183'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath(); ctx.moveTo(X(road[0][0]), Y(road[0][1]));
    for (let i = 1; i < road.length; i++) ctx.lineTo(X(road[i][0]), Y(road[i][1]));
    ctx.stroke();
  }
  ctx.strokeStyle = '#f2e3bc'; ctx.lineWidth = 5;
  for (const road of ROADS) {
    ctx.beginPath(); ctx.moveTo(X(road[0][0]), Y(road[0][1]));
    for (let i = 1; i < road.length; i++) ctx.lineTo(X(road[i][0]), Y(road[i][1]));
    ctx.stroke();
  }
  // Route to the objective, dashed gold.
  if (g.objective) {
    ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 4; ctx.setLineDash([11, 8]);
    ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(X(g.player.x), Y(g.player.y));
    ctx.lineTo(X(g.objective.x), Y(g.objective.y)); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmark icons and labels.
  const icons = { village: '⌂', shrine: '☾', forest: '♣', windmill: '✦', ruins: '♜', dock: '⚓', farm: '❀', lighthouse: '▲', coast: '≈' };
  ctx.textAlign = 'center';
  for (const key of Object.keys(PLACES)) {
    const p = PLACES[key];
    ctx.fillStyle = '#f6ecd4'; ellipse(ctx, X(p.x), Y(p.y), 15, 15);
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#8a5a2a'; ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(icons[key] || '•', X(p.x), Y(p.y) + 6);
    ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = '#3a2a18';
    const labelDy = key === 'shrine' ? -26 : key === 'forest' ? 40 : 36;
    ctx.fillText(p.name, X(p.x), Y(p.y) + labelDy);
  }
  ctx.font = 'italic bold 19px Georgia, serif'; ctx.fillStyle = 'rgba(31,95,131,0.85)';
  ctx.fillText('Mirror Lake', X(LAKE.x), Y(LAKE.y) + 6);
  ctx.save(); ctx.translate(X(3260), Y(1250)); ctx.rotate(Math.PI / 2);
  ctx.fillText('The Shimmering Sea', 0, 0); ctx.restore();
  for (const shard of g.world.shards) {
    if (shard.taken) continue;
    ctx.fillStyle = '#e8a812'; ctx.font = '13px Georgia, serif';
    ctx.fillText('★', X(shard.x), Y(shard.y) + 4);
  }
  if (g.objective) {
    const pulse = 13 + Math.sin(t * 4) * 3;
    ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(X(g.objective.x), Y(g.objective.y), pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e8a812'; ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('◆', X(g.objective.x), Y(g.objective.y) + 7);
  }
  if (g.waypoint) {
    ctx.fillStyle = '#2471a3'; ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('⚑', X(g.waypoint.x), Y(g.waypoint.y) + 6);
  }
  // Player marker.
  const px = X(g.player.x), py = Y(g.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(g.driving ? g.driving.angle : g.player.angle);
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 14px Georgia, serif'; ctx.fillStyle = '#1e5c4e';
  ctx.fillText('You are here', px, py - 20);
  ctx.restore();
  ctx.strokeStyle = '#a9743f'; ctx.lineWidth = 3;
  roundRect(ctx, mx0, my0, mw, mh, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3a2a18'; ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Map of Embervale', mx0, my0 + mh + 40);
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#5b4632';
  const quest = QUESTS[Math.min(g.questStep, QUESTS.length - 1)];
  ctx.fillText(`Quest: ${quest.title} — ${quest.detail}`, mx0, my0 + mh + 66);
  ctx.textAlign = 'right'; ctx.font = '15px Georgia, serif';
  ctx.fillText('Click map = set waypoint · M / Esc = close', mx0 + mw, my0 + mh + 40);
  ctx.fillText('◆ objective · ★ star shard · ⚑ waypoint', mx0 + mw, my0 + mh + 66);
}

// ---- Screens -------------------------------------------------------------

function drawTitle(ctx, g, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(24,44,40,0.25)');
  grad.addColorStop(0.6, 'rgba(24,44,40,0.55)');
  grad.addColorStop(1, 'rgba(16,30,28,0.88)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillStyle = 'rgba(20,30,20,0.8)'; ctx.fillText('EMBERVALE', VIEW_W / 2 + 4, 168);
  const titleGrad = ctx.createLinearGradient(0, 90, 0, 175);
  titleGrad.addColorStop(0, '#fff3c4'); titleGrad.addColorStop(1, '#e8a84c');
  ctx.fillStyle = titleGrad; ctx.fillText('EMBERVALE', VIEW_W / 2, 164);
  ctx.font = 'italic bold 34px Georgia, serif'; ctx.fillStyle = '#ffe9c4';
  ctx.fillText('— The Lantern Road —', VIEW_W / 2, 216);
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = '#e6efdc';
  ctx.fillText('An open-world adventure: walk or drive the vale, help its people,', VIEW_W / 2, 258);
  ctx.fillText('gather the moonpetals, claim the sunkey, and relight Lantern Point.', VIEW_W / 2, 286);
  parchmentPanel(ctx, VIEW_W / 2 - 330, 318, 660, 196);
  ctx.fillStyle = '#3a2a18'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('How to play', VIEW_W / 2, 352);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#5b4632';
  const lines = [
    'WASD / arrows — walk the vale        Shift — sprint',
    'E — talk, gather, enter & leave a roadster cart',
    'Drive with W/S and steer with A/D — the whole vale is open',
    'M — map of Embervale        Mouse click — set a waypoint',
    'Mouse wheel — zoom        P / Esc — pause        R — restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 386 + i * 27));
  const pulse = 1 + Math.sin(t * 3) * 0.03;
  ctx.save(); ctx.translate(VIEW_W / 2, 578); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#2e7d6b'; roundRect(ctx, -170, -32, 340, 64, 32); ctx.fill();
  ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('▶  Begin the journey', 0, 9);
  ctx.restore();
  g.startBtn = { x: VIEW_W / 2 - 170, y: 546, w: 340, h: 64 };
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = 'rgba(230,239,220,0.85)';
  ctx.fillText('or press Enter · sound starts with your first move', VIEW_W / 2, 648);
}

function drawPause(ctx, g) {
  ctx.fillStyle = 'rgba(20,32,26,0.68)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  parchmentPanel(ctx, VIEW_W / 2 - 260, 190, 520, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a2a18'; ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, 262);
  ctx.font = '18px Georgia, serif'; ctx.fillStyle = '#5b4632';
  const lines = [
    'WASD walk · Shift sprint · E interact / drive',
    'M map · click waypoint · wheel zoom',
    '',
    `Quest step ${Math.min(g.questStep + 1, 5)} of 5 · Star shards ${g.shardsHeld} / 12`,
    '',
    'P / Esc — keep exploring',
    'R — restart the journey',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 308 + i * 30));
}

function drawWin(ctx, g, t) {
  ctx.fillStyle = 'rgba(18,30,38,0.45)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const p of g.fireworks) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ellipse(ctx, p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  parchmentPanel(ctx, VIEW_W / 2 - 340, 150, 680, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b07a1e'; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('✦ QUEST COMPLETE ✦', VIEW_W / 2, 216);
  ctx.fillStyle = '#3a2a18'; ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The Lantern Is Lit!', VIEW_W / 2, 272);
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = '#5b4632';
  ctx.fillText('Lantern Point shines over the Shimmering Sea once more,', VIEW_W / 2, 316);
  ctx.fillText('and every road in Embervale glows a little warmer tonight.', VIEW_W / 2, 344);
  ctx.font = 'bold 20px Georgia, serif'; ctx.fillStyle = '#3a2a18';
  const mins = Math.floor(g.elapsed / 60), secs = Math.floor(g.elapsed % 60);
  ctx.fillText(`Journey time ${mins}:${String(secs).padStart(2, '0')}   ·   Star shards ${g.shardsHeld} / 12   ·   Distance ${Math.round(g.distance / 10)} paces`, VIEW_W / 2, 398);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#5b4632';
  ctx.fillText(g.shardsHeld >= 12 ? 'Every star shard found — a true keeper of the vale!' :
    'Star shards still twinkle out there — keep exploring, or press R to journey again.', VIEW_W / 2, 434);
  ctx.fillStyle = '#2e7d6b'; roundRect(ctx, VIEW_W / 2 - 190, 462, 380, 56, 28); ctx.fill();
  ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Keep exploring  (Enter)', VIEW_W / 2, 498);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#5b4632';
  ctx.fillText('R — restart from Emberwick Village', VIEW_W / 2, 540);
}

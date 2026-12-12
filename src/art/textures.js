// ---------------------------------------------------------------------------
// textures.js  -  Placeholder art, drawn in code with Phaser Graphics.
//
// Each helper draws shapes then "bakes" them into a texture with
// generateTexture(key, w, h). Later you can swap any of these for a PNG
// (this.load.image(key, 'file.png') in BootScene) without touching game code.
// All cars/objects are drawn top-down with the nose pointing UP.
// ---------------------------------------------------------------------------
import { CAR, COLORS } from '../config.js';

// Size of an ordinary car (traffic, police). The player's van is longer (see CAR).
const CARSZ = { w: 44, h: 84 };

/** Make a throw-away Graphics object (not added to the scene). */
const gfx = (scene) => scene.make.graphics({ x: 0, y: 0 }, false);

/** Bake and destroy. */
function bake(g, key, w, h) {
  g.generateTexture(key, w, h);
  g.destroy();
}

export function createTextures(scene) {
  vanTexture(scene);
  // Civilian car: light grey body so it can be tinted any colour in game.
  carTexture(scene, 'civ-car', 0xd8d8d8, 0xa8a8a8, 0x7aa6bb, 0x4c7287);
  policeTexture(scene, 'police_a', 0x2d6bff, 0xff2d2d);
  policeTexture(scene, 'police_b', 0xff2d2d, 0x2d6bff);
  dropTextures(scene);
  cone(scene);
  barrel(scene);
  barrier(scene);
  rock(scene);
  bush(scene);
  rough(scene);
  ramp(scene);
  potholeTexture(scene, false);
  potholeTexture(scene, true);
  pickupTextures(scene);
  ramp(scene, true);
  shadow(scene);
  puff(scene);
  spark(scene);
  skid(scene);
  treeTextures(scene);
  outbackProps(scene);
  rooSign(scene);
  kangaroo(scene);
  roadTrainTextures(scene);
  crocTextures(scene);
  bridgeRailing(scene);
  roadblockWarning(scene);
}

// ---- Cars ------------------------------------------------------------------
function carTexture(scene, key, body, bodyDark, glass, glassDark) {
  const w = CARSZ.w, h = CARSZ.h;
  const g = gfx(scene);
  g.fillStyle(COLORS.tire, 1); // tyres peeking out at the corners
  g.fillRoundedRect(0, 12, 8, 18, 2);
  g.fillRoundedRect(w - 8, 12, 8, 18, 2);
  g.fillRoundedRect(0, h - 30, 8, 18, 2);
  g.fillRoundedRect(w - 8, h - 30, 8, 18, 2);
  g.fillStyle(body, 1);
  g.fillRoundedRect(4, 0, w - 8, h, 10);
  g.fillStyle(bodyDark, 1);
  g.fillRoundedRect(8, h - 14, w - 16, 10, 3);
  g.fillStyle(glass, 1);
  g.fillRoundedRect(9, 18, w - 18, 16, 4); // windshield (front = top)
  g.fillStyle(glassDark, 1);
  g.fillRoundedRect(10, h - 34, w - 20, 12, 4); // rear window
  g.fillStyle(body, 1);
  g.fillRect(10, 36, w - 20, h - 72); // roof
  g.fillStyle(COLORS.headlight, 1);
  g.fillRect(8, 2, 8, 4);
  g.fillRect(w - 16, 2, 8, 4);
  g.fillStyle(COLORS.taillight, 1);
  g.fillRect(8, h - 6, 8, 4);
  g.fillRect(w - 16, h - 6, 8, 4);
  bake(g, key, w, h);
}

// Police car: white body, black "doors", light bar. Two frames flash red/blue.
function policeTexture(scene, key, left, right) {
  const w = CARSZ.w, h = CARSZ.h;
  const g = gfx(scene);
  g.fillStyle(COLORS.tire, 1);
  g.fillRoundedRect(0, 12, 8, 18, 2);
  g.fillRoundedRect(w - 8, 12, 8, 18, 2);
  g.fillRoundedRect(0, h - 30, 8, 18, 2);
  g.fillRoundedRect(w - 8, h - 30, 8, 18, 2);
  g.fillStyle(0xf4f4f4, 1);
  g.fillRoundedRect(4, 0, w - 8, h, 10);
  g.fillStyle(0x1b1b1f, 1); // black door panels
  g.fillRect(4, 38, w - 8, 22);
  g.fillStyle(0x9fd3e8, 1);
  g.fillRoundedRect(9, 18, w - 18, 14, 4);
  g.fillStyle(0x5b8ea6, 1);
  g.fillRoundedRect(10, h - 30, w - 20, 10, 4);
  // light bar
  g.fillStyle(0x222222, 1);
  g.fillRect(8, 34, w - 16, 6);
  g.fillStyle(left, 1);
  g.fillRect(9, 34, (w - 18) / 2, 6);
  g.fillStyle(right, 1);
  g.fillRect(w / 2, 34, (w - 18) / 2, 6);
  g.fillStyle(COLORS.headlight, 1);
  g.fillRect(8, 2, 8, 4);
  g.fillRect(w - 16, 2, 8, 4);
  bake(g, key, w, h);
}


// ---- The player's GETAWAY VEHICLE: a 1970s-style Aussie panel van, top-down ----
// Drawn with the 2D canvas API at 2x resolution (sprite is scaled by CAR.textureScale)
// so the tiny rear number plate ("GETAWAY") stays readable.
// Layout, nose at the top:  chrome bumper, short bonnet with twin stripes,
// windscreen, front side windows ONLY, then a long solid roof (no rear windows),
// tail lights, and the rear plate.
const VAN = { w: 46, h: 96, scale: 2 };

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function vanTexture(scene) {
  const { w, h, scale } = VAN;
  const tex = scene.textures.createCanvas('getaway-vehicle', w * scale, h * scale);
  const ctx = tex.getContext();
  ctx.scale(scale, scale);

  const body = '#e2551f', bodyLight = '#f0702e', bodyDark = '#a93a0f';

  // tyres (peek out from under the body)
  ctx.fillStyle = '#111';
  for (const [x, y] of [[0, 17], [w - 7, 17], [0, h - 36], [w - 7, h - 36]]) {
    rrect(ctx, x, y, 7, 21, 2); ctx.fill();
  }

  // body: long, with a short rounded nose
  ctx.fillStyle = body;
  rrect(ctx, 3, 2, w - 6, h - 5, 9); ctx.fill();

  // short bonnet (slightly lighter) + darker shut-line where the cab starts
  ctx.fillStyle = bodyLight;
  rrect(ctx, 6, 5, w - 12, 20, 6); ctx.fill();
  ctx.fillStyle = bodyDark;
  ctx.fillRect(6, 25, w - 12, 1.5);

  // long solid panel-van roof with pressed ribs (NO rear side windows)
  ctx.fillStyle = bodyLight;
  rrect(ctx, 6, 38, w - 12, h - 48, 5); ctx.fill();
  ctx.strokeStyle = bodyDark; ctx.lineWidth = 0.9;
  for (let y = 48; y < h - 14; y += 12) { ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(w - 8, y); ctx.stroke(); }
  // rear doors seam
  ctx.strokeStyle = bodyDark; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(w / 2, h - 28); ctx.lineTo(w / 2, h - 9); ctx.stroke();

  // twin stripes over bonnet and roof
  ctx.fillStyle = '#fbfbf4';
  for (const dx of [-5.5, 2.5]) {
    ctx.fillRect(w / 2 + dx, 5, 3, 20);       // bonnet
    ctx.fillRect(w / 2 + dx, 39, 3, h - 52);  // roof
  }

  // windscreen (trapezoid) + front side windows only
  ctx.fillStyle = '#7fb6cf';
  ctx.beginPath();
  ctx.moveTo(9, 27); ctx.lineTo(w - 9, 27); ctx.lineTo(w - 7, 37); ctx.lineTo(7, 37); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.moveTo(12, 28); ctx.lineTo(20, 28); ctx.lineTo(17, 36); ctx.lineTo(11, 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5f93ac';
  rrect(ctx, 3.5, 30, 3.5, 14, 1.5); ctx.fill();
  rrect(ctx, w - 7, 30, 3.5, 14, 1.5); ctx.fill();

  // headlights + grille + chrome front bumper
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(10, 6.5, 2.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(w - 10, 6.5, 2.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(15, 4.5, w - 30, 3);
  ctx.fillStyle = '#e8ecef'; rrect(ctx, 4, 0, w - 8, 3.2, 1.5); ctx.fill();
  ctx.fillStyle = '#9aa3aa'; ctx.fillRect(4, 2.6, w - 8, 0.8);

  // tail lights
  ctx.fillStyle = '#ff2f2f';
  ctx.fillRect(4, h - 12, 6, 5); ctx.fillRect(w - 10, h - 12, 6, 5);

  // chrome rear bumper
  ctx.fillStyle = '#e8ecef'; rrect(ctx, 4, h - 5.5, w - 8, 3.5, 1.5); ctx.fill();
  ctx.fillStyle = '#9aa3aa'; ctx.fillRect(4, h - 5.5, w - 8, 0.8);

  // tiny rear number plate that reads GETAWAY
  ctx.fillStyle = '#f6f1d8'; rrect(ctx, w / 2 - 11.5, h - 9, 23, 7, 1); ctx.fill();
  ctx.strokeStyle = '#1b2a6b'; ctx.lineWidth = 0.5; rrect(ctx, w / 2 - 11.5, h - 9, 23, 7, 1); ctx.stroke();
  ctx.fillStyle = '#1b2a6b';
  ctx.font = 'bold 5px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GETAWAY', w / 2, h - 5.3);

  tex.refresh();
}

// ---- Road objects ------------------------------------------------------------
function cone(scene) {
  const g = gfx(scene);
  g.fillStyle(0x222222, 0.5); g.fillRect(1, 1, 18, 18); // base
  g.fillStyle(0xff7a1a, 1); g.fillCircle(10, 10, 8);
  g.fillStyle(0xffffff, 1); g.fillCircle(10, 10, 5);
  g.fillStyle(0xff7a1a, 1); g.fillCircle(10, 10, 2.5);
  bake(g, 'cone', 20, 20);
}
function barrel(scene) {
  const g = gfx(scene);
  g.fillStyle(0x7a1d12, 1); g.fillCircle(14, 14, 13);
  g.fillStyle(0xd8402a, 1); g.fillCircle(14, 14, 11);
  g.lineStyle(2, 0x7a1d12, 1); g.strokeCircle(14, 14, 7);
  g.fillStyle(0x555555, 1); g.fillCircle(14, 14, 3);
  bake(g, 'barrel', 28, 28);
}
function barrier(scene) {
  const g = gfx(scene);
  g.fillStyle(0x777777, 1); g.fillRoundedRect(0, 0, 72, 22, 4);
  for (let i = 0; i < 6; i++) {
    g.fillStyle(i % 2 ? 0xffffff : 0xe03b2f, 1);
    g.fillRect(3 + i * 11, 3, 11, 16);
  }
  bake(g, 'barrier', 72, 22);
}
function rock(scene) {
  const g = gfx(scene);
  g.fillStyle(0x4a1f10, 0.5); g.fillEllipse(21, 19, 40, 32);
  g.fillStyle(0xb1502a, 1);
  g.fillPoints([{ x: 4, y: 20 }, { x: 10, y: 6 }, { x: 24, y: 3 }, { x: 36, y: 12 }, { x: 38, y: 24 }, { x: 26, y: 31 }, { x: 10, y: 30 }], true);
  g.fillStyle(0xd9744a, 1);
  g.fillPoints([{ x: 12, y: 9 }, { x: 24, y: 6 }, { x: 31, y: 13 }, { x: 20, y: 17 }], true);
  bake(g, 'rock', 42, 34);
}
function bush(scene) { // SPINIFEX clump: dry golden-green spiky grass (a slowdown patch)
  const g = gfx(scene);
  g.fillStyle(0x6b5a22, 1); g.fillCircle(20, 20, 18);
  g.fillStyle(0xb09a3c, 1);
  g.fillCircle(14, 15, 10); g.fillCircle(26, 16, 10); g.fillCircle(20, 26, 10);
  g.fillStyle(0xd9c766, 1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillTriangle(20 + Math.cos(a) * 6, 20 + Math.sin(a) * 6, 20 + Math.cos(a + 0.12) * 19, 20 + Math.sin(a + 0.12) * 19, 20 + Math.cos(a - 0.12) * 19, 20 + Math.sin(a - 0.12) * 19);
  }
  g.fillStyle(0x8a7a30, 1); g.fillCircle(20, 20, 5);
  bake(g, 'bush', 40, 40);
}
function rough(scene) {
  const g = gfx(scene);
  g.fillStyle(0x4a3a26, 0.55); g.fillEllipse(50, 60, 96, 116);
  for (let i = 0; i < 26; i++) { // scattered pebbles
    const x = 12 + ((i * 37) % 76), y = 12 + ((i * 53) % 96);
    g.fillStyle(i % 2 ? 0x2e2518 : 0x6d5a3d, 0.9);
    g.fillCircle(x, y, 2 + (i % 4));
  }
  bake(g, 'rough', 100, 120);
}
function ramp(scene, big = false) {
  const w = 80, h = 112;
  const g = gfx(scene);
  g.fillStyle(0x000000, 0.35); g.fillRoundedRect(2, 4, w - 2, h - 2, 6); // shadow
  g.fillStyle(big ? 0x5a3a2a : 0x4b5058, 1); g.fillRoundedRect(0, 0, w - 4, h - 6, 6);
  // surface gets lighter toward the lip (top) so it reads as a slope
  for (let i = 0; i < 8; i++) {
    g.fillStyle(0x6a717b, 0.12 + i * 0.05);
    g.fillRect(6, 6 + (7 - i) * 12, w - 16, 12);
  }
  // hazard chevrons
  for (let i = 0; i < 4; i++) {
    const y = 18 + i * 22;
    g.fillStyle(big ? 0xe23b2e : 0xffc21a, 1);
    g.fillTriangle(8, y + 14, (w - 4) / 2, y, w - 12, y + 14);
    g.fillStyle(0x4b5058, 1);
    g.fillTriangle(16, y + 14, (w - 4) / 2, y + 5, w - 20, y + 14);
  }
  g.fillStyle(0xf2f2f2, 1); g.fillRect(0, 0, w - 4, 6); // lip
  g.fillStyle(0xffc21a, 1); g.fillRect(0, 0, 5, h - 6); g.fillRect(w - 9, 0, 5, h - 6); // rails
  if (big) { // danger-red border so the river ramp reads as the "jump or die" ramp
    g.lineStyle(4, 0xe23b2e, 1); g.strokeRoundedRect(2, 2, w - 8, h - 10, 6);
  }
  bake(g, big ? 'ramp-big' : 'ramp', w, h);
}

// ---- Effects -----------------------------------------------------------------
function shadow(scene) {
  const g = gfx(scene);
  g.fillStyle(0x000000, 1);
  g.fillRoundedRect(0, 0, CAR.width - 4, CAR.length - 4, 12);
  bake(g, 'shadow', CAR.width - 4, CAR.length - 4);
}
function puff(scene) { // soft round blob for smoke/dust
  const g = gfx(scene);
  for (let r = 16; r > 0; r -= 2) {
    g.fillStyle(0xffffff, 0.07 + (16 - r) * 0.02);
    g.fillCircle(16, 16, r);
  }
  bake(g, 'puff', 32, 32);
}
function spark(scene) {
  const g = gfx(scene);
  g.fillStyle(0xffffff, 1); g.fillCircle(4, 4, 3);
  g.fillStyle(0xffffff, 0.4); g.fillCircle(4, 4, 4);
  bake(g, 'spark', 8, 8);
}
function skid(scene) {
  const g = gfx(scene);
  g.fillStyle(0x111111, 1); g.fillRoundedRect(0, 0, 6, 16, 2);
  bake(g, 'skid', 6, 16);
}

// ---- Roadside scenery -------------------------------------------------------
// ---- Outback scenery (top-down) ----------------------------------------------
function treeTextures(scene) {
  // Gum trees: pale trunk in the middle, sparse olive canopy of separate clumps.
  for (let v = 0; v < 2; v++) {
    const s = v ? 104 : 84, c = s / 2;
    const g = gfx(scene);
    g.fillStyle(0x000000, 0.2); g.fillEllipse(c + 10, c + 12, s * 0.8, s * 0.7);
    const clumps = v ? [[-16, -12, 22], [14, -16, 20], [20, 12, 22], [-14, 16, 20], [0, 0, 18]]
                     : [[-12, -10, 18], [12, -8, 17], [6, 14, 18], [-14, 10, 15]];
    for (const [dx, dy, r] of clumps) {
      g.fillStyle(0x4e5a2a, 1); g.fillCircle(c + dx, c + dy, r);
      g.fillStyle(0x6f7d3a, 1); g.fillCircle(c + dx - 3, c + dy - 3, r * 0.65);
      g.fillStyle(0x8d9a4c, 1); g.fillCircle(c + dx - 5, c + dy - 5, r * 0.3);
    }
    g.fillStyle(0xe9e4d6, 1); g.fillCircle(c, c, 6);           // white trunk
    g.fillStyle(0xc9c0aa, 1); g.fillCircle(c + 1, c + 1, 3);
    bake(g, 'gum' + v, s, s);
  }
  // Spinifex / scrub clumps for the distant backdrop
  for (let v = 0; v < 2; v++) {
    const s = 54, c = s / 2;
    const g = gfx(scene);
    g.fillStyle(0x7d7030, 1); g.fillCircle(c, c, 22);
    g.fillStyle(0xb0a04a, 1); g.fillCircle(c - 4, c - 4, 14);
    g.fillStyle(0xd2c470, 1); g.fillCircle(c - 6, c - 6, 6);
    bake(g, 'scrub' + v, s, s);
  }
}

function outbackProps(scene) {
  // Red rock (distant / obstacle variant)
  let g = gfx(scene);
  g.fillStyle(0x4a1f10, 0.45); g.fillEllipse(26, 22, 48, 36);
  g.fillStyle(0xa84a28, 1);
  g.fillPoints([{ x: 6, y: 24 }, { x: 12, y: 8 }, { x: 30, y: 4 }, { x: 44, y: 14 }, { x: 46, y: 28 }, { x: 30, y: 36 }, { x: 12, y: 34 }], true);
  g.fillStyle(0xcf6a40, 1);
  g.fillPoints([{ x: 14, y: 11 }, { x: 30, y: 8 }, { x: 38, y: 16 }, { x: 24, y: 20 }], true);
  bake(g, 'redrock', 52, 40);

  // Termite mound (Red Centre): squat rounded red-brown dome with rough edges
  g = gfx(scene);
  g.fillStyle(0x000000, 0.25); g.fillEllipse(33, 36, 56, 30);
  g.fillStyle(0x9c4a28, 1);
  g.fillPoints([{ x: 8, y: 34 }, { x: 12, y: 18 }, { x: 24, y: 8 }, { x: 40, y: 7 }, { x: 52, y: 17 }, { x: 56, y: 33 }, { x: 46, y: 42 }, { x: 18, y: 42 }], true);
  g.fillStyle(0xc26a3c, 1);
  g.fillPoints([{ x: 18, y: 20 }, { x: 28, y: 12 }, { x: 40, y: 12 }, { x: 46, y: 20 }, { x: 34, y: 26 }, { x: 22, y: 26 }], true);
  g.fillStyle(0x7a3418, 1); g.fillCircle(30, 26, 3); g.fillCircle(38, 30, 2.5);
  bake(g, 'mound', 64, 48);

  // Cathedral termite mound (Top End): tall narrow spire, seen from above as a
  // small peak with ridges radiating out
  g = gfx(scene);
  g.fillStyle(0x000000, 0.25); g.fillEllipse(34, 40, 60, 30);
  g.fillStyle(0x8a5a3a, 1);
  g.fillPoints([{ x: 30, y: 4 }, { x: 54, y: 20 }, { x: 60, y: 40 }, { x: 44, y: 56 }, { x: 20, y: 56 }, { x: 4, y: 38 }, { x: 10, y: 18 }], true);
  g.fillStyle(0x6b4228, 1);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.fillTriangle(30 + Math.cos(a) * 6, 30 + Math.sin(a) * 6, 30 + Math.cos(a + 0.15) * 28, 30 + Math.sin(a + 0.15) * 26, 30 + Math.cos(a - 0.15) * 28, 30 + Math.sin(a - 0.15) * 26);
  }
  g.fillStyle(0xb08058, 1); g.fillCircle(30, 30, 7);
  g.fillStyle(0xd8b48a, 1); g.fillCircle(28, 28, 3);
  bake(g, 'cathedral', 64, 60);

  // Pandanus / palm (Top End): radial spiky leaves around a small crown
  g = gfx(scene);
  g.fillStyle(0x000000, 0.22); g.fillCircle(46, 48, 34);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    g.fillStyle(i % 2 ? 0x2f7a2c : 0x3f9436, 1);
    g.fillTriangle(40 + Math.cos(a - 0.16) * 8, 40 + Math.sin(a - 0.16) * 8, 40 + Math.cos(a) * 38, 40 + Math.sin(a) * 38, 40 + Math.cos(a + 0.16) * 8, 40 + Math.sin(a + 0.16) * 8);
  }
  g.fillStyle(0x6b4a26, 1); g.fillCircle(40, 40, 7);
  g.fillStyle(0xd8a040, 1); g.fillCircle(40, 40, 3);
  bake(g, 'pandanus', 80, 80);

  // Windmill + water tank (seen from above)
  g = gfx(scene);
  g.fillStyle(0x000000, 0.22); g.fillEllipse(64, 62, 100, 40);
  // tank
  g.fillStyle(0x8d949c, 1); g.fillCircle(84, 50, 20);
  g.fillStyle(0xb4bcc4, 1); g.fillCircle(84, 50, 15);
  g.lineStyle(2, 0x5c636b, 1); g.strokeCircle(84, 50, 15);
  // tower (lattice) + wheel
  g.lineStyle(2, 0x6b6b6b, 1);
  g.strokeRect(22, 34, 26, 26);
  g.lineBetween(22, 34, 48, 60); g.lineBetween(48, 34, 22, 60);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillStyle(0xc9ced3, 1);
    g.fillTriangle(35 + Math.cos(a - 0.1) * 5, 47 + Math.sin(a - 0.1) * 5, 35 + Math.cos(a) * 26, 47 + Math.sin(a) * 26, 35 + Math.cos(a + 0.1) * 5, 47 + Math.sin(a + 0.1) * 5);
  }
  g.fillStyle(0x555555, 1); g.fillCircle(35, 47, 5);
  bake(g, 'windmill', 110, 80);

  // Billabong (Top End): small still waterhole
  g = gfx(scene);
  g.fillStyle(0x6b4a2e, 1); g.fillEllipse(70, 45, 136, 86);
  g.fillStyle(0x4f6a3c, 1); g.fillEllipse(70, 45, 120, 72);
  g.fillStyle(0x3c5530, 1); g.fillEllipse(66, 44, 90, 50);
  g.fillStyle(0xffffff, 0.18); g.fillEllipse(52, 34, 40, 10);
  bake(g, 'billabong', 140, 90);
}

function rooSign(scene) {
  // Yellow diamond kangaroo warning sign, on a post (top-down: diamond face)
  const g = gfx(scene);
  g.fillStyle(0x000000, 0.3); g.fillRect(6, 8, 40, 40);
  g.fillStyle(0x3a2a1a, 1); g.fillRect(23, 20, 4, 30); // post
  g.fillStyle(0x111111, 1);
  g.fillPoints([{ x: 25, y: 0 }, { x: 50, y: 25 }, { x: 25, y: 50 }, { x: 0, y: 25 }], true);
  g.fillStyle(0xffd21a, 1);
  g.fillPoints([{ x: 25, y: 3 }, { x: 47, y: 25 }, { x: 25, y: 47 }, { x: 3, y: 25 }], true);
  // kangaroo silhouette
  g.fillStyle(0x111111, 1);
  g.fillEllipse(24, 30, 16, 9);
  g.fillTriangle(29, 27, 35, 16, 31, 27);
  g.fillCircle(34, 16, 3.2);
  g.fillTriangle(33, 13, 34, 8, 36, 13);
  g.fillTriangle(16, 32, 6, 38, 18, 34);
  g.fillRect(20, 33, 3, 7); g.fillRect(27, 33, 4, 6);
  bake(g, 'roo-sign', 52, 52);
}

function kangaroo(scene) {
  // Top-down kangaroo facing UP, drawn big with a dark outline so it reads on the lilac road:
  // reddish-brown body, big hind feet at the front-sides, small forearms, head with tall ears,
  // long thick tail trailing behind.  Texture 64x124.
  const g = gfx(scene);
  const fur = 0xd07a3c, furDark = 0x7a3e1a, light = 0xf0be84, outline = 0x2a1408;
  const OL = 3;
  // tail (outline then fill)
  g.fillStyle(outline, 1);
  g.fillPoints([{ x: 25, y: 60 }, { x: 39, y: 60 }, { x: 36, y: 122 }, { x: 28, y: 122 }], true);
  g.fillStyle(furDark, 1);
  g.fillPoints([{ x: 28, y: 62 }, { x: 36, y: 62 }, { x: 34, y: 118 }, { x: 30, y: 118 }], true);
  // big hind feet
  g.fillStyle(outline, 1);
  g.fillEllipse(10, 38, 14 + OL, 42 + OL); g.fillEllipse(54, 38, 14 + OL, 42 + OL);
  g.fillStyle(0x3a2210, 1);
  g.fillEllipse(10, 38, 12, 40); g.fillEllipse(54, 38, 12, 40);
  // hind legs / thighs
  g.fillStyle(outline, 1);
  g.fillEllipse(16, 58, 20 + OL, 36 + OL); g.fillEllipse(48, 58, 20 + OL, 36 + OL);
  g.fillStyle(furDark, 1);
  g.fillEllipse(16, 58, 20, 36); g.fillEllipse(48, 58, 20, 36);
  // body
  g.fillStyle(outline, 1); g.fillEllipse(32, 54, 34 + OL * 2, 52 + OL * 2);
  g.fillStyle(fur, 1); g.fillEllipse(32, 54, 34, 52);
  g.fillStyle(light, 0.85); g.fillEllipse(32, 57, 17, 30);
  // forearms
  g.fillStyle(outline, 1);
  g.fillEllipse(21, 30, 8 + OL, 16 + OL); g.fillEllipse(43, 30, 8 + OL, 16 + OL);
  g.fillStyle(furDark, 1);
  g.fillEllipse(21, 30, 8, 16); g.fillEllipse(43, 30, 8, 16);
  // ears
  g.fillStyle(outline, 1);
  g.fillEllipse(22, 8, 7 + OL, 22 + OL); g.fillEllipse(42, 8, 7 + OL, 22 + OL);
  g.fillStyle(furDark, 1);
  g.fillEllipse(22, 8, 7, 22); g.fillEllipse(42, 8, 7, 22);
  g.fillStyle(0xf2c4aa, 1);
  g.fillEllipse(22, 8, 3.2, 14); g.fillEllipse(42, 8, 3.2, 14);
  // head + snout
  g.fillStyle(outline, 1); g.fillEllipse(32, 21, 20 + OL * 2, 24 + OL * 2);
  g.fillStyle(fur, 1); g.fillEllipse(32, 21, 20, 24);
  g.fillStyle(light, 1); g.fillEllipse(32, 11, 10, 11);
  g.fillStyle(0x1a0e06, 1); g.fillCircle(32, 6, 2.6);
  // eyes
  g.fillStyle(0x1a0e06, 1); g.fillCircle(25, 19, 2.2); g.fillCircle(39, 19, 2.2);
  bake(g, 'kangaroo', 64, 124);
}

function roadTrainTextures(scene) {
  // Prime mover (cab-over / bonneted truck) and a trailer, top-down, nose up.
  let g = gfx(scene);
  g.fillStyle(0x111111, 1);
  for (const [x, y] of [[0, 14], [50, 14], [0, 60], [50, 60], [0, 84], [50, 84]]) g.fillRoundedRect(x, y, 8, 20, 2);
  g.fillStyle(0xd8d2c4, 1); g.fillRoundedRect(4, 0, 50, 104, 8);       // body
  g.fillStyle(0xa83a1f, 1); g.fillRoundedRect(6, 40, 46, 62, 6);       // sleeper/cab colour
  g.fillStyle(0x8fc3d8, 1); g.fillRoundedRect(10, 8, 38, 18, 4);       // windscreen
  g.fillStyle(0x2a2a2a, 1); g.fillRect(8, 30, 42, 8);                  // roof rack
  g.fillStyle(0xfff3b0, 1); g.fillRect(8, 1, 9, 4); g.fillRect(41, 1, 9, 4);
  g.fillStyle(0xe6e6e6, 1); g.fillRect(4, 0, 50, 3);                   // chrome bumper? top
  bake(g, 'rt-cab', 58, 104);

  g = gfx(scene);
  g.fillStyle(0x111111, 1);
  for (const y of [18, 96]) { g.fillRoundedRect(0, y, 8, 22, 2); g.fillRoundedRect(50, y, 8, 22, 2); }
  g.fillStyle(0xbfc4c8, 1); g.fillRoundedRect(4, 0, 50, 128, 5);       // trailer body
  g.fillStyle(0x9aa0a6, 1);
  for (let y = 10; y < 124; y += 14) g.fillRect(8, y, 42, 3);           // ribs
  g.fillStyle(0xd23b2a, 1); g.fillRect(4, 0, 50, 5); g.fillRect(4, 123, 50, 5);
  bake(g, 'rt-trailer', 58, 128);
}

function crocTextures(scene) {
  // Crocodile seen from above: long body, snout, tail, ridges. Two frames: closed / open jaws.
  for (let open = 0; open < 2; open++) {
    const g = gfx(scene);
    const skin = 0x4d5a2c, dark = 0x2f3a1a;
    g.fillStyle(dark, 1);
    g.fillTriangle(20, 70, 44, 70, 32, 118);           // tail
    g.fillStyle(skin, 1);
    g.fillEllipse(32, 52, 30, 50);                     // body
    g.fillStyle(dark, 1);
    for (let y = 36; y < 70; y += 9) g.fillRect(28, y, 8, 4); // ridges
    g.fillStyle(0x3a2f16, 1);
    g.fillEllipse(14, 56, 10, 16); g.fillEllipse(50, 56, 10, 16); // legs
    if (!open) {
      g.fillStyle(skin, 1); g.fillRoundedRect(24, 2, 16, 30, 7); // snout closed
    } else {
      g.fillStyle(skin, 1);
      g.fillTriangle(20, 30, 26, 2, 30, 30);           // left jaw
      g.fillTriangle(44, 30, 38, 2, 34, 30);           // right jaw
      g.fillStyle(0x7a1f1f, 1); g.fillTriangle(28, 28, 32, 8, 36, 28);
    }
    g.fillStyle(0xf2e34a, 1); g.fillCircle(25, 30, 3.4); g.fillCircle(39, 30, 3.4); // eyes
    g.fillStyle(0x111111, 1); g.fillCircle(25, 30, 1.5); g.fillCircle(39, 30, 1.5);
    bake(g, open ? 'croc-open' : 'croc', 64, 120);
  }
  // just the eyes + snout tip poking out of the water
  const g = gfx(scene);
  g.fillStyle(0x3e4a24, 1); g.fillEllipse(16, 14, 30, 18);
  g.fillStyle(0xf2e34a, 1); g.fillCircle(10, 10, 4); g.fillCircle(22, 10, 4);
  g.fillStyle(0x111111, 1); g.fillCircle(10, 10, 1.8); g.fillCircle(22, 10, 1.8);
  bake(g, 'croc-eyes', 32, 26);
}

function bridgeRailing(scene) {
  const g = gfx(scene);
  g.fillStyle(0xd8d8d8, 1); g.fillRect(0, 0, 12, 40);
  g.fillStyle(0x8a8a8a, 1);
  for (let y = 0; y < 40; y += 10) g.fillRect(0, y, 12, 3);
  bake(g, 'railing', 12, 40);
}
// Small warning triangle used by the HUD.
function roadblockWarning(scene) {
  const g = gfx(scene);
  g.fillStyle(0xffd21a, 1);
  g.fillTriangle(20, 2, 38, 34, 2, 34);
  g.fillStyle(0x111111, 1);
  g.fillRect(18, 12, 4, 12); g.fillRect(18, 27, 4, 4);
  bake(g, 'warn', 40, 36);
}

// Pothole: dark irregular hole with cracked, lighter broken-bitumen edges.
function potholeTexture(scene, big) {
  const S = big ? 76 : 46;
  const g = gfx(scene);
  const c = S / 2;
  const rnd = (i) => { const v = Math.sin(i * 127.1 + (big ? 7 : 3)) * 43758.5453; return v - Math.floor(v); };
  const poly = (r, n, jitter, seed = 0) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 - jitter + rnd(i * 3.7 + seed) * jitter * 2);
      pts.push({ x: c + Math.cos(a) * rr, y: c + Math.sin(a) * rr * 0.85 });
    }
    return pts;
  };
  // old patched asphalt / broken rim around the hole (darker repair patch)
  g.fillStyle(0x4d4458, 0.55); g.fillPoints(poly(S * 0.5, 14, 0.1, 1), true);
  // broken bitumen lip: pale, jagged exposed edges
  g.fillStyle(0xb3a9bf, 1); g.fillPoints(poly(S * 0.42, 13, 0.16, 2), true);
  g.fillStyle(0x5a5066, 1); g.fillPoints(poly(S * 0.36, 12, 0.12, 3), true);
  // the hole
  g.fillStyle(0x17121c, 1); g.fillPoints(poly(S * 0.29, 11, 0.16, 4), true);
  g.fillStyle(0x08060b, 1); g.fillPoints(poly(S * 0.18, 9, 0.18, 5), true);
  // cracks radiating out from the rim
  g.lineStyle(big ? 2.2 : 1.6, 0x2a2433, 0.95);
  const cracks = big ? 8 : 5;
  for (let i = 0; i < cracks; i++) {
    const a = (i / cracks) * Math.PI * 2 + rnd(i) * 0.6;
    const r0 = S * 0.4, r1 = S * (0.49 + rnd(i + 9) * 0.01);
    const mx = c + Math.cos(a + 0.18) * (r0 + r1) / 2, my = c + Math.sin(a + 0.18) * (r0 + r1) / 2 * 0.85;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0 * 0.85);
    g.lineTo(mx, my);
    g.lineTo(c + Math.cos(a - 0.05) * r1, c + Math.sin(a - 0.05) * r1 * 0.85);
    g.strokePath();
  }
  bake(g, big ? 'pothole-big' : 'pothole', S, S);
}

// Pickups: glowing orbs / canisters with an icon.
function pickupTextures(scene) {
  const S = 56, c = S / 2;
  const base = (g, ring, fill) => {
    g.fillStyle(ring, 0.25); g.fillCircle(c, c, 27);
    g.fillStyle(0x1a1420, 0.9); g.fillCircle(c, c, 22);
    g.lineStyle(3, ring, 1); g.strokeCircle(c, c, 22);
    g.fillStyle(fill, 1); g.fillCircle(c, c, 18);
  };
  // health: white box with red cross
  let g = gfx(scene); base(g, 0x7cf29a, 0xf4f4f4);
  g.fillStyle(0xe0202a, 1); g.fillRect(c - 4, c - 13, 8, 26); g.fillRect(c - 13, c - 4, 26, 8);
  bake(g, 'pk-health', S, S);
  // turbo canister: blue canister with lightning bolt
  g = gfx(scene); base(g, 0x7fdcff, 0x1f5fa8);
  g.fillStyle(0xffe14a, 1);
  g.fillPoints([{ x: c + 3, y: c - 14 }, { x: c - 9, y: c + 2 }, { x: c - 1, y: c + 2 }, { x: c - 4, y: c + 14 }, { x: c + 9, y: c - 3 }, { x: c + 1, y: c - 3 }], true);
  bake(g, 'pk-turbo', S, S);
  // oil: purple-black oil drop
  g = gfx(scene); base(g, 0xc9b6ff, 0x3a2a55);
  g.fillStyle(0x0d0a12, 1); g.fillCircle(c, c + 4, 10);
  g.fillTriangle(c - 9, c + 2, c, c - 14, c + 9, c + 2);
  g.fillStyle(0x8a76c8, 0.8); g.fillCircle(c - 3, c + 2, 3);
  bake(g, 'pk-oil', S, S);
  // spikes: strip with spikes
  g = gfx(scene); base(g, 0xe0e0e0, 0x555560);
  g.fillStyle(0x222228, 1); g.fillRect(c - 15, c + 4, 30, 6);
  g.fillStyle(0xf0f0f0, 1);
  for (let i = -2; i <= 2; i++) g.fillTriangle(c + i * 7 - 3, c + 5, c + i * 7, c - 11, c + i * 7 + 3, c + 5);
  bake(g, 'pk-spikes', S, S);
  // smoke: grey cloud
  g = gfx(scene); base(g, 0xd8d8d8, 0x6a6a72);
  g.fillStyle(0xe6e6ea, 0.95);
  g.fillCircle(c - 7, c + 2, 8); g.fillCircle(c + 2, c - 5, 10); g.fillCircle(c + 9, c + 3, 7); g.fillCircle(c, c + 6, 8);
  bake(g, 'pk-smoke', S, S);
  // ammo: bullet
  g = gfx(scene); base(g, 0xffd84a, 0x5a4a1a);
  g.fillStyle(0xd9a441, 1); g.fillRect(c - 6, c - 4, 12, 17);
  g.fillStyle(0xf2c766, 1); g.fillTriangle(c - 6, c - 4, c, c - 15, c + 6, c - 4);
  g.fillStyle(0x8a6520, 1); g.fillRect(c - 7, c + 11, 14, 3);
  bake(g, 'pk-ammo', S, S);
}

// Your drops: an oil slick (black, glossy, rainbow sheen) and a spike strip.
function dropTextures(scene) {
  // oil slick 150x110
  let g = gfx(scene);
  const W = 150, H = 110;
  g.fillStyle(0x0b0910, 0.92);
  g.fillEllipse(W / 2, H / 2, 128, 86);
  g.fillCircle(30, 40, 22); g.fillCircle(118, 66, 20); g.fillCircle(80, 18, 16); g.fillCircle(56, 92, 14);
  g.fillStyle(0x2a1f3d, 0.9); g.fillEllipse(W / 2 - 6, H / 2 - 4, 92, 54);
  g.fillStyle(0x6b4fb0, 0.45); g.fillEllipse(W / 2 - 14, H / 2 - 12, 54, 22);
  g.fillStyle(0x3fb7a0, 0.35); g.fillEllipse(W / 2 + 18, H / 2 + 8, 40, 14);
  g.fillStyle(0xffffff, 0.55); g.fillEllipse(W / 2 - 22, H / 2 - 16, 18, 6);
  bake(g, 'oil-slick', W, H);
  // spike strip 240x28 (lies across the road)
  g = gfx(scene);
  const SW = 240, SH = 28;
  g.fillStyle(0x000000, 0.35); g.fillRect(2, 14, SW - 4, 12);
  g.fillStyle(0x2b2b30, 1); g.fillRect(0, 12, SW, 10);
  g.fillStyle(0xffd23a, 1);
  for (let x = 0; x < SW; x += 24) g.fillRect(x, 12, 12, 3);
  g.fillStyle(0xe8e8ee, 1);
  for (let x = 4; x < SW - 4; x += 10) g.fillTriangle(x, 14, x + 4, 0, x + 8, 14);
  bake(g, 'spike-strip', SW, SH);
}

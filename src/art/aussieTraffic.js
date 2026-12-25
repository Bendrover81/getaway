// ---------------------------------------------------------------------------
// aussieTraffic.js  -  Unbranded civilian silhouettes: tradie ute, P-plater
// hatch, and a 4WD towing a tinnie. Drawn top-down, nose pointing up.
// ---------------------------------------------------------------------------

const gfx = (scene) => scene.make.graphics({ x: 0, y: 0 }, false);

function bake(g, key, w, h) {
  g.generateTexture(key, w, h);
  g.destroy();
}

function wheels(g, w, h, inset = 12) {
  g.fillStyle(0x121218, 1);
  g.fillRoundedRect(0, inset, 8, 16, 2);
  g.fillRoundedRect(w - 8, inset, 8, 16, 2);
  g.fillRoundedRect(0, h - inset - 16, 8, 16, 2);
  g.fillRoundedRect(w - 8, h - inset - 16, 8, 16, 2);
}

export function paintAussieTraffic(scene) {
  tradieUte(scene);
  pPlateHatch(scene);
  boatTow(scene);
}

function tradieUte(scene) {
  const w = 46, h = 90;
  const g = gfx(scene);
  wheels(g, w, h, 14);
  g.fillStyle(0x121218, 1);
  g.fillRoundedRect(3, 0, w - 6, h, 8);
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(5, 2, w - 10, 40, 7);
  g.fillStyle(0xf3f3f3, 1);
  g.fillRoundedRect(8, 8, w - 16, 14, 3);
  g.fillStyle(0xb7d7e6, 1);
  g.fillRoundedRect(9, 16, w - 18, 12, 3);
  // Hi-vis cab stripe
  g.fillStyle(0xd6ff3a, 1);
  g.fillRect(6, 28, w - 12, 5);
  // Tray, toolboxes, ladder rack
  g.fillStyle(0xe8e8e8, 1);
  g.fillRect(6, 44, w - 12, 40);
  g.fillStyle(0x2a2a30, 1);
  g.fillRect(8, 48, 12, 16);
  g.fillRect(w - 20, 48, 12, 16);
  g.fillStyle(0xc8c8c8, 1);
  g.fillRect(10, 68, w - 20, 3);
  g.fillRect(10, 74, w - 20, 3);
  g.fillStyle(0xffe14a, 1);
  g.fillRect(8, 2, 8, 4);
  g.fillRect(w - 16, 2, 8, 4);
  g.fillStyle(0xff3030, 1);
  g.fillRect(8, h - 6, 8, 4);
  g.fillRect(w - 16, h - 6, 8, 4);
  bake(g, 'civ-tradie', w, h);
}

function pPlateHatch(scene) {
  const w = 40, h = 74;
  const g = gfx(scene);
  wheels(g, w, h, 12);
  g.fillStyle(0x121218, 1);
  g.fillRoundedRect(3, 0, w - 6, h, 12);
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(5, 2, w - 10, h - 4, 10);
  g.fillStyle(0xb7d7e6, 1);
  g.fillRoundedRect(8, 14, w - 16, 12, 3);
  g.fillStyle(0xf3f3f3, 1);
  g.fillRect(9, 28, w - 18, 18);
  g.fillStyle(0x6f93a6, 1);
  g.fillRoundedRect(9, h - 28, w - 18, 10, 3);
  // Red / green P plate on the back window, large enough to read at speed
  g.fillStyle(0xffffff, 1);
  g.fillRect(w / 2 - 8, h - 28, 16, 14);
  g.fillStyle(0xd00000, 1);
  g.fillRect(w / 2 - 8, h - 28, 8, 14);
  g.fillStyle(0x00a040, 1);
  g.fillRect(w / 2, h - 28, 8, 14);
  g.fillStyle(0xffffff, 1);
  g.fillRect(w / 2 - 3, h - 25, 6, 8);
  g.fillStyle(0xffe14a, 1);
  g.fillRect(7, 2, 7, 3);
  g.fillRect(w - 14, 2, 7, 3);
  g.fillStyle(0xff3030, 1);
  g.fillRect(7, h - 5, 7, 3);
  g.fillRect(w - 14, h - 5, 7, 3);
  bake(g, 'civ-pplate', w, h);
}

function boatTow(scene) {
  const w = 48, h = 148;
  const g = gfx(scene);
  // 4WD
  g.fillStyle(0x121218, 1);
  g.fillRoundedRect(0, 12, 8, 16, 2);
  g.fillRoundedRect(w - 8, 12, 8, 16, 2);
  g.fillRoundedRect(0, 52, 8, 16, 2);
  g.fillRoundedRect(w - 8, 52, 8, 16, 2);
  g.fillRoundedRect(4, 0, w - 8, 72, 8);
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(6, 2, w - 12, 68, 7);
  g.fillStyle(0xb7d7e6, 1);
  g.fillRoundedRect(10, 14, w - 20, 14, 3);
  g.fillStyle(0xf3f3f3, 1);
  g.fillRect(10, 32, w - 20, 18);
  g.fillStyle(0xffe14a, 1);
  g.fillRect(9, 2, 8, 4);
  g.fillRect(w - 17, 2, 8, 4);
  // Hitch
  g.fillStyle(0x2a2a30, 1);
  g.fillRect(w / 2 - 3, 70, 6, 10);
  // Trailer + tinnie
  g.fillStyle(0x121218, 1);
  g.fillRoundedRect(2, 108, 7, 14, 2);
  g.fillRoundedRect(w - 9, 108, 7, 14, 2);
  g.fillStyle(0x3a3a42, 1);
  g.fillRect(8, 82, w - 16, 58);
  g.fillStyle(0xd8e4ea, 1);
  g.fillEllipse(w / 2, 112, 28, 48);
  g.fillStyle(0x8aa0aa, 1);
  g.fillEllipse(w / 2, 112, 18, 34);
  g.fillStyle(0xff3030, 1);
  g.fillRect(10, h - 6, 8, 4);
  g.fillRect(w - 18, h - 6, 8, 4);
  bake(g, 'civ-boattow', w, h);
}

// ---------------------------------------------------------------------------
// landmarks.js  -  Distant zone silhouettes. Decorative only, placed well
// off the driving band so road clearance stays intact.
// ---------------------------------------------------------------------------

const gfx = (scene) => scene.make.graphics({ x: 0, y: 0 }, false);

function bake(g, key, w, h) {
  g.generateTexture(key, w, h);
  g.destroy();
}

export const LANDMARKS = {
  red: [
    { key: 'lm-monolith', w: 70, h: 54 },
    { key: 'lm-servo', w: 64, h: 48 },
  ],
  topend: [
    { key: 'lm-termite', w: 36, h: 70 },
    { key: 'lm-palm', w: 48, h: 78 },
  ],
  kimberley: [
    { key: 'lm-sandstone', w: 90, h: 62 },
  ],
  pilbara: [
    { key: 'lm-headframe', w: 72, h: 80 },
    { key: 'lm-silo', w: 40, h: 70 },
  ],
  nullarbor: [
    { key: 'lm-roadhouse', w: 78, h: 46 },
  ],
  coastal: [
    { key: 'lm-lifesaver', w: 52, h: 40 },
    { key: 'lm-lighthouse', w: 36, h: 84 },
  ],
  snowy: [
    { key: 'lm-lodge', w: 70, h: 48 },
    { key: 'lm-chairlift', w: 80, h: 56 },
  ],
  queensland: [
    { key: 'lm-banana', w: 44, h: 70 },
    { key: 'lm-canegate', w: 72, h: 42 },
  ],
};

export function landmarksForZone(zoneId) {
  return LANDMARKS[zoneId] || LANDMARKS.red;
}

export function paintLandmarks(scene) {
  // Red Centre monolith + outback servo sign
  let g = gfx(scene);
  g.fillStyle(0x8a2e18, 1); g.fillEllipse(35, 34, 62, 36);
  g.fillStyle(0xc44a28, 1); g.fillEllipse(35, 30, 50, 28);
  g.fillStyle(0xe07040, 0.7); g.fillEllipse(28, 26, 18, 10);
  bake(g, 'lm-monolith', 70, 54);

  g = gfx(scene);
  g.fillStyle(0x3a2418, 1); g.fillRect(30, 18, 4, 28);
  g.fillStyle(0xf0d24a, 1); g.fillRoundedRect(6, 4, 52, 20, 3);
  g.fillStyle(0x2a1600, 1); g.fillRect(12, 10, 40, 4); g.fillRect(16, 16, 32, 3);
  bake(g, 'lm-servo', 64, 48);

  // Top End termite mound + palm
  g = gfx(scene);
  g.fillStyle(0x8a5a32, 1); g.fillTriangle(18, 68, 6, 68, 18, 8);
  g.fillStyle(0xa86a3a, 1); g.fillTriangle(18, 68, 30, 68, 18, 8);
  g.fillStyle(0xc4844a, 1); g.fillTriangle(18, 40, 12, 40, 18, 10);
  bake(g, 'lm-termite', 36, 70);

  g = gfx(scene);
  g.fillStyle(0x6a4a28, 1); g.fillRect(22, 28, 5, 48);
  g.fillStyle(0x2f8a3a, 1);
  g.fillTriangle(24, 30, 4, 18, 20, 8);
  g.fillTriangle(24, 30, 44, 16, 30, 6);
  g.fillTriangle(24, 28, 10, 36, 24, 12);
  g.fillTriangle(24, 28, 40, 38, 26, 12);
  bake(g, 'lm-palm', 48, 78);

  // Kimberley sandstone cliffs
  g = gfx(scene);
  g.fillStyle(0x8a3e28, 1); g.fillRect(4, 28, 82, 32);
  g.fillStyle(0xc46a40, 1); g.fillRect(8, 18, 28, 42); g.fillRect(40, 10, 22, 50); g.fillRect(64, 22, 20, 38);
  g.fillStyle(0xe09060, 0.55); g.fillRect(12, 22, 8, 30);
  bake(g, 'lm-sandstone', 90, 62);

  // Pilbara headframe + haul silo
  g = gfx(scene);
  g.fillStyle(0x3a2a24, 1); g.fillRect(32, 18, 8, 60);
  g.lineStyle(4, 0x5a4038, 1); g.lineBetween(10, 76, 36, 18); g.lineBetween(62, 76, 36, 18);
  g.fillStyle(0x8a3020, 1); g.fillRect(22, 8, 28, 14);
  g.fillStyle(0xc4512a, 1); g.fillRect(26, 22, 20, 8);
  bake(g, 'lm-headframe', 72, 80);

  g = gfx(scene);
  g.fillStyle(0x6a4030, 1); g.fillRect(8, 18, 24, 50);
  g.fillStyle(0xa05030, 1); g.fillEllipse(20, 18, 24, 12);
  g.fillStyle(0xc4512a, 1); g.fillRect(10, 62, 20, 6);
  bake(g, 'lm-silo', 40, 70);

  // Nullarbor roadhouse glow
  g = gfx(scene);
  g.fillStyle(0x3a3028, 1); g.fillRect(8, 18, 62, 24);
  g.fillStyle(0xffd27a, 0.95); g.fillRect(14, 22, 10, 10); g.fillRect(34, 22, 10, 10); g.fillRect(54, 22, 10, 10);
  g.fillStyle(0xffe08a, 0.35); g.fillEllipse(39, 28, 70, 28);
  g.fillStyle(0x2a2018, 1); g.fillRect(4, 40, 70, 4);
  bake(g, 'lm-roadhouse', 78, 46);

  // Coastal flags + lighthouse
  g = gfx(scene);
  g.fillStyle(0xf0e2c0, 1); g.fillRect(4, 28, 44, 8);
  g.fillStyle(0xd00000, 1); g.fillTriangle(10, 28, 10, 6, 22, 16);
  g.fillStyle(0xffe14a, 1); g.fillTriangle(30, 28, 30, 6, 42, 16);
  g.fillStyle(0x3a2a18, 1); g.fillRect(9, 6, 2, 24); g.fillRect(29, 6, 2, 24);
  bake(g, 'lm-lifesaver', 52, 40);

  g = gfx(scene);
  g.fillStyle(0xf4f1ea, 1); g.fillRect(12, 22, 12, 58);
  g.fillStyle(0xd00000, 1); g.fillRect(12, 34, 12, 8); g.fillRect(12, 52, 12, 8);
  g.fillStyle(0xffe08a, 1); g.fillCircle(18, 16, 8);
  g.fillStyle(0x2a2a30, 1); g.fillRect(10, 8, 16, 6);
  bake(g, 'lm-lighthouse', 36, 84);

  // Snowy lodge + chairlift
  g = gfx(scene);
  g.fillStyle(0x6a4a32, 1); g.fillRect(8, 22, 54, 22);
  g.fillStyle(0xf4f7fb, 1); g.fillTriangle(4, 24, 35, 4, 66, 24);
  g.fillStyle(0xffe08a, 1); g.fillRect(16, 28, 8, 8); g.fillRect(46, 28, 8, 8);
  bake(g, 'lm-lodge', 70, 48);

  g = gfx(scene);
  g.lineStyle(3, 0x4a5560, 1); g.lineBetween(6, 48, 74, 10);
  g.fillStyle(0x2a3038, 1); g.fillRect(18, 28, 10, 8); g.fillRect(40, 20, 10, 8); g.fillRect(60, 12, 10, 8);
  g.fillStyle(0x8a96a0, 1); g.fillRect(4, 46, 6, 8); g.fillRect(70, 8, 6, 8);
  bake(g, 'lm-chairlift', 80, 56);

  // Queensland banana / cane gate
  g = gfx(scene);
  g.fillStyle(0x3a6a28, 1); g.fillRect(20, 28, 5, 40);
  g.fillStyle(0x5aaa38, 1);
  g.fillTriangle(22, 30, 4, 18, 18, 8);
  g.fillTriangle(22, 30, 40, 16, 28, 6);
  g.fillStyle(0xf0d24a, 1); g.fillEllipse(16, 36, 10, 6); g.fillEllipse(28, 38, 10, 6);
  bake(g, 'lm-banana', 44, 70);

  g = gfx(scene);
  g.fillStyle(0x6a4a28, 1); g.fillRect(6, 8, 6, 32); g.fillRect(60, 8, 6, 32);
  g.fillStyle(0x8a6234, 1); g.fillRect(6, 10, 60, 5); g.fillRect(6, 22, 60, 5);
  g.fillStyle(0x7a9a3e, 1); g.fillRect(14, 28, 8, 12); g.fillRect(50, 28, 8, 12);
  bake(g, 'lm-canegate', 72, 42);
}

// Zone wildlife, shocked camera faces, and the burning molotov puddle.
const gfx = (scene) => scene.make.graphics({ x: 0, y: 0 }, false);
function bake(g, key, w, h) {
  g.generateTexture(key, w, h);
  g.destroy();
}

export function paintWildlife(scene) {
  firePuddle(scene);
  fireBurst(scene);
  pipeBomb(scene);
  blastRing(scene);
  scorchMark(scene);
  buffalo(scene);
  dingo(scene);
  camel(scene);
  magpie(scene);
  wombat(scene);
  hog(scene);
  shockedFaces(scene);
}

function firePuddle(scene) {
  // Slightly smaller than the oil slick, same puddle silhouette, animated flames.
  const W = 132, H = 96;
  const g = gfx(scene);
  g.fillStyle(0x1a100c, 0.95);
  g.fillEllipse(W / 2, H / 2, 114, 74);
  g.fillCircle(28, 38, 18); g.fillCircle(104, 58, 16); g.fillCircle(70, 22, 14);
  g.fillStyle(0x3a2010, 0.95); g.fillEllipse(W / 2 - 4, H / 2, 80, 48);
  g.fillStyle(0xff4a10, 0.95); g.fillEllipse(46, 42, 22, 32);
  g.fillStyle(0xffc040, 1); g.fillEllipse(66, 36, 16, 28);
  g.fillStyle(0xfff1a0, 0.95); g.fillEllipse(58, 44, 9, 16);
  g.fillStyle(0xff8a20, 0.95); g.fillEllipse(88, 50, 18, 26);
  g.fillStyle(0xffe08a, 0.9); g.fillEllipse(92, 44, 8, 14);
  g.fillStyle(0xfff6c8, 0.85); g.fillEllipse(72, 30, 7, 11);
  bake(g, 'fire-puddle', W, H);
}

function fireBurst(scene) {
  const g = gfx(scene);
  g.fillStyle(0xfff1a0, 0.9); g.fillCircle(28, 28, 22);
  g.fillStyle(0xff8a20, 0.85); g.fillCircle(28, 28, 16);
  g.fillStyle(0xfff8d0, 0.95); g.fillCircle(28, 28, 8);
  bake(g, 'fire-burst', 56, 56);
}

function pipeBomb(scene) {
  const g = gfx(scene);
  g.fillStyle(0x3a3a40, 1); g.fillRoundedRect(4, 8, 22, 10, 3);
  g.fillStyle(0x8a8a92, 1); g.fillRect(8, 10, 14, 3);
  g.fillStyle(0xc45a18, 1); g.fillRect(24, 10, 5, 6);
  g.fillStyle(0xffe08a, 1); g.fillCircle(30, 13, 2);
  bake(g, 'hz-pipebomb', 34, 24);
}

function blastRing(scene) {
  const g = gfx(scene);
  g.lineStyle(5, 0xffe08a, 0.95); g.strokeCircle(48, 48, 40);
  g.lineStyle(2, 0xff6a20, 0.7); g.strokeCircle(48, 48, 32);
  g.fillStyle(0xff4a10, 0.12); g.fillCircle(48, 48, 38);
  bake(g, 'blast-ring', 96, 96);
}

function scorchMark(scene) {
  const g = gfx(scene);
  g.fillStyle(0x1a100c, 0.82); g.fillEllipse(40, 24, 70, 36);
  g.fillStyle(0x3a2418, 0.7); g.fillEllipse(40, 24, 46, 22);
  g.fillStyle(0x0c0806, 0.9); g.fillEllipse(38, 24, 22, 12);
  bake(g, 'scorch-mark', 80, 48);
}

function buffalo(scene) {
  const g = gfx(scene);
  g.fillStyle(0x2a2420, 1); g.fillEllipse(30, 22, 42, 22);
  g.fillStyle(0x3a322c, 1); g.fillEllipse(12, 20, 16, 14);
  g.fillStyle(0xc8b8a0, 1);
  g.fillTriangle(6, 12, 2, 4, 12, 12);
  g.fillTriangle(18, 12, 24, 4, 16, 12);
  g.fillStyle(0x111111, 1); g.fillCircle(10, 18, 1.6);
  g.fillStyle(0x1a1612, 1);
  g.fillRect(16, 30, 5, 10); g.fillRect(26, 31, 5, 10);
  g.fillRect(36, 30, 5, 10); g.fillRect(44, 31, 5, 10);
  bake(g, 'wl-buffalo', 56, 42);
}

function dingo(scene) {
  const g = gfx(scene);
  g.fillStyle(0xc4924a, 1); g.fillEllipse(22, 16, 28, 14);
  g.fillStyle(0xa87432, 1); g.fillEllipse(8, 14, 12, 10);
  g.fillStyle(0xc4924a, 1); g.fillTriangle(4, 8, 8, 2, 12, 8);
  g.fillStyle(0x1a1008, 1); g.fillCircle(6, 13, 1.4);
  g.lineStyle(2, 0xa87432, 1); g.lineBetween(32, 16, 42, 10);
  g.fillStyle(0x8a5a28, 1);
  g.fillRect(12, 22, 3, 8); g.fillRect(20, 23, 3, 8);
  g.fillRect(26, 22, 3, 8); g.fillRect(32, 23, 3, 8);
  bake(g, 'wl-dingo', 46, 32);
}

function camel(scene) {
  const g = gfx(scene);
  g.fillStyle(0xc4a06a, 1); g.fillEllipse(28, 22, 38, 18);
  g.fillStyle(0xb08a52, 1); g.fillEllipse(22, 12, 14, 12); g.fillEllipse(36, 12, 14, 12);
  g.fillStyle(0xc4a06a, 1); g.fillEllipse(8, 16, 12, 10);
  g.fillStyle(0x1a1008, 1); g.fillCircle(5, 14, 1.5);
  g.lineStyle(3, 0xa8844a, 1);
  g.lineBetween(16, 28, 12, 46); g.lineBetween(24, 30, 22, 48);
  g.lineBetween(34, 30, 36, 48); g.lineBetween(42, 28, 46, 46);
  bake(g, 'wl-camel', 54, 52);
}

function magpie(scene) {
  const g = gfx(scene);
  g.fillStyle(0x1a1a1e, 1); g.fillEllipse(20, 16, 22, 12);
  g.fillStyle(0xf4f4f4, 1); g.fillEllipse(20, 18, 12, 8);
  g.fillStyle(0x1a1a1e, 1); g.fillCircle(8, 14, 5);
  g.fillStyle(0xf0c040, 1); g.fillTriangle(2, 14, 8, 12, 8, 16);
  g.fillStyle(0xffffff, 1); g.fillTriangle(18, 8, 40, 2, 24, 16);
  g.fillStyle(0xffffff, 1); g.fillTriangle(18, 24, 40, 32, 24, 18);
  bake(g, 'wl-magpie', 44, 34);
}

function wombat(scene) {
  const g = gfx(scene);
  g.fillStyle(0x6a5340, 1); g.fillEllipse(22, 16, 32, 18);
  g.fillStyle(0x5a4434, 1); g.fillCircle(8, 14, 7);
  g.fillStyle(0x1a1008, 1); g.fillCircle(6, 13, 1.5);
  g.fillStyle(0x3a2a20, 1); g.fillEllipse(22, 22, 10, 6);
  g.fillStyle(0x4a3828, 1);
  g.fillRect(12, 24, 4, 6); g.fillRect(20, 25, 4, 6); g.fillRect(28, 24, 4, 6);
  bake(g, 'wl-wombat', 42, 32);
}

function hog(scene) {
  const g = gfx(scene);
  g.fillStyle(0x4a3020, 1); g.fillEllipse(26, 18, 34, 18);
  g.fillStyle(0x3a2418, 1); g.fillEllipse(10, 16, 14, 12);
  g.fillStyle(0xe8d8b0, 1);
  g.fillTriangle(4, 12, 0, 4, 10, 12);
  g.fillTriangle(14, 12, 20, 3, 12, 12);
  g.fillStyle(0xc4a070, 1); g.fillEllipse(6, 18, 6, 4);
  g.fillStyle(0x1a1008, 1); g.fillCircle(8, 14, 1.5);
  g.fillStyle(0x2a1a10, 1);
  g.fillRect(16, 26, 4, 8); g.fillRect(24, 27, 4, 8);
  g.fillRect(32, 26, 4, 8); g.fillRect(38, 27, 4, 8);
  g.lineStyle(2, 0x3a2418, 1); g.lineBetween(40, 16, 48, 10);
  g.generateTexture('wl-hog', 52, 36);
  g.generateTexture('wl-bull', 52, 36);
  g.destroy();
}

function shockedFaces(scene) {
  const face = (key, paint) => {
    const g = gfx(scene);
    g.fillStyle(0x1a1210, 0.15); g.fillCircle(32, 32, 30);
    g.lineStyle(3, 0x2a1408, 1); g.strokeCircle(32, 32, 28);
    paint(g);
    bake(g, key, 64, 64);
  };
  const eyes = (g, lx = 22, rx = 42, y = 28) => {
    g.fillStyle(0xffffff, 1); g.fillCircle(lx, y, 9); g.fillCircle(rx, y, 9);
    g.fillStyle(0x1a0e06, 1); g.fillCircle(lx + 1, y + 1, 4); g.fillCircle(rx + 1, y + 1, 4);
    g.fillStyle(0xffffff, 1); g.fillCircle(lx - 1, y - 2, 1.6); g.fillCircle(rx - 1, y - 2, 1.6);
  };
  const mouth = (g) => {
    g.fillStyle(0xc0392b, 1); g.fillEllipse(32, 46, 12, 14);
    g.fillStyle(0x2a1408, 1); g.fillEllipse(32, 44, 8, 5);
  };

  face('face-shock', (g) => {
    g.fillStyle(0xf0c090, 1); g.fillCircle(32, 34, 24);
    eyes(g); mouth(g);
  });
  face('face-roo', (g) => {
    g.fillStyle(0xd07a3c, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0x7a3e1a, 1); g.fillEllipse(18, 12, 8, 16); g.fillEllipse(46, 12, 8, 16);
    eyes(g); mouth(g);
  });
  face('face-buffalo', (g) => {
    g.fillStyle(0x3a322c, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0xc8b8a0, 1); g.fillTriangle(10, 22, 4, 8, 18, 20); g.fillTriangle(54, 22, 60, 8, 46, 20);
    eyes(g); mouth(g);
  });
  face('face-dingo', (g) => {
    g.fillStyle(0xc4924a, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0xa87432, 1); g.fillTriangle(16, 18, 12, 4, 24, 16); g.fillTriangle(48, 18, 52, 4, 40, 16);
    eyes(g); mouth(g);
  });
  face('face-emu', (g) => {
    g.fillStyle(0x8a7a58, 1); g.fillCircle(32, 36, 20);
    g.fillStyle(0x6a5a40, 1); g.fillEllipse(32, 16, 10, 14);
    eyes(g, 24, 40, 30); mouth(g);
  });
  face('face-camel', (g) => {
    g.fillStyle(0xc4a06a, 1); g.fillEllipse(32, 36, 28, 24);
    eyes(g); mouth(g);
  });
  face('face-magpie', (g) => {
    g.fillStyle(0x1a1a1e, 1); g.fillCircle(32, 34, 22);
    g.fillStyle(0xf4f4f4, 1); g.fillEllipse(32, 40, 16, 12);
    g.fillStyle(0xf0c040, 1); g.fillTriangle(32, 48, 26, 40, 38, 40);
    eyes(g, 22, 42, 28);
  });
  face('face-wombat', (g) => {
    g.fillStyle(0x6a5340, 1); g.fillCircle(32, 36, 22);
    eyes(g); mouth(g);
  });
  face('face-dropbear', (g) => {
    g.fillStyle(0x3a2a22, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0x2a1c16, 1); g.fillCircle(16, 18, 8); g.fillCircle(48, 18, 8);
    eyes(g); mouth(g);
  });
  face('face-hog', (g) => {
    g.fillStyle(0x4a3020, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0xe8d8b0, 1); g.fillTriangle(10, 22, 2, 8, 18, 20); g.fillTriangle(54, 22, 62, 8, 46, 20);
    g.fillStyle(0xc4a070, 1); g.fillEllipse(32, 42, 10, 7);
    eyes(g); mouth(g);
  });
  face('face-bull', (g) => {
    g.fillStyle(0x4a3020, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0xe8d8b0, 1); g.fillTriangle(10, 22, 2, 8, 18, 20); g.fillTriangle(54, 22, 62, 8, 46, 20);
    eyes(g); mouth(g);
  });
}

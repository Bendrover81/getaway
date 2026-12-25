// Zone wildlife, shocked camera faces, and the burning molotov puddle.
const gfx = (scene) => scene.make.graphics({ x: 0, y: 0 }, false);
function bake(g, key, w, h) {
  g.generateTexture(key, w, h);
  g.destroy();
}

export function paintWildlife(scene) {
  firePuddle(scene);
  buffalo(scene);
  dingo(scene);
  camel(scene);
  magpie(scene);
  wombat(scene);
  bull(scene);
  shockedFaces(scene);
}

function firePuddle(scene) {
  const W = 148, H = 108;
  const g = gfx(scene);
  g.fillStyle(0x1a100c, 0.95);
  g.fillEllipse(W / 2, H / 2, 128, 84);
  g.fillCircle(30, 42, 20); g.fillCircle(118, 64, 18); g.fillCircle(78, 24, 16);
  g.fillStyle(0x3a2010, 0.95); g.fillEllipse(W / 2 - 4, H / 2, 90, 54);
  g.fillStyle(0xff4a10, 0.95); g.fillEllipse(50, 46, 24, 36);
  g.fillStyle(0xffc040, 1); g.fillEllipse(72, 40, 18, 32);
  g.fillStyle(0xfff1a0, 0.95); g.fillEllipse(64, 48, 10, 18);
  g.fillStyle(0xff8a20, 0.95); g.fillEllipse(98, 56, 20, 28);
  g.fillStyle(0xffe08a, 0.9); g.fillEllipse(102, 50, 9, 16);
  g.fillStyle(0xfff6c8, 0.85); g.fillEllipse(80, 34, 8, 12);
  bake(g, 'fire-puddle', W, H);
}

function buffalo(scene) {
  const g = gfx(scene);
  g.fillStyle(0x2a2420, 1); g.fillEllipse(28, 22, 40, 22);
  g.fillStyle(0x3a322c, 1); g.fillEllipse(12, 20, 16, 14);
  g.fillStyle(0xc8b8a0, 1);
  g.fillTriangle(6, 12, 2, 4, 12, 12);
  g.fillTriangle(18, 12, 24, 4, 16, 12);
  g.fillStyle(0x111111, 1); g.fillCircle(10, 18, 1.6);
  bake(g, 'wl-buffalo', 52, 36);
}

function dingo(scene) {
  const g = gfx(scene);
  g.fillStyle(0xc4924a, 1); g.fillEllipse(20, 16, 26, 14);
  g.fillStyle(0xa87432, 1); g.fillEllipse(8, 14, 12, 10);
  g.fillStyle(0xc4924a, 1); g.fillTriangle(4, 8, 8, 2, 12, 8);
  g.fillStyle(0x1a1008, 1); g.fillCircle(6, 13, 1.4);
  g.lineStyle(2, 0xa87432, 1); g.lineBetween(30, 16, 38, 10);
  bake(g, 'wl-dingo', 42, 26);
}

function camel(scene) {
  const g = gfx(scene);
  g.fillStyle(0xc4a06a, 1); g.fillEllipse(26, 24, 36, 18);
  g.fillStyle(0xb08a52, 1); g.fillEllipse(22, 14, 14, 12); g.fillEllipse(34, 14, 14, 12);
  g.fillStyle(0xc4a06a, 1); g.fillEllipse(8, 18, 12, 10);
  g.fillStyle(0x1a1008, 1); g.fillCircle(5, 16, 1.5);
  g.lineStyle(3, 0xa8844a, 1);
  g.lineBetween(16, 30, 14, 40); g.lineBetween(34, 30, 36, 40);
  bake(g, 'wl-camel', 50, 44);
}

function magpie(scene) {
  const g = gfx(scene);
  g.fillStyle(0x1a1a1e, 1); g.fillEllipse(18, 14, 22, 12);
  g.fillStyle(0xf4f4f4, 1); g.fillEllipse(18, 16, 12, 8);
  g.fillStyle(0x1a1a1e, 1); g.fillCircle(8, 12, 5);
  g.fillStyle(0xf0c040, 1); g.fillTriangle(2, 12, 8, 10, 8, 14);
  g.fillStyle(0xffffff, 1); g.fillTriangle(18, 8, 34, 4, 22, 14);
  g.fillStyle(0xffffff, 1); g.fillTriangle(18, 20, 34, 26, 22, 16);
  bake(g, 'wl-magpie', 38, 28);
}

function wombat(scene) {
  const g = gfx(scene);
  g.fillStyle(0x6a5340, 1); g.fillEllipse(20, 16, 30, 18);
  g.fillStyle(0x5a4434, 1); g.fillCircle(8, 14, 7);
  g.fillStyle(0x1a1008, 1); g.fillCircle(6, 13, 1.5);
  g.fillStyle(0x3a2a20, 1); g.fillEllipse(20, 22, 10, 6);
  bake(g, 'wl-wombat', 38, 28);
}

function bull(scene) {
  const g = gfx(scene);
  g.fillStyle(0x6a3a22, 1); g.fillEllipse(26, 18, 36, 18);
  g.fillStyle(0x4a2818, 1); g.fillEllipse(10, 16, 14, 12);
  g.fillStyle(0xe8d8b0, 1);
  g.fillTriangle(4, 10, 0, 2, 10, 10);
  g.fillTriangle(16, 10, 22, 2, 14, 10);
  g.fillStyle(0x1a1008, 1); g.fillCircle(8, 15, 1.5);
  bake(g, 'wl-bull', 48, 30);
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
  face('face-bull', (g) => {
    g.fillStyle(0x6a3a22, 1); g.fillCircle(32, 36, 22);
    g.fillStyle(0xe8d8b0, 1); g.fillTriangle(10, 22, 2, 8, 18, 20); g.fillTriangle(54, 22, 62, 8, 46, 20);
    eyes(g); mouth(g);
  });
}

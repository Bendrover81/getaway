// ---------------------------------------------------------------------------
// build3.js  -  Drawn snacks, zone enemies, boss bodies, and boss portraits.
// All placeholder art, baked from Graphics. No brand marks.
// ---------------------------------------------------------------------------
const gfx = (scene) => scene.make.graphics({ x: 0, y: 0 }, false);
function bake(g, key, w, h) {
  g.generateTexture(key, w, h);
  g.destroy();
}

export function paintBuild3(scene) {
  snackTextures(scene);
  enemyTextures(scene);
  bossTextures(scene);
  portraitTextures(scene);
}

function snackTextures(scene) {
  const S = 56, c = S / 2;
  const plate = (g, ring) => {
    g.fillStyle(ring, 0.28); g.fillCircle(c, c, 27);
    g.fillStyle(0x1a1420, 0.92); g.fillCircle(c, c, 22);
    g.lineStyle(3, ring, 1); g.strokeCircle(c, c, 22);
  };

  let g = gfx(scene); plate(g, 0xf4c2d0);
  g.fillStyle(0xf2d24a, 1); g.fillRoundedRect(16, 18, 24, 22, 3);
  g.fillStyle(0x5a2a18, 1); g.fillRect(16, 18, 24, 6);
  g.fillStyle(0xf7f1ea, 1);
  for (let i = 0; i < 8; i++) g.fillCircle(18 + (i % 4) * 6, 28 + Math.floor(i / 4) * 6, 1.6);
  bake(g, 'pk-lamington', S, S);

  g = gfx(scene); plate(g, 0xe8b86a);
  g.fillStyle(0xe8c070, 1); g.fillEllipse(c, 34, 28, 10);
  g.fillStyle(0xc47830, 1); g.fillRoundedRect(16, 22, 24, 12, 3);
  g.fillStyle(0xf0d090, 1); g.fillEllipse(c, 20, 26, 10);
  bake(g, 'pk-schnitzel', S, S);

  g = gfx(scene); plate(g, 0xe09050);
  g.fillStyle(0xd4843a, 1); g.fillRoundedRect(14, 22, 28, 14, 6);
  g.fillStyle(0xc03028, 1); g.fillEllipse(c, 20, 16, 6);
  bake(g, 'pk-sausage', S, S);

  g = gfx(scene); plate(g, 0xf0c070);
  g.fillStyle(0xf0e0b0, 1); g.fillRoundedRect(12, 30, 32, 8, 3);
  g.fillStyle(0xc45a28, 1); g.fillRoundedRect(16, 22, 24, 8, 4);
  g.fillStyle(0xe8c070, 1); g.fillRoundedRect(12, 16, 32, 8, 3);
  bake(g, 'pk-sizzle', S, S);

  g = gfx(scene); plate(g, 0xf0d8a0);
  g.fillStyle(0xe8c878, 1); g.fillEllipse(22, 30, 14, 16);
  g.fillStyle(0xd4b060, 1); g.fillEllipse(34, 28, 14, 16);
  g.fillStyle(0xf4e8c0, 1); g.fillEllipse(22, 26, 8, 6);
  bake(g, 'pk-dimsim', S, S);

  g = gfx(scene); plate(g, 0xf0e0a0);
  g.fillStyle(0xf0d878, 1);
  g.fillRect(14, 28, 4, 14); g.fillRect(20, 26, 4, 16); g.fillRect(26, 29, 4, 13);
  g.fillStyle(0xe8c060, 1); g.fillEllipse(36, 26, 16, 10);
  g.fillStyle(0xf4f0e0, 1); g.fillEllipse(36, 24, 10, 5);
  bake(g, 'pk-fishchips', S, S);

  g = gfx(scene); plate(g, 0xf8f0e8);
  g.fillStyle(0xf7f2ea, 1); g.fillEllipse(c, 32, 26, 14);
  g.fillStyle(0xffffff, 1); g.fillEllipse(c, 26, 22, 12);
  g.fillStyle(0xe04050, 1); g.fillCircle(22, 24, 3); g.fillCircle(34, 25, 3);
  bake(g, 'pk-pavlova', S, S);

  g = gfx(scene); plate(g, 0xc4a070);
  g.fillStyle(0xe8c888, 1); g.fillRoundedRect(15, 18, 26, 22, 3);
  g.fillStyle(0x3a2414, 1); g.fillRoundedRect(18, 21, 20, 16, 2);
  bake(g, 'pk-yeasttoast', S, S);

  g = gfx(scene); plate(g, 0xe8b060);
  g.fillStyle(0xd4923a, 1); g.fillEllipse(c, 30, 28, 18);
  g.fillStyle(0xf0c878, 1); g.fillEllipse(c, 26, 24, 12);
  g.lineStyle(2, 0xa86a28, 1); g.strokeEllipse(c, 28, 22, 12);
  bake(g, 'pk-pie', S, S);

  // colourblind variants: same snack drawing on a lettered disc
  const cb = (key, src, letter) => {
    const tex = scene.textures.createCanvas(key, S, S);
    const ctx = tex.getContext();
    ctx.fillStyle = '#56B4E9';
    ctx.beginPath(); ctx.arc(28, 28, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#102028';
    ctx.beginPath(); ctx.arc(28, 28, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#F7F7F2';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 28, 36);
    tex.refresh();
  };
  cb('pk-lamington-cb', 'pk-lamington', 'L');
  cb('pk-schnitzel-cb', 'pk-schnitzel', 'B');
  cb('pk-sausage-cb', 'pk-sausage', 'R');
  cb('pk-sizzle-cb', 'pk-sizzle', 'Z');
  cb('pk-dimsim-cb', 'pk-dimsim', 'D');
  cb('pk-fishchips-cb', 'pk-fishchips', 'F');
  cb('pk-pavlova-cb', 'pk-pavlova', 'P');
  cb('pk-yeasttoast-cb', 'pk-yeasttoast', 'T');
  cb('pk-pie-cb', 'pk-pie', 'M');
  cb('pk-snack-cb', 'pk-pie', 'H');
}

function enemyTextures(scene) {
  // bikie: dark bike, no badges
  let g = gfx(scene);
  g.fillStyle(0x1a1a1e, 1); g.fillRoundedRect(16, 8, 16, 52, 6);
  g.fillStyle(0x3a3a44, 1); g.fillCircle(24, 14, 8); g.fillCircle(24, 54, 8);
  g.fillStyle(0xc8a070, 1); g.fillCircle(24, 22, 6);
  g.fillStyle(0x222228, 1); g.fillRect(18, 28, 12, 16);
  bake(g, 'en-bikie', 48, 68);

  g = gfx(scene);
  g.fillStyle(0x6a3a22, 1); g.fillRoundedRect(10, 10, 28, 50, 6);
  g.fillStyle(0x2a2018, 1); g.fillRect(14, 18, 20, 10);
  g.fillStyle(0xff6a20, 1); g.fillCircle(24, 48, 6);
  bake(g, 'en-raider', 48, 68);

  g = gfx(scene);
  g.fillStyle(0xd8c8a0, 1); g.fillRoundedRect(8, 12, 40, 48, 8);
  g.fillStyle(0x88a0b0, 1); g.fillRect(12, 18, 32, 12);
  g.fillStyle(0xc07040, 1); g.fillCircle(16, 22, 4); g.fillCircle(40, 22, 4);
  bake(g, 'en-nomad', 56, 70);

  g = gfx(scene);
  g.fillStyle(0x8a2020, 1); g.fillRoundedRect(8, 8, 32, 56, 6);
  g.fillStyle(0x9fd3e8, 1); g.fillRect(12, 16, 24, 10);
  g.fillStyle(0x111111, 1); g.fillRect(10, 50, 8, 10); g.fillRect(30, 50, 8, 10);
  bake(g, 'en-rager', 48, 70);

  g = gfx(scene);
  g.fillStyle(0x8a7a58, 1); g.fillEllipse(18, 28, 16, 28);
  g.fillStyle(0x6a5a40, 1); g.fillCircle(18, 12, 7);
  g.fillStyle(0x2a2010, 1); g.fillCircle(16, 11, 2);
  g.lineStyle(3, 0x5a4a30, 1); g.lineBetween(18, 40, 10, 54); g.lineBetween(18, 40, 26, 54);
  bake(g, 'en-emu', 36, 60);

  g = gfx(scene);
  g.fillStyle(0x3a2a22, 1); g.fillEllipse(20, 22, 28, 22);
  g.fillStyle(0x2a1c16, 1); g.fillCircle(12, 14, 6); g.fillCircle(28, 14, 6);
  g.fillStyle(0xf0e0c0, 1); g.fillCircle(16, 22, 3); g.fillCircle(24, 22, 3);
  g.fillStyle(0x1a100c, 1); g.fillCircle(16, 22, 1.4); g.fillCircle(24, 22, 1.4);
  bake(g, 'en-dropbear', 40, 40);

  g = gfx(scene);
  g.fillStyle(0xc4a06a, 1); g.fillEllipse(22, 16, 30, 16);
  g.fillStyle(0x4a3424, 1); g.fillEllipse(10, 16, 10, 10);
  bake(g, 'en-cattle', 44, 28);

  g = gfx(scene);
  g.fillStyle(0xc8a070, 1); g.fillEllipse(14, 12, 18, 12);
  g.fillStyle(0x3a2a18, 1); g.fillCircle(8, 10, 3);
  bake(g, 'en-dog', 28, 22);

  // thrown hazards
  g = gfx(scene); g.lineStyle(3, 0xb0b0b8, 1); g.strokeCircle(10, 10, 7); bake(g, 'hz-chain', 20, 20);
  g = gfx(scene); g.fillStyle(0x3a8a40, 1); g.fillRoundedRect(6, 4, 8, 16, 2); bake(g, 'hz-bottle', 20, 22);
  g = gfx(scene); g.fillStyle(0x9aa0a8, 1); g.fillRect(4, 8, 16, 5); g.fillCircle(6, 10, 5); bake(g, 'hz-spanner', 24, 20);
  g = gfx(scene); g.fillStyle(0xc45a20, 1); g.fillCircle(10, 12, 7); g.fillStyle(0xffc040, 1); g.fillTriangle(10, 2, 6, 10, 14, 10); bake(g, 'hz-molotov', 20, 22);
  g = gfx(scene); g.fillStyle(0xd8c8a0, 1); g.fillRect(4, 8, 18, 6); g.fillRect(6, 4, 4, 14); bake(g, 'hz-chair', 26, 20);
  g = gfx(scene); g.fillStyle(0x3a7aaa, 1); g.fillRoundedRect(4, 6, 18, 12, 3); bake(g, 'hz-esky', 26, 22);
  g = gfx(scene); g.fillStyle(0xc04040, 1); g.fillTriangle(12, 2, 4, 12, 20, 12); g.fillStyle(0xf0d0a0, 1); g.fillCircle(12, 14, 5); bake(g, 'hz-gnome', 24, 22);
}

function bossTextures(scene) {
  // Big Kev cab + trailer
  let g = gfx(scene);
  g.fillStyle(0xc45a18, 1); g.fillRoundedRect(8, 6, 52, 90, 8);
  g.fillStyle(0x9fd3e8, 1); g.fillRect(14, 14, 40, 16);
  g.fillStyle(0x1a1a1a, 1); g.fillRect(10, 78, 12, 14); g.fillRect(46, 78, 12, 14);
  g.fillStyle(0xffe14a, 1); g.fillRect(16, 4, 10, 6); g.fillRect(42, 4, 10, 6);
  bake(g, 'boss-kev-cab', 68, 100);

  g = gfx(scene);
  g.fillStyle(0xb84e14, 1); g.fillRoundedRect(6, 4, 56, 118, 6);
  g.fillStyle(0x8a3a10, 1); g.fillRect(10, 20, 48, 8); g.fillRect(10, 56, 48, 8); g.fillRect(10, 92, 48, 8);
  bake(g, 'boss-kev-trailer', 68, 126);

  // chopper
  g = gfx(scene);
  g.fillStyle(0x2a4a6a, 1); g.fillEllipse(40, 36, 50, 28);
  g.fillStyle(0x9fd3e8, 1); g.fillEllipse(52, 34, 18, 14);
  g.fillStyle(0x1a1a1a, 1); g.fillRect(8, 32, 18, 6);
  g.lineStyle(3, 0xd0d8e0, 0.9); g.lineBetween(4, 18, 76, 18);
  g.fillStyle(0xff3b30, 1); g.fillCircle(18, 36, 3);
  bake(g, 'boss-chopper', 80, 64);

  // giant roo
  g = gfx(scene);
  g.fillStyle(0xb07a4a, 1); g.fillEllipse(40, 70, 36, 50);
  g.fillStyle(0xc49262, 1); g.fillCircle(40, 32, 18);
  g.fillStyle(0x8a5a32, 1); g.fillTriangle(28, 18, 22, 4, 34, 16); g.fillTriangle(52, 18, 58, 4, 46, 16);
  g.fillStyle(0x1a1008, 1); g.fillCircle(34, 32, 3); g.fillCircle(46, 32, 3);
  g.fillStyle(0xb07a4a, 1); g.fillEllipse(22, 88, 16, 22); g.fillEllipse(58, 88, 16, 22);
  bake(g, 'boss-roo', 80, 110);

  // Duke bike
  g = gfx(scene);
  g.fillStyle(0x1a1a22, 1); g.fillRoundedRect(14, 6, 20, 70, 6);
  g.fillStyle(0xffd23f, 1); g.fillRect(18, 28, 12, 8);
  g.fillStyle(0xc8a070, 1); g.fillCircle(24, 20, 7);
  bake(g, 'boss-duke', 48, 82);

  // war rig
  g = gfx(scene);
  g.fillStyle(0x3a342c, 1); g.fillRoundedRect(6, 8, 60, 100, 6);
  g.fillStyle(0x6a6050, 1); g.fillRect(12, 16, 48, 14);
  g.fillStyle(0xc45a18, 1); g.fillCircle(18, 70, 8); g.fillCircle(54, 70, 8);
  g.fillStyle(0x2a2a2a, 1); g.fillRect(8, 88, 14, 16); g.fillRect(50, 88, 14, 16);
  bake(g, 'boss-warrig', 72, 114);

  // caravan rig
  g = gfx(scene);
  g.fillStyle(0xe8e0d0, 1); g.fillRoundedRect(6, 8, 70, 120, 8);
  g.fillStyle(0x7aa0b8, 1); g.fillRect(14, 20, 22, 16); g.fillRect(46, 20, 22, 16);
  g.fillStyle(0xc45a40, 1); g.fillRect(10, 70, 62, 10);
  g.fillStyle(0x333333, 1); g.fillRect(10, 108, 14, 14); g.fillRect(58, 108, 14, 14);
  bake(g, 'boss-caravan', 82, 134);

  // Rage Reg 4WD, unbranded boxy
  g = gfx(scene);
  g.fillStyle(0x3a5a38, 1); g.fillRoundedRect(8, 6, 44, 78, 6);
  g.fillStyle(0x9fd3e8, 1); g.fillRect(14, 14, 32, 14);
  g.fillStyle(0x1a1a1a, 1); g.fillRect(8, 64, 12, 16); g.fillRect(40, 64, 12, 16);
  g.fillStyle(0xd0d0d0, 1); g.fillRect(12, 4, 36, 6);
  bake(g, 'boss-reg', 60, 90);

  // Clive bullbar rig
  g = gfx(scene);
  g.fillStyle(0x6a4a28, 1); g.fillRoundedRect(8, 10, 52, 92, 6);
  g.fillStyle(0x9fd3e8, 1); g.fillRect(14, 22, 40, 14);
  g.fillStyle(0xc0c4c8, 1); g.fillRect(6, 4, 56, 10);
  g.fillStyle(0x1a1a1a, 1); g.fillRect(10, 84, 12, 14); g.fillRect(46, 84, 12, 14);
  bake(g, 'boss-clive', 68, 108);
}

function portraitTextures(scene) {
  const face = (key, paint) => {
    const g = gfx(scene);
    g.fillStyle(0x1a1210, 1); g.fillRoundedRect(0, 0, 96, 96, 10);
    paint(g);
    bake(g, key, 96, 96);
  };
  face('port-kev', (g) => {
    g.fillStyle(0xc48a58, 1); g.fillCircle(48, 50, 28);
    g.fillStyle(0x3a2414, 1); g.fillRect(22, 28, 52, 10);
    g.fillStyle(0x1a1008, 1); g.fillCircle(38, 50, 4); g.fillCircle(58, 50, 4);
    g.fillStyle(0x8a3a18, 1); g.fillRect(36, 66, 24, 5);
    g.fillStyle(0xc45a18, 1); g.fillRect(18, 78, 60, 12);
  });
  face('port-swoop', (g) => {
    g.fillStyle(0x2a4a6a, 1); g.fillEllipse(48, 40, 60, 22);
    g.fillStyle(0xc48a58, 1); g.fillCircle(48, 56, 22);
    g.fillStyle(0x1a3048, 1); g.fillRect(28, 40, 40, 8);
    g.fillStyle(0x1a1008, 1); g.fillCircle(40, 56, 3); g.fillCircle(56, 56, 3);
    g.lineStyle(3, 0xd0d8e0, 1); g.lineBetween(10, 28, 86, 28);
  });
  face('port-ronnie', (g) => {
    g.fillStyle(0xb07a4a, 1); g.fillCircle(48, 54, 26);
    g.fillStyle(0x8a5a32, 1); g.fillTriangle(30, 32, 22, 10, 38, 30); g.fillTriangle(66, 32, 74, 10, 58, 30);
    g.fillStyle(0x1a1008, 1); g.fillCircle(40, 52, 4); g.fillCircle(56, 52, 4);
    g.fillStyle(0x6a3a22, 1); g.fillEllipse(48, 66, 10, 6);
  });
  face('port-duke', (g) => {
    g.fillStyle(0xc48a58, 1); g.fillCircle(48, 52, 24);
    g.fillStyle(0x1a1a1a, 1); g.fillRect(24, 28, 48, 14);
    g.fillStyle(0x1a1008, 1); g.fillCircle(40, 52, 3); g.fillCircle(56, 52, 3);
    g.fillStyle(0x3a2414, 1); g.fillRect(34, 66, 28, 4);
    g.fillStyle(0xffd23f, 1); g.fillRect(30, 78, 36, 8);
  });
  face('port-warlord', (g) => {
    g.fillStyle(0x6a6050, 1); g.fillRect(22, 24, 52, 50);
    g.fillStyle(0xc48a58, 1); g.fillCircle(48, 50, 18);
    g.fillStyle(0x1a1008, 1); g.fillCircle(42, 50, 3); g.fillCircle(54, 50, 3);
    g.fillStyle(0xc45a18, 1); g.fillCircle(30, 78, 7); g.fillCircle(66, 78, 7);
  });
  face('port-barry', (g) => {
    g.fillStyle(0xc48a58, 1); g.fillCircle(34, 50, 18); g.fillCircle(64, 52, 16);
    g.fillStyle(0xe8e0d0, 1); g.fillRect(18, 28, 28, 8); g.fillRect(52, 32, 24, 8);
    g.fillStyle(0x1a1008, 1); g.fillCircle(30, 50, 3); g.fillCircle(40, 50, 3);
    g.fillCircle(60, 52, 3); g.fillCircle(70, 52, 3);
    g.fillStyle(0xc07070, 1); g.fillCircle(48, 78, 8);
  });
  face('port-reg', (g) => {
    g.fillStyle(0xc48a58, 1); g.fillCircle(48, 52, 24);
    g.fillStyle(0x3a5a38, 1); g.fillRect(24, 26, 48, 12);
    g.fillStyle(0x1a1008, 1); g.fillCircle(40, 50, 4); g.fillCircle(56, 50, 4);
    g.lineStyle(3, 0x8a2020, 1); g.lineBetween(36, 66, 60, 66);
  });
  face('port-clive', (g) => {
    g.fillStyle(0xc48a58, 1); g.fillCircle(48, 52, 24);
    g.fillStyle(0x6a4a28, 1); g.fillRect(22, 24, 52, 14);
    g.fillStyle(0x1a1008, 1); g.fillCircle(40, 52, 3); g.fillCircle(56, 52, 3);
    g.fillStyle(0xc0c4c8, 1); g.fillRect(20, 76, 56, 8);
  });
}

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

function paintCruiser(g, ox, oy, body, rider) {
  // Heavy classic cruiser, nose up: raked fork, ape-hanger bars, twin pipes, chunky rear tyre.
  g.fillStyle(0x111114, 1);
  g.fillEllipse(ox + 22, oy + 14, 16, 18);          // front tyre
  g.fillEllipse(ox + 22, oy + 62, 20, 24);          // chunky rear tyre
  g.lineStyle(3, 0x8a9098, 1);
  g.lineBetween(ox + 22, oy + 16, ox + 14, oy + 34); // raked fork
  g.lineBetween(ox + 22, oy + 16, ox + 30, oy + 34);
  g.fillStyle(body, 1);
  g.fillRoundedRect(ox + 12, oy + 28, 20, 30, 6);    // low stretched tank/frame
  g.fillStyle(0xc8ccd0, 1);
  g.fillRect(ox + 8, oy + 40, 4, 18);                // twin chrome pipes
  g.fillRect(ox + 32, oy + 40, 4, 18);
  g.fillStyle(0xfff3b0, 1); g.fillCircle(ox + 22, oy + 8, 3.2); // headlight
  g.lineStyle(3, 0x2a2a30, 1);
  g.lineBetween(ox + 8, oy + 26, ox + 36, oy + 26);  // wide ape-hanger bars
  g.lineBetween(ox + 8, oy + 26, ox + 10, oy + 20);
  g.lineBetween(ox + 36, oy + 26, ox + 34, oy + 20);
  g.fillStyle(rider, 1);
  g.fillRoundedRect(ox + 14, oy + 34, 16, 16, 4);    // leather jacket, leaning back
  g.fillStyle(0x1a1a1e, 1); g.fillCircle(ox + 22, oy + 30, 6); // helmet
  g.fillStyle(0x9fd3e8, 0.85); g.fillRect(ox + 18, oy + 28, 8, 3);
}

function enemyTextures(scene) {
  // bikie: heavy classic cruiser + leather rider, no badges
  let g = gfx(scene);
  paintCruiser(g, 6, 4, 0x2a2a34, 0x3a2418);
  g.fillStyle(0xc8ccd0, 1); g.fillRect(12, 44, 5, 20); g.fillRect(39, 44, 5, 20);
  bake(g, 'en-bikie', 56, 86);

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
  // Big Kev cab + trailer: bullbar, stacks, orange road-train bulk
  let g = gfx(scene);
  g.fillStyle(0x1a1a1a, 1); g.fillRect(6, 86, 14, 16); g.fillRect(48, 86, 14, 16);
  g.fillStyle(0xc45a18, 1); g.fillRoundedRect(8, 8, 52, 88, 8);
  g.fillStyle(0x9fd3e8, 1); g.fillRect(14, 16, 40, 16);
  g.fillStyle(0xc0c4c8, 1); g.fillRect(8, 4, 52, 8);
  g.fillStyle(0xffe14a, 1); g.fillRect(16, 6, 10, 5); g.fillRect(42, 6, 10, 5);
  g.fillStyle(0x8a3a10, 1); g.fillRect(4, 28, 6, 22); g.fillRect(58, 28, 6, 22);
  bake(g, 'boss-kev-cab', 68, 104);

  g = gfx(scene);
  g.fillStyle(0xb84e14, 1); g.fillRoundedRect(6, 4, 56, 118, 6);
  g.fillStyle(0x8a3a10, 1); g.fillRect(10, 20, 48, 8); g.fillRect(10, 56, 48, 8); g.fillRect(10, 92, 48, 8);
  g.fillStyle(0xffe14a, 0.8); g.fillRect(12, 8, 44, 4);
  bake(g, 'boss-kev-trailer', 68, 126);

  g = gfx(scene);
  g.fillStyle(0x2c2c2c, 1); g.fillRoundedRect(11, 2, 10, 28, 3);
  g.fillStyle(0x9aa0a6, 1); g.fillRect(14, 8, 4, 16);
  g.fillStyle(0x1a1a1a, 1); g.fillCircle(16, 6, 3); g.fillCircle(16, 26, 3);
  bake(g, 'boss-kev-hitch', 32, 32);

  // police helicopter: fuselage, glass, tail boom, skids. Rotor / shadow / light are separate.
  g = gfx(scene);
  g.lineStyle(7, 0xd8dee6, 0.38);
  g.lineBetween(8, 46, 128, 46);
  g.lineBetween(68, 6, 68, 86);
  g.fillStyle(0x1a3048, 1); g.fillRoundedRect(46, 32, 58, 30, 12);     // sleek fuselage
  g.fillStyle(0x2a4a6a, 1); g.fillRoundedRect(50, 34, 50, 26, 10);
  g.fillStyle(0x9fd3e8, 0.95); g.fillEllipse(90, 46, 24, 18);          // cockpit glass
  g.fillStyle(0x163044, 1); g.fillRect(16, 42, 34, 9);                 // tail boom
  g.fillStyle(0x2a4a6a, 1); g.fillTriangle(6, 46, 20, 34, 20, 58);     // tail fin
  g.fillStyle(0xc8d0d8, 1); g.fillCircle(12, 46, 8);                   // tail rotor hub
  g.lineStyle(3, 0xd0d8e0, 0.95); g.lineBetween(12, 32, 12, 60);
  g.lineStyle(3, 0x8a9098, 1);
  g.lineBetween(54, 64, 98, 64);                                       // landing skids
  g.lineBetween(60, 56, 60, 66); g.lineBetween(92, 56, 92, 66);
  g.fillStyle(0xf4f4f4, 1); g.fillRect(56, 38, 30, 5);                 // police stripe
  g.fillStyle(0x1a3a8a, 1); g.fillRect(56, 38, 12, 5);
  bake(g, 'boss-chopper', 136, 92);

  g = gfx(scene);
  g.lineStyle(8, 0xe8eef4, 0.72);
  g.lineBetween(6, 50, 134, 50);
  g.lineBetween(70, 6, 70, 94);
  g.fillStyle(0x2a2a30, 0.9); g.fillCircle(70, 50, 8);
  bake(g, 'boss-chopper-rotor', 140, 100);

  g = gfx(scene);
  g.fillStyle(0x000000, 0.55); g.fillEllipse(40, 18, 70, 22);
  bake(g, 'boss-chopper-shadow', 80, 36);

  g = gfx(scene);
  g.fillStyle(0xfff3b0, 0.28);
  g.fillTriangle(40, 4, 8, 90, 72, 90);
  g.fillStyle(0xfff8d0, 0.18);
  g.fillTriangle(40, 4, 18, 90, 62, 90);
  bake(g, 'boss-chopper-light', 80, 96);

  g = gfx(scene);
  g.fillStyle(0xffffff, 1); g.fillCircle(10, 10, 6);
  bake(g, 'boss-chopper-strobe', 20, 20);

  // Ronnie: muscular kangaroo — long hind legs, thick tail, upright ears, snout, boxing paws
  g = gfx(scene);
  g.fillStyle(0x5a3014, 1); g.fillEllipse(40, 118, 12, 36);
  g.fillStyle(0x8a4e24, 1); g.fillEllipse(40, 116, 9, 32);
  g.fillStyle(0x3a2210, 1); g.fillEllipse(16, 78, 18, 40); g.fillEllipse(64, 78, 18, 40);
  g.fillStyle(0x6a3a18, 1); g.fillEllipse(18, 96, 14, 22); g.fillEllipse(62, 96, 14, 22);
  g.fillStyle(0xb86a38, 1); g.fillEllipse(40, 70, 40, 54);
  g.fillStyle(0xd49258, 1); g.fillEllipse(40, 74, 22, 32);
  g.fillStyle(0x8a4e24, 1); g.fillEllipse(22, 52, 12, 20); g.fillEllipse(58, 52, 12, 20);
  g.fillStyle(0xc47a42, 1); g.fillCircle(18, 44, 7); g.fillCircle(62, 44, 7);
  g.fillStyle(0xc47a42, 1); g.fillEllipse(40, 28, 22, 26);
  g.fillStyle(0xe0b080, 1); g.fillEllipse(40, 16, 12, 12);
  g.fillStyle(0x2a1408, 1); g.fillCircle(40, 10, 2.6);
  g.fillStyle(0x7a3e1a, 1); g.fillEllipse(28, 8, 7, 22); g.fillEllipse(52, 8, 7, 22);
  g.fillStyle(0xf0c4a0, 1); g.fillEllipse(28, 8, 3, 14); g.fillEllipse(52, 8, 3, 14);
  g.fillStyle(0x1a1008, 1); g.fillCircle(33, 26, 2.6); g.fillCircle(47, 26, 2.6);
  bake(g, 'boss-roo', 80, 140);
  g = gfx(scene);
  g.fillStyle(0x000000, 0.5); g.fillEllipse(36, 16, 64, 24);
  bake(g, 'boss-roo-shadow', 72, 32);
  g = gfx(scene);
  g.fillStyle(0xffe08a, 0.22); g.fillEllipse(40, 22, 72, 36);
  g.lineStyle(3, 0xffb02e, 0.85); g.strokeEllipse(40, 22, 68, 32);
  bake(g, 'boss-roo-land', 80, 44);

  // Duke: bigger cruiser, gold tank, leather rider
  g = gfx(scene);
  paintCruiser(g, 6, 4, 0x3a2410, 0x1a100c);
  g.fillStyle(0xffd23f, 1); g.fillRect(20, 36, 16, 6);
  bake(g, 'boss-duke', 56, 86);

  // war rig: armour plates, fuel tanks, night lamps
  g = gfx(scene);
  g.fillStyle(0x2a2a2a, 1); g.fillRect(6, 92, 16, 18); g.fillRect(50, 92, 16, 18);
  g.fillStyle(0x3a342c, 1); g.fillRoundedRect(6, 8, 60, 100, 6);
  g.fillStyle(0x6a6050, 1); g.fillRect(12, 16, 48, 14);
  g.fillStyle(0xc45a18, 1); g.fillCircle(18, 70, 9); g.fillCircle(54, 70, 9);
  g.fillStyle(0xffe08a, 1); g.fillRect(16, 6, 8, 4); g.fillRect(48, 6, 8, 4);
  g.lineStyle(2, 0x8a8070, 1); g.strokeRect(10, 36, 52, 24);
  bake(g, 'boss-warrig', 72, 114);

  // caravan rig: holiday stripes, windows, roof rack
  g = gfx(scene);
  g.fillStyle(0x333333, 1); g.fillRect(8, 114, 16, 16); g.fillRect(58, 114, 16, 16);
  g.fillStyle(0xe8e0d0, 1); g.fillRoundedRect(6, 8, 70, 120, 8);
  g.fillStyle(0x7aa0b8, 1); g.fillRect(14, 20, 22, 16); g.fillRect(46, 20, 22, 16);
  g.fillStyle(0xc45a40, 1); g.fillRect(10, 70, 62, 10);
  g.fillStyle(0x3a7aaa, 1); g.fillRect(10, 48, 62, 6);
  g.fillStyle(0xc0c4c8, 1); g.fillRect(16, 4, 50, 6);
  bake(g, 'boss-caravan', 82, 134);

  // Rage Reg 4WD, unbranded boxy, roof rack and snorkel
  g = gfx(scene);
  g.fillStyle(0x1a1a1a, 1); g.fillRect(6, 68, 14, 18); g.fillRect(40, 68, 14, 18);
  g.fillStyle(0x3a5a38, 1); g.fillRoundedRect(8, 8, 44, 76, 6);
  g.fillStyle(0x9fd3e8, 1); g.fillRect(14, 16, 32, 14);
  g.fillStyle(0xd0d0d0, 1); g.fillRect(12, 4, 36, 6);
  g.fillStyle(0x2a2a2a, 1); g.fillRect(50, 20, 5, 28);
  g.fillStyle(0xffe14a, 1); g.fillRect(14, 8, 8, 4); g.fillRect(38, 8, 8, 4);
  bake(g, 'boss-reg', 60, 92);

  // Road Hog: massive tusked razorback, pumping legs, bristled ridge
  g = gfx(scene);
  g.fillStyle(0x2a1a10, 1); g.fillEllipse(46, 78, 58, 78);
  g.fillStyle(0x5a3824, 1); g.fillEllipse(46, 80, 52, 72);
  g.fillStyle(0x3a2418, 1); g.fillEllipse(46, 86, 18, 40);
  g.fillStyle(0x4a3020, 1); g.fillEllipse(46, 32, 30, 28);
  g.fillStyle(0xc4a070, 1); g.fillEllipse(46, 16, 18, 14);
  g.fillStyle(0x2a1408, 1); g.fillEllipse(46, 12, 8, 6);
  g.fillStyle(0x3a2418, 1); g.fillTriangle(32, 28, 26, 18, 38, 26); g.fillTriangle(60, 28, 66, 18, 54, 26);
  g.fillStyle(0xf0e0b8, 1);
  g.fillTriangle(34, 20, 28, 14, 40, 18);
  g.fillTriangle(58, 20, 64, 14, 52, 18);
  g.fillStyle(0x1a1008, 1); g.fillCircle(36, 32, 3.2); g.fillCircle(56, 32, 3.2);
  g.fillStyle(0x2a1a10, 1);
  g.fillRoundedRect(20, 108, 10, 28, 3); g.fillRoundedRect(34, 114, 10, 28, 3);
  g.fillRoundedRect(50, 114, 10, 28, 3); g.fillRoundedRect(64, 108, 10, 28, 3);
  g.lineStyle(4, 0x3a2418, 1); g.lineBetween(46, 112, 46, 142);
  g.fillStyle(0x6a4430, 1);
  for (let i = 0; i < 5; i++) g.fillTriangle(40, 52 + i * 8, 46, 44 + i * 8, 52, 52 + i * 8);
  g.generateTexture('boss-roadhog', 92, 148);
  g.generateTexture('boss-clive', 92, 148);
  g.destroy();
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
  face('port-roadhog', (g) => {
    g.fillStyle(0x4a3020, 1); g.fillCircle(48, 54, 26);
    g.fillStyle(0xc4a070, 1); g.fillEllipse(48, 62, 14, 10);
    g.fillStyle(0xe8d8b0, 1); g.fillTriangle(30, 58, 22, 50, 36, 56); g.fillTriangle(66, 58, 74, 50, 60, 56);
    g.fillStyle(0x1a1008, 1); g.fillCircle(38, 50, 3); g.fillCircle(58, 50, 3);
  });
  face('port-clive', (g) => {
    g.fillStyle(0x4a3020, 1); g.fillCircle(48, 54, 26);
    g.fillStyle(0xe8d8b0, 1); g.fillTriangle(30, 58, 22, 50, 36, 56); g.fillTriangle(66, 58, 74, 50, 60, 56);
    g.fillStyle(0x1a1008, 1); g.fillCircle(38, 50, 3); g.fillCircle(58, 50, 3);
  });
}

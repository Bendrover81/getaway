// ---------------------------------------------------------------------------
// rides.js  -  Top-down sprites for the four playable getaway rides.
// Drawn at 2x (the sprite is shown at CAR.textureScale) so plates and lamps
// stay crisp. Nose points UP.
// ---------------------------------------------------------------------------

function canvasDraw(scene, key, w, h, fn) {
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  fn(ctx, w, h);
  tex.refresh();
}

function rrect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function plate(ctx, w, h, y, text) {
  ctx.fillStyle = '#f6f1d8';
  rrect(ctx, w / 2 - 12, y, 24, 7, 1);
  ctx.fill();
  ctx.strokeStyle = '#1b2a6b';
  ctx.lineWidth = 0.6;
  rrect(ctx, w / 2 - 12, y, 24, 7, 1);
  ctx.stroke();
  ctx.fillStyle = '#1b2a6b';
  ctx.font = 'bold 4.5px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, y + 3.6);
}

function tyres(ctx, w, h, pairs, tw = 7, th = 20) {
  ctx.fillStyle = '#111';
  for (const [x, y] of pairs) {
    rrect(ctx, x, y, tw, th, 2);
    ctx.fill();
  }
  // a second pair is passed as the right side already
  void w; void h;
}

function lamps(ctx, w, y, color = '#fff3b0') {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(11, y, 2.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(w - 11, y, 2.5, 0, 7); ctx.fill();
}

/** 1970s panel van — the original Getaway Vehicle. */
function drawVan(ctx, w, h) {
  const body = '#e2551f', bodyLight = '#f0702e', bodyDark = '#a93a0f';
  tyres(ctx, w, h, [[0, 17], [w - 7, 17], [0, h - 36], [w - 7, h - 36]]);
  ctx.fillStyle = '#141414';
  rrect(ctx, 2, 1, w - 4, h - 2, 10); ctx.fill();
  ctx.fillStyle = body;
  rrect(ctx, 4, 3, w - 8, h - 6, 8); ctx.fill();
  ctx.fillStyle = bodyLight;
  rrect(ctx, 6, 5, w - 12, 20, 6); ctx.fill();
  ctx.fillStyle = bodyDark;
  ctx.fillRect(6, 25, w - 12, 1.5);
  ctx.fillStyle = bodyLight;
  rrect(ctx, 6, 38, w - 12, h - 48, 5); ctx.fill();
  ctx.strokeStyle = bodyDark; ctx.lineWidth = 0.9;
  for (let y = 48; y < h - 14; y += 12) {
    ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(w - 8, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(w / 2, h - 28); ctx.lineTo(w / 2, h - 9); ctx.stroke();
  ctx.fillStyle = '#fbfbf4';
  for (const dx of [-5.5, 2.5]) {
    ctx.fillRect(w / 2 + dx, 5, 3, 20);
    ctx.fillRect(w / 2 + dx, 39, 3, h - 52);
  }
  ctx.fillStyle = '#7fb6cf';
  ctx.beginPath();
  ctx.moveTo(9, 27); ctx.lineTo(w - 9, 27); ctx.lineTo(w - 7, 37); ctx.lineTo(7, 37);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(12, 28); ctx.lineTo(20, 28); ctx.lineTo(17, 36); ctx.lineTo(11, 36);
  ctx.closePath(); ctx.fill();
  lamps(ctx, w, 7);
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(16, 5, w - 32, 3);
  ctx.fillStyle = '#e8ecef'; rrect(ctx, 5, 1, w - 10, 3.2, 1.4); ctx.fill();
  ctx.fillStyle = '#ff2f2f';
  ctx.fillRect(5, h - 12, 6, 5); ctx.fillRect(w - 11, h - 12, 6, 5);
  ctx.fillStyle = '#e8ecef'; rrect(ctx, 5, h - 6, w - 10, 3.4, 1.4); ctx.fill();
  plate(ctx, w, h, h - 10, 'GETAWAY');
}

/** 70s muscle coupe — long bonnet, short tail, blower scoop. */
function drawCoupe(ctx, w, h) {
  const body = '#c1121f', light = '#e42632', dark = '#6a0a12';
  tyres(ctx, w, h, [[0, 14], [w - 8, 14], [0, h - 30], [w - 8, h - 30]], 8, 18);
  ctx.fillStyle = '#141414';
  rrect(ctx, 1, 2, w - 2, h - 3, 12); ctx.fill();
  ctx.fillStyle = body;
  rrect(ctx, 4, 4, w - 8, h - 7, 11); ctx.fill();
  // long bonnet
  ctx.fillStyle = light;
  rrect(ctx, 7, 6, w - 14, 28, 8); ctx.fill();
  // blower scoop
  ctx.fillStyle = dark;
  rrect(ctx, w / 2 - 5, 10, 10, 18, 3); ctx.fill();
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(w / 2 - 1.4, 12, 2.8, 14);
  // cabin set well back
  ctx.fillStyle = '#8ec4da';
  ctx.beginPath();
  ctx.moveTo(10, 36); ctx.lineTo(w - 10, 36); ctx.lineTo(w - 8, 46); ctx.lineTo(8, 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = light;
  rrect(ctx, 8, 46, w - 16, h - 58, 6); ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.fillRect(w / 2 - 6, 6, 3, 28);
  ctx.fillRect(w / 2 + 3, 6, 3, 28);
  ctx.fillRect(w / 2 - 6, 48, 3, h - 60);
  ctx.fillRect(w / 2 + 3, 48, 3, h - 60);
  lamps(ctx, w, 8);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(14, 5.5, w - 28, 3.5);
  ctx.fillStyle = '#d9dee4';
  rrect(ctx, 6, 1.5, w - 12, 3.5, 1.5); ctx.fill();
  ctx.fillStyle = '#ff2a2a';
  ctx.fillRect(6, h - 11, 8, 4); ctx.fillRect(w - 14, h - 11, 8, 4);
  ctx.fillStyle = '#d9dee4';
  rrect(ctx, 6, h - 6, w - 12, 3.2, 1.4); ctx.fill();
  plate(ctx, w, h, h - 10.5, 'V8');
}

/** Aussie performance ute — cab up front, open tray behind. */
function drawUte(ctx, w, h) {
  const body = '#1d6fe0', light = '#3c92f5', dark = '#0c3f8c';
  tyres(ctx, w, h, [[-1, 16], [w - 8, 16], [-1, h - 28], [w - 8, h - 28]], 8, 18);
  ctx.fillStyle = '#141414';
  rrect(ctx, 2, 2, w - 4, h - 3, 8); ctx.fill();
  ctx.fillStyle = body;
  rrect(ctx, 5, 4, w - 10, h - 8, 7); ctx.fill();
  // bonnet
  ctx.fillStyle = light;
  rrect(ctx, 7, 6, w - 14, 16, 5); ctx.fill();
  // cab
  ctx.fillStyle = '#9fd0e6';
  rrect(ctx, 8, 24, w - 16, 22, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(11, 26, 8, 8);
  // sports bar
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.strokeRect(8, 44, w - 16, 6);
  // open tray
  ctx.fillStyle = '#0e2a52';
  rrect(ctx, 7, 52, w - 14, h - 64, 3); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 1;
  ctx.strokeRect(10, 56, w - 20, h - 72);
  // yellow flare stripe
  ctx.fillStyle = '#ffe14a';
  ctx.fillRect(5, 20, w - 10, 3);
  ctx.fillRect(5, h - 16, w - 10, 3);
  lamps(ctx, w, 8);
  ctx.fillStyle = '#111';
  ctx.fillRect(15, 5, w - 30, 2.6);
  ctx.fillStyle = '#ff2f2f';
  ctx.fillRect(6, h - 10, 7, 4); ctx.fillRect(w - 13, h - 10, 7, 4);
  plate(ctx, w, h, h - 14, 'DRIFT');
}

/** Lifted outback 4x4 — bullbar, chunky tyres, roof lamps, tray cage. */
function drawTruck(ctx, w, h) {
  const body = '#f4f1e4', dark = '#c9bfa6', cage = '#ff5a1f';
  // chunky tyres sticking out past the body
  tyres(ctx, w, h, [[0, 18], [w - 10, 18], [0, h - 34], [w - 10, h - 34]], 10, 22);
  ctx.fillStyle = '#141414';
  rrect(ctx, 6, 8, w - 12, h - 12, 6); ctx.fill();
  ctx.fillStyle = body;
  rrect(ctx, 8, 10, w - 16, h - 16, 5); ctx.fill();
  // bullbar
  ctx.fillStyle = '#2a2a2a';
  rrect(ctx, 8, 2, w - 16, 8, 2); ctx.fill();
  ctx.fillStyle = '#8d959c';
  ctx.fillRect(12, 4, w - 24, 2);
  ctx.fillRect(14, 4, 2, 6); ctx.fillRect(w - 16, 4, 2, 6);
  // bonnet + cab
  ctx.fillStyle = dark;
  rrect(ctx, 10, 12, w - 20, 14, 3); ctx.fill();
  ctx.fillStyle = '#8ec3d8';
  rrect(ctx, 11, 28, w - 22, 18, 3); ctx.fill();
  // roof lamps
  ctx.fillStyle = '#fff3b0';
  for (const x of [16, w / 2 - 2, w - 18]) ctx.fillRect(x, 26, 4, 3);
  // cage over the tray
  ctx.strokeStyle = cage; ctx.lineWidth = 2;
  ctx.strokeRect(11, 48, w - 22, h - 64);
  ctx.beginPath();
  ctx.moveTo(11, 48); ctx.lineTo(w - 11, h - 16);
  ctx.moveTo(w - 11, 48); ctx.lineTo(11, h - 16);
  ctx.stroke();
  ctx.fillStyle = '#2c2418';
  rrect(ctx, 13, 52, w - 26, h - 72, 2); ctx.fill();
  lamps(ctx, w, 16, '#fff6c8');
  ctx.fillStyle = '#ff2f2f';
  ctx.fillRect(10, h - 14, 8, 4); ctx.fillRect(w - 18, h - 14, 8, 4);
  plate(ctx, w, h, h - 12, 'BAJA');
}

const RIDES = {
  van: { key: 'veh-van', w: 46, h: 96, draw: drawVan },
  coupe: { key: 'veh-interceptor', w: 48, h: 80, draw: drawCoupe },
  ute: { key: 'veh-ute', w: 46, h: 90, draw: drawUte },
  truck: { key: 'veh-baja', w: 52, h: 94, draw: drawTruck },
};

export function paintVehicles(scene) {
  for (const spec of Object.values(RIDES)) {
    canvasDraw(scene, spec.key, spec.w * 2, spec.h * 2, (ctx) => {
      ctx.scale(2, 2);
      spec.draw(ctx, spec.w, spec.h);
    });
  }
  // Keep the original key so anything still asking for it gets the van.
  canvasDraw(scene, 'getaway-vehicle', 46 * 2, 96 * 2, (ctx) => {
    ctx.scale(2, 2);
    drawVan(ctx, 46, 96);
  });
}

/** Small high-contrast shape badges for colourblind traffic accents. */
export function paintBadges(scene) {
  const draw = (key, fn) => canvasDraw(scene, key, 22, 22, (ctx) => {
    ctx.translate(11, 11);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#111111';
    fn(ctx);
  });
  const strokeFill = (ctx) => { ctx.fill(); ctx.stroke(); };
  draw('badge-dot', (ctx) => { ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); strokeFill(ctx); });
  draw('badge-tri', (ctx) => {
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(7, 6); ctx.lineTo(-7, 6); ctx.closePath(); strokeFill(ctx);
  });
  draw('badge-sq', (ctx) => { ctx.beginPath(); ctx.rect(-6, -6, 12, 12); strokeFill(ctx); });
  draw('badge-dia', (ctx) => {
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(7, 0); ctx.lineTo(0, 7); ctx.lineTo(-7, 0); ctx.closePath(); strokeFill(ctx);
  });
  draw('badge-plus', (ctx) => {
    ctx.fillRect(-6, -2, 12, 4); ctx.fillRect(-2, -6, 4, 12);
    ctx.strokeRect(-6, -2, 12, 4); ctx.strokeRect(-2, -6, 4, 12);
  });
  draw('badge-ring', (ctx) => {
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7);
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#111'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7);
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#fff'; ctx.stroke();
  });
  draw('badge-bar', (ctx) => { ctx.beginPath(); ctx.rect(-8, -3, 16, 6); strokeFill(ctx); });
  draw('badge-chev', (ctx) => {
    ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(0, 6); ctx.lineTo(7, -4);
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(0, 6); ctx.lineTo(7, -4);
    ctx.lineWidth = 2; ctx.strokeStyle = '#111'; ctx.stroke();
  });
}

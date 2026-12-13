// ---------------------------------------------------------------------------
// cops.js  -  Three pursuit liveries, each with a pair of lightbar frames.
// Nose points UP. Sizes differ so the 4x4 reads heavier than the coupe.
// ---------------------------------------------------------------------------

function canvasDraw(scene, key, w, h, fn) {
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  fn(ctx);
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

function wheels(ctx, w, h, inset, tw, th, y1, y2) {
  ctx.fillStyle = '#111';
  for (const [x, y] of [[inset, y1], [w - inset - tw, y1], [inset, y2], [w - inset - tw, y2]]) {
    rrect(ctx, x, y, tw, th, 2); ctx.fill();
  }
}

function lightbar(ctx, x, y, w, h, left, right) {
  ctx.fillStyle = '#1a1a1a';
  rrect(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  ctx.fillStyle = left;
  ctx.fillRect(x, y, w / 2, h);
  ctx.fillStyle = right;
  ctx.fillRect(x + w / 2, y, w / 2, h);
}

function drawHighway(ctx, w, h, flip) {
  wheels(ctx, w, h, 0, 7, 16, 12, h - 28);
  ctx.fillStyle = '#101014';
  rrect(ctx, 3, 1, w - 6, h - 2, 9); ctx.fill();
  ctx.fillStyle = '#f7f7f5';
  rrect(ctx, 5, 3, w - 10, h - 6, 8); ctx.fill();
  // blue doors and a highway stripe
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(5, 36, w - 10, 18);
  ctx.fillStyle = '#f7f7f5';
  ctx.fillRect(5, 42, w - 10, 6);
  ctx.fillStyle = '#9fd4ea';
  rrect(ctx, 9, 16, w - 18, 14, 3); ctx.fill();
  ctx.fillStyle = '#5c93ad';
  rrect(ctx, 10, h - 30, w - 20, 10, 3); ctx.fill();
  const left = flip ? '#ff2d2d' : '#2d6bff';
  const right = flip ? '#2d6bff' : '#ff2d2d';
  lightbar(ctx, 8, 32, w - 16, 7, left, right);
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(8, 3, 7, 4); ctx.fillRect(w - 15, 3, 7, 4);
  ctx.fillStyle = '#ff3030';
  ctx.fillRect(7, h - 8, 7, 3); ctx.fillRect(w - 14, h - 8, 7, 3);
}

function drawInterceptor(ctx, w, h, flip) {
  wheels(ctx, w, h, 0, 7, 14, 10, h - 24);
  ctx.fillStyle = '#05060a';
  rrect(ctx, 2, 1, w - 4, h - 2, 11); ctx.fill();
  ctx.fillStyle = '#1c212b';
  rrect(ctx, 5, 3, w - 10, h - 6, 10); ctx.fill();
  // high-vis chevron on the long bonnet
  ctx.fillStyle = '#ffe14a';
  ctx.beginPath();
  ctx.moveTo(w / 2, 8); ctx.lineTo(w - 10, 26); ctx.lineTo(10, 26); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c212b';
  ctx.beginPath();
  ctx.moveTo(w / 2, 13); ctx.lineTo(w - 14, 24); ctx.lineTo(14, 24); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8fd0ea';
  ctx.beginPath();
  ctx.moveTo(10, 28); ctx.lineTo(w - 10, 28); ctx.lineTo(w - 8, 38); ctx.lineTo(8, 38); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#12151c';
  rrect(ctx, 8, 38, w - 16, h - 50, 5); ctx.fill();
  const left = flip ? '#ff5a1f' : '#fff4c2';
  const right = flip ? '#fff4c2' : '#ff5a1f';
  lightbar(ctx, 10, 30, w - 20, 5, left, right);
  ctx.fillStyle = '#fff6c4';
  ctx.fillRect(9, 3, 6, 3); ctx.fillRect(w - 15, 3, 6, 3);
  ctx.fillStyle = '#ff3030';
  ctx.fillRect(8, h - 7, 7, 3); ctx.fillRect(w - 15, h - 7, 7, 3);
}

function draw4x4(ctx, w, h, flip) {
  wheels(ctx, w, h, 0, 9, 18, 16, h - 32);
  ctx.fillStyle = '#101014';
  rrect(ctx, 6, 8, w - 12, h - 12, 6); ctx.fill();
  ctx.fillStyle = '#f3f0e6';
  rrect(ctx, 8, 10, w - 16, h - 16, 5); ctx.fill();
  // bullbar
  ctx.fillStyle = '#1a1a1a';
  rrect(ctx, 7, 1, w - 14, 10, 2); ctx.fill();
  ctx.fillStyle = '#9aa3aa';
  ctx.fillRect(12, 3, w - 24, 2.4);
  ctx.fillRect(14, 3, 2, 7); ctx.fillRect(w - 16, 3, 2, 7);
  // blue patrol doors on a white wagon
  ctx.fillStyle = '#1d4fbf';
  ctx.fillRect(8, 40, w - 16, 16);
  ctx.fillStyle = '#f3f0e6';
  ctx.fillRect(8, 45, w - 16, 5);
  ctx.fillStyle = '#9fd4ea';
  rrect(ctx, 11, 24, w - 22, 14, 3); ctx.fill();
  const left = flip ? '#ff2d2d' : '#3d8eff';
  const right = flip ? '#3d8eff' : '#ff2d2d';
  lightbar(ctx, 10, 20, w - 20, 6, left, right);
  // roof spots
  ctx.fillStyle = left;
  ctx.fillRect(14, 18, 4, 3);
  ctx.fillStyle = right;
  ctx.fillRect(w - 18, 18, 4, 3);
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(12, 12, 6, 3); ctx.fillRect(w - 18, 12, 6, 3);
  ctx.fillStyle = '#ff3030';
  ctx.fillRect(10, h - 12, 8, 4); ctx.fillRect(w - 18, h - 12, 8, 4);
}

const COPS = [
  { id: 'hwy', w: 44, h: 84, draw: drawHighway },
  { id: 'int', w: 46, h: 74, draw: drawInterceptor },
  { id: '4x4', w: 52, h: 92, draw: draw4x4 },
];

export function paintCops(scene) {
  for (const cop of COPS) {
    for (const flip of [false, true]) {
      const key = `cop-${cop.id}-${flip ? 'b' : 'a'}`;
      canvasDraw(scene, key, cop.w, cop.h, (ctx) => cop.draw(ctx, cop.w, cop.h, flip));
    }
  }
}

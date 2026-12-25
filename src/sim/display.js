// Dummy display objects so the same entity classes can run without Phaser.

export function dummySprite(tex = '') {
  const spr = {
    x: 0,
    y: 0,
    angle: 0,
    alpha: 1,
    visible: true,
    texture: { key: tex },
    setDepth() { return spr; },
    setTint() { return spr; },
    setTintFill() { return spr; },
    clearTint() { return spr; },
    setAngle(a) { spr.angle = a; return spr; },
    setScale() { return spr; },
    setAlpha(a) { spr.alpha = a; return spr; },
    setPosition(x, y) { spr.x = x; spr.y = y; return spr; },
    setVisible(v) { spr.visible = v; return spr; },
    setTexture(key) { spr.texture.key = key; return spr; },
    setScrollFactor() { return spr; },
    setBlendMode() { return spr; },
    setOrigin() { return spr; },
    setStrokeStyle() { return spr; },
    destroy() { spr.visible = false; },
  };
  return spr;
}

export function dummyGraphics() {
  const g = dummySprite();
  g.clear = () => g;
  g.fillStyle = () => g;
  g.lineStyle = () => g;
  g.fillRect = () => g;
  g.strokeRect = () => g;
  g.fillRoundedRect = () => g;
  g.strokeRoundedRect = () => g;
  g.fillCircle = () => g;
  g.strokeCircle = () => g;
  g.fillTriangle = () => g;
  g.fillEllipse = () => g;
  g.fillPoints = () => g;
  g.beginPath = () => g;
  g.moveTo = () => g;
  g.lineTo = () => g;
  g.strokePath = () => g;
  g.fillPath = () => g;
  g.lineBetween = () => g;
  g.slice = () => g;
  return g;
}

export function dummyText() {
  const t = dummySprite();
  t.setText = () => t;
  t.setColor = () => t;
  return t;
}

export function createHeadlessAdd() {
  return {
    image: (_x, _y, tex) => dummySprite(tex),
    graphics: () => dummyGraphics(),
    rectangle: () => dummySprite(),
    text: () => dummyText(),
    container: () => dummySprite(),
  };
}

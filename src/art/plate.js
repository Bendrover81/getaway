// ---------------------------------------------------------------------------
// plate.js  -  The big "GETAWAY" number plate used on the title and game-over
// screens. (The tiny one on the van's rear is painted in textures.js.)
// ---------------------------------------------------------------------------

/**
 * Create a number plate (a Container) at screen position x, y.
 * @param {Phaser.Scene} scene
 * @param {number} scale  1 = 300x84 px
 */
export function createPlate(scene, x, y, scale = 1) {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-146, -38, 300, 84, 10); // drop shadow
  g.fillStyle(0xf6f1d8, 1).fillRoundedRect(-150, -42, 300, 84, 10);
  g.lineStyle(5, 0x1b2a6b, 1).strokeRoundedRect(-142, -34, 284, 68, 6);
  // two little screw heads
  g.fillStyle(0x8b8f99, 1).fillCircle(-132, 0, 4).fillCircle(132, 0, 4);
  const t = scene.add.text(0, 2, 'GETAWAY', {
    fontFamily: 'Arial Black, Arial, Helvetica, sans-serif', fontSize: '52px', fontStyle: 'bold', color: '#1b2a6b',
  }).setOrigin(0.5);
  return scene.add.container(x, y, [g, t]).setScale(scale);
}

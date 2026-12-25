// Headless scene + game services. Zero DOM, zero Phaser.

import { createHeadlessAdd } from './display.js';

const noop = () => {};

export function installNodeShims() {
  if (typeof globalThis.localStorage === 'undefined') {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(String(k), String(v)); },
      removeItem: (k) => { store.delete(k); },
    };
  }
}

export function createHeadlessScene() {
  const particles = { emit: noop, update: noop };
  return {
    headless: true,
    add: createHeadlessAdd(),
    tweens: {
      add: (cfg) => { cfg?.onComplete?.(); },
      pauseAll: noop,
      resumeAll: noop,
      prevTime: 0,
    },
    particles,
    spark: noop,
    camRig: { kick: noop, turboKick: noop, update: noop, view: { cx: 0, cy: 0, halfW: 800, halfH: 500 } },
    road: {
      jumpClears: [],
      rivers: [],
      inWater: () => false,
      draw: noop,
    },
  };
}

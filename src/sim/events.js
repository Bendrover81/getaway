// Tiny EventEmitter so simulation code can run in Node without Phaser.

export default class EventEmitter {
  constructor() {
    this._map = new Map();
  }

  on(event, fn, context) {
    const list = this._map.get(event) || [];
    list.push({ fn, context, once: false });
    this._map.set(event, list);
    return this;
  }

  once(event, fn, context) {
    const list = this._map.get(event) || [];
    list.push({ fn, context, once: true });
    this._map.set(event, list);
    return this;
  }

  off(event, fn) {
    if (!event) {
      this._map.clear();
      return this;
    }
    const list = this._map.get(event);
    if (!list) return this;
    this._map.set(event, fn ? list.filter((l) => l.fn !== fn) : []);
    return this;
  }

  emit(event, ...args) {
    const list = this._map.get(event);
    if (!list || !list.length) return false;
    const keep = [];
    for (const l of list) {
      l.fn.apply(l.context, args);
      if (!l.once) keep.push(l);
    }
    this._map.set(event, keep);
    return true;
  }

  removeAllListeners() {
    this._map.clear();
    return this;
  }
}

// ---------------------------------------------------------------------------
// Radio.js  -  Local in-car radio. Reads public/radio/playlist.json.
// Empty playlist: stays off, never fetches a song, never throws.
// ---------------------------------------------------------------------------
import { musicGain, isMuted, onVolumeChange } from './volumes.js';

export const EMPTY_TOAST = 'Radio empty — drop songs in public/radio/';

export function parsePlaylist(raw) {
  const tracks = [];
  const list = raw && Array.isArray(raw.tracks) ? raw.tracks : [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const file = String(row.file || '').trim().replace(/^.*[\\/]/, '');
    const title = String(row.title || file.replace(/\.(ogg|mp3)$/i, '') || 'Radio').trim();
    if (!file || !/\.(ogg|mp3)$/i.test(file)) continue;
    tracks.push({ title, file });
  }
  return { tracks };
}

export function cycleIndex(index, length, dir = 1) {
  if (!length) return 0;
  const n = ((index + dir) % length + length) % length;
  return n;
}

function baseUrl() {
  try {
    return (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  } catch (e) {
    return '/';
  }
}

class RadioPlayer {
  constructor() {
    this.tracks = [];
    this.index = 0;
    this.playing = false;
    this.loaded = false;
    this.loadStarted = false;
    this.el = null;
    this.ducked = false;
    this.fetches = [];
    this.lastToast = '';
    this.onToast = null;
    this.bound = false;
  }

  bind() {
    if (this.bound) return;
    this.bound = true;
    onVolumeChange(() => this.applyVolume());
  }

  trackUrl(file) {
    return `${baseUrl()}radio/${file}`;
  }

  hasTracks() {
    return this.tracks.length > 0;
  }

  current() {
    return this.tracks[this.index] || null;
  }

  async load(fetcher) {
    if (this.loadStarted && this.loaded) return this.tracks;
    this.loadStarted = true;
    this.bind();
    const get = fetcher || (typeof fetch === 'function' ? fetch : null);
    if (!get) {
      this.tracks = [];
      this.loaded = true;
      return this.tracks;
    }
    try {
      const res = await get(`${baseUrl()}radio/playlist.json`);
      if (!res || !res.ok) {
        this.tracks = [];
      } else {
        const json = await res.json();
        this.tracks = parsePlaylist(json).tracks;
      }
    } catch (e) {
      this.tracks = [];
    }
    this.index = 0;
    this.loaded = true;
    return this.tracks;
  }

  /** Test helper: skip fetch and install a parsed playlist. */
  setTracks(list) {
    this.tracks = parsePlaylist({ tracks: list }).tracks;
    this.index = 0;
    this.loaded = true;
    this.loadStarted = true;
    this.stop();
    return this.tracks;
  }

  ensureEl() {
    if (this.el) return this.el;
    if (typeof Audio === 'undefined') return null;
    this.el = new Audio();
    this.el.preload = 'auto';
    this.el.loop = false;
    this.el.addEventListener('ended', () => this.next({ auto: true }));
    return this.el;
  }

  applyVolume() {
    if (!this.el) return;
    const duck = this.ducked ? 0.62 : 1;
    this.el.volume = Math.max(0, Math.min(1, musicGain() * duck));
    if (isMuted() || musicGain() <= 0.001) {
      try { this.el.pause(); } catch (e) { /* ignore */ }
    } else if (this.playing && this.el.paused) {
      const p = this.el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  duck(on) {
    this.ducked = !!on;
    this.applyVolume();
  }

  toast(text) {
    this.lastToast = text || '';
    if (typeof this.onToast === 'function') this.onToast(this.lastToast);
  }

  stop() {
    this.playing = false;
    if (!this.el) return;
    try { this.el.pause(); } catch (e) { /* ignore */ }
  }

  playIndex(i) {
    if (!this.tracks.length) return false;
    this.index = cycleIndex(i, this.tracks.length, 0);
    const track = this.current();
    if (!track) return false;
    const url = this.trackUrl(track.file);
    this.fetches.push(url);
    const el = this.ensureEl();
    this.playing = true;
    this.toast(track.title);
    if (!el) return true;
    el.src = url;
    this.applyVolume();
    if (!isMuted() && musicGain() > 0.001) {
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return true;
  }

  /**
   * R / radio button:
   *  - empty playlist: toast, stay off
   *  - stopped: start current track
   *  - playing: skip to the next track (loops)
   */
  toggle() {
    this.bind();
    if (!this.tracks.length) {
      this.stop();
      this.toast(EMPTY_TOAST);
      return { playing: false, empty: true, toast: EMPTY_TOAST, track: null };
    }
    if (!this.playing) {
      this.playIndex(this.index);
      return { playing: true, empty: false, toast: this.current()?.title || '', track: this.current() };
    }
    this.next();
    return { playing: true, empty: false, toast: this.current()?.title || '', track: this.current() };
  }

  next({ auto = false } = {}) {
    if (!this.tracks.length) {
      this.stop();
      if (!auto) this.toast(EMPTY_TOAST);
      return null;
    }
    const next = this.playing || auto ? cycleIndex(this.index, this.tracks.length, 1) : this.index;
    this.playIndex(next);
    return this.current();
  }

  snapshot() {
    return {
      tracks: this.tracks.length,
      index: this.index,
      playing: this.playing,
      title: this.current()?.title || '',
      empty: this.tracks.length === 0,
    };
  }
}

export const radio = new RadioPlayer();

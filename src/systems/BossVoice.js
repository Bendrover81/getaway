// ---------------------------------------------------------------------------
// BossVoice.js  -  Optional recorded one-liners on boss intro.
// Default manifest entries are disabled with empty files, so the game never
// requests a missing clip. Drop .ogg / .mp3 files into public/audio/bosses/
// and enable them in manifest.json to play automatically.
// ---------------------------------------------------------------------------
import { audio } from './Audio.js';
import { sfxGain, isMuted } from './volumes.js';
import { demoOn } from '../demo.js';

export const BOSS_VOICE_IDS = ['kev', 'swoop', 'ronnie', 'duke', 'warlord', 'barry', 'reg', 'roadhog'];

export const DEFAULT_VOICE_FILES = {
  kev: 'big-kev.ogg',
  swoop: 'sergeant-swoop.ogg',
  ronnie: 'ronnie-the-roo.ogg',
  duke: 'duke-dingo-riders.ogg',
  warlord: 'the-warlord.ogg',
  barry: 'barry-and-beryl.ogg',
  reg: 'rage-reg.ogg',
  roadhog: 'road-hog.ogg',
};

/** Built-in slots. enabled:false + empty file = zero audio fetches. */
export function defaultVoiceManifest() {
  const bosses = {};
  for (const id of BOSS_VOICE_IDS) {
    bosses[id] = { enabled: false, file: '' };
  }
  return { bosses };
}

export function parseVoiceManifest(raw) {
  const out = defaultVoiceManifest();
  const src = raw && typeof raw === 'object' ? (raw.bosses || raw) : {};
  for (const id of BOSS_VOICE_IDS) {
    const row = src[id];
    if (!row || typeof row !== 'object') continue;
    const file = String(row.file || '').trim();
    const enabled = row.enabled === true && !!file && /\.(ogg|mp3)$/i.test(file);
    out.bosses[id] = { enabled, file: enabled ? file.replace(/^.*[\\/]/, '') : '' };
  }
  return out;
}

/** Files that would actually be requested. Empty when nothing is enabled. */
export function voiceFilesToLoad(manifest) {
  const parsed = parseVoiceManifest(manifest);
  const files = [];
  for (const id of BOSS_VOICE_IDS) {
    const row = parsed.bosses[id];
    if (row.enabled && row.file) files.push(row.file);
  }
  return files;
}

function baseUrl() {
  try {
    return (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  } catch (e) {
    return '/';
  }
}

class BossVoicePlayer {
  constructor() {
    this.manifest = defaultVoiceManifest();
    this.loaded = false;
    this.loadStarted = false;
    this.clips = {};
    this.current = null;
    this.fetches = [];
  }

  async load() {
    if (this.loadStarted) return this.manifest;
    this.loadStarted = true;
    try {
      if (typeof fetch !== 'function') {
        this.loaded = true;
        return this.manifest;
      }
      const res = await fetch(`${baseUrl()}audio/bosses/manifest.json`);
      if (res && res.ok) {
        const json = await res.json();
        this.manifest = parseVoiceManifest(json);
      }
    } catch (e) {
      this.manifest = defaultVoiceManifest();
    }
    this.loaded = true;
    return this.manifest;
  }

  clipUrl(file) {
    return `${baseUrl()}audio/bosses/${file}`;
  }

  stop() {
    if (!this.current) return;
    try { this.current.pause(); } catch (e) { /* ignore */ }
    this.current = null;
  }

  /**
   * Play the one-liner for this boss if a clip is enabled and present.
   * Never throws. Never fetches when the slot is disabled.
   */
  async play(bossId) {
    try {
      if (demoOn() && bossId !== 'kev') return false;
      if (!this.loaded) await this.load();
      const row = this.manifest.bosses[bossId];
      if (!row || !row.enabled || !row.file) return false;
      if (isMuted() || sfxGain() <= 0.001) return false;
      if (typeof Audio === 'undefined') return false;
      this.stop();
      const url = this.clipUrl(row.file);
      this.fetches.push(url);
      const el = new Audio(url);
      el.preload = 'auto';
      el.volume = Math.max(0, Math.min(1, sfxGain()));
      this.current = el;
      const play = el.play();
      if (play && typeof play.catch === 'function') play.catch(() => {});
      return true;
    } catch (e) {
      return false;
    }
  }

  syncMute() {
    if (!this.current) return;
    this.current.volume = isMuted() ? 0 : Math.max(0, Math.min(1, sfxGain()));
    if (isMuted()) this.stop();
  }
}

export const bossVoice = new BossVoicePlayer();

export function playBossVoice(bossId) {
  return bossVoice.play(bossId);
}

/** Keep the voice in step with the global mute flag. */
export function syncBossVoiceMute() {
  bossVoice.syncMute();
  if (audio?.muted) bossVoice.stop();
}

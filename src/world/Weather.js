// ---------------------------------------------------------------------------
// Weather.js  -  One weather flavour per zone.
//
// Grip may drop (the car slides more). Forward speed, acceleration and drag
// are never changed here. Particles stay faint and few, and they draw around
// the road rather than over the cars, so traffic and hazards stay readable.
//
// Low detail (settings.lowQuality) cuts the particle budget and skips the
// heat-haze bands. Headlights and the night veil live in Lighting.js.
// ---------------------------------------------------------------------------
import { WEATHER } from '../config.js';
import { zoneAt } from './Zones.js';
import { lowQuality } from '../systems/settings.js';
import { audio } from '../systems/Audio.js';
import { clamp, rand, chance } from '../utils/math.js';
import { simRand, simChance, simRandom } from '../sim/rng.js';

export default class Weather {
  constructor(scene) {
    this.scene = scene;
    this.kind = 'dust';
    this.gust = 0;
    this.gustDir = 1;
    this.gustCool = 2.5;
    this.boltCool = 4;
    this.flash = 0;
    this.storm = 0;
    this.devils = [];
    this.acc = 0;
    this.overlay = scene.add.graphics().setScrollFactor(0).setDepth(46);
    this.flashRect = scene.add.rectangle(640, 360, 1400, 800, 0xfff6e0, 0)
      .setScrollFactor(0).setDepth(47).setBlendMode(1);
  }

  update(dt, game) {
    const p = game.player;
    if (!p) return;
    const zone = zoneAt(p.d);
    this.kind = zone.weather;
    const low = lowQuality();
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.flashRect.setAlpha(this.flash * 0.22);

    let slick = 1;
    let wind = 0;

    if (this.kind === 'dust') {
      this.dust(dt, game, low, this.storm > 0.4 ? 16 : 7);
      this.storm = Math.max(0, this.storm - dt);
      if (this.storm <= 0 && simChance(dt * 0.045)) this.storm = simRand(5, 8);
      if (this.storm > 0.4) slick = WEATHER.dustGrip;
      wind += this.devilsUpdate(dt, game, low);
    } else {
      this.devils.length = 0;
    }

    if (this.kind === 'rain') {
      slick = WEATHER.rainGrip;
      this.precip(dt, game, low, 0xd6e6f2, 22, 10);
      this.lightning(dt, low ? 14 : 9);
    } else if (this.kind === 'storm') {
      slick = WEATHER.stormGrip;
      this.precip(dt, game, low, 0xc5d4e4, 30, 14);
      this.lightning(dt, low ? 12 : 6);
    } else if (this.kind === 'snow') {
      slick = 0.9;
      this.snow(dt, game, low);
    } else if (this.kind === 'reddust') {
      this.dust(dt, game, low, 8, 0xe07040);
      this.truckDust(dt, game, low);
    } else if (this.kind === 'wind') {
      this.gustCool -= dt;
      if (this.gust <= 0 && this.gustCool <= 0) {
        this.gust = WEATHER.gustSeconds;
        this.gustDir = simChance(0.5) ? -1 : 1;
        this.gustCool = simRand(6, 11);
        audio.gust();
      }
    } else if (this.kind === 'haze') {
      slick = 1;
    }

    if (this.kind === 'wind' || this.gust > 0) {
      if (this.gust > 0) {
        this.gust -= dt;
        wind = this.gustDir * WEATHER.gustSpeed * clamp(this.gust / 0.25, 0, 1);
        slick = Math.min(slick, WEATHER.gustGrip);
      }
    } else {
      this.gust = 0;
    }

    // Ice patches (Snowy) stack on top of the zone grip. Still no speed loss.
    p.slick = slick;
    p.wind = wind;
    game.wet = (this.kind === 'rain' || this.kind === 'storm') ? 1 : 0;
    this.drawOverlay(game, low);
  }

  budget(high, low) {
    return lowQuality() ? low : high;
  }

  precip(dt, game, low, tint, highRate, lowRate) {
    const p = game.player;
    const rate = low ? lowRate : highRate;
    this.acc += dt * rate;
    let n = 0;
    while (this.acc >= 1 && n < 3) {
      this.acc -= 1;
      n++;
      const ahead = chance(0.65);
      game.particles.emit({
        x: p.x + rand(-520, 520),
        y: p.y + (ahead ? rand(-420, -40) : rand(-40, 220)),
        vx: rand(-40, 40),
        vy: rand(80, 220),
        life: rand(0.28, 0.5),
        s0: 0.32, s1: 0.08,
        a0: 0.62, a1: 0,
        tint,
        depth: 8,
      });
    }
  }

  snow(dt, game, low) {
    const p = game.player;
    this.acc += dt * (low ? 8 : 16);
    let n = 0;
    while (this.acc >= 1 && n < 3) {
      this.acc -= 1;
      n++;
      game.particles.emit({
        x: p.x + rand(-560, 560),
        y: p.y + rand(-480, 80),
        vx: rand(-30, 30),
        vy: rand(40, 110),
        life: rand(0.8, 1.4),
        s0: rand(0.12, 0.28), s1: 0.05,
        a0: 0.7, a1: 0,
        tint: 0xf7fbff,
        depth: 8,
      });
    }
  }

  dust(dt, game, low, rate, tint) {
    const p = game.player;
    const col = tint || zoneAt(p.d).dust || 0xe0743f;
    this.acc += dt * (low ? rate * 0.45 : rate);
    let n = 0;
    while (this.acc >= 1 && n < 3) {
      this.acc -= 1;
      n++;
      const side = chance(0.5) ? -1 : 1;
      game.particles.emit({
        x: p.x + side * rand(180, 640),
        y: p.y + rand(-360, 180),
        vx: -side * rand(20, 80),
        vy: rand(-20, 40),
        life: rand(0.5, 0.9),
        s0: rand(0.4, 0.8), s1: rand(1.2, 2),
        a0: 0.28, a1: 0,
        tint: col,
        depth: 6,
      });
    }
  }

  truckDust(dt, game, low) {
    if (low || !game.entities) return;
    const p = game.player;
    let spawned = 0;
    for (const e of game.entities.all) {
      if (spawned >= 2) break;
      if (!e.alive || (e.defKey !== 'rtcab' && e.defKey !== 'rttrailer')) continue;
      if (Math.abs(e.d - p.d) > 900) continue;
      if (Math.random() > dt * 8) continue;
      spawned++;
      game.particles.emit({
        x: e.x + rand(-18, 18),
        y: e.y + 40,
        vx: rand(-30, 30),
        vy: rand(10, 40),
        life: 0.7,
        s0: 0.5, s1: 1.8,
        a0: 0.35, a1: 0,
        tint: 0xc44828,
        depth: 6,
      });
    }
  }

  devilsUpdate(dt, game, low) {
    const p = game.player;
    let push = 0;
    // Dust-devil physics always run. Low detail only skips the particle drawing.
    if (this.devils.length < 1 && simChance(dt * 0.15)) {
      const side = simChance(0.5) ? -1 : 1;
      this.devils.push({
        x: p.x + side * simRand(280, 700),
        d: p.d + simRand(200, 900),
        vx: -side * simRand(40, 90),
        life: simRand(3.5, 6),
        spin: simRandom() * 6,
      });
    }
    for (let i = this.devils.length - 1; i >= 0; i--) {
      const dv = this.devils[i];
      dv.life -= dt;
      dv.d += simRand(20, 80) * dt;
      dv.x += dv.vx * dt;
      dv.spin += dt * 5;
      if (dv.life <= 0) {
        this.devils.splice(i, 1);
        continue;
      }
      const near = Math.abs(dv.d - p.d) < 70 && Math.abs(dv.x - p.x) < 54;
      if (near) push += Math.sign(dv.vx || 1) * 70;
      if (low) continue;
      for (let k = 0; k < 2; k++) {
        const a = dv.spin + k * 2.1;
        game.particles.emit({
          x: dv.x + Math.cos(a) * (18 + k * 10),
          y: -dv.d + Math.sin(a) * 10,
          vx: Math.cos(a) * 30,
          vy: Math.sin(a) * 20,
          life: 0.45,
          s0: 0.35, s1: 1.1,
          a0: 0.3, a1: 0,
          tint: 0xd07040,
          depth: 7,
        });
      }
    }
    return push;
  }

  lightning(dt, gap) {
    this.boltCool -= dt;
    if (this.boltCool > 0) return;
    this.boltCool = rand(gap, gap * 1.7);
    this.flash = 1;
    audio.thunder();
  }

  drawOverlay(game, low) {
    const g = this.overlay;
    g.clear();
    if (this.kind === 'haze' && !low) {
      const t = (game.time?.now || 0) / 1000;
      g.fillStyle(0xfff2d8, 0.09);
      for (let i = 0; i < 5; i++) {
        const y = 80 + i * 120 + Math.sin(t * 1.4 + i) * 10;
        g.fillRect(0, y, 1280, 8);
      }
    }
    if (this.kind === 'mist') {
      g.fillStyle(0xd5e6ee, low ? 0.1 : 0.16);
      g.fillRect(0, 0, 150, 720);
      g.fillRect(1130, 0, 150, 720);
    }
    if (this.kind === 'dust' && this.storm > 0.4) {
      g.fillStyle(0xc46830, low ? 0.04 : 0.07);
      g.fillRect(0, 0, 1280, 720);
    }
    if (this.gust > 0 && this.kind === 'wind') {
      g.fillStyle(0xffffff, 0.05);
      const y0 = this.gustDir > 0 ? 80 : 480;
      for (let i = 0; i < 3; i++) g.fillRect(0, y0 + i * 28, 180, 2);
    }
  }
}

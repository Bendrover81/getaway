// ---------------------------------------------------------------------------
// vehicles.js  -  Playable getaway rides and the cop cars that chase them.
// Stats are multipliers on the numbers in config.js, so the arcade feel stays
// one place and each ride only nudges it.
// ---------------------------------------------------------------------------

const BASE = {
  maxSpeed: 1,
  accel: 1,
  hp: 1,
  grip: 1,
  offroadSpeed: 1,
  offroadGrip: 1,
  driftGrip: 1,
  driftTurn: 1,
  driftHeading: 1,
  driftKick: 1,
  driftBoost: 1,
  driftScrub: 1,
};

export const VEHICLES = [
  {
    id: 'van',
    name: 'Getaway Van',
    short: 'Van',
    tag: 'Balanced all-rounder',
    detail: 'Deep carbureted V8 · throaty low-end throb',
    tex: 'veh-van',
    engine: 'v8',
    stats: { ...BASE },
  },
  {
    id: 'interceptor',
    name: 'Outback Interceptor',
    short: 'Interceptor',
    tag: 'Higher top speed, punchy launch',
    detail: 'Supercharged big-block · blower whine as the revs climb',
    tex: 'veh-interceptor',
    engine: 'blower',
    stats: {
      ...BASE,
      maxSpeed: 1.06,
      accel: 1.2,
      grip: 1.04,
      driftGrip: 1.06,
    },
  },
  {
    id: 'ute',
    name: 'Drift Ute',
    short: 'Drift Ute',
    tag: 'Snappier drifts, wider angle, bigger boost',
    detail: 'Twin-turbo V8 · high-rev growl and turbo flutter',
    tex: 'veh-ute',
    engine: 'turbo',
    stats: {
      ...BASE,
      maxSpeed: 1.01,
      accel: 1.06,
      grip: 0.96,
      driftGrip: 0.78,
      driftTurn: 1.28,
      driftHeading: 1.08,
      driftKick: 1.4,
      driftBoost: 1.48,
      driftScrub: 0.82,
    },
  },
  {
    id: 'baja',
    name: 'Baja Rig',
    short: 'Baja Rig',
    tag: 'Tougher hull, faster and grippier off-road',
    detail: 'Turbo-diesel · heavy low-bass rumble',
    tex: 'veh-baja',
    engine: 'diesel',
    stats: {
      ...BASE,
      maxSpeed: 0.985,
      accel: 0.92,
      hp: 1.28,
      grip: 1.05,
      offroadSpeed: 1.26,
      offroadGrip: 1.55,
      driftGrip: 1.08,
    },
  },
];

export function vehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}

// Cop pursuit flavours. Top speed stays under every playable ride.
//   highway      balanced cruiser, long wail
//   interceptor  faster off the mark, sits closer and rams more
//   outback      more hits to drop, much happier on the dirt, hi-lo horn
export const COP_VARIANTS = {
  highway: {
    id: 'highway',
    name: 'Highway Patrol',
    texA: 'cop-hwy-a',
    texB: 'cop-hwy-b',
    siren: 'wail',
    hp: 3,
    speed: 1,
    accel: 1,
    dirt: 0,
    flank: 1,
    scale: 1,
    hitW: 40,
    hitH: 78,
    glowR: 0xff2020,
    glowB: 0x2a6bff,
  },
  interceptor: {
    id: 'interceptor',
    name: 'Interceptor',
    texA: 'cop-int-a',
    texB: 'cop-int-b',
    siren: 'yelp',
    hp: 3,
    speed: 1.025,
    accel: 1.4,
    dirt: 0.18,
    flank: 1.55,
    scale: 0.96,
    hitW: 40,
    hitH: 72,
    glowR: 0xff3b1f,
    glowB: 0xffe14a,
  },
  outback: {
    id: 'outback',
    name: 'Outback 4x4',
    texA: 'cop-4x4-a',
    texB: 'cop-4x4-b',
    siren: 'hilo',
    hp: 5,
    speed: 0.97,
    accel: 0.88,
    dirt: 0.84,
    flank: 0.88,
    scale: 1.08,
    hitW: 48,
    hitH: 86,
    glowR: 0xff2020,
    glowB: 0x3d8eff,
  },
};

export const COP_ORDER = ['highway', 'interceptor', 'outback'];

export function copVariant(id) {
  return COP_VARIANTS[id] || COP_VARIANTS.highway;
}

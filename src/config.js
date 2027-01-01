// ---------------------------------------------------------------------------
// config.js  -  All the "feel" numbers for the game live here.
//
// Tweak a value, save, and the browser reloads. Units: pixels (px),
// px per second (px/s), px/s^2, radians (rad) unless a name says "Deg".
//
// WORLD LAYOUT (important to understand!)
//   * The world is a long road running "up". We call how far you have driven
//     the DISTANCE `d` (px). World x = sideways, world y = -d.
//   * The road centre line bends left/right as a function of d (see CURVES).
//   * Across the road, from the centre outwards:
//        asphalt (6 lanes)  ->  red outback dirt, drivable all the way to the screen edges
//        (no wall: far out there is only a SOFT limit, see OUTBACK)
// ---------------------------------------------------------------------------

// Widescreen 16:9 base resolution. Phaser scales it to fit the browser window.
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

// Replay / anti-cheat. Bump when simulation rules change.
export const GAME_VERSION = '1.11.0';

// Hard ceiling for the player van, including turbo, drift boost, and jump kick.
// Shown on the in-game speedometer. Change this one number to retune the cap.
export const HARD_TOP_SPEED_KMH = 666;

export const WEEKLY = {
  salt: 'GETAWAY-WEEK',
};

// Competitive pause. Practice shows the same clock and does not auto-resume.
export const PAUSE = {
  maxPerPauseSec: 15,
  budgetSec: 45,
  graceSec: 3,
};

// ---------------------------------------------------------------------------
// ROAD SHAPE
// ---------------------------------------------------------------------------
export const ROAD = {
  laneCount: 6,        // lanes of asphalt (5-6 gives room to drift)
  laneWidth: 66,       // px per lane (a car is 44 px wide)
  offroadWidth: 165,   // dirt shoulder per side (~2.5 lanes)
  stripLen: 16,        // road is drawn as strips this tall (smaller = smoother curves)
  playerScreenY: 0.62, // car is locked at screen centre horizontally; this is how far DOWN (0 top .. 1 bottom).
                       // Slightly below middle so you see more of the road AHEAD.
};
// Derived half-widths measured from the road centre line.
export const ROAD_HALF = (ROAD.laneCount * ROAD.laneWidth) / 2; // edge of asphalt
export const OFFROAD_HALF = ROAD_HALF + ROAD.offroadWidth;      // end of the "near" shoulder (spawn/gap tuning only; the dirt goes on forever)

// A second road: packed dirt that weaves across the bitumen in long X shapes.
// Same run for every car. Staying on it is full speed and looser than asphalt.
export const DIRT_ROAD = {
  lanes: 4,
  laneWidth: 66,
  waveLength: 14000,     // one full left-right weave
  amplitude: 640,        // px from the bitumen centre at the widest
  phase: Math.PI / 2,    // starts alongside, then crosses
  rampLead: 880,         // ramp this far before the roads cross
  landDist: 1580,        // aim the jump this far past the ramp, back on your road
  warnLead: 720,
};
export const DIRT_HALF = (DIRT_ROAD.lanes * DIRT_ROAD.laneWidth) / 2;

// Keep the run-up and landing of every jump clear of posts and trees.
export const JUMP = {
  clearBefore: 640,
  clearAfter: 420,
  warnLead: 520,
};

/** Sideways offset (from road centre) of the middle of lane i (0 = leftmost). */
export function laneCenter(i) {
  return (i - (ROAD.laneCount - 1) / 2) * ROAD.laneWidth;
}

// ---------------------------------------------------------------------------
// CURVES: broad, sweeping bends (good for long drifts).
// The road centre x is a sum of a few slow sine waves of distance.
// ---------------------------------------------------------------------------
export const CURVES = {
  // wavelength (px of distance for one full swing), relative strength, phase.
  waves: [
    { length: 7600, amp: 1.0, phase: 0.0 },
    { length: 12400, amp: 0.65, phase: 2.1 },
    { length: 4300, amp: 0.2, phase: 4.0 },
  ],
  amplitudeStart: 330,  // px of sideways swing early in the game
  amplitudeEnd: 520,    // ...and at full difficulty (sharper sweeps)
  introStart: 1800,     // road is dead straight until here, then eases into curves
  introEnd: 5200,
};

// Shortcut jumps sit on the bitumen at the start of a real bend, not at random.
export const CURVE_JUMP = {
  firstD: 2600,
  scanStep: 40,
  enter: 0.022,          // |curvature| that counts as a bend starting
  minGap: 3400,          // px between curve-start jumps
  lookAhead: 1800,       // search this far for the apex
  crossClear: 1500,      // skip a curve jump this close to a crossroads
};

// Difficulty is 0 (opening) -> 1 (the hard plateau). It is looked up from how
// long a run has been going at LAP.typicalSpeed, not from a short ramp.
// Lap 1 climbs gently: kind for the first few minutes, uncomfortable around
// 10-20 minutes (where most runs end), still short of the plateau at the end
// of the lap. Later laps sit higher, and the plateau is reached around the
// end of lap 2. The plateau stays under the van's top speed, so a clean driver
// can keep going; mistakes at that pace are what end a long run.
export const DIFFICULTY = {
  keys: [
    { min: 0, d: 0.06 },
    { min: 4, d: 0.16 },
    { min: 9, d: 0.34 },
    { min: 14, d: 0.52 },
    { min: 20, d: 0.66 },
    { min: 32, d: 0.78 },
    { min: 48, d: 0.86 },  // end of lap 1 (8 zones * 6 min)
    { min: 70, d: 0.94 },
    { min: 100, d: 1 },    // into lap 3; stays here afterwards
  ],
};

// ---------------------------------------------------------------------------
// PLAYER CAR
// Model: the car has a HEADING (where the nose points) and a VELOCITY (where it
// actually travels). "Grip" pulls the velocity toward the heading. Low grip
// (handbrake, dirt) = the two differ = a DRIFT.
// ---------------------------------------------------------------------------
export const CAR = {
  width: 46, length: 96,       // Getaway Vehicle (panel van) size in world px
  textureScale: 0.5,           // its texture is drawn at 2x for crispness
  hitW: 36, hitL: 74,          // collision box (a bit smaller than the sprite)
  maxHp: 100,

  maxSpeed: 1300,              // top speed on asphalt (px/s)  (~325 km/h at 0.25 km/h per px/s)
  accel: 280,                  // launch accel at standstill (px/s^2), tapers toward top speed (see accelCurve)
  accelCurve: 2.0,             // a = accel * (1 - (v/cap)^accelCurve): hard punch early, gentle near top
  recoveryMult: 1.35,          // extra accel while well below the cruise/top speed after a slowdown (punchy recovery)
  brake: 700,                  // brake (px/s^2)
  brakeRecoverTime: 1.0,       // after you release the brake, speed comes back hard
  brakeRecoverMult: 2.7,
  drag: 90,                    // coasting back to cruise speed (px/s^2)
  cruiseSpeed: 1000,           // speed with no input (runner keeps rolling)  (~250 km/h) - fast from the first seconds

  turnRate: 2.6,               // rad/s the nose swings at full steering
  turnSpeedRef: 220,           // below this speed steering gets weaker
  minSteerFactor: 0.35,
  highSpeedTurnScale: 0.62,    // steering is calmer at top speed
  maxHeading: 0.6,             // max nose angle away from the road direction (rad)
  alignRate: 5,                // how fast the nose re-centres on the road when you let go
  grip: 9,                     // normal grip (higher = grippier)
  sideScrub: 0.08,             // speed lost per unit of sideways slide killed by grip

  invulnTime: 0.4,             // seconds of no extra damage after a hit
};

export const TURBO = {
  speedBonus: 220,   // extra top speed while turbo is on (~380 km/h total)
  kickZoom: 0.12,    // punchy FOV kick on turbo start (zoom-out that eases back)
  kickDecay: 2.2,
  accelMult: 3.2,    // much stronger acceleration
  drain: 0.5,        // meter per second while held (full meter = 2 s)
  passive: 0.012,    // tiny passive refill per second
  minToStart: 0.2,   // need this much to start a burst
  zoomOut: 0.1,      // extra camera zoom-out (FOV effect)
  // Ways to FILL the meter (turbo is the catch-up tool, so you earn it by driving well):
  fromDriftPerSec: 0.07,  // per second of sliding, multiplied by the drift multiplier
  fromDriftBoost: 0.12,   // lump sum when a drift ends with a boost
  fromAirPerSec: 0.25,    // per second of airtime
  fromNearMiss: 0.06,     // per close call
};

// ---------------------------------------------------------------------------
// DRIFTING (Space / on-screen DRIFT button)  <- the star of the game
// ---------------------------------------------------------------------------
export const DRIFT = {
  minSpeed: 220,        // need this speed to start/keep a drift
  grip: 0.95,           // loose enough for a long stylish slide; extreme angles firm up in the car
  turnMult: 1.35,       // legacy steering multiplier (the slide itself is eased, not snapped)
  maxHeading: 1.18,     // wide angle you can hold without it becoming a spin
  kick: 0.12,           // no longer an instant yaw snap; the tail eases out
  holdSlip: 0.58,       // rad the nose hangs out once the slide is flowing
  sideEase: 5.6,        // how fast a left-right link ("snaky") swings across
  slipEase: 4.4,        // how fast the tail steps out or tucks in
  carve: 0.58,          // how hard the slide itself turns
  roadPull: 0.45,       // gentle help staying with the road, never a snap
  noseEase: 9,          // how fast the sprite follows the slide
  alignRate: 0.28,      // nose stays hung out when you hold the slide
  handbrakeDrag: 0,     // a drift does not bleed speed
  minSlip: 0.12,        // slip angle (rad) needed to count as a "real" drift for score
  pointsPerSec: 260,    // base points per second of sliding (x multiplier)
  multEvery: 0.85,      // seconds of sliding per +1 multiplier
  maxMult: 6,
  minBoostTime: 0.7,    // slide at least this long for a boost on exit
  boostPerSec: 140,     // juicy boost per second of slide
  boostMax: 340,        // cap on the boost (extra top speed)
  boostDuration: 1.7,   // seconds the boost lasts
  boostImpulse: 0.78,   // fraction of the boost applied instantly as a kick
  skidSpacing: 6,       // px of travel between skid mark stamps (denser = thicker trail)
};

// ---------------------------------------------------------------------------
// PURSUIT PRESSURE: keeping your speed up is survival.
// The "gap" (0..100) is how far ahead of the chasers you are.
//   speed below the PACE  -> gap shrinks      speed above the pace -> gap grows
//   hitting things / driving slowly off-road eats the gap.
//   gap = 0  ->  boxed in = BUSTED (game over). Real cops will use this later.
// The pace rises with distance, so you must go faster and faster.
// ---------------------------------------------------------------------------
export const PURSUIT = {
  maxGap: 100,
  startGap: 100,
  paceStart: 760,        // px/s needed to hold the gap at the start (~190 km/h)
  paceEnd: 1120,         // px/s needed at full difficulty (~280 km/h) = ~86% of asphalt top speed: at top speed you're never caught
  shrinkRate: 0.045,     // gap lost per second, per px/s you are BELOW the pace
  growRate: 0.03,        // gap gained per second, per px/s you are ABOVE the pace
  hitPenaltyBase: 3,     // gap lost on every hit...
  hitPenaltyPerDamage: 0.7, // ...plus this per point of damage
  warnBelow: 35,         // HUD starts flashing "FALLING BEHIND" under this
};

// ---------------------------------------------------------------------------
// OFF-ROAD scrub (not the dirt road): drivable but slower, looser, bumpy, dusty.
// The packed dirt road uses DIRT_ROAD and does not take this speed penalty.
// ---------------------------------------------------------------------------
export const OFFROAD = {
  maxSpeedMult: 0.68,   // top speed multiplier
  accelMult: 0.7,
  extraDrag: 160,       // extra px/s^2 slowing you toward the lower top speed
  gripMult: 0.45,       // normal grip multiplier (slidey)
  driftGripMult: 0.55,  // drift grip multiplier (even longer slides)
  wobble: 0.05,         // rad of random body wobble
  camJitter: 2.2,       // px of camera jitter
  blendRate: 7,         // how fast the surface "feel" blends in/out (per sec)
  dustRate: 55,         // dust puffs per second at full speed
};

// A rough patch (rubble) on the off-road slows you more and shakes harder.
export const ROUGH = { speedMult: 0.6, extraJitter: 2.5 };

// ---------------------------------------------------------------------------
// OUTBACK SOFT LIMIT: there is no wall. The whole screen is drivable red dirt.
// The further you go from the asphalt, the rougher and slower the dirt gets and
// the faster the chase gap drains. At the extreme a gentle push steers you back.
// Distances are measured from the edge of the asphalt, outward, in px.
// ---------------------------------------------------------------------------
export const OUTBACK = {
  roughStart: 165,        // up to here the dirt is the normal shoulder
  roughFull: 1500,        // full roughness reached here
  maxRough: 1.0,          // 0..1 roughness at roughFull (slows + shakes)
  farSpeedMult: 0.42,     // top-speed multiplier at full roughness
  farDrag: 320,           // extra px/s^2 of drag at full roughness

  pushStart: 1200,        // gentle steer-back push begins here
  pushFull: 2300,         // ...and reaches full strength here
  pushAccel: 520,         // px/s^2 of sideways acceleration back toward the road (at full)
  hardLimit: 2900,        // last resort: never let the car pass this (invisible)

  gapDrainStart: 400,     // chase gap starts draining beyond here
  gapDrainFull: 1800,
  gapDrainRate: 9,        // gap lost per second at full drain

  worldHalfWidth: 6000,   // how far the drawn dirt/speckle field extends sideways (px)
};

// ---------------------------------------------------------------------------
// JUMP RAMPS & AIR TIME
// ---------------------------------------------------------------------------
export const RAMP = {
  width: 76, length: 110,        // hit box
  minLaunchSpeed: 320,           // slower than this = just a little hop (still no damage and no speed loss)
  launchSpeedBoost: 1.05,        // any contact launches: full speed kept, plus a small kick. Angle does not matter.
  bigAirMult: 1.8,               // croc-river bank ramps: airtime multiplier (dirt caps your speed, so they launch you further)
};
export const AIR = {
  baseTime: 0.3,                 // seconds of air at minLaunchSpeed
  perSpeed: 0.0016,              // extra seconds per px/s over minLaunchSpeed
  maxTime: 2.3,
  peakHeightBase: 40,            // visual height (px) of the jump arc
  peakHeightPerSec: 55,
  scalePerPx: 0.006,             // car scale-up per px of height
  shadowOffsetX: 0.5, shadowOffsetY: 1.0,  // shadow offset per px of height
  steerFactor: 0.15,             // steering left while airborne
  grip: 0.25,
  trackEase: 11,                 // airborne: stay over the takeoff road as it curves
  maxTakeoffLat: 0.08,           // clamp sideways drift surge on jump takeoff (fraction of speed)
  headingClamp: 0.14,            // max heading offset from the road at takeoff
  pointsPerSec: 420,             // "AIR 1.2s +500"
  overRoadblockBonus: 300,
  landDamageOnObstacle: 28,      // landing ON something hurts
  landSpeedLossOnObstacle: 0.5,
  bumpShake: 7,                  // camera shake on landing (scaled by air time)
  hopTime: 0.22,                 // tiny hop when you hit a ramp too slowly
};

// ---------------------------------------------------------------------------
// OBSTACLES  (data-driven: add a new entry and the Spawner can use it)
//   kind: 'static'  stays put and blocks you (you bounce off)
//         'knock'   gets knocked away (cones, barrels, bushes)
//         'traffic' drives forward along the road
//   damage is scaled by closing speed. speedLoss = fraction of your speed lost.
// ---------------------------------------------------------------------------
export const OBSTACLES = {
  cone:    { tex: 'cone',    kind: 'knock',   hitW: 16, hitH: 16, damage: 2,  speedLoss: 0.04, depth: 10 },
  barrel:  { tex: 'barrel',  kind: 'knock',   hitW: 26, hitH: 26, damage: 9,  speedLoss: 0.16, depth: 10 },
  bush:    { tex: 'bush',    kind: 'zone',    zone: 'spinifex', hitW: 34, hitH: 34, damage: 0, speedLoss: 0, depth: 5 },   // spinifex clump: slowdown patch
  gum:     { tex: 'gum0',    kind: 'static',  hitW: 30, hitH: 30, damage: 18, speedLoss: 0.5,  depth: 12 },
  mound:   { tex: 'mound',   kind: 'static',  hitW: 44, hitH: 36, damage: 16, speedLoss: 0.5,  depth: 12 },
  cathedral:{ tex: 'cathedral', kind: 'static', hitW: 40, hitH: 40, damage: 16, speedLoss: 0.5, depth: 12 },
  pandanus:{ tex: 'pandanus', kind: 'knock',  hitW: 30, hitH: 30, damage: 6,  speedLoss: 0.2,  depth: 12 },
  windmill:{ tex: 'windmill', kind: 'static', hitW: 96, hitH: 50, damage: 22, speedLoss: 0.6,  depth: 12 },
  billabong:{ tex: 'billabong', kind: 'zone', zone: 'billabong', hitW: 110, hitH: 66, damage: 0, speedLoss: 0, depth: 2 },
  rtcab:   { tex: 'rt-cab',     kind: 'heavy', hitW: 46, hitH: 96,  damage: 18, speedLoss: 0.22, depth: 11 },
  rttrailer:{ tex: 'rt-trailer', kind: 'heavy', hitW: 48, hitH: 122, damage: 18, speedLoss: 0.22, depth: 11, wobble: 9, wobbleFreq: 0.55 },
  roo:     { tex: 'kangaroo', kind: 'knock', hitW: 44, hitH: 22, damage: 6, speedLoss: 0.08, depth: 14 },
  roosign: { tex: 'roo-sign', kind: 'static', hitW: 12, hitH: 12, damage: 3, speedLoss: 0.05, depth: 12 },
  jumpsign: { tex: 'bend-sign', kind: 'static', hitW: 14, hitH: 14, damage: 0, speedLoss: 0, depth: 9 },
  bendsign: { tex: 'bend-sign', kind: 'static', hitW: 14, hitH: 14, damage: 0, speedLoss: 0, depth: 9 },
  ice:     { tex: 'ice', kind: 'zone', zone: 'ice', hitW: 96, hitH: 58, damage: 0, speedLoss: 0, depth: 2 },
  cattle:  { tex: 'cattle', kind: 'knock', hitW: 28, hitH: 16, damage: 0, speedLoss: 0, depth: 8 },
  railing: { tex: 'railing', kind: 'static', hitW: 14, hitH: 40, damage: 16, speedLoss: 0.45, depth: 12 },
  civ:     { tex: 'civ-car', kind: 'traffic', hitW: 36, hitH: 70, damage: 10, speedLoss: 0.18,  depth: 10, speedMin: 150, speedMax: 250 },
  tradie:  { tex: 'civ-tradie', kind: 'traffic', hitW: 38, hitH: 76, damage: 10, speedLoss: 0.18, depth: 10, speedMin: 145, speedMax: 240 },
  pplate:  { tex: 'civ-pplate', kind: 'traffic', hitW: 34, hitH: 64, damage: 10, speedLoss: 0.18, depth: 10, speedMin: 170, speedMax: 280 },
  boattow: { tex: 'civ-boattow', kind: 'traffic', hitW: 38, hitH: 128, damage: 10, speedLoss: 0.18, depth: 10, speedMin: 130, speedMax: 210 },
  landmark:{ tex: 'lm-monolith', kind: 'decor', hitW: 8, hitH: 8, damage: 0, speedLoss: 0, depth: 3 },
  broken:  { tex: 'civ-car', kind: 'static',  hitW: 36, hitH: 70, damage: 12, speedLoss: 0.2, depth: 10 },
  rock:    { tex: 'rock',    kind: 'static',  hitW: 34, hitH: 28, damage: 14, speedLoss: 0.45, depth: 10 },
  barrier: { tex: 'barrier', kind: 'static',  hitW: 70, hitH: 20, damage: 18, speedLoss: 0.4,  depth: 10 },
  police:  { tex: 'police_a', kind: 'static', hitW: 78, hitH: 40, damage: 28, speedLoss: 0.6,  depth: 10, lights: true },
};
export const HIT_REF_SPEED = 450; // closing speed that gives "normal" damage

// ---------------------------------------------------------------------------
// SPAWNING / DIFFICULTY
// ---------------------------------------------------------------------------
export const SPAWN = {
  ahead: 3200,               // spawn things this far ahead of the car (further at higher speeds)
  cullBehind: 1000,          // (cops chasing from behind still need to see ramps / obstacles)
  firstD: 1500,              // nothing before this distance
  spacingStart: 820,         // px between obstacle patterns (easy)
  spacingEnd: 480,           // ...and at full difficulty (still airy — traffic must not become a wall)
  trafficMax: 2,             // cars in one traffic pattern (most patterns are a single car)
  trafficExtraGap: 1000,     // extra open road after traffic so top speed has lanes to weave through
  // Police roadblocks. Spaced well apart so a wall is a set piece, not a constant brake on the run.
  firstRoadblockD: 9800,
  roadblockIntervalStart: 18500,
  roadblockIntervalEnd: 11500,
  roadblockWarnDistance: 2900, // show the warning when it's this far ahead
  // Extra open road after a cone line or barrel cluster (on top of the normal pattern gap).
  barricadeExtraGap: 1400,
  gapStart: 5.4,             // gap width in car-widths (easy)
  gapEnd: 3.0,               // ...tighter at full difficulty
  roadblockRampChance: 0.6,  // chance a roadblock has a ramp in front
  roadblockRampLead: 300,    // ramp this far before the roadblock
};

// Lane warnings for anything still off the top of the screen.
// `range` is how far (world px) past the viewport a marker can sit.
// `nearRoad` is how far past the asphalt edge a solid obstacle still earns a marker
// (far outback scrub must not paint the whole top edge red).
export const TRAFFIC_WARN = {
  range: 2700,
  nearRoad: 200,
};

// ---------------------------------------------------------------------------
// CAMERA: follows the car sideways (lerp), zooms out with speed.
// ---------------------------------------------------------------------------
export const CAMERA = {
  // The camera is LOCKED to the car (car stays put on screen; the world moves).
  // Zoom out as you speed up so there is still enough road visible AHEAD.
  zoomSlow: 1.0,
  zoomFast: 0.72,         // zoom at top speed (a little wider so the next lane shows up sooner; van stays readable)
  zoomSpeedRef: 1300,
  zoomRate: 2.4,          // how fast zoom eases
  shakeDecay: 7,
  speedShakeStart: 0.7,   // speed fraction where the high-speed rumble starts
  speedShakeAmp: 3.2,
  speedLookAhead: 0.05,   // at top speed the van sits this much lower (0..1) so more road is visible AHEAD
  chaseViewScreenY: 0.53,  // car's screen height (0..1) while cops are close behind (overrides the look-ahead)
  chaseViewRate: 1.6,     // how fast the cop-close ease-up moves the van up the screen
};

export const FX = {
  speedLineStart: 0.35,   // speed fraction where speed lines begin
  speedLineCount: 46,     // max speed lines on screen
  speedLineAlpha: 0.55,
  edgeStreakCount: 18,    // motion streaks hugging the left/right screen edges
  vignetteMax: 0.45,      // edge darkening at top speed (radial / vignette feel)
  dashCell: 6,            // lane dashes: strips per dash pattern (was 8) -> shorter, denser
  dashOn: 3,              // strips of dash per cell

  // roadside detail close to the road so things whip past
  guidePostSpacing: 50,   // px between guide posts / reflector markers along both road edges
  guidePostOffset: 14,    // px outside the asphalt edge
  nearScrubSpacing: 70,   // px between spinifex clumps / small scrub close to the road
  heatShimmer: true,
};

export const HUD = {
  speedToKmh: 0.25,     // km/h per px/s
  dialMaxSpeed: 2664,   // 666 km/h hard cap sits at the end of the dial
  pixelsPerMeter: 14.4, // = 3.6 / speedToKmh, so distance and speed readouts agree
};

/** Player speed in px/s that matches HARD_TOP_SPEED_KMH on the speedometer. */
export function hardTopSpeed() {
  return HARD_TOP_SPEED_KMH / HUD.speedToKmh;
}

export const SCORE = {
  storageKey: 'getaway.best',   // legacy single best; still written so older reads keep working
  boardKey: 'getaway.records',  // top-score board (score, distance, vehicle, date)
  boardSize: 10,
  lapStep: 0.5,                 // lap 1 is x1, each later lap adds this (x1.5, x2, ...)
};

// ---------------------------------------------------------------------------
// COLOURS for placeholder graphics (0xRRGGBB)
// ---------------------------------------------------------------------------
export const COLORS = {
  // (ground = the red dirt itself; two shades for a mottled look)
  ground: 0xb2572f, groundAlt: 0xa64e29,
  // Red/orange pindan dirt on the shoulders.
  dirtA: 0xcf6332, dirtB: 0xc1592c,

  // ---- BITUMEN: a light, desaturated lilac-grey that still reads as bitumen ----
  // (the two shades alternate in blocks so speed is visible)
  asphaltA: 0x837893, asphaltB: 0x7b7089,
  speckleDark: 0x5f5470, speckleLight: 0xa296ad,   // subtle aggregate noise
  tireWear: 0x6a6078,                                 // darker tyre-wear bands in each lane
  edgeLine: 0xcdbf74,      // faded yellow edge lines
  laneDash: 0xf1ede6,      // off-white dashes
  centerLine: 0xe2d9c9,    // off-white double centre line (Australian style)

  // Barbed-wire fence + scrub on the hard boundary.

  carGlass: 0x9fd3e8, carGlassDark: 0x5b8ea6,
  tire: 0x151515, headlight: 0xfff3b0, taillight: 0xff3b3b,

  dust: 0xe0743f,          // red pindan dust kicked up by tyres / landings
  warmLight: 0xffb46a,     // warm sunlight tint over the world (very subtle)
};

export const LIGHT = {
  warmAlpha: 0.10,   // strength of the warm sunlight tint (0 = off)
};

// ---------------------------------------------------------------------------
// KANGAROOS  (bound in from the shoulder and hop across the road)
// ---------------------------------------------------------------------------
export const ROO = {
  firstD: 7800,           // no roos before this distance (an opening with room to run)
  intervalStart: 16500,   // px between kangaroo crossings, at the start...
  intervalEnd: 11000,     // ...and at full difficulty (still occasional, not a swarm)
  mobChance: 0.2,         // mostly a single roo; sometimes a small mob (2-3)
  // After a kangaroo warning SIGN on the shoulder, the next crossing comes a bit sooner:
  signDistance: 1500,     // how far before the crossing the sign is placed
  boostedIntervals: 1,    // the next N crossings after a sign come closer together
  boostedFactor: 0.7,     // ...by this factor

  startOffset: 150,       // where a roo starts, past the asphalt edge (on the dirt)
  endOffset: 190,         // where it stops, past the far asphalt edge

  hopDuration: 0.36,      // seconds per hop
  hopDistance: 62,        // px covered sideways by one hop
  hopForward: 22,         // px forward per hop
  hopHeight: 12,          // visual hop height (px), scaled with the smaller roo
  pauseMin: 0.15, pauseMax: 0.6,      // random rest between hops
  midRoadPauseChance: 0.28,           // chance to stop and look around mid-road
  midRoadPauseTime: 1.3,
  lowHeight: 4,           // hit box is live while the roo is lower than this (px)

  // Texture is 64x124 (nose up). Drawn at drawScale, then turned sideways to cross the road,
  // so on screen it is about 32px along the road and 62px nose-to-tail — smaller than the van (46x96).
  drawScale: 0.5,
  hitW: 44, hitH: 22,     // across the road x along the road; inside the scaled sprite, not the old oversized box
  damage: 2,
  speedLoss: 0,           // comedy clip: the van never bogs down

  // Hit reaction: the animal spins up toward the camera, shocked face first,
  // then tumbles off to the side so the road ahead stays readable.
  flingTime: 0.78,
  flingOver: 40,          // px ahead of the van at the top of the arc
  flingBehind: 300,       // px behind the van where the tumble ends
  flingHeight: 120,       // visual lift at the top (px)
  flingScale: 2.6,        // added scale at the top (drawScale * (1 + this))
  flingSpin: 700,         // degrees of tumble over the arc
  scareRadius: 260,       // a roo that hasn't started will run AWAY if the car is this close
  scareChance: 0.5,
};

// ---------------------------------------------------------------------------
// ROAD TRAINS  (long multi-trailer trucks, slow, wobbly trailers)
// ---------------------------------------------------------------------------
export const ROADTRAIN = {
  trailers: 3,
  speedMin: 110, speedMax: 165,   // px/s (slow!)
  wobbleAmp: 9,                   // px of sideways sway
  wobbleFreq: 1.6,                // sways per second
  patternChance: 0.18,            // share of "traffic" patterns that are a road train (a set piece, not a constant wall)
};

// ---------------------------------------------------------------------------
// KANGAROO WARNING SIGN on the shoulder (yellow diamond)
// ---------------------------------------------------------------------------
export const ROO_SIGN = { shoulderOffset: 40 }; // px from the asphalt edge


// ---------------------------------------------------------------------------
// LAP OF AUSTRALIA
// Eight zones, in this order, then back to the Red Centre for the next lap.
// Each zone is about 6 minutes at LAP.typicalSpeed. One lap is one in-game
// day (24 hours): sunrise as the Red Centre starts, midday in the Top End,
// sunset through the Pilbara, night on the Nullarbor, dawn in Queensland.
// Palettes, scenery and weather live with the zone list in world/Zones.js.
// ---------------------------------------------------------------------------
export const LAP = {
  typicalSpeed: 1080,   // px/s. Cruise is 1000; a driven run sits a little above that.
  zoneSeconds: 360,     // 6 minutes
  zones: 8,
  dayStartHour: 6.5,    // sunrise at the start of every Red Centre
};

export const ZONE_LEN = LAP.typicalSpeed * LAP.zoneSeconds;
export const LAP_LEN = ZONE_LEN * LAP.zones;

export const ZONES = {
  len: ZONE_LEN,
  count: LAP.zones,
  blend: 7000,           // colour blend either side of a boundary (~6 s)
  bannerTime: 2.6,
};

// River water colours. Only the Top End places rivers; the road still blends
// every zone through world/Zones.js.
export const TOPEND_COLORS = {
  ground: 0x8a5236, groundAlt: 0x7e4a30,
  dirtA: 0x9a5b3a, dirtB: 0x8f5436,
  grassPatch: 0x5f8f3a,
  asphaltA: 0x6e7468, asphaltB: 0x656b60,
  river: 0x5c6b3a, riverDeep: 0x43512c,
  riverBank: 0x6b4a2e,
};

// ---------------------------------------------------------------------------
// ZONE-END BOSSES
// About 20 s before each zone ends, the music turns darker. At the boundary
// the zone boss appears. BossGate.hold() keeps the fight theme up until
// BossFight calls finish() on defeat. Hits never park the van.
// ---------------------------------------------------------------------------
export const BOSS = {
  approachSeconds: 20,
  placeholderSeconds: 16,
  introSeconds: 2.4,
  defeatBonus: 4000,
  hitDamage: 1,
  driftDamage: 2,
  gunDamage: 1,
  oilDamage: 2,
  oilBlindSeconds: 3.4,
  oilBlindCooldown: 8.5,
  scrapeDamage: 5,
  scrapeSpeedLoss: 0.04,
  hurtCooldown: 0.34,
  telegraphMin: 0.72,
  kevCarriages: 3,
  kevGunHp: 8,
  kevOilEvery: 1500,
  kevOilLead: 900,
  kevHitch: 108,
};

export const FIRE = {
  radius: 46,
  life: 4.2,
  damage: 3,
  tick: 0.45,
  burst: 0.28,
};

export const PIPE = {
  radius: 78,
  damage: 7,
  gravity: 520,
  bounce: 0.58,
  fuse: 0.55,
  scorchLife: 16,
};

export const WILDLIFE = {
  firstD: 2400,
  intervalStart: 2800,
  intervalEnd: 1900,
  damage: 2,
  speedLoss: 0,
  flingTime: 0.76,
};

// Zone enemies. Hits scrape; they never stop the van. Emu clips never slow.
export const ENEMY = {
  firstD: 2200,
  spacingStart: 2400,
  spacingEnd: 1500,
  scrapeDamage: 4,
  scrapeSpeedLoss: 0.05,
  dropBearLatch: 1,
};

// Night is the Nullarbor only: dusk at the end of the Pilbara, dawn into Coastal.
export const DAY = {
  hours: [
    [6.5, 9.2],    // Red Centre sunrise
    [9.2, 12.2],   // Top End morning
    [12.2, 15.0],  // Kimberley midday
    [15.0, 18.6],  // Pilbara afternoon into dusk
    [19.4, 28.6],  // Nullarbor night (wraps past midnight)
    [5.4, 8.4],    // Coastal dawn
    [8.4, 13.2],   // Snowy morning
    [13.2, 17.4],  // Queensland afternoon
  ],
};

// Weather may loosen grip. It must not change top speed, accel, or drag.
export const WEATHER = {
  rainGrip: 0.68,
  stormGrip: 0.64,
  dustGrip: 0.84,
  gustGrip: 0.86,
  iceGrip: 0.52,
  gustSpeed: 88,       // px/s of sideways push. Forward speed is not touched.
  gustSeconds: 0.75,
};

// Night veil alpha cap. Sprites (traffic, hazards, the van) draw above it.
export const NIGHT = {
  veil: 0.30,
  headlight: 0.55,
};

// ---------------------------------------------------------------------------
// ANALYTICS
// GoatCounter site code. Leave this as an empty string until a site exists.
// The snippet in main.js is not added to the page while this is empty.
// Example once you have a site: 'getaway' -> https://getaway.goatcounter.com/count
// ---------------------------------------------------------------------------
export const GOATCOUNTER_CODE = '';

// ---------------------------------------------------------------------------
// FEEDBACK
// Shown after game over on every 3rd finished run. Never during a run.
// Title and game-over Feedback buttons stay hidden while the URL is empty.
// Set a full https:// Tally (or other) form URL when the form exists.
// ---------------------------------------------------------------------------
export const FEEDBACK_FORM_URL = '';
export const FEEDBACK_EVERY = 3;

// ---------------------------------------------------------------------------
// CROC RIVER CROSSINGS (Top End only)
// The bitumen crosses the river on a BRIDGE (safe). The river cuts across the
// off-road dirt on both sides. Off-road you must hit a ramp on the near bank
// and jump the water; landing in the water = TAKEN BY CROCS.
// ---------------------------------------------------------------------------
export const RIVER = {
  firstAfterZoneStart: 9000,  // px into a Top End zone before the first river
  spacing: 16000,             // px between rivers within a Top End zone
  waterWidth: 250,            // width of the water (along the road), px

  // No guard rails. The deck is the full road width, with shallow water on it.
  bridgeExtend: 40,           // bridge deck extends this far past the water each way

  rampLead: 80,              // ramp on the near bank, this far before the water
  rampChanceSecond: 0.55,     // chance of a second ramp on the bank, still aimed back at the road

  warnDistance: 2600,         // warning shows when the river is this far ahead
  recommendedKmh: 165,        // shown in the warning; dirt caps you ~167 km/h, turbo gives margin

  clearBonus: 1000,           // "CROC JUMP +1000"
  clearTurbo: 0.35,

  crocCount: 3,               // crocs per side
};

// Shallow flood on the croc-bridge roadway (the deck, not the croc water).
// 0.93 = a 7% slowdown that eases off as soon as the tyres leave it.
export const SHALLOW = {
  speedMult: 0.93,
  blendRate: 5.5,
};

// ---------------------------------------------------------------------------
// POTHOLES (Aussie roads): dark holes in the bitumen. Random, sometimes in
// clusters or along "patched road" stretches. More frequent the further you go.
// Airborne cars fly over them.
// ---------------------------------------------------------------------------
export const POTHOLE = {
  firstD: 1500,               // no potholes before this distance
  spacingStart: 2600,         // px between potholes early on (sparse)
  spacingEnd: 1500,           // ...and at full difficulty (gentle increase)
  pairChance: 0.15,           // chance a pothole has one companion nearby (a pair at most)

  size: 46,                   // pothole texture size (px)

  damage: 1,                  // tiny damage
  speedLoss: 0.04,            // small fraction of speed lost (keep the speed flowing)
  gapPenalty: 0.5,            // chase gap lost per pothole (crashes lose much more)

  wobbleTime: 0.35,           // seconds of brief, light steering wobble
  wobbleSteer: 0.15,          // light steering twitch strength (0..1 of full steer)
  wobbleSteerMult: 0.85,      // how much of your own steering still works
  wobbleGripMult: 0.85,       // grip multiplier while wobbling

  cooldown: 0.25,             // min seconds between pothole damage ticks
  shake: 3,                   // small camera shake
};

// ---------------------------------------------------------------------------
// DRAG-STYLE LAUNCH at the start of each run: christmas-tree lights count down,
// the van revs and does a burnout, then GO. Throttling right on GO = perfect
// launch bonus (small turbo). Optional quarter-mile (402 m) time popup.
// ---------------------------------------------------------------------------
export const LAUNCH = {
  countdown: 3.0,          // seconds of 3-2-1 before GO
  perfectWindow: 0.35,     // throttle pressed within this long after GO = perfect launch
  perfectTurbo: 0.3,       // turbo meter bonus for a perfect launch
  burnoutSmoke: 90,        // smoke puffs per second while revving on the line
  quarterMileM: 402.3,     // quarter mile in metres
};

// ---------------------------------------------------------------------------
// PICKUPS: float/spin on the road and dirt; collected by driving through.
// Placed to reward skill: on drift lines around bends, after ramps, on risky
// off-road spots, and in roadblock gaps. Health is rarer.
// ---------------------------------------------------------------------------
export const PICKUP = {
  firstD: 900,
  spacingStart: 900,         // px between pickups early on
  spacingEnd: 650,           // ...and later
  radius: 30,                // collection radius
  drawScale: 1.55,           // visual size multiplier; glow sits around the icon
  maxCollectHeight: 60,      // airborne: can still grab if lower than this (visual px)

  // relative weights per type (no smoke screen — that weapon is gone)
  weights: { snack: 0.08, turbo: 0.27, oil: 0.36, ammo: 0.29 },

  // where to place them (relative weights)
  spots: { driftLine: 0.35, afterRamp: 0.2, offroadRisk: 0.2, roadblockGap: 0.15, lane: 0.1 },

  healthAmount: 25,          // hp restored by a zone snack
  pieAmount: 50,             // rare meat pie, every zone
  pieChance: 0.12,           // chance a snack spawn is a meat pie
  turboAmount: 0.45,         // turbo meter filled

  inventoryMax: 9,           // max count per inventory item
};

// Gear ready at the start of every run and every restart. Pickups still add more
// (oil caps at PICKUP.inventoryMax, ammo at COPS.ammoMax).
export const STARTER = {
  oil: 2,
  ammo: 6,
};

// ---------------------------------------------------------------------------
// COPS: real pursuers that chase from behind. Their top speed is BELOW yours,
// so at (or near) top speed they can never catch you - they only gain when
// you are slowed (crashes, potholes, dirt, roos...). Where they sit is driven
// by the chase gap (PursuitPressure): big gap = far behind (off screen),
// small gap = on your bumper, gap under boxGap = alongside, boxing you in.
// Boxed in from BOTH sides for bustTime seconds = BUSTED.
// ---------------------------------------------------------------------------
export const COPS = {
  maxSpeed: 1230,            // px/s (~308 km/h) - a little quicker, still below CAR.maxSpeed (1300)
  accel: 1100,               // px/s^2
  brake: 1400,
  offroadMult: 0.7,          // top speed on the dirt (like you, a bit slower)
  followBase: 40,            // px behind you at gap 0 ...
  followPerGap: 4.5,           // ... plus this per point of gap (gap 24 = ~150 px, just behind you; gap 60+ = off screen)
  slotSpacing: 95,           // extra px between cops in the queue
  gain: 2.2,                 // how hard they chase their target spot
  despawnBehind: 1700,       // px behind: lost them
  spawnBehind: 900,          // px behind (off screen) where new cops appear
  spawnCooldown: 1.6,        // s between spawns
  respawnAfterKill: 3.5,     // s before a replacement after you take one out
  // how many cops for a given gap
  countAt: [{ gap: 80, n: 1 }, { gap: 45, n: 2 }, { gap: 22, n: 3 }],
  maxCount: 3,
  // boxing in
  boxGap: 22,                // gap below this: cops pull alongside
  boxOffset: 60,             // px centre-to-centre beside you
  boxRamOffset: 36,          // how close they swing in when ramming
  ramEvery: [1.2, 2.2],      // s between ram swings
  ramDamage: 4,
  ramSpeedLoss: 0.03,        // tiny - flow first
  ramShove: 120,             // px/s sideways shove
  boxSideRange: 105,         // px sideways to count as "beside you"
  boxForwardRange: 90,       // px along the road to count as "beside you"
  bustTime: 2.4,             // s boxed in from both sides = BUSTED
  boxDecay: 1.6,             // how fast the bust meter drains when you break free
  // shooting
  shootRangeD: 170,          // px along the road
  shootRangeX: 300,          // px sideways
  shootEvery: [1.4, 2.6],    // s between shots
  shotHitChance: 0.55,
  shotDamage: 3,
  // getting it wrong
  hp: 3,                     // gun hits to take one out
  avoidSkill: 0.7,           // chance they dodge an obstacle in their path
  jumpFailChance: 0.35,      // normal ramps: botched landing -> crash
  riverJumpFailChance: 0.5,  // river bank ramps: fall short into the croc water
  wreckTime: 2.6,            // s a wreck stays on screen
  // your gear (oil slick; turbo is the D key, not a drop)
  oilRadius: 80, oilLife: 16, oilSpinTime: 1.7,
  brakeCheckDamage: 1,
  dropBehind: 70,            // px behind the van where drops land
  gunCooldown: 0.28,         // s
  gunRangeD: 210, gunRangeX: 420,
  gunHitChance: 0.85,
  ammoPerPickup: 6, ammoMax: 30,
  killGapBonus: 10,          // chase gap back when you take one out
  score: { gun: 800, oil: 420, crash: 250, jump: 400, crocs: 600, roo: 250, drift: 520, check: 280 },
};

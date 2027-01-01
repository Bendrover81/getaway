# GETAWAY

A widescreen, top-down **endless getaway driver** built with **Phaser 3** + **Vite** (plain JavaScript, ES modules).
You drive the **Getaway Vehicle** (a 1970s-style panel van with twin stripes and a `GETAWAY` number plate) up a
wide, curving highway, drifting through sweeping bends, jumping ramps and keeping your speed
above the chasers' **pace** - because the moment you slow down, they box you in.

It's set in the **Australian outback**: sun-bleached lilac-grey bitumen through red pindan dirt, gum trees, spinifex,
termite mounds, red rocks, windmills, kangaroos bounding across the road, road trains, and potholes. Every so often
the landscape turns into the tropical **Top End**, where **croc rivers** cut across the dirt on both sides of the road.

All art is **placeholder**, drawn in code (no image files needed).
XPR Network WebAuth login is available. Paid community-pot runs stay off until the GETAWAY token and pot contract are live.

## Requirements

- Node.js 18+ (built and tested on Node 24)

## Install and run

```bash
npm install
npm run dev        # open the URL Vite prints (usually http://localhost:5173)
```

```bash
npm run build      # production build -> dist/
npm run preview    # serve the build locally
npm test           # determinism, replay, seed, pot/gate, and hygiene checks
npm run verify-seed            # current weekly seed
npm run verify-seed -- next    # preview next week's seed
npm run verify-replay -- path/to/replay.json
npm run verify-replay -- replays
```

The dev server also listens on your network (`host: true`), so you can open it on a phone on the same Wi-Fi.
Add `?touch=1` or `?dev=1&touch=1` to the URL to force the on-screen touch buttons on a desktop browser.
`?dev=1` is a hidden test flag (not shown in normal play). With it, `]` skips to the end of the current zone, `B` starts the current zone boss, `?dev=1&zone=3` starts in that zone (1 to 8, or an id such as `pilbara`), and `?dev=1&zone=3&boss=1` starts straight in that zone's boss fight. A tiny corner readout lists the zone and those keys only while `?dev=1` is on. Any `?dev=1` run is marked ineligible for competitive / leaderboard submission.

The free Zone 1 demo is at `demo.html` or `?demo=1`. It stays on the opening highway and Big Kev, hides pot / WebAuth / leaderboard chrome, and never skips past Zone 1 even with `?dev=1`. Beating Big Kev shows **DEMO COMPLETE**. `how-it-works.html` is the public transparency page, linked from the title screen and the pot preview.

The game is **1280x720** (16:9) and scales to fit your window. The car is locked in the middle of the screen
(slightly below centre, so you see more road ahead) and the world scrolls past it.

## Controls

| Action              | Keyboard (defaults)      | Touch                                       | Controller (defaults)        |
|---------------------|--------------------------|---------------------------------------------|------------------------------|
| Start               | Space, Enter or Up       | tap                                         | A or Start                   |
| Gas                 | Up arrow                 | **Auto-Gas** (default) or hold **GAS**      | left stick up or D-pad up    |
| Brake               | Down arrow               | **BRAKE** (left cluster)                    | LT, B, stick down, D-pad down |
| Steer               | Left / Right arrows      | **LEFT / RIGHT** pad, or **Tilt**           | left stick or D-pad          |
| **Drift (handbrake)** | **Space**              | **DRIFT** (left cluster)                    | A                            |
| **Turbo**           | **D** (Shift also works) | hold **TURBO** (right cluster)              | RB or RT                     |
| **Oil slick**       | **A**                    | tap **OIL**                                 | X                            |
| **Side gun**        | **F** (hold to keep firing) | hold **GUN**, or tap to **Toggle**       | LB                           |
| Pause / Resume      | P or Esc                 | PAUSE button (top corner)                   | Start                        |
| Mute                | M                        | speaker button, just left of PAUSE          | bind in Controls             |
| Radio               | R                        | radio button, left of mute, when tracks exist | bind in Controls           |
| Restart             | Y                        | RESTART while paused, or tap game over      | Back                         |
| Controls            | title or pause menu      | CONTROLS button                             | —                            |

`1` and `4` still fire oil and the gun until you bind those keys to something else. Every action can be rebound in the **Controls** menu (title screen, or pause during a run) for both keys and controller buttons. Click a binding, then press any key or controller button (`Esc` cancels). If that key or button is already used, the two actions swap so neither is left unbound. **Reset defaults** restores this table and the mobile options. Bindings are saved in `localStorage` (`getaway.controls` and `getaway.controls.pad`). Touch controls auto-detect a phone and can be forced On / Off in the same menu. On AUTO, the on-screen touch buttons hide while a Bluetooth or USB gamepad is actively used, and come back if the pad goes idle. **Move touch buttons** lets you drag each control, with separate saved layouts for portrait and landscape (`getaway.touchLayout`).

The same menu has a **Mobile Controls** group. **Mobile Gas** is `Auto-Gas` (default: the car accelerates unless **BRAKE** is held, and no GAS button is shown) or `GAS Button` (hold **GAS** to accelerate, release to coast). Auto-Gas waits until GO so the launch countdown still works. **Mobile Steer** is `Touch Pad` (default) or `Tilt`. Tilt uses the phone's motion sensors, asks for permission on iPhone when needed, and hides the STEER pad. **Tilt Sensitivity** is Low / Med / High, and **Recalibrate** sets the current hold as straight ahead. **Mobile Gun** is `Hold` (default) or `Toggle` (tap **GUN** to keep firing; the button reads **GUN ON** until you tap again, pause, restart, or crash). These choices are saved as `getaway.mobileGas`, `getaway.mobileSteer`, `getaway.tiltSensitivity`, and `getaway.mobileGun`. Keyboard and controller gas, steer, and gun stay the same. On the title screen, the mute key does not start the run. Mute is saved in `localStorage`. A short toast appears when a controller connects or disconnects.

Braking (Down) is a counter, not a full stop: cops that are pinning you overshoot or run into each other, a tailgater takes brake-check damage, and your speed punches back as soon as you let go.

## How to play

- **Drag-style launch.** Each run starts from a standstill with a christmas-tree countdown (3-2-1-GO) and burnout
  smoke. Hit the gas right on GO for a **PERFECT LAUNCH** (small turbo bonus). When you pass the quarter mile
  (402 m) a "QUARTER MILE: x.xs" popup shows your time.
- **Keep your speed above the PACE.** The *pursuit gap* bar (top centre) shrinks while you are slower than the pace and
  grows while you are faster. The pace marker on the speedometer (white tick; red when you're too slow) rises the
  further you drive. Hits and slow dirt driving eat the gap too. The gap is always full at GO.
- **Cops** chase you from behind. How close they are follows the pursuit gap: a big gap keeps them off screen, a
  small gap puts them on your bumper (the camera eases up a little so you can see them), and when the gap is nearly
  gone they pull **alongside on both sides**, **ram** you and **shoot** at you (small damage - flow first). Boxed in
  from both sides for about 2.4 s (meter under the gap bar) = **BUSTED**. Up to 1-3 cops depending on the gap.
  Their top speed (~308 km/h) is **below yours** (~325 km/h), so at or near top speed they can never catch you -
  they only gain when you get slowed (crashes, potholes, scrub, roos...). They follow you onto whichever road you
  are on. About one in three is a **smart** cop: it aims where you are heading, takes the inside of a bend, and
  tries to fill the open side of a box. The others are plain chasers. All of them stay slower than you.
  Break free by speeding up, drift-ramming, braking so they overshoot, dropping gear or shooting them.
  Cops can also botch ramps, fall short into croc rivers, and hit obstacles and roos. Crossing ramps they
  land cleanly. A kangaroo you send flying comes a little closer to the camera, face first.
- **Your gear.** Every run (and every restart) starts with **2 oil and 6 rounds**. Pickups top them up.
  The bottom strip is **[A] OIL**, **[D] TURBO**, **[F] GUN**. The turbo slot shows the meter
  (0-100) and lights up when a burst is ready; hold the box on a touch screen to boost. There is no smoke screen.
  - **A Oil**: a slick behind you. The pickup and the roadside drums are plain blue metal barrels, with no brand
    markings. Cops that hit the slick **spin out** and drop out of the chase. The slick is a bit wider and lasts
    a little longer than before, and fewer cops peel away in time. Drop oil **while airborne** off a jump and it
    can splat a road-vehicle boss windshield. On Big Kev that crash knocks off his rear carriage. Other road-vehicle
    bosses are blinded for a few seconds, swerve, and can run wide. A short cooldown stops that from skipping the fight.
    Helicopter, kangaroo, and Road Hog fights skip the splat.
  - **D Turbo**: the speed burst (Shift does the same). The meter also sits under the damage bar, labelled `[D]`.
  - **F Gun**: side drive-by gun, shoots the nearest cop **alongside** (3 hits to take a Highway Patrol car out).
    The ammo pickup is a bold gun silhouette with a gold glow so it reads on the road. Firing shows the gun and a
    muzzle burst. Ammo comes from those pickups (+6 each), short cooldown, hold to keep firing.
  - Kill scores: **GUN KILL +800**, oil +420; cops that wreck themselves: crocs +600,
    botched jump +400, crash/roo +250. Every kill also wins back a bit of chase gap. "COPS DOWN" shows in the HUD.
- **Drift** (Space while steering, above ~85 km/h): the rear eases out instead of snapping, including on right-hand
  bends. Hold Space and weave left-right to link drifts ("snakies") without losing speed. You leave a snake of
  black skid marks on the bitumen (they fade), or brown dust marks and a dust cloud on dirt. Drift points climb
  x1 -> x6. Let go cleanly after about a second for a **drift boost**. Crash mid-drift and the drift points are lost.
  Sliding into a cop is a **drift ram**: they spin out and you do not slow down. Boxed in, drift-slam one side and
  shoot the other.
- **Hard top speed.** Turbo, drift boost, and the jump kick can push you toward **666 km/h** on the speedometer. They never stack past that cap. Change `HARD_TOP_SPEED_KMH` in `src/config.js` to retune it.
- **Turbo** is your catch-up tool: a big speed burst from the turbo meter. The meter fills from **drifting**,
  **airtime** and **close calls** (passing near an obstacle without touching it).
- **Ramps** (more often on the dirt shoulders, sometimes on the bitumen): any contact launches you — centre,
  edge, sideways, or mid-drift. You keep your full speed plus a small kick, and landing does not scrub it.
  Faster = longer airtime. You can't steer much in the air. There is no bad-angle damage. Landing on a solid
  obstacle still hurts. Miss a croc-river ramp completely and come down in the water and it's still game over.
  Nothing on the road is a wall: there are no police roadblocks, barricades, or parked dead cars. A scrape
  (roo, pothole, moving car, road train) slows and damages you. It does not stop the van.
- **Traffic warnings.** Cars and road trains that are still off the top of the screen show a chevron on their
  lane along the top edge (compact and light for a car, wider amber double chevron for a road train). It grows
  and pulses as they close in, and disappears the moment they enter the view. Traffic is sparse: usually one
  car, with open lanes left to weave at top speed.
- **Two roads, one run.** A packed dirt road runs beside the bitumen and weaves across it in long X shapes. Stay on
  either road for the whole run (the Baja Rig is happy on the dirt). Same leaderboard, not a separate mode. Dirt is
  looser — it slides more easily — and it does **not** cost you speed. The open scrub between and beyond the roads is
  still the slow, bumpy outback.
- **Crossings.** Just before the roads cross, each road has a ramp. Every other crossing also has a red octagonal
  Bendrover sign on the shoulder, well off the bitumen, dirt road, and crossover strip. Hit the ramp and you jump your
  own road: no damage, no slowdown, and the usual +5% speed kick. Traffic and cops on the other road pass underneath.
  Miss the ramp and you can drive straight through. There are no posts or trees on the approach or the landing.
  Curve-start jumps sit on the bitumen at the beginning of a bend and cut across the bush, landing back on the road past the corner. Random mid-road ramps are gone. Boss fights use those same jumps; there are no extra boss-only ramps.
  A jump out of a drift stays over the road: sideways surge is clamped, and while airborne the van tracks the curve
  underneath instead of sliding off into the scrub.
- **The scrub is still drivable.** Red dirt runs past the roads. It is slower, dusty and bumpy. There is no wall: the
  further you go from both roads, the rougher it gets and the faster the chase gap drains, and at the extreme a gentle
  push steers you back.
- **Outback scenery** sits on the dirt as things to dodge: gum trees, termite mounds and red rocks are solid,
  spinifex is a slowdown patch.
- **Kangaroos** are an occasional hazard, smaller than the van. Usually one bounds in from the shoulder and hops
  across the road (sometimes a mob of 2-3), with unpredictable timing, and sometimes stops mid-road. Hitting one
  never slows the van: the roo spins up toward the camera with a shocked face, then tumbles off to the side.
  A close call pays points and turbo. A yellow kangaroo warning sign on
  the shoulder means another crossing is coming a little sooner.
- **Road trains**: long, slow, slightly wobbly multi-trailer trucks. Heavy - you bounce off them. An amber
  double chevron marks one before it reaches the screen.
- **Potholes** on the bitumen: just a few here and there (sparse singles, occasionally a pair), gently more frequent the
  further you go. Hitting one is flavour, not punishment: a small speed loss, a brief light wobble and tiny damage.
  It does not break drifts and barely touches the chase gap, so the speed keeps flowing.
- **Zone wildlife.** Each landscape has its own road animal: kangaroos in the Red Centre, saltwater crocs in
  Top End creeks plus water buffalo on the dry highway, dingoes in the Kimberley, emus in the Pilbara, wild
  camels on the Nullarbor, swooping magpies on the coastal highway, wombats and drop bears in the Snowies, and
  smaller feral hogs in Queensland. Each animal has a lively gait: bounding hops, heavy strides, gallops, long-legged
  sprints, swinging camel walks, flapping magpie dives, wombat waddles, tumbling drop bears, and hog dust puffs.
  Clip one and the van keeps its speed. The animal spins up toward the camera with a shocked cartoon face, then
  tumbles off to the side so the road ahead stays readable.
  Miss the Top End bridge and veer into the creek and the crocs still snap, tails and jaws working.

- **Zones**: one lap is eight landscapes, about 6 minutes each at a steady pace, then the lap starts again.
  Order: **Red Centre**, **Top End**, **Kimberley gorges**, **Pilbara mining town**, **Nullarbor**,
  **Coastal highway**, **Snowy Mountains**, **Queensland cattle country**. Each has its own colours,
  roadside props and traffic mix. The dirt road, crossing ramps and Bendrover crossroads signs are in every zone, and
  trees and posts stay off the jumps. The first time a run reaches a zone it shows
  **NEW ZONE REACHED: <ZONE>** and plays a short sting. That banner does not come back on later laps.
  There is no map and no preview of the next zone.
- **Laps**: the HUD shows the lap and a score multiplier (lap 1 is x1, then x1.5, x2, ...). Points you
  already earned stay as they were. Difficulty climbs gently through lap 1 — most runs end around 10 to
  20 minutes — and sits higher on each lap after that. A clean driver can keep going for an hour or two.
- **Croc rivers** (Top End): the river only cuts across the **off-road dirt on both sides**. The bitumen crosses it
  on a **bridge**, which is safe (the bridge railings narrow the road a little, a chokepoint when traffic is in the
  way). Off-road, you must hit one of the big red-bordered **ramps on the near bank** and jump the water. Miss the
  ramp or fall short and it's game over: **TAKEN BY CROCS**. A "CROC CROSSING ... m" warning shows ahead with a
  recommended speed; it only turns big, red and blinking when you're off-road. Landing the jump pays
  **CROC JUMP +1000** and turbo.
- **Pickups** float on both roads; drive through them to collect (also while airborne if you're low).
  The gun pickup is a large outlined carbine with a gold glow, and it stays readable instead of squashing flat.
  Collecting never slows you. They are placed to reward skill: on drift lines on the outside of bends, just after
  ramps, and on risky off-road spots.
  - **Zone snacks** (rarer): each zone has its own drawn snack that repairs the van — lamington, schnitzel burger, sausage roll with sauce, sausage sizzle, servo dim sims, fish and chips, pavlova, and toast with black yeast spread. A **meat pie** is a rare big heal in every zone.
  - **Turbo canister**: fills the turbo meter.
  - **Oil, Spikes, Ammo**: inventory items (see *Your gear* above). Counts are shown in the HUD strip at the
    bottom centre, next to the turbo meter.
- Health (damage bar, top left) hits 0 -> **WRECKED**. Best score is saved in `localStorage`.
- **Sound** uses bundled CC0 / public-domain car recordings for the engine loop, tyre screech, turbo whoosh, siren, and impacts (see `CREDITS.md`). Music, weapons, and UI cues stay synthesized. Each ride still has its own engine feel —
  the Getaway Van's V8, the Outback Interceptor's blower, the Drift Ute's turbo, the Baja Rig's diesel — and the
  pitch climbs with speed and drops on each gear change. Drifts squeal on bitumen. Dirt crunches. Turbo whooshes.
  A two-tone siren fades in only as the cops close. Underneath is a short original outback bed (drone and a
  pentatonic phrase). The christmas tree, weapons, pickups, jumps and crashes each have their own cue.
  Mute (**M** by default) silences the music and the effects, and that choice is saved. Pause suspends the loops
  with the run. Restart drops every voice.
  Each zone has its own music loop. About 20 seconds before a zone ends the loop turns darker, then
  that zone's boss appears with a flashy arcade intro banner (about 2.2 seconds, kept in the upper HUD band so the road stays clear), a plain-English clue, its own theme, and a health bar.
  Optional boss one-liners live in `public/audio/bosses/` (see that folder's README). Slots ship disabled, so the game never requests a missing clip.
  The in-car radio reads `public/radio/playlist.json`. Drop `.ogg` / `.mp3` files into `public/radio/` and list them there. **R** toggles or skips a track. **Music (Radio)** and **SFX (Engine & Chase)** sliders sit on pause and in Controls, and both respect Mute.
  Civilian traffic now includes unbranded tradie utes, P-plater hatchbacks, and 4WDs towing a tinnie. Each zone also has a few distant roadside landmarks, placed well off the driving band.
  Each boss telegraphs an attack, then strikes. Hits flash, and defeat pays a big score bonus before the
  next zone begins. The hook is `BossGate` (`src/systems/BossGate.js`):
  `active` starts the fight, `hold()` keeps the theme up, and `finish()` hands back to the zone music.
  Zone enemies match the landscape: bikies, raiders, grey nomads, and road ragers. Molotovs burst into
  burning puddles on the bitumen. Jumps stay the same on every stage and during boss fights: crossroads dirt
  jumps where dirt meets bitumen, and bitumen curve-start shortcuts. Big Kev keeps his road-train carriages
  hooked in a snake behind the truck. During his fight, oil drums appear on the dirt. Collect oil, take a
  crossroads jump dirt-to-dirt over him, and drop oil on his windshield. Each splat makes him crash and lose
  the rear carriage, which tumbles off the road. When only the truck and one carriage remain, he stops
  snake-drifting and can be shot down. Sergeant Swoop banks smoothly and can only be hit from a jump, dropping bouncing pipe
  bombs that leave scorch marks. Ronnie the Roo hops high and slams a readable landing shadow. Road Hog,
  a tusked razorback, charges Queensland.
- **Day and night**: one lap is one day. Sunrise in the Red Centre, midday through the Top End, sunset
  around the Pilbara, night on the Nullarbor, dawn by Queensland. At night the van's headlights light
  the road and the cops' red and blue lights wash across it. The darkening sits under the cars, so
  traffic and hazards stay readable.
- **Weather**: dust and dust devils in the Red Centre, tropical rain and lightning in the Top End,
  heat haze in the Kimberley, red dust off the mine trucks in the Pilbara, a clear starry night with
  the odd crosswind on the Nullarbor, sea mist on the coastal highway, snow and icy patches in the
  Snowy Mountains, and afternoon storms in Queensland. Wet and icy roads slide more. Weather never
  slows the van and never hides traffic. The coastal highway runs beside a sandy beach, rolling surf,
  and open ocean. The Snowy Mountains keep snowbanks and open snow ground beside the road.
- **Seed & mode.** The title screen offers **PRACTICE** (a fresh random seed each run),
  **WEEKLY SEED** (one shared competitive seed for the UTC week, previewable a day early with
  `npm run verify-seed -- next`), and **PAID POT** (same weekly seed, gated). Press `M` on the
  title screen to cycle. Every run records its seed so it can be inspected later.
- **WebAuth.** **CONNECT WEBAUTH** on the title screen (and on pause / game over) opens XPR
  Network WebAuth. A saved session is restored on reload. The chip shows `@account` and
  **DISCONNECT**. Wallet login is optional. Practice and weekly-seed free play never require it.
- **Practice badge.** While `PAID_RUNS_ENABLED` is false in `src/chain/config.js`, the UI shows
  **Practice Mode — Paid pot launches once GETAWAY is live**. You can still connect a wallet,
  open the pot preview, and dry-run the submission payload.
- **18+ gate.** The first time a connected account toggles **PAID POT** or starts a paid run,
  a confirmation modal asks for an explicit tick: 18 or older, skill-based community pot game,
  entry fees go into the automated community pot, no refunds once a run starts. Acceptance is
  stored per XPR account. `?dev=1` pause / pot panel can reset it. Free practice is never blocked.
- **Weekly pot preview.** **POT** opens the weekly pot and leaderboard panel. It reads live
  table state from `POT_ACCOUNT` when that account is readable. Otherwise it stays labelled as
  a preview and does not invent balances or ranked accounts.
- **Run submission hook.** After a connected competitive run, the client packages the Build 4
  proof hash, weekly seed id, pause log, and score into the `submitrun` payload expected by
  `contracts/getawaypot`. Status is shown on game over and never blocks free play.
- **Deterministic replay.** The world steps at 60 Hz from a seeded generator. The same seed and
  the same tick-indexed input log reproduce the same score, distance, zone, lap, and boss clears.
  `npm run verify-replay` re-runs a finished replay in Node and rejects a mismatch. See
  [`docs/replay-checker.md`](docs/replay-checker.md).
- **Home screen.** Phones can add GETAWAY (or the Zone 1 demo) to the home screen. The service
  worker keeps new deploys moving and never caches wallet or contract calls.
- **Pause.** Practice pause stays relaxed and still shows a clock. Weekly-seed pause is limited
  (15 s per pause, 45 s per run). The pause panel counts down and auto-resumes after a 3-2-1
  warning. Each finished run stores pause events, the input log, and a SHA-256 proof in
  `getaway.runLog`.
- **Detail**: pause menu (and the title screen) has **DETAIL HIGH / LOW**. Low skips heat haze and
  most weather particles if the frame rate drops. Headlights stay on.
- **Feedback**: after every 3rd game over (never mid-run) a small card asks "Enjoying GETAWAY?" with
  thumbs up and thumbs down, then "What would make it better?". The tell-us button opens
  `FEEDBACK_FORM_URL` from `src/config.js`. When that value is a non-empty `https://` URL, the title
  screen and game-over screen also show a **Feedback** link that opens in a new tab. While the string
  is empty those buttons stay hidden. The card closes instantly.
- **Analytics**: `GOATCOUNTER_CODE` in `src/config.js` is a placeholder (`''`). The GoatCounter script
  is added only when that code is set.

## Copyright

© 2026 Bendrover. All rights reserved. The line is on the title screen, in the game footer, and in
[`COPYRIGHT`](COPYRIGHT). Nothing in this repository is licensed for reuse.

## File overview

```
index.html                  Page that hosts the game canvas
demo.html                   Free Zone 1 demo entry
how-it-works.html           Public How GETAWAY works page
vite.config.js              Vite settings
src/
  main.js                   Phaser config (1280x720, Scale.FIT) + scene list
  demo.js                   Free demo flag, Zone 1 lock helpers, page links
  launch.js                 GoatCounter inject and https feedback URL helpers
  config.js                 ALL tunables: road, curves, car, drift, turbo, pursuit, off-road, ramps, obstacles, camera...
  scenes/
    BootScene.js            Builds placeholder textures, then shows the title
    TitleScene.js           "GETAWAY" title + big number plate + "press any key / tap to start"
    GameScene.js            The world: wires everything together every frame, score, effects
    UIScene.js              HUD on top: speedometer, bars, popups, speed lines, touch buttons, game over
  objects/
    GetawayVehicle.js       The player's van: drift physics, turbo, damage, airborne state, events
    Entity.js               Base class for anything in the world + collision GROUPS
    EntityManager.js        Owns entities, culls them, answers "who overlaps this rect in group X?"
    Obstacle.js             Cones, barrels, spinifex, gum trees, termite mounds, rocks, barriers, road trains... (data-driven)
    Ramp.js                 Jump ramp (launch / clip the edge / too-slow hop); big red-bordered river bank ramps
    RoughPatch.js           Off-road rubble zone (slows + shakes)
    Kangaroo.js             Kangaroos hopping across the road
    Pothole.js              Potholes (small speed loss, brief light wobble, tiny damage - flavour, not punishment)
    Pickup.js               Pickups: zone snacks, turbo canister, oil, spikes, ammo
    Enemy.js                Zone enemies
    CopCar.js               One cop car: chases its spot from the gap, boxes in, rams, shoots, botches jumps, wrecks
    River.js                Croc river: crocs in the water on the dirt sides, water test
  world/
    RoadPath.js             The road shape as pure functions of distance (curves, slope, difficulty)
    Road.js                 Draws red dirt everywhere, lilac bitumen, lines, rivers and bridge decks in strips
    Scenery.js              Distant backdrop scenery far beyond the soft limit
    Zones.js                Eight-zone lap, palettes, time of day
    Weather.js              Per-zone weather (grip only, never a slowdown)
    Lighting.js             Day/night veil, headlights, cop light on the road
    Spawner.js              Spawns moving traffic, ramps, roos, dirt scenery, rivers and potholes ahead
  sim/
    Simulation.js           Fixed-timestep gameplay core (browser + Node)
    replay.js               Headless replay verifier
    weekly.js               Weekly seed schedule
    verifySeed.js           Fairness / layout check for a candidate seed
  chain/
    config.js               XPR Network, token, pot account, split, paid-runs switch
    webauth.js              WebAuth connect / restore / disconnect
    split.js                95 / 5 / 0 entry split
    payout.js               Weekly pot distribution rounding
    week.js                 UTC Monday round boundaries
    gate.js                 18+ acceptance per account
    payload.js              submitrun action payload
    tables.js               On-chain pot table reads
  systems/
    CameraRig.js            Locked camera, speed zoom-out, shake
    PursuitPressure.js      The chase gap / pace
    CopManager.js           Spawns cops from the gap, boxed-in BUSTED meter, oil / spikes drops, the gun, kill scores
    Airborne.js             Reusable jump state (air time, height) for any vehicle
    Particles.js            Pooled smoke / dust / sparks / flames
    SkidMarks.js            Fading snake skids (black on bitumen, dust on dirt)
    bus.js                  Tiny event bus (game -> HUD popups)
    Audio.js                Web Audio: engines, squeal, per-zone music, boss-theme hook
    BossGate.js             Zone-end music phases
    BossFight.js            Eight zone bosses
    EnemyManager.js         Zone enemy packs and thrown hazards
  input/
    touchState.js           Shared touch input state
    touchLayout.js          Movable touch buttons, portrait / landscape
    touchMap.js             Pointers to discrete driving actions
    bindings.js             Rebindable keys and controller buttons
    gamepad.js              Web Gamepad polling and analog deadzone
    compose.js              Keyboard + touch + controller into the replay bitmask
    runtime.js              Controller connect toasts and shared polling
  ui/
    ControlsMenu.js         Controls menu (title and pause)
    TouchOverlay.js         On-screen driving buttons and layout editor
  art/textures.js           All placeholder textures (van, cars, props, ramp...)
  art/plate.js              The big GETAWAY number plate (title + game over)
  utils/math.js             clamp / lerp / damp / hash...
```

## How it works (short version)

- **World**: distance `d` grows as you drive up the screen (world y = -d). The road centre is a sum of slow sine waves
  of `d` (`RoadPath.centerX`), so everything (road, scenery, traffic, spawner) agrees on where the road is.
- **Driving**: the van has a *heading* (where the nose points) and a *velocity* (where it really goes). **Grip** pulls the
  velocity toward the heading. Handbrake eases the tail out and keeps your speed, so a left-right link stays smooth.
  The dirt road lowers grip without lowering speed. `RoadPath.dirtCenterX` is the second road.
- **Camera**: locked to the van; it zooms out with speed (and turbo) so you still see enough road ahead.
- **Collisions**: every `Entity` belongs to a group (`solid`, `ramp`, `zone`, `hazard` = potholes, reserved `pursuer`).
  `EntityManager.query(group, rect)` finds overlaps. Airborne = no ground collisions.
- **Pursuit**: `PursuitPressure` compares your forward speed to `paceAt(distance)` each frame. `CopManager` reads the
  gap to decide how many cops chase and where each wants to be; each `CopCar` drives toward that spot, capped at
  `COPS.maxSpeed` (below the van's top speed).

## Tuning

Everything lives in `src/config.js`. Good places to start: `CAR` (speeds, steering), `DRIFT` (grip, kick, points,
boost), `TURBO`, `PURSUIT` (`paceStart`, `paceEnd`, `shrinkRate`), `CAMERA.zoomFast` (how far it zooms out at speed),
`ROAD` (lane count / width / off-road width), `COLORS` / `TOPEND_COLORS` (palettes), `CURVES`, `AIR` / `RAMP`
(`bigAirMult` for river bank ramps), `SPAWN`, `OFFROAD`, `OUTBACK` (soft limit), `ROO`, `ROADTRAIN`, `ZONES`,
`RIVER`, `POTHOLE`, `PICKUP`, `STARTER` (opening oil / spikes / ammo), `COPS` (speeds, boxing in, bust time, shooting, jump fail chances, gear, kill scores), `LAUNCH` (drag-start countdown), `HUD.speedToKmh` / `HUD.pixelsPerMeter` (kept consistent: pixelsPerMeter = 3.6 / speedToKmh).

## XPR Network and the community pot

All chain settings live in `src/chain/config.js`. Swap `NETWORK`, `POT_ACCOUNT`, and
`TOKEN_CONTRACT` there when the dedicated pot account and minted GETAWAY token exist.
Leave `PAID_RUNS_ENABLED` false until a tiny test week has settled.

The pot contract scaffold and the locking guide are in [`contracts/getawaypot/README.md`](contracts/getawaypot/README.md).
The pot account should be its own XPR account, separate from any personal wallet.

### How to test WebAuth and the 18+ gate

1. `npm run dev` and open the title screen. Practice still starts with Space / tap and needs no wallet.
2. Click **CONNECT WEBAUTH**. Approve or cancel. Cancel leaves free play unchanged. Reload to confirm a saved session restores.
3. Click **POT**. The panel should say preview / not yet live while paid runs are off.
4. Click **PAID POT** with no wallet: the game asks you to connect, and Practice stays available.
5. After connecting, **PAID POT** opens the 18+ modal. The run does not start until the box is ticked.
   For a dry-run without a live WebAuth account, open `?dev=1&wallet=testdriver`. That marks a local test account as connected so the 18+ gate can be reviewed.
6. Finish a connected weekly or paid dry-run. Game over shows the packaged submission status.
7. `?dev=1`, pause, and use **RESET 18+** to review the gate again.

## Next steps

1. Mint GETAWAY, deploy `contracts/getawaypot` to a dedicated account, run a tiny test week, then set `PAID_RUNS_ENABLED` true in `src/chain/config.js`.

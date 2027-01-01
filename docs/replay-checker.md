# Replay score checker

GETAWAY records a compact replay for every finished run. A later weekly pot can re-run that replay on a normal computer, with no game server of our own, and keep only scores that match exactly.

## What a replay contains

Each finished run stores:

- the game version
- the weekly seed (and week id, when the run used the weekly seed)
- the per-tick input log (only the moments the buttons changed)
- the final score, distance, and zone
- a SHA-256 hash that ties those pieces together

The live game writes this into the run proof (`getaway.runLog`). The same layout is what `npm run verify-replay` reads.

## What the checker does

```bash
npm run verify-replay -- path/to/replay.json
npm run verify-replay -- path/to/folder
```

The checker is a Node program. It does not open a browser. It:

1. Rebuilds the hash and rejects a replay whose contents were edited.
2. Starts the same 60 Hz simulation from the recorded seed.
3. Feeds the recorded inputs, tick by tick.
4. Accepts the run only when score, distance, zone, and tick count match the claim exactly.

Anything that does not match is rejected. There is no partial credit and no manual review step.

## Automatic flags

A replay is also rejected when it shows:

- a tampered game version, seed, or hash
- a claimed speed above the 666 km/h hard cap, or a replayed speed above that cap
- a skipped zone (the car jumped more than one zone in a single step)
- duplicate copies of the same replay in a submitted folder
- bot-like inputs: perfectly even timing, zero reaction variance, or button changes faster than a person can make

These input checks are automatic heuristics. A very steady human is unlikely to hit them; a script that taps every frame will.

## Limits

The checker proves that **this input log produces this score on this version**. It does not, by itself, stop one person from using several wallets or several devices. That still needs the later wallet, ticket, and one-entry rules on the pot contract.

It also cannot see a player who writes a bot that drives with human-like timing and then submits the honest replay of that bot. Input flags catch the obvious scripts. The seeded replay still stops edited scores.

Practice runs and `?dev=1` runs stay ineligible for competitive submission.

## Running it with no server of our own

`.github/workflows/verify-replays.yml` is a sample GitHub Actions workflow. Point it at a folder of submitted `.json` replays. GitHub runs the checker and fails the job if any file is rejected. That is enough to verify a batch without hosting our own machine.

© 2026 Bendrover. All rights reserved.

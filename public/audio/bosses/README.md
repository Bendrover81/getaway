# Boss voice one-liners

Ready-to-drop slots for a short funny line when each boss arrives.
The game ships with every slot **disabled**, so it never requests a missing clip.

## Drop a clip

1. Record or export a short one-liner as `.ogg` or `.mp3`.
2. Copy the file into this folder (`public/audio/bosses/`).
3. Open `manifest.json` and enable that boss. Example for Big Kev:

```json
"kev": { "enabled": true, "file": "big-kev.ogg" }
```

4. Reload the game. The clip plays on that boss intro.
   Mute (`M`) and the **SFX (Engine & Chase)** slider both apply.

Leave `"enabled": false` and `"file": ""` for any boss you have not recorded yet.

## Suggested file names

| Boss | Id | Suggested file |
|------|----|----------------|
| 1 Big Kev | `kev` | `big-kev.ogg` |
| 2 Sergeant Swoop | `swoop` | `sergeant-swoop.ogg` |
| 3 Ronnie the Roo | `ronnie` | `ronnie-the-roo.ogg` |
| 4 Duke and the Dingo Riders | `duke` | `duke-dingo-riders.ogg` |
| 5 The Warlord | `warlord` | `the-warlord.ogg` |
| 6 Barry and Beryl | `barry` | `barry-and-beryl.ogg` |
| 7 Rage Reg | `reg` | `rage-reg.ogg` |
| 8 Road Hog | `roadhog` | `road-hog.ogg` |

Keep the lines short (about 1–2 seconds). The intro banner lasts about 2.2 seconds and never covers the road ahead.

© 2026 Bendrover. All rights reserved.

# In-car radio

Drop your own songs here. No code changes are required.

The playlist ships **empty**. The radio stays quietly off, with no missing-file requests, until you add tracks.

## Add songs

1. Export each song as `.ogg` or `.mp3`. Use only tracks you have the rights to play.
2. Copy the audio files into this folder (`public/radio/`).
3. Open `playlist.json` and add one entry per song:

```json
{
  "tracks": [
    { "title": "Night Highway", "file": "night-highway.ogg" },
    { "title": "Red Dust Run", "file": "red-dust-run.mp3" }
  ]
}
```

4. Save the file and reload the game.
5. Press **R** (or tap the radio button) to start the radio. Press again to skip to the next track.
   Rebind Radio in the **Controls** menu if you want a different key.
6. Set **Music (Radio)** and **SFX (Engine & Chase)** on pause or in Controls.
   Both levels are saved on this device. Mute (`M`) silences radio and chase audio together.

If `playlist.json` has `"tracks": []`, pressing **R** shows a tiny toast:
`Radio empty — drop songs in public/radio/`

Keep titles short so the toast stays out of the driving view.

© 2026 Bendrover. All rights reserved.

# Film delivery checks

The two original short films have 30 fps wide and portrait edits. Mobile shots reframe the 3D cameras, typesetting and real interface panels. Neither cut needs WebGL for playback.

| Asset | Pixels | Frames | Runtime | Size in bytes |
| --- | --- | --- | --- | --- |
| queen.mp4 | 1920 × 1080 | 2520 | 84 s | 37133800 |
| queen-portrait.mp4 | 960 × 1200 | 2520 | 84 s | 24847870 |
| fourth.mp4 | 1920 × 1080 | 840 | 28 s | 12652271 |
| fourth-portrait.mp4 | 960 × 1200 | 840 | 28 s | 7900581 |

## Media

- HyperFrames 0.10.82 checked all four compositions. The review snapshots include a transition at 25.2 seconds in the long film. The brief lime wipe is deliberate. Additional proof sheets and extracts from the encoded movies cover the individual shots.
- FFprobe confirmed H.264, yuv420p, the exact frame counts and runtimes, stereo AAC at 48 kHz and the MP4 index before the media payload. Each master decoded in full with FFmpeg error checking enabled.
- FFmpeg’s EBU R128 measurements on the encoded tracks were −21.1 LUFS integrated and −1.2 dBTP for the longer film, and −20.3 LUFS and −1.3 dBTP for the shorter one. Both versions of each film use the same mix.
- English and Bengali VTT timings match and remain inside each film. The studies use the positions after the queen capture and before pawn promotion. The original film still opens the smothered mate.

## Browser verification

The exported site was tested under the GitHub Pages base path using installed Chrome. The desktop and touch projects exercised media loading, byte ranges, a deliberately failed request, retry, English and Bengali captions, audio opt-in, native playback, chapter seeking, cinema mode, Escape, the final study link and the route back. Additional checks at 320, 390, 768 and 1366 CSS pixels covered offscreen pausing, layout, responsive source selection and replay. A second pass confirmed the Bengali dialog shows only one track.

To repeat the browser tests after a website build use `npm run test:browser` with the same `NEXT_PUBLIC_BASE_PATH`. Set `PLAYWRIGHT_CHANNEL=chrome` for a local Chrome build with H.264 and AAC support. Browser builds without those codecs still verify loading, file serving, failure recovery UI and study navigation, and skip decoder-dependent checks.

Phone and tablet checks used browser emulation. Physical-device battery measurements, calibrated listening, real mobile network conditions and independent creative approval remain outside these results. The online game and server-backed study scenes require the corresponding services. The film does not establish deployment of those services on static hosting.

# Film delivery checks

## The last exit

An etched black king comes into focus between its own pawns. The viewer sees one check fail, returns to move 35 and gets a chance to change the outcome. The same square g2 turns from amber to ice blue when the two paths cross. The first-person treatment was set aside so the viewer could track both kings. The two-board treatment appears only at the payoff.

Both HyperFrames checks passed. The 35-frame proofs for each cut, review sheets and sample ranges at 24.6–26.1 and 39.95–45.6 seconds informed these changes.

- 8.17 s. Shortened the orbit so the blurred foreground king clears the black king.
- 25.4 s. Lifted and widened the camera during the rook vault, retaining the two distinct landings.
- 39.9 s. Corrected the comparison copy and kept the two portrait boards stacked at the same scale.
- The closest crop is the escape at 13.889 s. The wood runs past the sides by design. The frame warning is expected. The second warning concerns a 400 ms mesh download retry that runs only during loading, before the first frame.
- The rule shot is the densest. Captions spell out all five square checks in the four-second hold. The interactive lesson provides more reading time.

| Asset | Pixels | Frames | Runtime | Size in bytes |
| --- | --- | --- | --- | --- |
| castle.mp4 | 1920 × 1080 | 1500 | 50 s | 29275108 |
| castle-portrait.mp4 | 960 × 1200 | 1500 | 50 s | 19970025 |

Both edits decoded in full. FFprobe confirmed H.264, yuv420p, a front-loaded index and 48 kHz stereo AAC. The mix measured −23.0 LUFS integrated with a loudness range of 8.7 LU and a true peak of −1.5 dBTP. The winding, reversal and separate king and rook impacts come from the original synthesis in `sound.py`.

The frame audit sampled all 3,000 decoded frames at review resolution. Neither version contained a near-black frame or a pair of identical consecutive frames. The lowest mean luminance was 31.25 in the wide edit and 37.51 in portrait on the 0–255 scale. Contact sheets cover two frames in each of the twelve shots for both edits.

Desktop and touch Chrome checks reached the question at 20.8 seconds, followed the alternative 35.Rf1+ Kg2, reset the position, and played 35.O-O#. Both pieces reached their target squares. Only the unassisted solution advanced the programme. The same position was checked in Training and with the on-device ChessMind engine.

## Earlier studies

These three original films have 30 fps wide and portrait edits. They run 158 seconds and join the original 22-second study. Mobile shots reframe the 3D cameras, typesetting and real interface panels. Playback uses standard video without WebGL.

| Asset | Pixels | Frames | Runtime | Size in bytes |
| --- | --- | --- | --- | --- |
| queen.mp4 | 1920 × 1080 | 2520 | 84 s | 37133800 |
| queen-portrait.mp4 | 960 × 1200 | 2520 | 84 s | 24847870 |
| fourth.mp4 | 1920 × 1080 | 840 | 28 s | 12652271 |
| fourth-portrait.mp4 | 960 × 1200 | 840 | 28 s | 7900581 |
| passing.mp4 | 1920 × 1080 | 1380 | 46 s | 22931211 |
| passing-portrait.mp4 | 960 × 1200 | 1380 | 46 s | 14881553 |

## Media

- HyperFrames 0.10.82 checked all six compositions. The review snapshots include a transition at 25.2 seconds in the long film. The brief lime wipe is deliberate. Additional proof sheets and extracts from the encoded movies cover the individual shots.
- FFprobe confirmed H.264, yuv420p, the exact frame counts and runtimes, stereo AAC at 48 kHz and the MP4 index before the media payload. Each master decoded in full with FFmpeg error checking enabled.
- FFmpeg’s EBU R128 measurements on the encoded tracks were −21.1 LUFS integrated and −1.2 dBTP for *The price of a queen*, −20.3 LUFS and −1.3 dBTP for *The fourth choice*, and −21.0 LUFS and −1.6 dBTP for *The vanishing pawn*. Both versions of each film use the same mix.
- English and Bengali VTT timings match and remain inside each film. The studies use the positions after the queen capture, before pawn promotion and immediately after 24…d5. The original film still opens the smothered mate.

- The 2,760 decoded frames of *The vanishing pawn* contained no identical consecutive frames or near-black frames at review resolution. We checked two frames per shot in each aspect ratio, including the rack focus, off-square capture and discovered check.

## Browser verification

The exported site was tested under the GitHub Pages base path using installed Chrome. The desktop and touch projects exercised media loading, byte ranges, a deliberately failed request, retry, English and Bengali captions, audio opt-in, native playback, chapter seeking, cinema mode, Escape, the final study link and the route back. Additional checks at 320, 390, 768 and 1366 CSS pixels covered offscreen pausing, layout, responsive source selection and replay. A second pass confirmed the Bengali dialog shows only one track.

Interactive screening checks cover all five studies, deferred video metadata, skipping a question, replay, progressive hints, nested promotion dialogs, stalemate, shared Training progress, resuming on the original video and a failed board script. Separate WebGL runs injected a single 503, a persistent 503 and a permanent 404 on the rook model. A single retry recovered the first case. Classic remained playable in the other two.

To repeat the browser tests after a website build use `npm run test:browser` with the same `NEXT_PUBLIC_BASE_PATH`. Set `PLAYWRIGHT_CHANNEL=chrome` for a local Chrome build with H.264 and AAC support. Browser builds without those codecs still verify loading, file serving, failure recovery UI and study navigation, and skip decoder-dependent checks.

Phone and tablet checks used browser emulation. Physical-device battery measurements, calibrated listening, real mobile network conditions and independent creative approval remain outside these results. The online game and server-backed study scenes require the corresponding services. The film does not establish deployment of those services on static hosting.

# ROOKAXIS launch film

ROOKAXIS is a browser chess workspace. The film follows a local game into review,
using the website's own piece set, board palette and tool labels. The angle is
quiet concentration: one board, then the tools to understand the next move.

## Inspection rubric

1. Product: play, learn, study and review chess in a browser.
2. Strongest grounded claim: a complete chess workspace, with local tools available on the static website.
3. Visual hook: the actual two-ink chess pieces on sage squares against near-black and acid green.
4. UI material: Desk, PlayGame, Review, Board and ChessPieceSvg source; recreated for a readable film frame.
5. Shortest satisfying duration: 20 seconds at 1920×1080, 30 fps.
6. Tone: polished; editorial chess study, restrained motion and generous holds.
7. Audio: intentional silence. The composition is designed to be legible with sound off; no external music, SFX, narration or paid generation.
8. Caption: ROOKAXIS brings play, practice and game review into one browser chess workspace. Make your next move.
9. Flow: open pass-and-play → e4, e5, Nf3 → follow the same position in review.

## Visual identity

LOOK: background #0b0c0b; paper #f2f3ed; acid #c3f952; muted #b1b3ad;
sage board #c7cdb8 / #7e8b68; Geist display 700 at 112px; body Geist 400 at
32px; Instrument Serif italic 400 for editorial emphasis; 96px exterior margin.
BANNED: invented backend availability, model quality scores, fake user data,
extension promotion, abstract particles, flashing transitions and unreadably fast copy.

## Storyboard

1. **The board — 0–4s.** “One board. Your next move.” Beside the actual source
   piece set in its opening position. Hook is already visible at frame zero;
   headline settles in 0.45s. Product wordmark and browser-workspace label persist.
2. **Play — 4–11s.** A source-grounded pass-and-play interface. White plays e4 at
   1.0s in the scene, Black replies e5 at 2.5s, White plays Nf3 at 4.0s. A move
   list reveals each move with the action. “Make a move. Keep the game.” holds
   beside the board. Only local play is depicted; player labels are White / Black.
3. **Understand — 11–16s.** The exact same three-move position in Review. The
   move list highlights Nf3 and a study line names “Open game · 1. e4 e5 2. Nf3”.
   “Play. Practice. Review.” reveals in sequence with at least 2s of collective
   reading time. No invented evaluation or engine recommendation is shown.
4. **Your move — 16–20s.** ROOKAXIS wordmark, “A clearer view of chess.” and
   “Open the chess workspace”. The live Pages /play/ URL holds for over 3s.

Entrances use 0.35–0.55s moves with power3.out; transitions are clean cuts.
All animation is deterministic and seek-safe. No audio-coupled moments.
Poster: a settled frame at 8.7s, showing the board and move history. Replace
only frame zero with this image after rendering; preserve 600 frames and 20s.

## Delivery

Rendering and checks run on GitHub Actions, as explicitly requested. The workflow
retains the MP4, JPEG poster, snapshots, check report, source and share copy.
No social publishing or external usage/feedback messages are part of this task.

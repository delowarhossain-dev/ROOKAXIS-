# Film and interactive board production

Six films run for four minutes and forty-six seconds. The original 22-second study is joined by **The price of a queen** (84 seconds), **The fourth choice** (28 seconds), **The vanishing pawn** (46 seconds), **The last exit** (50 seconds) and **Counterpoint** (56 seconds). Each new film has a separately composed portrait cut. All five use the [shared board set](../lib/studio-set.ts), the website’s 3D chess models and real legal continuations. The longer film uses captures of the local application and labels the features that need a server. It shows a research candidate as experimental.

See the [production source and shot list](../scripts/art/cinema/SPEC.md) for the workflow and [review notes](../scripts/art/cinema/REVIEW.md) for the tests. Production used local resources. No paid media service ran. Human art direction approval and measurements on a physical midrange handset remain open.

In **The vanishing pawn** the camera follows the fifth rank from a rook to a king. Black advances a pawn two squares. A ghost marks the square it crossed, and a plume of particles traces the pawn captured on a different square. The study, game film and ChessMind explanation share the position after Black’s move, including the one-turn en passant right.

In **The last exit**, contoured sections of the black king reveal the position. A checking rook lands on f1 twice. The first time Black escapes, the second time White castles. A rewind and two moving boards explain why the result changes. The wrong check is playable, including the forced reply. Each board can reset the castling right and ChessMind can verify the difference from the original position.

In **Counterpoint**, a mechanical hammer strikes two strings. One follows the first rank and the other follows the knight. The player first sees a two-move win and can then try to end the same game in a single move. Two attempts to defend illustrate why answering one check leaves the other in place. The board faces Black from the question through the final study. See the [instrument and shot timings](../scripts/art/cinema/COUNTERPOINT.md).

## Optional interactive screenings

Each film has a question frame and a reveal. **Pause and solve** opens a legal board in the player after the question. Playback stays uninterrupted by default. Add `&solve=1` after the film ID in a link to enable the pause for that screening.

| Film ID | Pause (s) | First answer frame (s) | Decision |
| --- | ---: | ---: | --- |
| `queen` | 26.60 | 28.00 | Recover from the queen capture |
| `fourth` | 4.70 | 5.98 | Choose the promotion |
| `square` | 1.60 | 3.00 | Force the only reply |
| `passing` | 13.40 | 15.40 | Use the one-turn capture right |
| `castle` | 20.80 | 23.00 | Give check and guard g2 |
| `duet` | 26.20 | 29.00 | Find the immediate win as Black |

The video stays mounted while the board is active. Viewers can resume before finishing a puzzle, and the board has a retry and a way back to the film if its script fails to download. Position, reply and progress handling are shared with Training.

The original direction below provides the criteria for further editions.

## Narrative and deliverables

Target a 70–90 second master plus a separately composed portrait version. Start with a close material study, then follow a single player through the real product: legal play and clocks; game review with disclosed move classifications; puzzles and training; local variants and club tools; study notebooks; recoverable online accounts and games; verified bilingual study; and the research system with a visible experimental status. End on a real playable board and a clear browser-play action. The extension download is one action within the product, not the whole narrative.

Use actual UI captures or source-rendered interface scenes for supported features. Label planned features and never depict a withheld candidate as a production model. Avoid invented ratings, fabricated opponents or player counts, simulated production uptime and claims of parity with every Chess.com/Lichess feature. Show the actual expanded platform in the animatic before spending on final lighting and rendering.

Deliver scene sources, asset/license inventory, shot list and timing, low-cost animatic, approved look frames, master, portrait composition, captions in English and Bengali, posters and web encodes. Preserve legal chess positions and test every animated move. Each film chapter should connect to a working product route.

## Interactive board quality

Bring the browser board closer to the film through deliberate geometry and materials: consistent piece silhouettes, bevel highlights, readable eyes/mane/crown details, physical wood grain scale and orientation, metal/ivory response, board edge/inlay construction, contact shadows and controlled lighting. Prioritize square and piece readability over decorative effects. Keep legal markers, selection and check visible in all palettes. Preserve keyboard, touch, board flip, reduced motion and the playable 2D fallback.

Approve comparable stills of film and browser board under matched cameras before claiming visual parity. Measure loading size, frame time, memory and battery behavior on a midrange mobile device. Use compressed meshes/textures, a capped pixel ratio, visibility suspension and settled rendering. A cinematic still is not proof of playable performance.

## Motion, sound and acceptance

Use a consistent motion system: purposeful camera arcs, move anticipation/contact/settle, editorial transitions and typography tied to the product sequence. Avoid adding unrelated particles or constant movement to inflate perceived complexity. Produce a coherent sound treatment with original or properly licensed nonmusical piece/board/clock/interface sounds, user control and a muted initial screening. Any music must follow the applicable music-generation and licensing workflow; this brief does not authorize fetching commercial recordings.

Acceptance requires an approved animatic and look frames, desktop and mobile playback/seek/replay tests, captions and explicit sound control, no protected/private account information in captures, no false capability claims, tested legal positions, and a board comparison showing detail and performance together. Final credit budget and specialist assignment remain explicit production decisions.

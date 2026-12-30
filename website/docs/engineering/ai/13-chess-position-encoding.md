# 13. Chess Position Encoding Specification

## Rules representation

FEN plus move history is the canonical study input, with UCI for machine moves and verified SAN for display. FEN includes side, castling, en-passant and halfmove state, but cannot establish earlier repetition. Standard positions must pass python-chess validity; the Rust live service independently uses shakmaty. Never accept an LLM's legal-move list or outcome as authority.

Implemented `position.inspect` returns normalized FEN, `turn` as `white|black`, integer `legalCount`, Boolean `inCheck`/`terminal`, nullable result and sorted legal UCI moves. Study facts treat claimable draws as terminal with `claim_draw=True`. This is a study convention; the live protocol retains explicit draw claims and full persisted history. The existing worker uses `w|b` and a nullable terminal result, so an adapter must translate rather than silently mix contracts.

## Neural research representation

For a new policy model, version a tensor specification before training: twelve piece planes, side, castling, legal en-passant, normalized halfmove context and explicitly available history. Choose one fixed orientation and record the inverse transform for UCI. A legal-action mask must cover castling and all promotion pieces; no modulo or nearest-move fallback. Record action-vocabulary hash with weights.

Acceptance round-trips castling/en-passant/underpromotion from both colors, preserves turn under transforms and rejects illegal decoded moves. Existing CNN encoding is historical research, not evidence that this future representation has been trained or compared.

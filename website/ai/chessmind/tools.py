"""Offline, allowlisted chess tools. This module is not an HTTP or model gateway.

An eventual authenticated gateway must derive live-game eligibility from the
account service before dispatch. No tool has shell, file-path or network inputs.
"""
import argparse
import json
import sys
from typing import Annotated, Literal, Union

import chess
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError

from .retrieval import retrieve


class StrictInput(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)


class PositionInput(StrictInput):
    fen: str = Field(min_length=15, max_length=150)


class ReplayInput(PositionInput):
    moves: list[str] = Field(min_length=1, max_length=24)


class SearchInput(StrictInput):
    query: str = Field(min_length=1, max_length=4000)
    locale: Literal['en', 'bn'] = 'en'
    limit: int = Field(default=3, ge=1, le=6)


class InspectCall(StrictInput):
    tool: Literal['position.inspect']
    input: PositionInput


class ReplayCall(StrictInput):
    tool: Literal['line.replay']
    input: ReplayInput


class SearchCall(StrictInput):
    tool: Literal['knowledge.search']
    input: SearchInput


ToolCall = Annotated[Union[InspectCall, ReplayCall, SearchCall], Field(discriminator='tool')]
CALL = TypeAdapter(ToolCall)


def valid_board(fen: str) -> chess.Board:
    board = chess.Board(fen)
    if not board.is_valid():
        raise ValueError('Enter a valid standard chess position')
    return board


def position_facts(board: chess.Board) -> dict:
    outcome = board.outcome(claim_draw=True)
    return {'fen': board.fen(), 'turn': 'white' if board.turn else 'black',
            'legalCount': board.legal_moves.count(), 'inCheck': board.is_check(),
            'terminal': outcome is not None, 'result': outcome.result() if outcome else None}


def execute(raw: dict) -> dict:
    call = CALL.validate_python(raw)
    if isinstance(call, SearchCall):
        result = retrieve(call.input.query, call.input.locale, call.input.limit)
    else:
        board = valid_board(call.input.fen)
        if isinstance(call, InspectCall):
            result = {**position_facts(board), 'legalMoves': sorted(move.uci() for move in board.legal_moves)}
        else:
            verified = []
            for uci in call.input.moves:
                if board.is_game_over(claim_draw=True):
                    raise ValueError('Cannot continue a terminal or draw-claimable study line')
                move = chess.Move.from_uci(uci)
                if move not in board.legal_moves:
                    raise ValueError('Illegal move in study line: ' + uci)
                verified.append({'uci': move.uci(), 'san': board.san(move)})
                board.push(move)
            result = {'moves': verified, 'position': position_facts(board)}
    return {'tool': call.tool, 'schemaVersion': 1, 'result': result}


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('call', help='One JSON object with tool and input fields')
    args = parser.parse_args()
    try:
        print(json.dumps(execute(json.loads(args.call)), ensure_ascii=False, indent=2))
    except (ValueError, TypeError, ValidationError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()

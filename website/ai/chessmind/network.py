import chess
import numpy as np
import torch
from torch import nn

PLANES = 23
ACTIONS = 64 * 64 * 5

def encode(board: chess.Board, skill: int = 1500, seconds: float = 180) -> torch.Tensor:
    x = np.zeros((PLANES, 8, 8), dtype=np.float32)
    for square, piece in board.piece_map().items():
        x[(0 if piece.color else 6) + piece.piece_type - 1, square // 8, square % 8] = 1
    x[12] = float(board.turn)
    for i, (color, side) in enumerate([(chess.WHITE, True), (chess.WHITE, False), (chess.BLACK, True), (chess.BLACK, False)]):
        x[13+i] = float(board.has_kingside_castling_rights(color) if side else board.has_queenside_castling_rights(color))
    if board.ep_square is not None: x[17, board.ep_square // 8, board.ep_square % 8] = 1
    x[18] = min(board.halfmove_clock / 100, 1)
    x[19] = min(board.fullmove_number / 100, 1)
    x[20] = min(max(skill, 0), 3000) / 3000
    x[21] = min(seconds / 900, 1)
    x[22] = 1
    return torch.from_numpy(x)

def action(move: chess.Move) -> int:
    promotion = {None: 0, chess.KNIGHT: 1, chess.BISHOP: 2, chess.ROOK: 3, chess.QUEEN: 4}[move.promotion]
    return promotion * 4096 + move.from_square * 64 + move.to_square

class Residual(nn.Module):
    def __init__(self, width=24):
        super().__init__()
        self.layers=nn.Sequential(nn.Conv2d(width,width,3,padding=1),nn.GroupNorm(4,width),nn.SiLU(),nn.Conv2d(width,width,3,padding=1),nn.GroupNorm(4,width))
    def forward(self,x): return torch.nn.functional.silu(x+self.layers(x))

class ChessNetwork(nn.Module):
    """Original compact residual trunk with policy and next-move mistake heads."""
    def __init__(self):
        super().__init__()
        self.trunk=nn.Sequential(nn.Conv2d(PLANES,24,3,padding=1),nn.GroupNorm(4,24),nn.SiLU(),Residual(),Residual(),nn.Flatten(),nn.Linear(24*64,32),nn.SiLU())
        self.policy=nn.Linear(32,ACTIONS)
        self.mistake=nn.Linear(32,1)
    def forward(self,x):
        z=self.trunk(x)
        return self.policy(z),self.mistake(z).squeeze(-1)

def legal_candidates(model, board, skill=1500, seconds=180):
    legal=list(board.legal_moves)
    if not legal:return []
    with torch.inference_mode():
        logits,_=model(encode(board,skill,seconds).unsqueeze(0))
        scores=torch.softmax(logits[0,[action(m) for m in legal]],dim=0).tolist()
    return sorted([{"uci":m.uci(),"san":board.san(m),"probability":p} for m,p in zip(legal,scores)],key=lambda x:-x['probability'])[:5]

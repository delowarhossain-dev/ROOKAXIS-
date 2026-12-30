import asyncio
import hmac
import io
import json
import os
import pathlib
import secrets
import shutil
import time
import chess
import chess.engine
import chess.pgn
from fastapi import FastAPI, Header, HTTPException, Depends
from pydantic import BaseModel, Field

ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=pathlib.Path(os.getenv('CHESSMIND_DATA',str(ROOT/'.data'/'chessmind-v2')))
app=FastAPI(title='RookAxis verified study worker',docs_url=None,redoc_url=None,openapi_url=None)
semaphore=asyncio.Semaphore(1)

def authenticate(x_worker_secret: str=Header(default='')):
    configured=os.getenv('AI_WORKER_SECRET','')
    if len(configured)<24 or not hmac.compare_digest(configured,x_worker_secret):raise HTTPException(401,'Worker authentication required')

def engine_command():
    explicit=os.getenv('STOCKFISH_PATH')
    if explicit:return [explicit]
    native=shutil.which('stockfish')
    if native:return [native]
    js=ROOT/'node_modules/stockfish/bin/stockfish-19-lite-single.js'
    if js.exists():return [shutil.which('node') or 'node',str(js)]
    return None

def position(fen):
    try:
        b=chess.Board(fen)
        if not b.is_valid():raise ValueError()
        return b
    except ValueError:raise HTTPException(422,'Enter a valid standard chess position')

class Analysis(BaseModel):
    fen:str=Field(max_length=150)
    locale:str=Field(default='en',pattern='^(en|bn)$')
    intent:str=Field(default='explain',pattern='^(explain|plan)$')

def analyze_verified(data):
    started=time.monotonic();board=position(data.fen);command=engine_command()
    if not command:raise HTTPException(503,'Stockfish is not installed')
    lines=[]
    if not board.is_game_over(claim_draw=True):
        with chess.engine.SimpleEngine.popen_uci(command,timeout=20) as engine:
            engine.configure({'Threads':1,'Hash':32})
            info=engine.analyse(board,chess.engine.Limit(time=.6,depth=16),multipv=min(3,board.legal_moves.count()))
        for row in info:
            b=board.copy();pv=[]
            for move in row.get('pv',[])[:12]:
                if move not in b.legal_moves:raise HTTPException(503,'Engine variation failed legal validation')
                pv.append({'uci':move.uci(),'san':b.san(move)});b.push(move)
            if not pv:continue
            score=row['score'].white();line={'uci':pv[0]['uci'],'san':pv[0]['san'],'cp':score.score(mate_score=100000),'pv':pv,'depth':row.get('depth',0)}
            if score.mate() is not None:line['mate']=score.mate()
            lines.append(line)
    bn=data.locale=='bn';terminal=board.outcome(claim_draw=True)
    if terminal:
        headline='অবস্থানটির খেলা শেষ।' if bn else 'This position has reached a result.'
        paragraphs=[('ফল: ' if bn else 'Result: ')+terminal.result()]
    else:
        best=lines[0]
        headline=('ইঞ্জিনের প্রথম পছন্দ: ' if bn else 'The engine’s first candidate: ')+best['san']
        paragraphs=[('এটি সীমিত গভীরতার Stockfish বিশ্লেষণ। চালটি খেলে প্রতিপক্ষের চেক, ঘুঁটি ধরা এবং সরাসরি হুমকি দেখুন।' if bn else 'This is a bounded Stockfish analysis. Play the candidate, then check your opponent’s checks, captures and direct threats.'),('যাচাই করা লাইন: ' if bn else 'Verified line: ')+' '.join(x['san'] for x in best['pv'][:6])]
    knowledge=json.loads((pathlib.Path(__file__).parent/'knowledge.json').read_text(encoding='utf-8'))
    entry=knowledge[0 if data.intent=='explain' else 1]
    paragraphs.append(entry[data.locale])
    policy=None;card_path=DATA/'network'/'active.json'
    if card_path.exists():
        import torch
        from .network import ChessNetwork,legal_candidates
        card=json.loads(card_path.read_text())
        # Withheld experimental weights are never presented as the active model.
        if card.get('promoted'):
            model=ChessNetwork();model.load_state_dict(torch.load(DATA/'network'/card['weights'],map_location='cpu',weights_only=True));model.eval()
            policy={'name':card['name'],'version':card['version'],'candidates':legal_candidates(model,board)}
    return {'fen':board.fen(),'turn':'w' if board.turn else 'b','terminal':terminal.result() if terminal else None,'engine':{'name':'Stockfish','depth':min((x['depth'] for x in lines),default=0),'lines':lines},'policy':policy,'coaching':{'headline':headline,'paragraphs':paragraphs,'focus':[],'sources':[{'id':entry['id'],'title':entry['title']}]},'trace':{'requestId':secrets.token_hex(12),'elapsedMs':round((time.monotonic()-started)*1000),'legalMoves':board.legal_moves.count(),'knowledgeVersion':'rookaxis-original-v2','coachMode':'verified-fallback'}}

@app.get('/v1/status',dependencies=[Depends(authenticate)])
def status():
    return public_status(DATA, bool(engine_command()))


def public_status(data, engine_available):
    # Public research metadata is independent of permission to serve a candidate.
    # Never send private artifact names, optimizer state, source rows or paths.
    def card_at(name):
        path=data/'network'/name
        if not path.exists():return None
        try:card=json.loads(path.read_text(encoding='utf-8'))
        except (ValueError,OSError):return None
        allowed=('name','version','architecture','parameters','trainedAt','trainingPositions','validationPositions','metrics','baseline','evaluation','config','datasetHash','split','stage','promoted','promotionRequirement')
        return {key:card[key] for key in allowed if key in card}
    active=card_at('active.json');candidate=card_at('candidate.json')
    coach={'mode':'verified-fallback','candidateAvailable':(data/'coach'/'adapter_config.json').exists(),'promoted':False}
    report=data/'coach'/'report.json'
    if report.exists():
        try:
            values=json.loads(report.read_text(encoding='utf-8'))
            for key in ('baseModel','baseRevision','architecture','stepsCompleted','trainableParameters','trainingExamples','goldenExamples','generationEvaluation','promotionNote'):
                if key=='generationEvaluation' and not isinstance(values.get(key),dict):continue
                if key in values:coach[key]=values[key]
        except (ValueError,OSError):pass
    return {'engine':{'name':'Stockfish','available':engine_available},'policy':active if active and active.get('promoted') else None,'candidate':candidate,'knowledge':{'count':6,'version':'rookaxis-original-v2'},'coach':coach,'identity':'account'}

@app.post('/v1/analyze',dependencies=[Depends(authenticate)])
async def analyze(data:Analysis):
    async with semaphore:return await asyncio.to_thread(analyze_verified,data)

class Contribution(BaseModel):pgn:str=Field(max_length=200000)
@app.post('/v1/data/validate',dependencies=[Depends(authenticate)])
def validate_data(data:Contribution):
    reader=io.StringIO(data.pgn);rows=[]
    for _ in range(50):
        game=chess.pgn.read_game(reader)
        if game is None:break
        if game.errors or game.headers.get('Variant','Standard')!='Standard':raise HTTPException(422,'Only valid standard games are accepted')
        board=game.board()
        if not board.is_valid():raise HTTPException(422,'Invalid starting position')
        for move in game.mainline_moves():
            if len(rows)>=2000:break
            if move not in board.legal_moves:raise HTTPException(422,'Illegal game move')
            rows.append({'fen':board.fen(),'move':move.uci()});board.push(move)
    return {'positions':rows}

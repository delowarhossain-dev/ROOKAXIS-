"""Bounded CC0 stream; no player names, identifiers or unused PGN headers are retained."""
import argparse
import hashlib
import io
import json
import pathlib
import random
import time
import chess
import chess.pgn
import requests
import zstandard

ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'.data'/'chessmind-v2'
SOURCE='https://database.lichess.org/standard/lichess_db_standard_rated_2013-01.pgn.zst'

def digest(value):return hashlib.sha256(json.dumps(value,sort_keys=True).encode()).hexdigest()
def collect(games=128,positions=5000):
    DATA.mkdir(parents=True,exist_ok=True);rows=[];seen=set();count=0
    # The connection closes at the cap. The multi-gigabyte source is never downloaded to disk.
    with requests.get(SOURCE,stream=True,timeout=(20,60)) as response:
        response.raise_for_status();reader=io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(response.raw),encoding='utf-8')
        for game_no in range(games):
            game=chess.pgn.read_game(reader)
            if game is None:break
            if game.errors or game.headers.get('Variant','Standard')!='Standard':continue
            count+=1;board=game.board()
            try:skill=round((int(game.headers.get('WhiteElo',1500))+int(game.headers.get('BlackElo',1500)))/2)
            except ValueError:skill=1500
            try:seconds=int(game.headers.get('TimeControl','180+0').split('+')[0])
            except ValueError:seconds=180
            game_id=digest({'moves':[m.uci() for m in game.mainline_moves()]})
            for ply,move in enumerate(game.mainline_moves()):
                fen=board.fen();key=' '.join(fen.split()[:4])
                if ply>=8 and key not in seen and len(rows)<positions:
                    seen.add(key);rows.append({'fen':fen,'move':move.uci(),'skill':skill,'seconds':seconds,'game':game_id,'gameOrder':game_no,'source':'lichess-cc0-2013-01','mistake':None})
                board.push(move)
            if len(rows)>=positions:break
    boundary=max(1,round(count*.8))
    for row in rows:row['split']='train' if row['gameOrder']<boundary else 'validation'
    # If the position cap was reached early, split by actual included game order.
    game_orders=sorted(set(r['gameOrder'] for r in rows));cut=game_orders[max(0,int(len(game_orders)*.8)-1)]
    for row in rows:row['split']='train' if row['gameOrder']<=cut else 'validation'
    path=DATA/'positions.jsonl';path.write_text(''.join(json.dumps(r)+'\n' for r in rows))
    registry={'source':SOURCE,'license':'CC0-1.0','licenseUrl':'https://database.lichess.org/','sourceId':'lichess-cc0-2013-01','createdAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'maxGames':games,'maxPositions':positions,'games':count,'positions':len(rows),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'personalData':'Player names, site identifiers, event headers and dates discarded. Only rating/time buckets retained.','split':'Chronological game order, final 20% held out, position key globally deduplicated','eligible':True}
    (DATA/'registry.json').write_text(json.dumps(registry,indent=2));print(json.dumps(registry,indent=2),flush=True)

def synthetic():
    coach=[];golden=[];knowledge=json.loads((pathlib.Path(__file__).parent/'knowledge.json').read_text(encoding='utf-8'))
    for split,count,seed,target in [('train',1000,7823,coach),('golden',200,913123,golden)]:
        rng=random.Random(seed)
        for family in range(count//2):
            board=chess.Board()
            for _ in range(rng.randint(8,64)):
                if board.is_game_over():break
                board.push(rng.choice(list(board.legal_moves)))
            legal=list(board.legal_moves)
            move=rng.choice(legal) if legal else None;candidate=move.uci() if move else None;san=board.san(move) if move else None
            for locale in ['en','bn']:
                item=knowledge[family%len(knowledge)]
                facts={'fen':board.fen(),'turn':'white' if board.turn else 'black','candidate':candidate,'san':san,'legalCount':len(legal),'verified':'python-chess legal validation; no engine strength assertion'}
                output={'headline':('একটি বৈধ চাল' if locale=='bn' else 'A legal candidate')+((': '+san) if san else ''),'explanation':item[locale],'candidate':candidate,'turn':facts['turn'],'source':item['id']}
                target.append({'id':f'{split}-{family}-{locale}','family':f'{split}-{family}','locale':locale,'facts':facts,'input':'Explain the verified facts in '+('Bengali' if locale=='bn' else 'English')+'. Return one JSON object. Facts: '+json.dumps(facts,ensure_ascii=False),'output':output})
    # Whole position families are isolated; remove any coincidental duplicate FEN from golden.
    train_fens={x['facts']['fen'] for x in coach};golden=[x for x in golden if x['facts']['fen'] not in train_fens]
    for name,rows in [('coach-train.jsonl',coach),('coach-golden.jsonl',golden)]:
        path=DATA/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in rows),encoding='utf-8')
    print(json.dumps({'coach':len(coach),'golden':len(golden),'license':'Original RookAxis examples','split':'Disjoint random-seed position families; both languages stay together'}),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--synthetic',action='store_true');parser.add_argument('--games',type=int,default=128);parser.add_argument('--positions',type=int,default=5000);args=parser.parse_args()
    if args.synthetic:synthetic()
    else:collect(min(args.games,256),min(args.positions,50000))

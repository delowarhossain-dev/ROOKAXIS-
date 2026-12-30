import argparse
import hashlib
import json
import math
import pathlib
import random
import time
import chess
import chess.engine
import numpy as np
import torch
from .network import ChessNetwork,encode,action,ACTIONS
from .dataset import DATA
from .worker import engine_command

def label(rows,limit):
    pending=[r for r in rows if r.get('mistake') is None]
    # Label an explicit bounded subset in each split, including the played human move.
    selected=[]
    for split in ['train','validation']:
        remaining=max(0,limit-sum(r['split']==split and r.get('mistake') is not None for r in rows))
        items=[r for r in pending if r['split']==split];random.Random(12).shuffle(items);selected+=items[:remaining]
    if selected:
        with chess.engine.SimpleEngine.popen_uci(engine_command(),timeout=30) as engine:
            engine.configure({'Threads':1,'Hash':32})
            for i,row in enumerate(selected):
                b=chess.Board(row['fen']);m=chess.Move.from_uci(row['move'])
                best=engine.analyse(b,chess.engine.Limit(time=.03))['score'].pov(b.turn).score(mate_score=100000)
                actual=engine.analyse(b,chess.engine.Limit(time=.03),root_moves=[m])['score'].pov(b.turn).score(mate_score=100000)
                row['mistake']=int(max(0,best-actual)>=150);row['lossCp']=max(0,best-actual);row['labelSearchMs']=30
        print(f'Stockfish labeled {len(selected)} positions (30ms bounded searches).',flush=True)

def tensors(rows):
    x=torch.stack([encode(chess.Board(r['fen']),r['skill'],r['seconds']) for r in rows]);y=torch.tensor([action(chess.Move.from_uci(r['move'])) for r in rows])
    legal=[torch.tensor([action(m) for m in chess.Board(r['fen']).legal_moves]) for r in rows]
    mistakes=torch.tensor([float(r['mistake'] or 0) for r in rows]);known=torch.tensor([r.get('mistake') is not None for r in rows]);return x,y,legal,mistakes,known

def evaluate(model,rows,frequencies,mean):
    x,y,legal,mistakes,known=tensors(rows);hits=[0,0];baseline=[0,0];ce=0.;bce=0.;preds=[]
    model.eval()
    with torch.inference_mode():
        for start in range(0,len(rows),32):
            logits,ms=model(x[start:start+32]);preds+=torch.sigmoid(ms).tolist()
            for j,raw in enumerate(logits):
                i=start+j;ids=legal[i];scores=raw[ids];prob=torch.softmax(scores,0);order=ids[torch.argsort(scores,descending=True)];base=ids[torch.argsort(frequencies[ids],descending=True)]
                hits[0]+=int(y[i] in order[:1]);hits[1]+=int(y[i] in order[:3]);baseline[0]+=int(y[i] in base[:1]);baseline[1]+=int(y[i] in base[:3])
                ce-=math.log(max(float(prob[(ids==y[i]).nonzero()[0]]),1e-9));basep=frequencies[ids]/frequencies[ids].sum();bce-=math.log(max(float(basep[(ids==y[i]).nonzero()[0]]),1e-9))
    def mistake_metrics(indices):
        selected=[i for i in indices if known[i]]
        if not selected:return {'n':0,'brier':None,'precision':None,'recall':None}
        tp=sum(int(preds[i]>=.5 and bool(mistakes[i])) for i in selected);fp=sum(int(preds[i]>=.5 and not bool(mistakes[i])) for i in selected);fn=sum(int(preds[i]<.5 and bool(mistakes[i])) for i in selected)
        return {'n':len(selected),'brier':sum((preds[i]-float(mistakes[i]))**2 for i in selected)/len(selected),'baselineBrier':sum((mean-float(mistakes[i]))**2 for i in selected)/len(selected),'precision':tp/(tp+fp) if tp+fp else None,'recall':tp/(tp+fn) if tp+fn else None}
    n=len(rows);return {'positions':n,'top1':hits[0]/n,'top3':hits[1]/n,'crossEntropy':ce/n,'illegalRate':0.,'baseline':{'top1':baseline[0]/n,'top3':baseline[1]/n,'crossEntropy':bce/n},'mistake':mistake_metrics(range(n)),'bySkill':{name:mistake_metrics([i for i,r in enumerate(rows) if lo<=r['skill']<hi]) for name,lo,hi in [('under1200',0,1200),('1200to1800',1200,1800),('over1800',1800,4000)]}}

def main(epochs=3,labels=32):
    torch.set_num_threads(3);torch.manual_seed(42);random.seed(42);np.random.seed(42)
    path=DATA/'positions.jsonl';rows=[json.loads(x) for x in path.read_text().splitlines()];label(rows,labels);path.write_text(''.join(json.dumps(r)+'\n' for r in rows))
    train=[r for r in rows if r['split']=='train'];val=[r for r in rows if r['split']=='validation']
    assert not {r['game'] for r in train}&{r['game'] for r in val};assert not {' '.join(r['fen'].split()[:4]) for r in train}&{' '.join(r['fen'].split()[:4]) for r in val}
    x,y,legal,mistakes,known=tensors(train);model=ChessNetwork();optimizer=torch.optim.AdamW(model.parameters(),lr=.001);freq=torch.ones(ACTIONS)
    for a in y:freq[a]+=1
    mean=float(mistakes[known].mean()) if known.any() else .5;started=time.monotonic()
    for epoch in range(epochs):
        model.train();order=torch.randperm(len(train));losses=[]
        for ids in order.split(32):
            optimizer.zero_grad();logits,ms=model(x[ids]);mask=torch.full_like(logits,-1e9)
            for j,i in enumerate(ids.tolist()):mask[j,legal[i]]=0
            loss=torch.nn.functional.cross_entropy(logits+mask,y[ids]);subset=known[ids]
            if subset.any():loss=loss+.5*torch.nn.functional.binary_cross_entropy_with_logits(ms[subset],mistakes[ids][subset])
            loss.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),1);optimizer.step();losses.append(float(loss.detach()))
        print(json.dumps({'epoch':epoch+1,'loss':sum(losses)/len(losses),'elapsedSeconds':round(time.monotonic()-started)}),flush=True)
    metrics=evaluate(model,val,freq,mean);version='rescnn-'+hashlib.sha256(path.read_bytes()).hexdigest()[:12];folder=DATA/'network';folder.mkdir(exist_ok=True);weights=version+'.pt';torch.save(model.state_dict(),folder/weights)
    promoted=metrics['top3']>metrics['baseline']['top3'] and metrics['top1']>=metrics['baseline']['top1'] and metrics['mistake']['n']>=100 and metrics['mistake']['brier']<=metrics['mistake']['baselineBrier']
    card={'name':'RookAxis Residual Policy','version':version,'architecture':'23×8×8 → 24-channel residual CNN (2 blocks) → 32 → 20480 policy + 1 mistake','parameters':sum(p.numel() for p in model.parameters()),'weights':weights,'trainedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'trainingPositions':len(train),'validationPositions':len(val),'metrics':{k:v for k,v in metrics.items() if k in ['top1','top3','crossEntropy','illegalRate']},'baseline':metrics['baseline'],'evaluation':metrics,'config':{'epochs':epochs,'learningRate':.001,'seed':42},'datasetHash':hashlib.sha256(path.read_bytes()).hexdigest(),'split':'Game chronological split; global FEN deduplication','stage':'beta' if promoted else 'experimental','promoted':promoted,'promotionRequirement':'Beat legal-move frequency baseline in top1/top3 and calibrated mistake Brier with at least 100 held-out labels. No Elo assertion.'}
    (folder/'candidate.json').write_text(json.dumps(card,indent=2));
    if promoted:(folder/'active.json').write_text(json.dumps(card,indent=2))
    print(json.dumps(card,indent=2),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--epochs',type=int,default=3);p.add_argument('--labels',type=int,default=32);a=p.parse_args();main(a.epochs,a.labels)

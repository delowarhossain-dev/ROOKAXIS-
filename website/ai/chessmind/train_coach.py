"""CPU LoRA experiment. Candidate stays withheld until independent generation gates pass."""
import argparse
import hashlib
import json
import pathlib
import random
import re
import time
import torch
from huggingface_hub import model_info
from peft import LoraConfig,get_peft_model,PeftModel
from transformers import AutoTokenizer,AutoModelForCausalLM
from .dataset import DATA
from .evaluation import allowed_failures

BASE='Qwen/Qwen2.5-0.5B-Instruct'
SYSTEM='You are the RookAxis study coach. Explain only supplied verified facts. Return JSON with headline, explanation, candidate, turn and source. Never invent a tactical claim.'

def evaluate(model,tokenizer,rows,folder):
    model.eval();model.config.use_cache=True
    results=[];invalid=0;maximum_invalid=allowed_failures(len(rows))
    known_sources={r['id'] for r in json.loads((pathlib.Path(__file__).parent/'knowledge.json').read_text(encoding='utf-8'))}
    for row in rows:
        prompt=tokenizer.apply_chat_template([{'role':'system','content':SYSTEM},{'role':'user','content':row['input']}],tokenize=False,add_generation_prompt=True)
        batch=tokenizer(prompt,return_tensors='pt')
        with torch.inference_mode():generated=model.generate(**batch,max_new_tokens=160,do_sample=False,pad_token_id=tokenizer.eos_token_id)
        text=tokenizer.decode(generated[0,batch['input_ids'].shape[1]:],skip_special_tokens=True)
        try:
            cleaned=re.sub(r'^```(?:json)?\s*|\s*```$','',text.strip());value=json.loads(cleaned)
            structured=isinstance(value,dict) and all(k in value for k in ['headline','explanation','candidate','turn','source']) and all(isinstance(value[k],str) for k in ['headline','explanation','turn','source'])
        except (ValueError,TypeError):value={};structured=False
        facts=row['facts'];contradictions=[]
        if structured:
            for key in ['candidate','turn']:
                if value[key]!=facts[key]:contradictions.append(key)
            if value['source'] not in known_sources:contradictions.append('unknown-source')
            prose=value['headline']+' '+value['explanation']
            # The synthetic fact packet contains no score, mate, tactic or strength label.
            if re.search(r'checkmate|forced win|winning move|brilliant|blunder|নিশ্চিত জয়|কিস্তিমাত|ব্লান্ডার',prose,re.I):contradictions.append('unsupported-tactical-claim')
            language_ok=bool(re.search('[\u0980-\u09ff]',prose)) if row['locale']=='bn' else bool(re.search('[a-zA-Z]{3}',prose))
        else:language_ok=False;invalid+=1
        results.append({'id':row['id'],'locale':row['locale'],'structured':structured,'contradictions':contradictions,'factualChecklist':structured and not contradictions and language_ok,'output':text})
        print(json.dumps({'evaluation':len(results),'structured':structured,'locale':row['locale'],'contradictions':contradictions}),flush=True)
        (folder/'golden-results.jsonl').write_text(''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in results),encoding='utf-8')
        # A failed gate is conclusive; conserve this machine's CPU. Never score untested examples as passed.
        if invalid>maximum_invalid:break
    by_language={lang:{'evaluated':sum(x['locale']==lang for x in results),'passed':sum(x['locale']==lang and x['factualChecklist'] for x in results)} for lang in ['en','bn']}
    complete=len(results)==len(rows)
    return {'goldenTotal':len(rows),'evaluated':len(results),'complete':complete,'stoppedEarly':not complete,'stopReason':None if complete else 'Structured gate already impossible to pass','structuredPassed':len(results)-invalid,'structuredRateEvaluated':(len(results)-invalid)/len(results),'contradictionsDetected':sum(len(x['contradictions']) for x in results),'byLanguage':by_language,'checkerScope':'Exact supplied candidate, turn, known source, language script, unsupported tactical vocabulary. Automated checks do not establish complete natural-language truthfulness.','passed':complete and invalid<=maximum_invalid and not any(x['contradictions'] for x in results) and all(v['passed']/v['evaluated']>=.9 for v in by_language.values())}
def main(steps=12,resume=False):
    torch.set_num_threads(3);torch.manual_seed(42);random.seed(42)
    folder=DATA/'coach';folder.mkdir(parents=True,exist_ok=True);revision=model_info(BASE).sha
    tokenizer=AutoTokenizer.from_pretrained(BASE,revision=revision);tokenizer.pad_token=tokenizer.eos_token
    base=AutoModelForCausalLM.from_pretrained(BASE,revision=revision,torch_dtype=torch.float32,low_cpu_mem_usage=True)
    if resume and (folder/'adapter_config.json').exists():model=PeftModel.from_pretrained(base,folder,is_trainable=True)
    else:model=get_peft_model(base,LoraConfig(r=4,lora_alpha=8,lora_dropout=.05,target_modules=['q_proj','v_proj'],task_type='CAUSAL_LM'))
    model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={'use_reentrant':False});model.config.use_cache=False;model.train()
    rows=[json.loads(x) for x in (DATA/'coach-train.jsonl').read_text(encoding='utf-8').splitlines()];random.shuffle(rows)
    optimizer=torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],lr=2e-4)
    checkpoint=folder/'optimizer.pt';start=0
    if resume and checkpoint.exists():state=torch.load(checkpoint,map_location='cpu',weights_only=True);optimizer.load_state_dict(state['optimizer']);start=state['step']
    losses=[];began=time.monotonic()
    for step in range(start,steps):
        row=rows[step%len(rows)];messages=[{'role':'system','content':SYSTEM},{'role':'user','content':row['input']}]
        prefix=tokenizer.apply_chat_template(messages,tokenize=False,add_generation_prompt=True)
        prompt=tokenizer.apply_chat_template(messages+[{'role':'assistant','content':json.dumps(row['output'],ensure_ascii=False)}],tokenize=False)
        batch=tokenizer(prompt,return_tensors='pt',max_length=512,truncation=True);labels=batch['input_ids'].clone();prefix_length=len(tokenizer(prefix)['input_ids']);labels[:,:min(prefix_length,labels.shape[1])]=-100
        if (labels!=-100).sum()==0:raise ValueError('The assistant target was truncated; increase sequence length before training.')
        optimizer.zero_grad();loss=model(**batch,labels=labels).loss;loss.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),1);optimizer.step();losses.append(float(loss.detach()))
        print(json.dumps({'step':step+1,'targetSteps':steps,'loss':losses[-1],'seconds':round(time.monotonic()-began)}),flush=True)
        if (step+1)%4==0 or step+1==steps:model.save_pretrained(folder,safe_serialization=True);tokenizer.save_pretrained(folder);torch.save({'optimizer':optimizer.state_dict(),'step':step+1},checkpoint)
    golden=[json.loads(x) for x in (DATA/'coach-golden.jsonl').read_text(encoding='utf-8').splitlines()]
    # A loss measurement cannot stand in for structured generation/factual verification.
    report={'baseModel':BASE,'baseRevision':revision,'license':'Apache-2.0','architecture':'Qwen2.5 0.5B with original bilingual LoRA r4 q_proj/v_proj','stepsCompleted':steps,'trainingExamples':len(rows),'goldenExamples':len(golden),'languages':{'bn':sum(r['locale']=='bn' for r in golden),'en':sum(r['locale']=='en' for r in golden)},'sequenceLength':256,'batchSize':1,'trainableParameters':sum(p.numel() for p in model.parameters() if p.requires_grad),'datasetHash':hashlib.sha256((DATA/'coach-train.jsonl').read_bytes()).hexdigest(),'goldenHash':hashlib.sha256((DATA/'coach-golden.jsonl').read_bytes()).hexdigest(),'finalLoss':losses[-1] if losses else None,'elapsedSeconds':round(time.monotonic()-began),'generationEvaluation':'pending; candidate withheld','promoted':False,'activeCoach':'verified Stockfish + curated bilingual fallback','promotionGates':{'structuredValidation':.98,'contradictions':0,'factualChecklistEachLanguage':.9}}
    report.update({'sequenceLength':512,'promotionNote':'Experimental adapter withheld. Automated fact packet evaluation and a human coaching review are required before serving.'})
    # Keep completed training visible even if a long CPU evaluation is interrupted.
    (folder/'report.json').write_text(json.dumps(report,indent=2))
    evaluation=evaluate(model,tokenizer,golden,folder)
    report.update({'generationEvaluation':evaluation,'elapsedSeconds':round(time.monotonic()-began)})
    (folder/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2),flush=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--steps',type=int,default=12);parser.add_argument('--resume',action='store_true');args=parser.parse_args();main(args.steps,args.resume)

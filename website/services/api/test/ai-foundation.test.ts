import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const ids={dataset:'00000000-0000-4000-8000-000000000001',version:'00000000-0000-4000-8000-000000000002',model:'00000000-0000-4000-8000-000000000003',evaluation:'00000000-0000-4000-8000-000000000004',review:'00000000-0000-4000-8000-000000000005',run:'00000000-0000-4000-8000-000000000006',other:'00000000-0000-4000-8000-000000000007'};
const hash='a'.repeat(64);
async function fixture(){
  const db=new PGlite();
  await db.exec(await readFile(new URL('../migrations/001-platform.sql',import.meta.url),'utf8'));
  const sql=await readFile(new URL('../migrations/002-ai-foundation.sql',import.meta.url),'utf8');
  await db.exec(sql);
  return {db,sql};
}
async function dataset(db:PGlite,partition='golden'){
  await db.query('INSERT INTO ai_datasets(id,name,purpose) VALUES($1,$2,$3)',[ids.dataset,'Original test fixtures','evaluation']);
  await db.query(`INSERT INTO ai_dataset_versions(id,dataset_id,version,content_sha256,manifest_sha256,source_uri,license_id,license_uri,provenance,rights_basis,partition,records)
    VALUES($1,$2,'v1',$3,$3,'repo:fixture','CC0-1.0','repo:license','{}','original',$4,40)`,[ids.version,ids.dataset,hash,partition]);
}
async function approveDataset(db:PGlite,training=false){
  await db.query(`UPDATE ai_dataset_versions SET review_status='approved',reviewer_id='operator-test',reviewed_at=now(),evaluation_allowed=true,training_allowed=$2 WHERE id=$1`,[ids.version,training]);
}
async function model(db:PGlite,id=ids.model){
  await db.query(`INSERT INTO ai_model_versions(id,model_key,version,family,artifact_uri,artifact_sha256) VALUES($1,$2,'v1','language','private:artifact',$3)`,[id,'test-'+id,hash]);
}
async function evaluation(db:PGlite,{status='completed',verdict='pass',kind='model',evaluated=40,passed=40,id=ids.evaluation,datasetId=ids.version}={}){
  await db.query(`INSERT INTO ai_evaluation_runs(id,model_version_id,dataset_version_id,run_kind,status,verdict,benchmark_sha256,responses_sha256,report_uri,report_sha256,expected_count,evaluated_count,passed_count,metrics,started_at,finished_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$7,'private:report',$7,40,$8,$9,'{}',now(),now())`,[id,ids.model,datasetId,kind,status,verdict,hash,evaluated,passed]);
}
async function review(db:PGlite,decision='approved',modelId=ids.model){
  await db.query(`INSERT INTO ai_model_reviews(id,model_version_id,evaluation_id,decision,reviewer_id,rationale) VALUES($1,$2,$3,$4,'operator-test','Independent test review')`,[ids.review,modelId,ids.evaluation,decision]);
}

test('AI migration is additive and can be reapplied without deleting runtime rows',async()=>{
  const {db,sql}=await fixture();try{
    await db.query(`INSERT INTO "user"(id,name,email) VALUES('existing','Existing','existing@test.invalid')`);
    await db.exec(sql);
    assert.equal((await db.query('SELECT id FROM "user"')).rows.length,1);
    assert.equal((await db.query('SELECT * FROM ai_model_versions')).rows.length,0);
  }finally{await db.close();}
});

test('unreviewed data is ineligible and reserved evaluation data cannot train',async()=>{
  const {db}=await fixture();try{
    await dataset(db);
    await assert.rejects(db.query('UPDATE ai_dataset_versions SET training_allowed=true WHERE id=$1',[ids.version]));
    await assert.rejects(db.query('UPDATE ai_dataset_versions SET evaluation_allowed=true WHERE id=$1',[ids.version]));
    await assert.rejects(db.query("UPDATE ai_dataset_versions SET review_status='approved',reviewed_at=now() WHERE id=$1",[ids.version]));
    await approveDataset(db);
    await assert.rejects(db.query('UPDATE ai_dataset_versions SET training_allowed=true WHERE id=$1',[ids.version]));
    await assert.rejects(db.query('UPDATE ai_dataset_versions SET content_sha256=$2 WHERE id=$1',[ids.version,'invalid']));
    await assert.rejects(db.query('INSERT INTO ai_datasets(id,name,purpose) VALUES($1,$2,$3)',[ids.other,'Original test fixtures','research']));
  }finally{await db.close();}
});

test('training lineage rejects golden, pending and mismatched dataset partitions',async()=>{
  const {db}=await fixture();try{
    await dataset(db,'train');await model(db);
    await db.query(`INSERT INTO ai_training_runs(id,model_version_id,code_revision,seed,config) VALUES($1,$2,$3,42,'{}')`,[ids.run,ids.model,'b'.repeat(40)]);
    await assert.rejects(db.query(`INSERT INTO ai_training_run_datasets(run_id,dataset_version_id,usage) VALUES($1,$2,'train')`,[ids.run,ids.version]),/approved eligible/);
    await approveDataset(db,true);
    await assert.rejects(db.query(`INSERT INTO ai_training_run_datasets(run_id,dataset_version_id,usage) VALUES($1,$2,'validation')`,[ids.run,ids.version]),/partition/);
    await db.query(`INSERT INTO ai_training_run_datasets(run_id,dataset_version_id,usage) VALUES($1,$2,'train')`,[ids.run,ids.version]);
    assert.equal((await db.query('SELECT * FROM ai_training_run_datasets')).rows.length,1);
  }finally{await db.close();}
});

test('partial, failed and reference evaluations cannot claim a passing verdict',async()=>{
  const {db}=await fixture();try{
    await dataset(db);await model(db);
    for(const values of [{evaluated:1,passed:1},{status:'failed'},{kind:'reference-fixture'},{status:'cancelled',verdict:'pass'}]){
      await assert.rejects(evaluation(db,values));
    }
    await evaluation(db,{status:'failed',verdict:'inconclusive',evaluated:2,passed:1});
    await assert.rejects(review(db),/complete passing/);
  }finally{await db.close();}
});

test('review approval requires reviewed data and evaluation for the same model',async()=>{
  const {db}=await fixture();try{
    await dataset(db);await model(db);await model(db,ids.other);await evaluation(db);
    await assert.rejects(db.query("UPDATE ai_model_versions SET base_model_id='missing-revision' WHERE id=$1",[ids.model]));
    await assert.rejects(review(db),/approved evaluation dataset/);
    await approveDataset(db);
    await assert.rejects(review(db,'approved',ids.other));
    await review(db);
    assert.equal((await db.query('SELECT * FROM ai_model_reviews')).rows.length,1);
    assert.equal((await db.query('SELECT stage FROM ai_model_versions WHERE id=$1',[ids.model])).rows[0].stage,'candidate');
  }finally{await db.close();}
});

test('version identity and established training lineage cannot be rewritten',async()=>{
  const {db}=await fixture();try{
    await dataset(db,'train');await approveDataset(db,true);await model(db);
    await assert.rejects(db.query('DELETE FROM ai_dataset_versions WHERE id=$1',[ids.version]),/append-only/);
    await assert.rejects(db.query('DELETE FROM ai_model_versions WHERE id=$1',[ids.model]),/append-only/);
    await db.query(`INSERT INTO ai_training_runs(id,model_version_id,code_revision,seed,config) VALUES($1,$2,$3,42,'{}')`,[ids.run,ids.model,'b'.repeat(40)]);
    await assert.rejects(db.query('DELETE FROM ai_training_runs WHERE id=$1',[ids.run]),/append-only/);
    await db.query(`INSERT INTO ai_training_run_datasets(run_id,dataset_version_id,usage) VALUES($1,$2,'train')`,[ids.run,ids.version]);
    await assert.rejects(db.query('UPDATE ai_dataset_versions SET content_sha256=$2 WHERE id=$1',[ids.version,'c'.repeat(64)]),/identity is immutable/);
    await assert.rejects(db.query('UPDATE ai_model_versions SET artifact_uri=$2 WHERE id=$1',[ids.model,'private:replacement']),/identity is immutable/);
    await assert.rejects(db.query('UPDATE ai_training_runs SET seed=43 WHERE id=$1',[ids.run]),/identity is immutable/);
    await assert.rejects(db.query('DELETE FROM ai_training_run_datasets WHERE run_id=$1',[ids.run]),/append-only/);
    await db.query("UPDATE ai_training_runs SET status='running',started_at=now() WHERE id=$1",[ids.run]);
  }finally{await db.close();}
});

test('approval requires held-out evaluation data whose content matches the benchmark',async()=>{
  const {db}=await fixture();try{
    await dataset(db,'train');await approveDataset(db,true);await model(db);await evaluation(db);
    await assert.rejects(review(db),/approved evaluation dataset/);
  }finally{await db.close();}
  const {db:heldout}=await fixture();try{
    await dataset(heldout);await approveDataset(heldout);await model(heldout);
    await evaluation(heldout);
    // An append-only evaluation retains the wrong hash, and cannot be approved.
    await heldout.query(`INSERT INTO ai_evaluation_runs SELECT $2,model_version_id,dataset_version_id,run_kind,status,verdict,$3,responses_sha256,report_uri,report_sha256,expected_count,evaluated_count,passed_count,metrics,started_at,finished_at,created_at FROM ai_evaluation_runs WHERE id=$1`,[ids.evaluation,ids.other,'c'.repeat(64)]);
    await assert.rejects(heldout.query(`INSERT INTO ai_model_reviews(id,model_version_id,evaluation_id,decision,reviewer_id,rationale) VALUES($1,$2,$3,'approved','operator-test','Wrong benchmark')`,[ids.review,ids.model,ids.other]),/approved evaluation dataset/);
  }finally{await heldout.close();}
});

test('evaluation and review history is immutable and revoked lineage blocks a new approval',async()=>{
  const {db}=await fixture();try{
    await dataset(db,'train');await approveDataset(db,true);await model(db);
    const heldout='00000000-0000-4000-8000-000000000008';
    await db.query(`INSERT INTO ai_dataset_versions(id,dataset_id,version,content_sha256,manifest_sha256,source_uri,license_id,license_uri,provenance,rights_basis,partition,records,review_status,reviewer_id,reviewed_at,evaluation_allowed)
      VALUES($1,$2,'golden',$3,$3,'repo:fixture','CC0-1.0','repo:license','{}','original','golden',40,'approved','operator-test',now(),true)`,[heldout,ids.dataset,hash]);
    await evaluation(db,{datasetId:heldout});
    await db.query(`INSERT INTO ai_training_runs(id,model_version_id,code_revision,seed,config) VALUES($1,$2,$3,42,'{}')`,[ids.run,ids.model,'b'.repeat(40)]);
    await db.query(`INSERT INTO ai_training_run_datasets(run_id,dataset_version_id,usage) VALUES($1,$2,'train')`,[ids.run,ids.version]);
    await review(db);
    await assert.rejects(db.query('UPDATE ai_evaluation_runs SET passed_count=0'),/append-only/);
    await assert.rejects(db.query('DELETE FROM ai_evaluation_runs'),/append-only/);
    await assert.rejects(db.query(`UPDATE ai_model_reviews SET decision='rejected'`),/append-only/);
    await assert.rejects(db.query('DELETE FROM ai_model_reviews'),/append-only/);
    await db.query(`UPDATE ai_dataset_versions SET review_status='revoked',training_allowed=false,evaluation_allowed=false WHERE id=$1`,[ids.version]);
    await assert.rejects(db.query(`INSERT INTO ai_model_reviews(id,model_version_id,evaluation_id,decision,reviewer_id,rationale) VALUES($1,$2,$3,'approved','operator-test','Re-review revoked source')`,[ids.other,ids.model,ids.evaluation]),/approved evaluation dataset|revoked/);
  }finally{await db.close();}
});

import * as sqlite from "node:sqlite";
import { createHash,randomBytes,randomUUID } from "node:crypto";
import { roomDatabasePath } from "../room-store.mjs";
import { normalizePgn } from "./position.mjs";

const Database=sqlite.Database??sqlite.DatabaseSync;
const digest=value=>createHash("sha256").update(value).digest("hex");
const ttl=30*86400000;
export const sessionCookieName="rookaxis_study";
export function cookieToken(request) {
  const value=(request.headers.cookie||"").split(";").map(item=>item.trim()).find(item=>item.startsWith(sessionCookieName+"="))?.slice(sessionCookieName.length+1);
  return /^[a-f0-9]{64}$/.test(value||"")?value:null;
}
export function sessionCookie(token,{base="",secure=false}={}) {
  return `${sessionCookieName}=${token}; Path=${base}/; HttpOnly; SameSite=Strict; Max-Age=${ttl/1000}${secure?"; Secure":""}`;
}

/** Guest study identities are capabilities, not registered player accounts.
 * Only normalized opt-in main lines are kept; position analysis is ephemeral. */
export function openAiStore({filename=roomDatabasePath("chessmind/service.sqlite"),now=Date.now}={}) {
  const db=new Database(roomDatabasePath(filename));
  db.exec("PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
  const version=db.prepare("PRAGMA user_version").get().user_version;
  if(version!==0&&version!==1){db.close();throw Error("Unsupported ChessMind database version");}
  db.exec(`CREATE TABLE IF NOT EXISTS study_sessions (id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, consent INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS training_sources (id TEXT PRIMARY KEY, owner TEXT NOT NULL, fingerprint TEXT NOT NULL, start TEXT, moves TEXT, positions INTEGER NOT NULL, created INTEGER NOT NULL, revoked INTEGER, UNIQUE(owner,fingerprint));
    CREATE INDEX IF NOT EXISTS source_owner ON training_sources(owner);
    PRAGMA user_version=1;`);
  const transaction=run=>{db.exec("BEGIN IMMEDIATE");try{const value=run();db.exec("COMMIT");return value;}catch(error){db.exec("ROLLBACK");throw error;}};
  const session=id=>db.prepare("SELECT id,consent,expires FROM study_sessions WHERE id=? AND expires>?").get(id,now());
  const prune=()=>transaction(()=>{
    db.prepare("UPDATE training_sources SET start=NULL,moves=NULL,revoked=? WHERE revoked IS NULL AND owner IN (SELECT id FROM study_sessions WHERE expires<=?)").run(now(),now());
    db.prepare("DELETE FROM study_sessions WHERE expires<=?").run(now());
  });
  prune();
  return {
    resolve(token){if(!token)return null;return db.prepare("SELECT id,consent,expires FROM study_sessions WHERE token_hash=? AND expires>?").get(digest(token),now())??null;},
    create(){
      prune();
      if(db.prepare("SELECT count(*) AS n FROM study_sessions").get().n>=5000)throw Error("Study session capacity reached. Try again later.");
      const token=randomBytes(32).toString("hex"),id=randomUUID(),created=now();
      db.prepare("INSERT INTO study_sessions(id,token_hash,created,expires) VALUES(?,?,?,?)").run(id,digest(token),created,created+ttl);
      return {id,token,consent:false,expires:created+ttl};
    },
    me(id){const value=session(id);if(!value)return null;return {consent:!!value.consent,contributions:Number(db.prepare("SELECT count(*) AS n FROM training_sources WHERE owner=? AND revoked IS NULL").get(id).n)};},
    setConsent(id,enabled){
      if(typeof enabled!=="boolean"||!session(id))throw Error("Invalid study consent.");
      return transaction(()=>{
        db.prepare("UPDATE study_sessions SET consent=? WHERE id=?").run(enabled?1:0,id);
        if(!enabled)db.prepare("UPDATE training_sources SET start=NULL,moves=NULL,revoked=? WHERE owner=? AND revoked IS NULL").run(now(),id);
        return {consent:enabled,contributions:Number(db.prepare("SELECT count(*) AS n FROM training_sources WHERE owner=? AND revoked IS NULL").get(id).n)};
      });
    },
    contribute(id,{pgn,license,consent}={}){
      if(!session(id)?.consent||consent!==true||license!=="user-authorized")throw Error("Explicit consent and permission to contribute are required.");
      const normalized=normalizePgn(pgn),fingerprint=digest(JSON.stringify([normalized.start,normalized.moves]));
      return transaction(()=>{
        const previous=db.prepare("SELECT id,positions,created,revoked FROM training_sources WHERE owner=? AND fingerprint=?").get(id,fingerprint);
        if(previous&&!previous.revoked)return {id:previous.id,positions:previous.positions,createdAt:previous.created,duplicate:true};
        if(db.prepare("SELECT count(*) AS n FROM training_sources WHERE owner=? AND revoked IS NULL").get(id).n>=20||db.prepare("SELECT count(*) AS n FROM training_sources WHERE revoked IS NULL").get().n>=1000)throw Error("Training contribution limit reached.");
        // A re-contribution gets a new source ID. A revoked model must never
        // silently reactivate because the same game was submitted again.
        if(previous)db.prepare("UPDATE training_sources SET fingerprint=? WHERE id=?").run(previous.id+":revoked",previous.id);
        const sourceId="contrib:"+randomUUID(),createdAt=now();
        db.prepare("INSERT INTO training_sources(id,owner,fingerprint,start,moves,positions,created) VALUES(?,?,?,?,?,?,?)").run(sourceId,id,fingerprint,normalized.start,JSON.stringify(normalized.moves),normalized.positions,createdAt);
        return {id:sourceId,positions:normalized.positions,createdAt};
      });
    },
    contributions(id){return db.prepare("SELECT id,positions,created AS createdAt FROM training_sources WHERE owner=? AND revoked IS NULL ORDER BY created DESC").all(id);},
    revoke(id,sourceId){return db.prepare("UPDATE training_sources SET start=NULL,moves=NULL,revoked=? WHERE id=? AND owner=? AND revoked IS NULL").run(now(),sourceId,id).changes>0;},
    isSourceAllowed(sourceId){
      if(typeof sourceId!=="string")return false;
      if(sourceId.startsWith("seed:"))return true;
      return !!db.prepare("SELECT s.id FROM training_sources s JOIN study_sessions p ON p.id=s.owner WHERE s.id=? AND s.revoked IS NULL AND p.consent=1 AND p.expires>?").get(sourceId,now());
    },
    exportTraining(){prune();return db.prepare("SELECT s.id,s.start,s.moves FROM training_sources s JOIN study_sessions p ON p.id=s.owner WHERE s.revoked IS NULL AND p.consent=1 AND p.expires>? ORDER BY s.id").all(now()).map(row=>({id:row.id,sourceId:row.id,start:row.start,moves:JSON.parse(row.moves)}));},
    prune,
    close(){db.close();}
  };
}

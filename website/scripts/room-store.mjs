import * as sqlite from "node:sqlite";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const Database=sqlite.Database??sqlite.DatabaseSync;
const dataRoot=fileURLToPath(new URL("../.data/",import.meta.url));
const inside=(root,target)=>{const relative=path.relative(root,target);return !relative.startsWith("..")&&!path.isAbsolute(relative);};

/** Databases must never be placed in the public export or outside this website. */
export function roomDatabasePath(name="rooms.sqlite"){
  const filename=path.resolve(dataRoot,name);
  if(!inside(dataRoot,filename)||filename===dataRoot||path.extname(filename)!==".sqlite")throw Error("ROOMS_DATABASE must be a .sqlite file inside website/.data/");
  fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
  const website=fs.realpathSync(fileURLToPath(new URL("../",import.meta.url)));
  const realRoot=fs.realpathSync(dataRoot);
  if(path.relative(path.join(website,".data"),realRoot)!==""||!inside(realRoot,fs.realpathSync(path.dirname(filename))))throw Error("Room storage must stay inside website/.data/");
  if(fs.existsSync(filename)&&!inside(realRoot,fs.realpathSync(filename)))throw Error("Room database cannot link outside website/.data/");
  return filename;
}

/** One authoritative room process per SQLite file. A lease fences stale writers. */
export function openRoomStore({filename=roomDatabasePath(),now=Date.now,leaseMs=15000,retentionMs=7*86400000,maxHistory=20}={}){
  filename=roomDatabasePath(filename);
  const db=new Database(filename);
  const owner=randomUUID();
  let closed=false,claimed=false,previousHeartbeat=null;
  const transaction=run=>{
    db.exec("BEGIN IMMEDIATE");
    try{const value=run();db.exec("COMMIT");return value;}
    catch(error){try{db.exec("ROLLBACK");}catch{}throw error;}
  };
  try{
    db.exec("PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    const version=db.prepare("PRAGMA user_version").get().user_version;
    if(version!==0&&version!==1)throw Error("Unsupported room database version; refusing to reset stored games");
    if(db.prepare("PRAGMA quick_check").get().quick_check!=="ok")throw Error("Room database integrity check failed");
    transaction(()=>{
      db.exec(`CREATE TABLE IF NOT EXISTS room_owner (id INTEGER PRIMARY KEY CHECK (id=1), token TEXT, heartbeat INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, state TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS room_games (code TEXT NOT NULL, round INTEGER NOT NULL, finished INTEGER NOT NULL, record TEXT NOT NULL, PRIMARY KEY(code,round));
        CREATE INDEX IF NOT EXISTS room_games_finished ON room_games(finished);
        PRAGMA user_version=1;`);
      const previous=db.prepare("SELECT token,heartbeat FROM room_owner WHERE id=1").get();
      if(previous?.token&&now()-previous.heartbeat<=leaseMs)throw Error("Room database is owned by another running server; wait for its lease or choose a separate ROOMS_DATABASE");
      previousHeartbeat=previous?.token?previous.heartbeat:null;
      db.prepare("INSERT INTO room_owner(id,token,heartbeat) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET token=excluded.token,heartbeat=excluded.heartbeat").run(owner,now());
    });
    claimed=true;
    fs.chmodSync(filename,0o600);
  }catch(error){db.close();throw error;}
  const guard=()=>{
    if(closed)throw Error("Room storage is closed");
    if(db.prepare("SELECT token FROM room_owner WHERE id=1").get()?.token!==owner)throw Error("Room storage ownership was lost");
  };
  const write=run=>transaction(()=>{
    guard();
    const value=run();
    db.prepare("UPDATE room_owner SET heartbeat=? WHERE id=1 AND token=?").run(now(),owner);
    return value;
  });
  const count=code=>Number(db.prepare("SELECT count(*) AS n FROM room_games WHERE code=? AND finished>=?").get(code,now()-retentionMs).n);
  return {
    previousHeartbeat,
    load(){guard();return db.prepare("SELECT code,state FROM rooms ORDER BY code").all().map(row=>({code:row.code,state:JSON.parse(row.state)}));},
    save(state,completed=null){return write(()=>{
      db.prepare("INSERT INTO rooms(code,state) VALUES(?,?) ON CONFLICT(code) DO UPDATE SET state=excluded.state").run(state.code,JSON.stringify(state));
      if(completed){
        db.prepare("INSERT OR IGNORE INTO room_games(code,round,finished,record) VALUES(?,?,?,?)").run(state.code,completed.round,completed.finished,JSON.stringify(completed));
        db.prepare("DELETE FROM room_games WHERE code=? AND round NOT IN (SELECT round FROM room_games WHERE code=? ORDER BY round DESC LIMIT ?)").run(state.code,state.code,maxHistory);
      }
      return count(state.code);
    });},
    remove(code){write(()=>db.prepare("DELETE FROM rooms WHERE code=?").run(code));},
    history(code){guard();return db.prepare("SELECT record FROM room_games WHERE code=? AND finished>=? ORDER BY round DESC LIMIT ?").all(code,now()-retentionMs,maxHistory).map(row=>JSON.parse(row.record));},
    count(code){guard();return count(code);},
    heartbeat(){write(()=>{});},
    prune(){write(()=>db.prepare("DELETE FROM room_games WHERE finished<?").run(now()-retentionMs));},
    close({release=true}={}){
      if(closed)return;
      try{if(claimed&&release)db.prepare("UPDATE room_owner SET token=NULL,heartbeat=? WHERE id=1 AND token=?").run(now(),owner);}
      finally{closed=true;db.close();}
    }
  };
}

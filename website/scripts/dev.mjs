import http from "node:http";
import { spawn } from "node:child_process";
import { attachRooms } from "./rooms.mjs";
import { openRoomStore, roomDatabasePath } from "./room-store.mjs";
import { openAiStore } from "./chessmind/store.mjs";
import { createChessMind } from "./chessmind/service.mjs";

// A separate local socket leaves Next's fast refresh endpoint untouched.
const host="127.0.0.1";
const args=process.argv.slice(2);
// Turbopack can abort the process on Windows with a stale task reference.
// Keep local games available using the stable compiler unless explicitly selected.
if(!args.some(arg=>["--webpack","--turbopack","--turbo"].includes(arg)))args.push("--webpack");
const option=args.findIndex(v=>v==="-p"||v==="--port");
const port=Number(option<0?process.env.PORT:args[option+1])||3000;
const base=(process.env.NEXT_PUBLIC_BASE_PATH||"").trim().replace(/\/+$/,"");
const origins=["http://localhost:"+port,"http://127.0.0.1:"+port];
const aiStore=openAiStore({filename:roomDatabasePath(process.env.CHESSMIND_DATABASE||"chessmind/dev-service.sqlite")});
let rooms;
const chessmind=createChessMind({store:aiStore,base,origins,isPlaying:id=>rooms?.isStudyActive(id)??false});
const server=http.createServer((req,res)=>{if(chessmind.handle(req,res))return;res.writeHead(404);res.end();});
rooms=attachRooms(server,{path:base+"/rooms",origins,identifyRequest:request=>chessmind.identity(request)?.id,
  storage:openRoomStore({filename:roomDatabasePath(process.env.ROOMS_DATABASE||"dev-rooms.sqlite")})});
let stopped=false;
function stop(){if(stopped)return;stopped=true;chessmind.close();rooms.close();aiStore.close();}
process.once("exit",stop);
server.listen(0,host,()=>{
  const child=spawn(process.execPath,["node_modules/next/dist/bin/next","dev",...args],{
    stdio:"inherit",windowsHide:true,
    env:{...process.env,NEXT_PUBLIC_ROOMS_URL:process.env.NEXT_PUBLIC_ROOMS_URL||"ws://"+host+":"+server.address().port+base+"/rooms",
      NEXT_PUBLIC_CHESSMIND_URL:process.env.NEXT_PUBLIC_CHESSMIND_URL||"http://"+host+":"+server.address().port+base+"/api/chessmind"}
  });
  child.on("exit",code=>{stop();server.close();process.exit(code||0);});
  for(const signal of ["SIGTERM","SIGINT"])process.once(signal,()=>{stop();child.kill(signal);server.close();});
});

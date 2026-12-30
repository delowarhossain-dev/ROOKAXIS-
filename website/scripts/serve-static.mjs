import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attachRooms } from "./rooms.mjs";
import { openRoomStore, roomDatabasePath } from "./room-store.mjs";
import { openAiStore } from "./chessmind/store.mjs";
import { createChessMind } from "./chessmind/service.mjs";
const root=fileURLToPath(new URL("../out",import.meta.url));
const base=(process.env.NEXT_PUBLIC_BASE_PATH||"").trim().replace(/\/+$/,"");
const port=Number(process.env.PORT)||4173;
const host=process.env.HOST||"127.0.0.1";
const aiStore=openAiStore({filename:roomDatabasePath(process.env.CHESSMIND_DATABASE||"chessmind/service.sqlite")});
let rooms;
const chessmind=createChessMind({store:aiStore,base,isPlaying:id=>rooms?.isStudyActive(id)??false});
const types={
  ".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",
  ".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml",".webp":"image/webp",
  ".ico":"image/x-icon",".woff2":"font/woff2",".txt":"text/plain; charset=utf-8",
  ".wasm":"application/wasm",".mp4":"video/mp4",".vtt":"text/vtt; charset=utf-8",
  ".zip":"application/zip",".glb":"model/gltf-binary",".webmanifest":"application/manifest+json"
};
export const server=http.createServer((req,res)=>{
  if(chessmind.handle(req,res))return;
  function reply(code,message){
    res.writeHead(code,{"Content-Type":"text/plain; charset=utf-8"});res.end(message);
  }
  if(!["HEAD","GET"].includes(req.method))return reply(405,"Method not allowed");
  let target;
  try{
    const url=decodeURIComponent((req.url||"/").split("?")[0]);
    if(base&&(url==="/"||url===base)){res.writeHead(302,{location:base+"/"});return res.end();}
    if(!url.startsWith(base+"/")||/[\0\\:]/.test(url))return reply(404,"Not found");
    if(url===base+"/room-config.json"){
      res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"});
      return res.end(JSON.stringify({active:true}));
    }
    target=path.resolve(root,"."+url.slice(base.length));
  }catch{return reply(400,"Invalid URL");}
  const relative=path.relative(root,target);
  if(relative.startsWith("..")||path.isAbsolute(relative))return reply(404,"Not found");
  if(fs.statSync(target,{throwIfNoEntry:false})?.isDirectory())target=path.join(target,"index.html");
  let status=200;
  if(!fs.statSync(target,{throwIfNoEntry:false})?.isFile()){
    target=path.join(root,"404.html");status=404;
    if(!fs.existsSync(target))return reply(404,"Build the website with npm run build.");
  }
  const size=fs.statSync(target).size;
  const ext=path.extname(target).toLowerCase();
  const headers={
    "Content-Type":types[ext]||"application/octet-stream",
    "Content-Length":size,"X-Content-Type-Options":"nosniff","Accept-Ranges":"bytes",
    "Cache-Control":relative.replaceAll("\\","/").startsWith("_next/static/")?
      "public, max-age=31536000, immutable":"no-cache"
  };
  const range=req.headers.range;
  let stream;
  if(range&&status===200){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    const start=match?.[1]?Number(match[1]):Math.max(0,size-Number(match?.[2]));
    const end=match?.[2]&&match[1]?Math.min(size-1,Number(match[2])):size-1;
    if(!match||!Number.isSafeInteger(start)||start>=size||start>end){
      res.writeHead(416,{"Content-Range":"bytes */"+size});return res.end();
    }
    headers["Content-Range"]="bytes "+start+"-"+end+"/"+size;
    headers["Content-Length"]=end-start+1;
    stream={start,end};status=206;
  }
  res.writeHead(status,headers);
  if(req.method==="HEAD")return res.end();
  const input=fs.createReadStream(target,stream);
  input.on("error",()=>res.destroy());
  res.on("close",()=>input.destroy());
  input.pipe(res);
});
rooms=attachRooms(server,{path:base+"/rooms",identifyRequest:request=>chessmind.identity(request)?.id,storage:openRoomStore({filename:roomDatabasePath(process.env.ROOMS_DATABASE||"rooms.sqlite")})});
let stopped=false;
function stop(){if(stopped)return;stopped=true;chessmind.close();rooms.close();aiStore.close();}
for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{stop();server.close();});
process.once("exit",stop);
server.listen(port,host,()=>console.log("Rookaxis and game rooms on http://"+host+":"+port+base+"/"));

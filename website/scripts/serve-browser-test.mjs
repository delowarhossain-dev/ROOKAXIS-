// Serve the exact Pages artifact. No database, room server or AI worker is started.
import {createServer} from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=await realpath(fileURLToPath(new URL('../out/',import.meta.url)));
const base=(process.env.NEXT_PUBLIC_BASE_PATH||'').replace(/\/+$/,'');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.wasm':'application/wasm','.glb':'model/gltf-binary'};
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(base&&pathname!==base&&!pathname.startsWith(base+'/')){res.writeHead(404).end();return;}
    let target=resolve(root,'.'+(pathname.slice(base.length)||'/'));
    if(!target.startsWith(root+sep)&&target!==root){res.writeHead(404).end();return;}
    if((await stat(target)).isDirectory())target=resolve(target,'index.html');
    target=await realpath(target);
    if(!target.startsWith(root+sep)){res.writeHead(404).end();return;}
    const bytes=await readFile(target);
    res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream','Content-Length':bytes.length});
    res.end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found');}
}).listen(4173,'127.0.0.1',()=>console.log(`Pages artifact: http://127.0.0.1:4173${base}/`));

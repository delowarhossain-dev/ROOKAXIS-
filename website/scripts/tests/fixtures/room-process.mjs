import http from "node:http";
import { attachRooms } from "../../rooms.mjs";
import { openRoomStore } from "../../room-store.mjs";
const server=http.createServer();
let time=100000;
const now=()=>time;
const storage=openRoomStore({filename:process.argv[2],now,leaseMs:15000});
const rooms=attachRooms(server,{storage,now});
server.listen(0,"127.0.0.1",()=>process.send({port:server.address().port}));
process.on("message",msg=>{
  if(msg.kind==="stop"){rooms.close();server.close(()=>process.exit(0));}
  if(msg.kind==="advance"){time+=msg.ms;rooms.tick();process.send({time});}
});

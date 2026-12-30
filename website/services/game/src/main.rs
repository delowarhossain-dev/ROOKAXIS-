mod rules;
use std::{collections::{HashMap,HashSet},sync::Arc,time::{Duration,Instant}};
use axum::{Router,routing::get,extract::{State,Query,ws::{WebSocketUpgrade,Message,WebSocket}},response::IntoResponse,http::StatusCode,Json};
use futures_util::{StreamExt,SinkExt};
use tokio::sync::{Mutex,broadcast};
use serde::Deserialize;
use serde_json::{Value,json};
use sqlx::{PgPool,Row};
use uuid::Uuid;
use rules::GameState;

#[derive(Clone)]struct App {pool:PgPool,redis:redis::aio::ConnectionManager,owner:String,rooms:Arc<Mutex<HashMap<Uuid,Arc<Mutex<Runtime>>>>>}
struct Runtime {state:GameState,seq:i64,epoch:i64,anchor:Instant,presence:HashMap<String,HashSet<String>>,missing_since:HashMap<String,Instant>,tx:broadcast::Sender<Value>,storage_ok:bool,fenced:bool}
#[derive(Deserialize)]#[serde(rename_all="camelCase")]struct Ticket {user_id:String,game_id:Uuid,role:String,expires_at:i64}
#[derive(Deserialize)]struct WsQuery {ticket:String}
#[derive(Deserialize)]#[serde(rename_all="camelCase")]struct Command {v:u8,#[serde(rename="type")]kind:String,id:String,game_id:Uuid,seq:i64,#[serde(default)]payload:Value}
fn envelope(kind:&str,id:Option<&str>,game:Uuid,seq:i64,payload:Value)->Value{json!({"v":1,"type":kind,"id":id,"gameId":game,"seq":seq,"payload":payload})}
fn snapshot(room:&Runtime)->Value{let mut state=room.state.clone();state.debit(room.anchor.elapsed().as_millis() as i64);let mut value=serde_json::to_value(state).unwrap();value["serverNow"]=json!(chrono::Utc::now().timestamp_millis());value}
fn failure(id:Option<&str>,game:Uuid,seq:i64,msg:&str)->Value{envelope("error",id,game,seq,json!({"message":msg}))}

#[tokio::main]async fn main()->Result<(),Box<dyn std::error::Error>>{
    tracing_subscriber::fmt().with_env_filter(std::env::var("RUST_LOG").unwrap_or("rookaxis_game=info".into())).init();
    let pool=PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let redis=redis::Client::open(std::env::var("REDIS_URL").unwrap_or("redis://127.0.0.1:6379".into()))?.get_connection_manager().await?;
    let app=App{pool,redis,owner:Uuid::new_v4().to_string(),rooms:Arc::new(Mutex::new(HashMap::new()))};
    let ticker=app.clone();tokio::spawn(async move{let mut interval=tokio::time::interval(Duration::from_millis(250));loop{interval.tick().await;tick(&ticker).await;}});
    let router=Router::new().route("/ws/v1",get(upgrade)).route("/health",get(health)).with_state(app);
    let listener=tokio::net::TcpListener::bind(std::env::var("GAME_BIND").unwrap_or("0.0.0.0:4001".into())).await?;
    axum::serve(listener,router).with_graceful_shutdown(async{let _=tokio::signal::ctrl_c().await;}).await?;Ok(())
}
async fn health(State(app):State<App>)->impl IntoResponse{match sqlx::query("SELECT 1").execute(&app.pool).await{Ok(_)=>(StatusCode::OK,Json(json!({"ok":true}))),Err(_)=>(StatusCode::SERVICE_UNAVAILABLE,Json(json!({"ok":false})))}}
async fn upgrade(State(mut app):State<App>,Query(query):Query<WsQuery>,ws:WebSocketUpgrade)->impl IntoResponse{
    if query.ticket.len()>128{return (StatusCode::UNAUTHORIZED,"Invalid ticket").into_response();}
    let value:Option<String>=redis::cmd("GETDEL").arg(format!("rookaxis:ws:ticket:{}",query.ticket)).query_async(&mut app.redis).await.unwrap_or(None);
    let ticket=match value.and_then(|v|serde_json::from_str::<Ticket>(&v).ok()){Some(t)if t.expires_at>=chrono::Utc::now().timestamp()&&t.role=="player"=>t,_=>return (StatusCode::UNAUTHORIZED,"Ticket expired or already used").into_response()};
    ws.max_message_size(8192).on_upgrade(move|socket|connected(socket,app,ticket)).into_response()
}
async fn load_room(app:&App,id:Uuid,user:&str)->Result<(),String>{
    let mut rooms=app.rooms.lock().await;
    if let Some(handle)=rooms.get(&id){let room=handle.lock().await;if room.fenced{return Err("Game ownership changed. Reconnect shortly.".into());}if room.state.side(user).is_none(){return Err("You do not own a seat in this game.".into());}return Ok(());}
    let mut tx=app.pool.begin().await.map_err(|_|"Storage unavailable.")?;
    let row=sqlx::query("SELECT * FROM live_games WHERE id=$1 FOR UPDATE").bind(id).fetch_optional(&mut *tx).await.map_err(|_|"Storage unavailable.")?.ok_or("Game not found.")?;
    let white:String=row.get("white_id");let black:String=row.get("black_id");if user!=white&&user!=black{return Err("You do not own a seat in this game.".into());}
    let current_owner:Option<String>=row.get("lease_owner");let lease:Option<chrono::DateTime<chrono::Utc>>=row.get("lease_until");
    if current_owner.as_deref()!=Some(&app.owner)&&lease.is_some_and(|l|l>chrono::Utc::now()){return Err("Game service is recovering. Reconnect in a few seconds.".into());}
    let raw:Value=row.get("state");let old_epoch:i64=row.get("owner_epoch");let epoch=old_epoch+1;
    let mut state=if raw.get("fen").is_some(){serde_json::from_value::<GameState>(raw).map_err(|_|"Stored game failed validation. A moderator must review it.")?}else{GameState::new(white,black,row.get("control"))};
    state.rated=row.get("rated");
    if rules::position(&state.fen).is_err(){return Err("Stored game failed validation.".into());}
    if old_epoch>0&&state.result.is_none(){state.recovery_count+=1;state.paused=false;}
    sqlx::query("UPDATE live_games SET owner_epoch=$2,lease_owner=$3,lease_until=now()+interval '15 seconds',state=$4 WHERE id=$1").bind(id).bind(epoch).bind(&app.owner).bind(serde_json::to_value(&state).unwrap()).execute(&mut *tx).await.map_err(|_|"Storage unavailable.")?;
    tx.commit().await.map_err(|_|"Storage unavailable.")?;
    let (sender,_)=broadcast::channel(128);let now=Instant::now();let mut missing=HashMap::new();missing.insert(state.white_id.clone(),now);missing.insert(state.black_id.clone(),now);
    rooms.insert(id,Arc::new(Mutex::new(Runtime{state,seq:row.get("seq"),epoch,anchor:now,presence:HashMap::new(),missing_since:missing,tx:sender,storage_ok:true,fenced:false})));Ok(())
}
async fn room_handle(app:&App,id:Uuid)->Option<Arc<Mutex<Runtime>>>{app.rooms.lock().await.get(&id).cloned()}
async fn clear_presence(handle:&Arc<Mutex<Runtime>>,user:&str,connection:&str){
    let mut room=handle.lock().await;
    if let Some(set)=room.presence.get_mut(user){set.remove(connection);if set.is_empty(){room.missing_since.insert(user.into(),Instant::now());}}
}
async fn connected(socket:WebSocket,app:App,ticket:Ticket){
    let (mut sink,mut stream)=socket.split();let id=ticket.game_id;
    if let Err(error)=load_room(&app,id,&ticket.user_id).await{let _=sink.send(Message::Text(failure(None,id,0,&error).to_string().into())).await;return;}
    let Some(handle)=room_handle(&app,id).await else{return;};
    let connection=Uuid::new_v4().to_string();
    let (mut events,initial)={let mut room=handle.lock().await;room.presence.entry(ticket.user_id.clone()).or_default().insert(connection.clone());room.missing_since.remove(&ticket.user_id);(room.tx.subscribe(),envelope("snapshot",None,id,room.seq,snapshot(&room)))};
    if sink.send(Message::Text(initial.to_string().into())).await.is_err(){clear_presence(&handle,&ticket.user_id,&connection).await;return;}
    let mut rate=Instant::now();let mut messages=0;let mut seen=Instant::now();let mut heartbeat=tokio::time::interval(Duration::from_secs(15));
    loop{tokio::select!{
        _=heartbeat.tick()=>{if seen.elapsed()>Duration::from_secs(45){break;}if sink.send(Message::Ping(vec![].into())).await.is_err(){break;}},
        event=events.recv()=>match event{
            Ok(value)=>{let fenced=value["type"]=="reconnect";if sink.send(Message::Text(value.to_string().into())).await.is_err()||fenced{break;}},
            Err(broadcast::error::RecvError::Lagged(_))=>{let value={let room=handle.lock().await;envelope("snapshot",None,id,room.seq,snapshot(&room))};if sink.send(Message::Text(value.to_string().into())).await.is_err(){break;}},Err(_)=>break},
        message=stream.next()=>{seen=Instant::now();match message{
            Some(Ok(Message::Text(text)))=>{
                if rate.elapsed()>Duration::from_secs(10){rate=Instant::now();messages=0;}messages+=1;if messages>80{break;}
                let response=match serde_json::from_str::<Command>(&text){Ok(command)=>command_game(&app,&ticket.user_id,id,command).await,Err(_)=>failure(None,id,0,"Invalid command envelope.")};
                if sink.send(Message::Text(response.to_string().into())).await.is_err(){break;}
            },Some(Ok(Message::Ping(bytes)))=>{let _=sink.send(Message::Pong(bytes)).await;},Some(Ok(Message::Close(_)))|None|Some(Err(_))=>break,_=>{}
        }}
    }}
    clear_presence(&handle,&ticket.user_id,&connection).await;
}
async fn persist(app:&App,id:Uuid,room:&Runtime,state:&GameState,seq:i64,kind:&str,request:Option<(&str,&str)>)->Result<(),String>{
    let mut tx=app.pool.begin().await.map_err(|_|"Storage unavailable. Game clocks are paused.")?;
    let result=state.result.as_ref().map(|r|serde_json::to_value(r).unwrap());
    let changed=sqlx::query("UPDATE live_games SET state=$4,seq=$5,status=$6,result=$7,finished_at=CASE WHEN $8 THEN COALESCE(finished_at,now()) ELSE finished_at END,lease_until=now()+interval '15 seconds' WHERE id=$1 AND owner_epoch=$2 AND lease_owner=$3 AND seq=$9")
        .bind(id).bind(room.epoch).bind(&app.owner).bind(serde_json::to_value(state).unwrap()).bind(seq).bind(&state.status).bind(result).bind(state.result.is_some()).bind(room.seq).execute(&mut *tx).await.map_err(|_|"Storage unavailable. Game clocks are paused.")?.rows_affected();
    if changed!=1{return Err("Game ownership changed. Reconnect for the committed state.".into());}
    if seq>room.seq{
        let(actor,request_id)=request.map(|(u,r)|(Some(u),Some(r))).unwrap_or((None,None));
        sqlx::query("INSERT INTO game_events(game_id,seq,type,payload,request_id,actor_id) VALUES($1,$2,$3,$4,$5,$6)").bind(id).bind(seq).bind(kind).bind(serde_json::to_value(state).unwrap()).bind(request_id).bind(actor).execute(&mut *tx).await.map_err(|_|"Could not commit game event.")?;
    }
    if state.result.is_some()&&room.state.result.is_none(){
        sqlx::query("DELETE FROM user_active_games WHERE game_id=$1").bind(id).execute(&mut *tx).await.map_err(|_|"Could not commit result.")?;
        let rated:bool=sqlx::query_scalar("SELECT rated FROM live_games WHERE id=$1").bind(id).fetch_one(&mut *tx).await.map_err(|_|"Could not load result metadata.")?;
        let r=state.result.as_ref().unwrap();sqlx::query("INSERT INTO platform_outbox(event_type,aggregate_id,payload) VALUES('GameEnded',$1,$2)").bind(id.to_string()).bind(json!({"gameId":id,"whiteId":state.white_id,"blackId":state.black_id,"winner":r.winner,"reason":r.reason,"control":state.control,"rated":rated})).execute(&mut *tx).await.map_err(|_|"Could not commit outbox.")?;
    }
    tx.commit().await.map_err(|_|"Commit acknowledgement unavailable. Reconnect before retrying.")?;Ok(())
}
async fn command_game(app:&App,user:&str,id:Uuid,c:Command)->Value{
    let Some(handle)=room_handle(app,id).await else{return failure(Some(&c.id),id,0,"Reconnect to the game.");};let mut guard=handle.lock().await;let room=&mut *guard;
    if room.fenced{return failure(Some(&c.id),id,room.seq,"Game ownership changed. Reconnect.");}
    if c.v!=1||c.game_id!=id||c.id.is_empty()||c.id.len()>100{return failure(Some(&c.id),id,room.seq,"Invalid command envelope.");}
    if room.state.side(user).is_none(){return failure(Some(&c.id),id,room.seq,"You do not own this seat.");}
    if c.kind=="sync"{return envelope("snapshot",Some(&c.id),id,room.seq,snapshot(room));}
    // A duplicate request returns its original durable acknowledgement, even after reconnect.
    match sqlx::query("SELECT seq,payload FROM game_events WHERE game_id=$1 AND actor_id=$2 AND request_id=$3").bind(id).bind(user).bind(&c.id).fetch_optional(&app.pool).await{
        Ok(Some(row))=>return envelope("ack",Some(&c.id),id,row.get("seq"),row.get("payload")),Err(_)=>return failure(Some(&c.id),id,room.seq,"Storage unavailable. Retry after reconnecting."),_=>{}
    }
    if c.seq!=room.seq{return failure(Some(&c.id),id,room.seq,"Stale sequence. Sync before sending another move.");}
    if !room.storage_ok{return failure(Some(&c.id),id,room.seq,"Game storage is recovering. Clocks are paused.");}
    let mut state=room.state.clone();state.debit(room.anchor.elapsed().as_millis() as i64);
    let outcome=if state.flag(){Ok(())}else if state.result.is_some(){Err("The game has ended.".into())}else{match c.kind.as_str(){
        "move"=>{let uci=c.payload.get("uci").and_then(Value::as_str).map(str::to_string).unwrap_or_else(||format!("{}{}{}",c.payload["from"].as_str().unwrap_or(""),c.payload["to"].as_str().unwrap_or(""),c.payload["promotion"].as_str().unwrap_or("")));state.play(user,&uci)},
        "resign"=>{let winner=if state.side(user)==Some("w"){"b"}else{"w"};state.finish(Some(winner),"resignation");Ok(())},
        "draw-offer"=>{state.draw_offer=Some(user.into());Ok(())},
        "draw-accept"=>{if state.draw_offer.as_deref().is_some_and(|u|u!=user){state.finish(None,"agreement");Ok(())}else{Err("No opponent draw offer is pending.".into())}},
        "draw-claim"=>state.claim_draw(user,c.payload.get("uci").and_then(Value::as_str)),
        _=>Err("Unknown game command.".into())
    }};
    if let Err(error)=outcome{return failure(Some(&c.id),id,room.seq,&error);}
    let next=room.seq+1;
    match persist(app,id,room,&state,next,&c.kind,Some((user,&c.id))).await{
        Ok(())=>{room.state=state;room.seq=next;room.anchor=Instant::now();let event=envelope("state",Some(&c.id),id,next,snapshot(room));let _=room.tx.send(event);envelope("ack",Some(&c.id),id,next,snapshot(room))},
        Err(error)=>{room.storage_ok=false;room.state.paused=true;failure(Some(&c.id),id,room.seq,&error)}
    }
}
// Reload durable state after every uncertain write. A lost COMMIT reply must never
// cause a committed move to be replaced by this process's older in-memory copy.
async fn recover(app:&App,id:Uuid,room:&mut Runtime)->Result<bool,String>{
    let mut tx=app.pool.begin().await.map_err(|e|e.to_string())?;
    let row=sqlx::query("SELECT state,seq,owner_epoch,lease_owner,rated FROM live_games WHERE id=$1 FOR UPDATE").bind(id).fetch_optional(&mut *tx).await.map_err(|e|e.to_string())?.ok_or("Game missing")?;
    if row.get::<i64,_>("owner_epoch")!=room.epoch||row.get::<Option<String>,_>("lease_owner").as_deref()!=Some(&app.owner){return Ok(false);}
    let mut state:GameState=serde_json::from_value(row.get("state")).map_err(|e|e.to_string())?;
    rules::position(&state.fen)?;state.rated=row.get("rated");state.paused=false;
    let mut seq:i64=row.get("seq");
    if state.result.is_none(){
        state.recovery_count+=1;seq+=1;
        sqlx::query("UPDATE live_games SET state=$2,seq=$3,lease_until=now()+interval '15 seconds' WHERE id=$1").bind(id).bind(serde_json::to_value(&state).unwrap()).bind(seq).execute(&mut *tx).await.map_err(|e|e.to_string())?;
        sqlx::query("INSERT INTO game_events(game_id,seq,type,payload) VALUES($1,$2,'recovered',$3)").bind(id).bind(seq).bind(serde_json::to_value(&state).unwrap()).execute(&mut *tx).await.map_err(|e|e.to_string())?;
    }
    tx.commit().await.map_err(|e|e.to_string())?;
    room.state=state;room.seq=seq;room.anchor=Instant::now();room.storage_ok=true;
    for at in room.missing_since.values_mut(){*at=Instant::now();}
    let _=room.tx.send(envelope("state",None,id,seq,snapshot(room)));Ok(true)
}
async fn tick_room(app:&App,id:Uuid,handle:Arc<Mutex<Runtime>>)->bool{
    let mut room=handle.lock().await;
    if room.fenced{return true;}
    if !room.storage_ok{
        match recover(app,id,&mut room).await{
            Ok(true)=>return false,
            Ok(false)=>{room.fenced=true;let _=room.tx.send(envelope("reconnect",None,id,room.seq,json!({"message":"Game ownership changed. Reconnect for the committed state."})));return true;},
            Err(_)=>return false
        }
    }
    // Keep completed rooms briefly for result delivery, then release memory and leases.
    if room.state.result.is_some(){return room.presence.values().all(HashSet::is_empty)&&room.anchor.elapsed()>Duration::from_secs(120);}
    if room.anchor.elapsed()<Duration::from_secs(1){return false;}
    let mut state=room.state.clone();state.debit(room.anchor.elapsed().as_millis() as i64);let mut ended=state.flag();
    let white_missing=room.missing_since.get(&state.white_id).is_some_and(|at|at.elapsed()>=Duration::from_secs(90));
    let black_missing=room.missing_since.get(&state.black_id).is_some_and(|at|at.elapsed()>=Duration::from_secs(90));
    if !ended&&(white_missing||black_missing){if white_missing&&black_missing{state.finish(None,"both-disconnected");}else{state.finish(Some(if white_missing{"b"}else{"w"}),"abandonment");}ended=true;}
    let next=room.seq+i64::from(ended);
    match persist(app,id,&room,&state,next,if ended{"result"}else{"clock"},None).await{
        Ok(())=>{room.state=state;room.seq=next;room.anchor=Instant::now();let _=room.tx.send(envelope(if ended{"state"}else{"clock"},None,id,room.seq,snapshot(&room)));},
        Err(_)=>{room.state.paused=true;room.anchor=Instant::now();room.storage_ok=false;let _=room.tx.send(envelope("paused",None,id,room.seq,snapshot(&room)));}
    }false
}
async fn tick(app:&App){
    let handles:Vec<_>=app.rooms.lock().await.iter().map(|(id,room)|(*id,room.clone())).collect();
    // Each room has its own mutex. Slow storage for one game cannot hold the global map.
    let removals=futures_util::future::join_all(handles.into_iter().map(|(id,handle)|async move{(id,tick_room(app,id,handle).await)})).await;
    let mut rooms=app.rooms.lock().await;for(id,remove)in removals{if remove{rooms.remove(&id);}}
}

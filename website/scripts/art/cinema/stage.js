import * as T from "three";
import { loadPiece } from "./sculpture.js";
import { atelier, roles, scales } from "./studio-set.js";
import score from "./score.js";

export const clamp = x => Math.max(0,Math.min(1,x));
export const ease = x => { x=clamp(x);return x*x*(3-2*x); };
export const mix = (a,b,t) => a+(b-a)*t;
export const phase = (t,a,b) => ease((t-a)/(b-a));
export const position = sq => new T.Vector3(sq.charCodeAt(0)-100.5,0,4.5-Number(sq[1]));

// Geometry and material instance caches live for the whole shoot. Camera,
// position, lights and the moving man depend only on the requested time.
export async function createStage(width,height,install) {
  const scene = new T.Scene();
  const screen = new T.WebGLRenderer({
    alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:"high-performance"
  });
  screen.setSize(width,height,false);
  screen.setClearColor(0x000000,0);
  const camera = new T.PerspectiveCamera(31,width/height,.025,110);
  const templates = {};
  await Promise.all(Object.entries(roles).map(async ([id,name]) => { templates[id]=await loadPiece(name); }));
  const studio = atelier();
  scene.add(studio.board);
  const effect = install?.({scene,templates,studio,width,height,scales,position});
  const cast = new T.Group(), marks = new T.Group();
  scene.add(cast,marks);
  const pool = {}, cursor = {};
  const mat = new T.MeshBasicMaterial({color:0xbcf550,transparent:true,depthWrite:false});
  const lit = new T.PlaneGeometry(.984,.984);
  const marksPool = Array.from({length:8},()=>{
    const m = new T.Mesh(lit,mat.clone());
    m.rotation.x=-Math.PI/2;
    marks.add(m);
    return m;
  });
  function clear() {
    effect?.clear();
    for(const key in cursor) cursor[key]=0;
    cast.children.forEach(obj=>obj.visible=false);
    marksPool.forEach(obj=>obj.visible=false);
  }
  function man(type,color,sq) {
    const id = type+color;
    const i = cursor[id]||0;
    cursor[id]=i+1;
    if (!pool[id]) pool[id]=[];
    if (!pool[id][i]) {
      const model = templates[type].clone();
      model.traverse(node=>{
        if (node instanceof T.Mesh) node.material=studio.finish(node.material.name,color==="w");
      });
      const group = new T.Group(), shade = studio.contact(scales[type]);
      group.add(model,shade);
      cast.add(group);
      pool[id].push({group,model,shade});
    }
    const part=pool[id][i];
    const {group,model,shade}=part;
    group.position.copy(sq?position(sq):new T.Vector3());
    group.visible=true;
    model.visible=true;
    model.position.set(0,0,0);
    model.scale.setScalar(scales[type]);
    model.rotation.set(0,type==="n"?(color==="b"?Math.PI:0)-.19:0,0);
    shade.scale.setScalar(scales[type]*3.43);
    shade.visible=true;
    return part;
  }
  function view({look=[0,0,0],radius=12,elev=52,az=0,angle=31,roll=0,offset=[.5,.5]}={}) {
    const a = az*Math.PI/180, e = elev*Math.PI/180;
    camera.fov=angle;
    const target=new T.Vector3(...look);
    camera.position.set(radius*Math.sin(a)*Math.cos(e),radius*Math.sin(e),radius*Math.cos(a)*Math.cos(e)).add(target);
    camera.lookAt(target);
    camera.rotateZ(roll*Math.PI/180);
    camera.setViewOffset(width,height,(.5-offset[0])*width,(.5-offset[1])*height,width,height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function frame(focus) {
    if(focus) effect.pull(screen,scene,camera,focus);
    else screen.render(scene,camera);
    return screen.domElement;
  }
  function sculpture(type,color,{turn=0,tilt=0,drop=0,fx,focus,...lens}={}) {
    clear();
    studio.board.visible=false;
    const {model,shade}=man(type,color);
    shade.visible=false;
    model.position.y=drop;
    model.scale.setScalar(1);
    model.rotation.set(0,turn,tilt);
    if(fx){
      model.visible=false;
      effect.draw({...fx,turn,tilt,drop});
    }
    view({look:[0,1.6,0],radius:6,elev:5,...lens});
    return frame(focus);
  }
  function game({ply=0,action=null,progress=1,choice="",branch="",travel=[],marks:lights=[],hide=[],fx,focus,...lens}) {
    clear();
    studio.board.visible=true;
    studio.theme(score.slug==="duet"?"ink":score.slug==="passing"?"sand":score.slug==="queen"?"sage":"slate");
    view(lens);
    let pieces=choice ? score.choices[choice].men : score.positions[ply];
    let move=action===null ? null : score.moves[action];
    if (move) pieces=score.positions[action];
    if (branch) move=score.choices[branch];
    for (const piece of pieces) {
      const {square,type,color}=piece;
      if(hide.includes(square))continue;
      const onTarget = move && move.taken===square;
      if(onTarget && progress>=.57) continue;
      const {group,model,shade}=man(type,color,square);
      // Independent paths let the two pieces of a castle land in sequence.
      // Paths are evaluated from a legal source position even when reversing.
      const path=travel.find(item=>item.from===square);
      if(path){
        const rise=Math.sin(Math.PI*path.at);
        group.position.lerp(position(path.to),path.at);
        group.position.z+=(path.arc??0)*rise;
        model.position.y=(path.lift??.33)*rise;
        model.rotation.z=rise*(path.lean??.059);
        shade.scale.multiplyScalar(1+.33*rise);
      }
      if (move && move.from===square) {
        const x = clamp(progress);
        const life = phase(x,.07,.9);
        const start=position(move.from),end=position(move.to);
        group.position.lerpVectors(start,end,life);
        const lift=Math.sin(life*Math.PI);
        const bounce=Math.sin(Math.PI*clamp((x-.90)/.1));
        model.position.y=(type==="n"?1.05:.35)*lift+.025*bounce;
        model.rotation.z += lift*(end.x-start.x)*.048;
        shade.scale.multiplyScalar(1+.35*lift);
      }
      if(onTarget) {
        const f=phase(progress,.14,.57);
        model.position.y=f*.63;
        model.rotation.z=-f*.49;
        model.scale.multiplyScalar(1-f*f);
        shade.scale.multiplyScalar(1-f);
      }
    }
    if(fx)effect.draw(fx);
    lights.forEach(([square,opacity,color],index)=>{
      const m=marksPool[index];
      m.visible=opacity>0;
      m.position.copy(position(square));
      m.position.y=.006;
      m.material.color.setHex(color??0xbef949);
      m.material.opacity=clamp(opacity);
    });
    return frame(focus);
  }
  function project(sq,y=.013,x=0,z=0) {
    const p=position(sq);
    p.x+=x;p.y=y;p.z+=z;p.project(camera);
    return [(1+p.x)*width/2,(1-p.y)*height/2];
  }
  return {game,sculpture,project,renderer:screen.getContext().getParameter(screen.getContext().RENDERER)};
}

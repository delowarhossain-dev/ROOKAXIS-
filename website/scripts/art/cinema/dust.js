// One scanned pawn. The solid, its edge and the dust use the same slanted
// cutting plane in the GLB's coordinate space, including each part's pivot.
import * as T from "three";
import { pullFocus } from "./lens.js";

function shell(model,count) {
  let seed=91227;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  model.updateMatrixWorld(true);
  const triangles=[];
  let area=0;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {index,attributes}=mesh.geometry;
    const read=i=>new T.Vector3().fromBufferAttribute(attributes.position,index?index.getX(i):i)
      .applyMatrix4(mesh.matrixWorld);
    const metal=mesh.material.name==="Palladium"||mesh.material.name==="Citron";
    for(let i=0;i<(index||attributes.position).count;i+=3){
      const a=read(i),b=read(i+1),c=read(i+2);
      const weight=new T.Triangle(a,b,c).getArea();
      if(weight>0)triangles.push({a,b,c,metal,bound:area+=weight});
    }
  });
  // Stratify over real triangle area. A uniform sample of vertices would
  // concentrate almost the entire cloud in the tiny bevels on the foot.
  const locations=new Float32Array(count*3),seeds=new Float32Array(count*4);
  const v=new T.Vector3();
  let j=0;
  for(let i=0;i<count;i++){
    const target=(i+random())*area/count;
    while(j+1<triangles.length && triangles[j].bound<target) j++;
    const {a,b,c,metal}=triangles[j];
    const r=Math.sqrt(random()),q=random();
    v.copy(a).multiplyScalar(1-r).addScaledVector(b,r*(1-q)).addScaledVector(c,r*q).toArray(locations,3*i);
    seeds.set([random(),random(),random(),metal?1:0],i*4);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.BufferAttribute(locations,3));
  geometry.setAttribute("seed",new T.BufferAttribute(seeds,4));
  return geometry;
}

const cut=`
float slice(vec3 p){
  return p.y + p.x*.42 - .18*p.z + .024*sin(17.*p.x+8.*p.z);
}`;
const vertex=`
attribute vec4 seed;
uniform float boundary, time, projection, ghost;
varying vec4 dust;
${cut}
void main(){
  vec3 p=position;
  float height=slice(p);
  float dist=height-boundary;
  float life=max(0.,dist)*(.44+seed.x*.32);
  float original=atan(p.z,p.x);
  float twist=original + life*(1.1+seed.y*2.9) + .27*time;
  float drift=life*(.59+1.31*seed.z);
  float wind=sin(3.16*time+3.2*height+seed.y*5.8);
  if(ghost<.5){
    p.xz+=drift*vec2(cos(twist)+.38*wind,sin(twist));
    p.y+=life*(.71+seed.y*.96) - .125*life*life;
    p.x+=life*life*(.22+seed.x*.77);
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float flick=.55+.45*cos(5.*time+15.*seed.z+original+height);
  float opacity=smoothstep(-.018,.05,dist)*(1.-smoothstep(.1,1.3+seed.x*.98,life));
  if(ghost>.5)opacity=.555+.404*sin(p.y*42.+time*4.);
  float spark=pow(seed.z,9.)*(.3+.7*flick);
  gl_PointSize=clamp(projection*(1.1+3.*spark+seed.y)/max(.1,-mv.z),1.,10.);
  vec3 tint=mix(vec3(.95,.37,.025),vec3(1.,.93,.65),seed.w*.4+seed.y*.58);
  if(ghost>.5)tint=vec3(1.,.92,.67);
  dust=vec4(tint,opacity*(.32+.32*flick+.36*spark));
}`;
const fragment=`
varying vec4 dust;
uniform float strength;
void main(){
  float d=length(gl_PointCoord-.5);
  if(d>.49||dust.a<.003)discard;
  gl_FragColor=vec4(dust.rgb,(1.-smoothstep(.14,.49,d))*dust.a*strength);
}`;

export function installDust({scene,templates,studio,width,height,scales,position}) {
  const pivot=new T.Group(),pawn=templates.p.clone();
  const geometry=shell(pawn,40800);
  const uniforms={time:{value:0},boundary:{value:3.5},projection:{value:1},ghost:{value:0},strength:{value:1}};
  const powder=new T.Points(geometry,new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,uniforms,transparent:true,depthWrite:false
  }));
  powder.frustumCulled=false;
  powder.renderOrder=6;
  pawn.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const metal=mesh.material.name==="Citron";
    const mat=studio.finish(metal?"Palladium":mesh.material.name,false).clone();
    mat.uniforms.part={value:mesh.matrixWorld.clone()};
    mat.uniforms.boundary=uniforms.boundary;
    mat.vertexShader="varying vec3 vPart; uniform mat4 part;\n"+mat.vertexShader.replace(
      "local = position;","local = position; vPart = (part * vec4(position,1.)).xyz;");
    mat.fragmentShader="varying vec3 vPart; uniform float boundary;\n"+cut+mat.fragmentShader.replace(
      "vec3 n = normalize(norm)",`float rimDistance = boundary-slice(vPart);
       if(rimDistance<0.)discard;
       vec3 n = normalize(norm)`).replace(
      "#include <colorspace_fragment>",`
       gl_FragColor.rgb+=vec3(1.,.48,.095)*(exp(-19.*rimDistance)*.41 + (1.-smoothstep(.002,.019,rimDistance)));
       #include <colorspace_fragment>`);
    mesh.material=mat;
  });
  const contact=studio.contact(scales.p);
  // The rook's foot occludes the near end of the line on the wood.
  const beam=new T.Mesh(new T.PlaneGeometry(7,.53),new T.ShaderMaterial({
    uniforms:{end:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:"varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`varying vec2 p;
      uniform float end;
      void main(){
        float z=abs(p.y-.5),x=(p.x-end)*13.2;
        float pulse=exp(-12.*(x*x+z*z));
        float strength=1.-smoothstep(0.,.03,x);
        float core=1.-smoothstep(.052,.109,z);
        vec3 tint=mix(vec3(1.,.36,.026),vec3(1.,.92,.61),min(1.,core*.83+pulse));
        gl_FragColor=vec4(tint,min(1.,pulse+strength*(.67*exp(-9.*z)+.94*core)));
        #include <colorspace_fragment>
      }`
  }));
  beam.rotation.x=-Math.PI/2;
  beam.position.set(0,.014,-.5);
  pivot.add(pawn,powder);scene.add(pivot,contact,beam);
  const clear=()=>{pivot.visible=contact.visible=beam.visible=false;};
  clear();
  return {clear,pull:pullFocus({width,height,position}),draw({time,amount=0,turn=0,tilt=0,drop=0,square,ghost=false,strength=1,light}) {
    if(light!=null){
      beam.visible=light>0;
      beam.material.uniforms.end.value=light;
      return;
    }
    const size=square?scales.p:1;
    pivot.scale.setScalar(size);
    pivot.position.copy(square?position(square):new T.Vector3());
    pivot.position.y+=drop;
    pivot.rotation.set(0,turn,tilt);
    pivot.visible=true;
    pawn.visible=!ghost;
    uniforms.time.value=time;
    uniforms.boundary.value=3.4-amount*6.9;
    uniforms.projection.value=(height/1080)*size*(square?(ghost?26:31):9.95);
    uniforms.ghost.value=Number(ghost);
    uniforms.strength.value=strength;
    if(square&&!ghost){
      contact.visible=true;
      contact.position.copy(position(square));
      contact.position.y=.004;
      contact.scale.setScalar(size*3.43*Math.max(.001,1-amount*1.86));
    }
  }};
}

// A two-string mechanism. The gears, hammers, strings and models all share a
// coordinate system. Every deformation is evaluated at an absolute film time.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { pullFocus } from "./lens.js";
import { clamp, phase } from "./stage.js";

const tau=2*Math.PI;
function at(parent,child,x=0,y=0,z=0) {
  parent.add(child);
  child.position.set(x,y,z);
  return child;
}
function part(parent,geo,finish,...pos) {
  return at(parent,new T.Mesh(geo,finish),...pos);
}
function box(parent,m,x,y,z,w,h,d,b=.01){
  return part(parent,new RoundedBoxGeometry(w,h,d,2,b),m,x,y,z);
}
function shaft(parent,m,x,y,z,r,h){
  return part(parent,new T.CylinderGeometry(r,r,h,48),m,x,y,z);
}
function hoop(parent,m,r,tube,z){
  return part(parent,new T.TorusGeometry(r,tube,10,144),m,0,0,z);
}

// Band-limited grooves and warm/cool strip reflections change with the orbit.
function metal(color,rough,lathe=false){
  return new T.ShaderMaterial({
    uniforms:{hue:{value:new T.Color(color)},rough:{value:rough},turned:{value:+lathe}},
    vertexShader:`
      varying vec3 vEye, vNormal, local;
      void main(){
        local=position;
        vEye=(modelViewMatrix*vec4(position,1.)).xyz;
        vNormal=normalMatrix*normal;
        gl_Position=projectionMatrix*vec4(vEye,1.);
      }`,
    fragmentShader:`
      uniform vec3 hue;
      uniform float rough, turned;
      varying vec3 vEye, vNormal, local;
      float softbox(vec3 r,vec3 ax,vec2 size){
        vec3 l=normalize(ax),a=normalize(cross(l,vec3(0.,1.,0.))),b=cross(l,a);
        vec2 st=vec2(dot(r,a),dot(r,b));
        float d=dot(l,r);
        return smoothstep(.05,.25,d)*(1.-smoothstep(-.007,rough,length(max(vec2(0.),abs(st)-size*d))));
      }
      void main(){
        vec3 n=normalize(vNormal),v=normalize(-vEye),r=reflect(-v,n);
        float edge=pow(clamp(1.-dot(n,v),0.,1.),3.);
        float a=softbox(r,vec3(-1.,2.,1.2),vec2(.93,.18));
        float b=softbox(r,vec3(2.,1.6,-2.),vec2(.24,.96));
        float c=softbox(r,vec3(-2.,.25,-1.),vec2(.096,1.2));
        float d=softbox(r,vec3(.9,-2.,2.),vec2(.75,.06));
        float strip=softbox(r,vec3(1.,-.3,1.),vec2(.052,.92));
        float q=mix(local.y,length(local.xy),turned)*823.;
        float grain=sin(q)*(1.-smoothstep(.6,3.,fwidth(q)));
        float light=.38+.29*dot(n,normalize(vec3(-.4,.9,.45)))+.12*n.y;
        float roll=.5+.5*sin(5.*r.x+1.6*r.y-.9);
        vec3 base=hue*max(.078,light)*(.5+roll*.73);
        vec3 spec=vec3(1.,.92,.81)*(a*.75+b*1.3+d*.58)+vec3(.77,.9,1.)*(strip+c);
        vec3 rgb=base+spec*(vec3(.31)+hue)*(.85-rough)+edge*vec3(.94,.75,.47)*.35;
        rgb*=1.+.16*grain;
        gl_FragColor=vec4(rgb/(1.+max(vec3(0.),rgb-.73)*.94),1.);
        #include <colorspace_fragment>
      }`
  });
}

// Each gear is one cut and bevelled brass blank, with real openings at the
// spokes. Two gear centres are one pitch-radius sum apart.
function wheel(root,pitch,count,spokes,x,y,z,brass,rim,ebony){
  const r=pitch*count/tau,group=at(root,new T.Group(),x,y,z);
  const face=new T.Shape();
  for(let i=0;i<count;i++){
    for(const [f,h] of [[0,-.28],[.19,-.28],[.31,.27],[.66,.27],[.8,-.28]]){
      const d=r+pitch*h,angle=tau*(i+f-.49)/count;
      face[i===0&&!f?"moveTo":"lineTo"](Math.cos(angle)*d,Math.sin(angle)*d);
    }
  }
  face.closePath();
  for(let i=0;i<spokes;i++){
    const hole=new T.Path(),start=tau*i/spokes,end=tau*(i+1)/spokes;
    const inner=r*.275,outer=r*.78,b=.036;
    hole.absarc(0,0,outer,start+b,end-b,false);
    hole.absarc(0,0,inner,end-.112,start+.112,true);
    hole.closePath();
    face.holes.push(hole);
  }
  const geo=new T.ExtrudeGeometry(face,{depth:.09,bevelThickness:.014,bevelSize:.011,bevelSegments:2,curveSegments:12});
  part(group,geo,brass);
  for(const ratio of [.194,.236,.805,.852,.917])hoop(group,ratio===.852?ebony:rim,r*ratio,.009,.105);
  for(let i=0;i<spokes;i++){
    const a=i*tau/spokes;
    const stud=shaft(group,rim,Math.cos(a)*r*.85,Math.sin(a)*r*.85,.115,.029,.029);
    stud.rotation.x=Math.PI/2;
  }
  for(const [ratio,length,finish] of [[.175,.34,ebony],[.14,.39,rim],[.105,.44,brass],[.056,.49,ebony]]) {
    shaft(group,finish,0,0,.035,ratio*r,length).rotation.x=Math.PI/2;
  }
  box(group,rim,0,0,.293,r*.085,.012,.018,.004).rotation.z=.54;
  return group;
}

// The helical winding and its core share the same damped modes. The endpoints
// are fixed to the bridge. Each note has a different attack point and decay.
function string(root,finish,z,thin=false) {
  const half=3.31,y=-.094,tube=thin?.014:.023;
  const base=new T.CylinderGeometry(tube,tube,half*2,12,164);
  base.rotateZ(-Math.PI/2);
  const helix=new T.Curve();
  helix.getPoint=(v,out=new T.Vector3())=>{
    const f=v*tau*(thin?239:188);
    return out.set((v*2-1)*half,Math.cos(f)*tube,Math.sin(f)*tube);
  };
  const wire=new T.TubeGeometry(helix,thin?2400:2256,thin?.004:.007,5,false);
  const items=[base,wire].map(geometry=>{
    const material=finish.clone();
    const uniforms=material.uniforms;
    uniforms.age={value:0};uniforms.wave={value:0};
    material.vertexShader="uniform float age,wave;\n"+material.vertexShader.replace(
      "vec4(position,1.)",`vec4(position+vec3(0.,wave*sin((position.x+3.31)*.47456)*
      (sin(age*35.)+.22*sin(71.*age)*cos((position.x+3.31)*.47456)),0.),1.)`);
    part(root,geometry,material,0,y,z);
    return uniforms;
  });
  return (t,hit)=>{
    const age=Math.max(0,t-hit);
    for(const item of items){
      item.age.value=age*(thin?1.43:1);
      item.wave.value=(thin?.061:.089)*Math.exp(-age*1.42);
    }
  };
}

export function mechanism(options){
  const {scene,studio,templates,position}=options;
  const root=at(scene,new T.Group()),diagram=at(scene,new T.Group());
  const gold=metal(0xe89b55,.145,true),pale=metal(0xffcf83,.088),old=metal(0x9e5d35,.25,true);
  const ebony=studio.finish("Onyx",false),aged=studio.finish("Recess",false);
  const felt=metal(0xa21721,.76),bone=studio.finish("Porcelain",true);
  const knight=at(root,templates.n.clone());
  knight.traverse(node=>{if(node.isMesh)node.material=node.material.name==="Citron"?gold:studio.finish(node.material.name,false);});
  const gear=wheel(root,.172,84,12,0,1.5,-1.278,old,pale,ebony);
  const small=wheel(root,.172,32,6,.172*116/tau,1.5,-1.278,gold,pale,ebony);
  const third=wheel(root,.172,32,6,-.172*116/tau,1.5,-1.278,gold,pale,ebony);
  box(root,ebony,0,-.779,0,8.2,.77,3.45,.16);
  box(root,old,0,-.584,0,8.214,.043,3.465,.018);
  box(root,felt,0,-.421,0,7.94,.07,3.13,.026);
  box(root,aged,0,-.392,0,7.77,.056,2.96,.025);
  for (const side of [-1,1]){
    box(root,gold,0,-.355,side*1.39,7.5,.022,.04);
    for(const z of [-1,1]){
      const x=side*3.31;
      for (const [r,y,h,m] of [[.227,-.34,.085,old],[.187,-.286,.06,pale],[.104,-.118,.31,gold],[.119,.048,.044,pale],[.082,.093,.047,ebony]]){
        shaft(root,m,x,y,z*.93,r,h);
      }
      box(root,pale,x,.118,z*.93,.128,.012,.019,.005).rotation.y=.27*side*z;
    }
  }
  for (const [r,y,h,m] of [[1.1,-.33,.059,old],[.923,-.279,.055,gold],[.834,-.209,.102,aged],[.887,-.135,.053,pale],[.919,-.071,.076,ebony],[.893,-.021,.028,gold]])shaft(root,m,0,y,0,r,h);
  const a=string(root,pale,1.024),b=string(root,gold,-1.024,true);
  function hammer(x,z,side){
    const joint=at(root,new T.Group(),x-.66*side,.127,z);
    box(root,old,x-.66*side,-.134,z-.18,.098,.53,.09,.03);
    shaft(joint,old,0,0,0,.096,.406).rotation.x=Math.PI/2;
    shaft(joint,pale,0,0,.21,.071,.03).rotation.x=Math.PI/2;
    box(joint,ebony,0,0,.227,.089,.012,.008,.002);
    box(joint,gold,.353*side,0,0,.685,.059,.059,.014);
    box(joint,bone,.66*side,-.009,0,.199,.206,.241,.04);
    box(joint,felt,.66*side,-.125,0,.189,.123,.229,.043);
    return (t,hit)=>{
      const q=t-hit;
      const swing=q<0?.59*(1-phase(q,-.27,0)):.42*(1-Math.exp(-q*6)*Math.cos(q*11));
      joint.rotation.z=side*swing;
    };
  }
  const right=hammer(1.73,1.024,1),left=hammer(-1.77,-1.024,-1);

  // A physical cord spans the two squares. Moving samples use a transverse
  // standing wave with nodes at both anchors. A second cord vaults the pawns.
  function cord(color,glint){
    const segments=92,sides=8;
    const geo=new T.BufferGeometry(),array=new Float32Array((segments+1)*sides*3);
    const coords=new T.BufferAttribute(array,3);
    const index=[];
    for(let j=0;j<segments;j++)for(let k=0;k<sides;k++){
      const a=j*sides+k,b=j*sides+(k+1)%sides;
      index.push(a,b,a+sides,b,b+sides,a+sides);
    }
    geo.setIndex(index);
    geo.setAttribute("position",coords);
    const mesh=part(diagram,geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    mesh.frustumCulled=false;
    const p=part(diagram,new T.SphereGeometry(.058,14,10),new T.MeshBasicMaterial({color:glint}));
    const up=new T.Vector3(0,1,0);
    return ({from,to,amount=1,t=0,high=false,weight=1})=>{
      const a=position(from),b=position(to),d=b.clone().sub(a).normalize(),n=up.clone().cross(d);
      a.addScaledVector(d,.276);b.addScaledVector(d,-.276);
      const center=new T.Vector3();
      for(let j=0;j<=segments;j++){
        const v=j/segments*clamp(amount),lift=Math.sin(Math.PI*v);
        center.lerpVectors(a,b,v);
        center.y=(high?.34:.16)+lift*((high?1.32:0)+.104*Math.exp(-t*.91)*Math.sin(28*t));
        for(let k=0;k<sides;k++){
          const angle=tau*k/sides,r=.023*weight;
          coords.setXYZ(j*sides+k,center.x+n.x*Math.cos(angle)*r,center.y+Math.sin(angle)*r,center.z+n.z*Math.cos(angle)*r);
        }
      }
      p.position.copy(center);
      p.visible=amount>.015&&amount<.997;
      mesh.visible=amount>0;
      coords.needsUpdate=true;
    };
  }
  const low=cord(0xffb840,0xfff5bf),high=cord(0x67f8df,0xe3fff9);
  return {
    clear(){root.visible=diagram.visible=false;},
    pull:pullFocus(options),
    draw({time=0,turn=0,board=false,bass,treble,last=false}){
      if(board) {
        diagram.visible=true;
        low(bass??{from:"h1",to:"a1",amount:0});
        high(treble??{from:"b3",to:"a1",amount:0});
        return;
      }
      root.visible=true;
      const angle=.12*time+.084*phase(time,.68,1.2)-.12*phase(time,2.1,3.16);
      gear.rotation.z=angle;
      third.rotation.z=small.rotation.z=(Math.PI-84*angle)/32;
      knight.rotation.y=turn;
      const first=last?.83:.68,second=last?.83:4.01;
      a(time,first);right(time,first);
      b(time,second);left(time,second);
    }
  };
}

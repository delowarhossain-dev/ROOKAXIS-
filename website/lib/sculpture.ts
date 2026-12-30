import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { withBasePath } from "./config";

const cache = new Map<string,Promise<THREE.Group>>();
async function pieceTemplate(piece:string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const url = withBasePath("/studio/"+piece+".glb");
  try {
    return (await loader.loadAsync(url)).scene;
  } catch (error) {
    // A temporary error on a single mesh should not knock the whole set back
    // to Classic. All users of the piece share this one bounded retry.
    const status = (error as {response?:Response} | null)?.response?.status;
    if (!status || ![408, 500, 502, 503, 504].includes(status)) throw error;
    await new Promise(resolve => setTimeout(resolve, 400));
    return (await loader.loadAsync(url)).scene;
  }
}
export async function loadPiece(piece:string) {
  if(!cache.has(piece)) {
    const pending = pieceTemplate(piece).catch(error=>{
      cache.delete(piece);
      throw error;
    });
    cache.set(piece,pending);
  }
  const template = await cache.get(piece)!;
  return template.clone();
}

// Reflections of six rectangular studio lights evaluated in view space.
// The shader keeps the turned-metal details visible with no HDR texture.
const vertex = `
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vLocal;
void main(){
  vNormal=normalize(normalMatrix * normal);
  vPos=(modelViewMatrix*vec4(position,1.)).xyz;
  vLocal=position;
  gl_Position=projectionMatrix*vec4(vPos,1.);
}`;
const fragment = `
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vLocal;
uniform float polish;
float light(vec3 r,vec3 at,float w,float h) {
  vec3 a=normalize(at);
  vec3 side=normalize(cross(a,vec3(0.,1.,0.)));
  vec3 up=cross(side,a);
  float depth=max(.001,dot(a,r));
  vec2 panel=abs(vec2(dot(side,r),dot(up,r)) / depth);
  vec2 d=(panel-vec2(w,h));
  return exp(-length(max(d,0.)) * 6.2)*(.29+.71*(1.-smoothstep(-.12,.18,max(d.x,d.y))));
}
float hash(vec3 p){
  p=fract(p*vec3(443.8975,397.2973,491.1871));
  p+=dot(p,p.yxz+19.19);
  return fract((p.x+p.y)*p.z);
}
void main(){
  vec3 n=normalize(vNormal);
  vec3 v=normalize(-vPos);
  vec3 r=reflect(-v,n);
  float f=pow(1.-max(0.,dot(n,v)),3.4);
  float a=light(r,vec3(-3.3,4.25,2.8),.4,.17);
  float b=light(r,vec3(2.6,1.8,-1.65),.33,.62);
  float c=light(r,vec3(-2.3,1.2,-1.1),.09,.98);
  float d=light(r,vec3(4.,.2,2.25),.065,.56);
  float e=light(r,vec3(-1.,-3.7,1.94),.37,.036);
  float spec=polish*(a*.43+b*1.09+c*.86+d*.26+e*.42);
  float soft = .002+.008*max(0.,dot(n,normalize(vec3(-1.,1.,.7))));
  float micro=hash(floor(vLocal*940.))-.5;
  vec3 col=(soft+spec*(1.+micro*.11))*vec3(.93,.96,1.);
  col+=vec3(.26,.29,.32)*f*(.16+spec*1.44);
  col+=vec3(.18,.23,.04)*f*max(0.,-n.y*.6+r.x*.32);
  col=1.-exp(-col*1.28);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

export function studioMaterials(object: THREE.Group) {
  const used = new Map<string, THREE.Material>();
  object.traverse(node=>{
    if (!(node instanceof THREE.Mesh)) return;
    const original = node.material as THREE.MeshStandardMaterial;
    const name=original.name;
    if(!used.has(name)) {
      const polish = name==="Recess"?.03:name==="Onyx"?.27:name==="Palladium"?2.2:name==="Edge"?1.36:1;
      used.set(name,name==="Citron" ? new THREE.MeshBasicMaterial({color:0xb8ee3d}):
        new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{polish:{value:polish}}}));
    }
    node.material=used.get(name)!;
  });
  return ()=>used.forEach(m=>m.dispose());
}

export function studioContext(canvas:HTMLCanvasElement) {
  const context=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  if(!context)throw Error("WebGL 2 unavailable");
  return context;
}

export async function createSculpture(canvas:HTMLCanvasElement,piece:string) {
  const context=studioContext(canvas);
  const model=await loadPiece(piece);
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:"low-power"});
  const scene=new THREE.Scene();
  const release=studioMaterials(model);
  const pivot=new THREE.Group();
  const height=piece==="knight"?3.18:piece==="rook"?2.61:3.47;
  model.position.y-=height/2;
  pivot.add(model);
  scene.add(pivot);
  const camera=new THREE.PerspectiveCamera(29.65,1,.1,35);
  camera.position.set(0,.085*height,2.435*height);
  camera.lookAt(0,0,0);
  renderer.setPixelRatio(Math.min(1.7,window.devicePixelRatio||1));
  function draw(turn:number) {
    pivot.rotation.set(0,turn+Math.PI/10,-Math.PI/12,"ZXY");
    renderer.render(scene,camera);
  }
  let angle=0;
  function resize() {
    const side=Math.min(1120,Math.max(1,canvas.clientWidth));
    renderer.setSize(side,side,false);
    draw(angle);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    render(rotation:number){angle=rotation;draw(rotation);},
    dispose(){
      observer.disconnect();
      release();
      renderer.dispose();
    }
  };
}

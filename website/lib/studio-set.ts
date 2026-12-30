import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const roles = { p: "pawn", r: "rook", n: "knight", b: "bishop", q: "queen", k: "king" };
export const scales = { p: .256, r: .354, b: .35, k: .398, q: .378, n: .356 };
export const palettes = {
  sage: [0xc4c3a9, 0x586553], sand: [0xe1be8c, 0x815339],
  slate: [0xbacbd5, 0x455c73], ink: [0xbabbb6, 0x3d423f]
};

// A small, repeatable strip of quarter-sawn veneer. A single-channel mip chain
// lets the end grain resolve at a grazing angle without flickering on a phone.
function veneer() {
  const w = 512, h = 256;
  const data = new Uint8Array(w * h);
  let seed = 86217;
  const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
  const fibers = Float32Array.from({ length: h }, () => random() - .5);
  for (let x = 0; x < w; x++) {
    const u = x / w * 2 * Math.PI;
    const bend = Math.sin(u) * 2.4 + Math.cos(3 * u) * .55;
    for (let y = 0; y < h; y++) {
      const r = y + bend + Math.sin(y * .098 + u) * 1.9 + Math.sin(y * .37 + u * 2) * .32;
      const j = Math.floor(r), f = r - j;
      const fiber = fibers[j & 255] * (1 - f) + fibers[(j + 1) & 255] * f;
      const cut = Math.sin(r * .417 + Math.sin(r * .074) + .24 * Math.sin(u * 2));
      const pores = random() < .025 ? -45 : 0;
      data[y * w + x] = Math.max(0, Math.min(255, 133 + fiber * 104 + cut * 36 -
        18 * Math.pow(Math.abs(cut), 10) + Math.sin(r * .147) * 22 + pores + random() * 22 - 11));
    }
  }
  const texture = new T.DataTexture(data, w, h, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const vertex = `
varying vec3 eye, norm, local;
void main(){
  vec4 point = vec4(position,1.);
  vec3 direction = normal;
  #ifdef USE_INSTANCING
    point = instanceMatrix * point;
    direction = mat3(instanceMatrix) * direction;
  #endif
  eye = (modelViewMatrix * point).xyz;
  norm = normalMatrix * direction;
  local = position;
  gl_Position = projectionMatrix * vec4(eye,1.);
}`;

// Reflections of strip lights in view space. The same lacquer, satin recesses
// and warm metal are used for the moving camera and the interactive set.
const enamel = `
varying vec3 eye, norm, local;
uniform vec3 pigment;
uniform float gloss, edge, chrome, ivory;
float strip(vec3 r, vec3 axis, vec2 size, float blur){
  vec3 a = normalize(axis), side = normalize(cross(a,vec3(0,1,0)));
  vec2 v = vec2(dot(side,r),dot(cross(side,a),r));
  float z = dot(a,r);
  vec2 d = abs(v) - size * max(0.,z);
  return (1.-smoothstep(-.025,blur,max(d.x,d.y)))*smoothstep(0.,.24,z);
}
void main(){
  vec3 n = normalize(norm), v = normalize(-eye), r = reflect(-v,n);
  float rim = pow(1.-clamp(dot(n,v),0.,1.),3.5);
  float key = dot(n,normalize(vec3(-3.,3.8,2.2)))*.5+.5;
  float lift = max(0.,n.y);
  float falloff = smoothstep(-.7,.15,n.y);
  float broad = strip(r,vec3(-3.,4.,2.2),vec2(.64,.19),.29);
  float back = strip(r,vec3(2.6,1.65,-2.),vec2(.29,.64),.18);
  float cut = strip(r,vec3(-2.,.75,-1.),vec2(.056,1.1),.105);
  float pin = strip(r,vec3(4.,.1,2.25),vec2(.036,.66),.075);
  float foot = strip(r,vec3(-1.,-3.7,1.94),vec2(.33,.02),.085);
  vec3 color = pigment * (.24 + .64 * key * key + .13 * lift);
  color *= mix(vec3(.65,.67,.7),vec3(1.05,1.025,1.),falloff);
  vec3 reflections = vec3(1.,.973,.905) * (broad*.43 + pin*.33 + foot*.36) +
    vec3(.86,.93,1.) * (back*.86 + cut*.8);
  color += reflections * gloss * mix(vec3(1.),vec3(1.,.86,.61),chrome);
  color += vec3(.16,.18,.19) * rim * (.33 + .84 * gloss);
  color += vec3(.12,.15,.024) * rim * max(0.,-n.y*.67+r.x*.24);
  color += edge * vec3(.034,.039,.037) * (lift+.22);
  color += (1.-ivory) * vec3(.016,.019,.022) * pow(max(0.,dot(n,normalize(vec3(-1.,2.,.75)))),2.);
  color *= .83 + .17 * smoothstep(.0,.28,local.y);
  gl_FragColor = vec4(color/(1.+max(vec3(0.),color-.74)*.86),1.);
  #include <colorspace_fragment>
}`;

const parquet = `
varying vec3 eye, norm, local;
uniform sampler2D timber;
uniform vec3 lightWood, darkWood;
void main(){
  vec2 uv = local.xy+4.;
  vec2 cell = floor(uv), f = fract(uv);
  float light = mod(cell.x + cell.y,2.);
  vec2 sampleAt = mix(uv.yx,uv,light) * vec2(.34,.83) + cell*vec2(.125,.373);
  float grain = texture2D(timber,sampleAt).r-.5;
  vec3 base = mix(darkWood,lightWood,light);
  base *= 1. + grain * mix(.66,.43,light);
  vec2 d = min(f,1.-f);
  float aa = clamp(length(fwidth(uv)),.001,.07);
  float seam = 1.-smoothstep(.001,.003+aa*.46,min(d.x,d.y));
  float lip = 1.-smoothstep(.002,.009+aa*.6,min(f.x,1.-f.y));
  float r = length(local.xy);
  float sweep = exp(-.12*pow(abs(local.x+local.y*.46+1.35),2.));
  base *= .87 + .2 * sweep - .026 * r - .28 * seam + .115 * lip;
  vec3 v = normalize(-eye);
  float fresnel = pow(1.-abs(dot(normalize(norm),v)),3.);
  base += vec3(.21,.235,.23) * fresnel * (.65 + grain*.12);
  base += vec3(.014,.014,.012) * sweep;
  gl_FragColor = vec4(base,1.);
  #include <colorspace_fragment>
}`;

export function atelier() {
  const materials: T.Material[] = [];
  const geometries: T.BufferGeometry[] = [];
  const mat = <M extends T.Material>(m: M) => { materials.push(m); return m; };
  const geo = <G extends T.BufferGeometry>(g: G) => { geometries.push(g); return g; };
  const grain = veneer();
  const wood = mat(new T.ShaderMaterial({
    vertexShader: vertex, fragmentShader: parquet, uniforms: {
      timber: { value: grain }, lightWood: { value: new T.Color() }, darkWood: { value: new T.Color() }
    }
  }));
  const theme = (name: keyof typeof palettes) => {
    wood.uniforms.lightWood.value.setHex(palettes[name][0]);
    wood.uniforms.darkWood.value.setHex(palettes[name][1]);
  };
  theme("sage");
  const finishes = new Map<string, T.Material>();
  function finish(name: string, white: boolean) {
    const id = name + Number(white);
    if (!finishes.has(id)) {
      const metal = name === "Palladium", inset = name === "Recess", edge = name === "Edge";
      const tone = metal ? 0x9f9173 : inset ? (white ? 0x76654e : 0x080b0a) :
        edge ? (white ? 0xd3c19d : 0x343a3c) : name === "Onyx" ? (white ? 0xc6b9a1 : 0x0b0d10) :
        white ? 0xfff5db : 0x202426;
      const gloss = metal ? 1.21 : inset ? .045 : edge ? .86 : white ? .52 : .83;
      const material = name === "Citron" ? new T.MeshBasicMaterial({color:0xc1fb45}) :
        new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: enamel, uniforms: {
          pigment: {value: new T.Color(tone)}, gloss: {value: gloss}, chrome: {value: Number(metal)},
          edge: {value: Number(edge)}, ivory: {value: Number(white)}
        }});
      material.name = name;
      finishes.set(id, mat(material));
    }
    return finishes.get(id)!;
  }
  const board = new T.Group();
  const top = new T.Mesh(geo(new T.PlaneGeometry(8, 8)), wood);
  top.rotation.x = -Math.PI / 2;
  board.add(top);
  const body = finish("Onyx", false), brass = finish("Palladium", false);
  const rail = mat(new T.MeshStandardMaterial({ color: 0x252925, roughness: .53, metalness: .15 }));
  function block(x: number, y: number, z: number, w: number, h: number, d: number, radius: number, m: T.Material) {
    const piece = new T.Mesh(geo(new RoundedBoxGeometry(w,h,d,1,radius)),m);
    piece.position.set(x,y,z);
    board.add(piece);
  }
  block(0,-.218,0,8.68,.37,8.68,.055,body);
  block(0,-.29,0,8.684,.022,8.684,.008,brass);
  block(0,-.088,0,8.634,.166,8.634,.034,rail);
  for (const h of [true,false]) for (const side of [-1,1]) {
    for (const offset of [4.015,4.28]) {
      const dim = offset * 2, width = offset < 4.1 ? .021 : .011;
      block(h?0:side*offset,.002,h?side*offset:0,h?dim:width,.012,h?width:dim,.004,brass);
    }
  }
  const plane = geo(new T.PlaneGeometry(1,1));
  const shade = mat(new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`varying vec2 point; void main(){point=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 point; void main(){
      vec2 pos = point-.5;
      float edge = 1.-smoothstep(.22,.316,length(pos));
      float spread = 1.-smoothstep(.07,.49,length(pos-vec2(.052,-.055)));
      gl_FragColor = vec4(.022,.018,.012,.52*edge+.48*spread);
    }`
  }));
  function contact(scale: number) {
    const shadow = new T.Mesh(plane,shade);
    shadow.rotation.x = -Math.PI/2;
    shadow.position.set(.012,.003,.012);
    shadow.scale.setScalar(scale * 3.43);
    return shadow;
  }
  const floor = contact(3.58);
  floor.position.y = -.425;
  board.add(floor);
  const key = new T.DirectionalLight(0xfffbeb,1.8);
  key.position.set(-5,8,-2);
  board.add(key,new T.HemisphereLight(0xf1f5ef,0x333a30,1.1));
  return { board, theme, finish, contact, dispose: () => {
    grain.dispose();
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  }};
}

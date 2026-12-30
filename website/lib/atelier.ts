import * as THREE from "three";
import { loadPiece, studioContext } from "./sculpture";

export type AtelierPiece = "knight" | "king" | "rook";
export type AtelierFrame = { turn: number; x: number; y: number; sweep: number };

// Rectangular softboxes reflected in brushed metal, with no HDR texture or
// postprocessing. The same scene produces the matching flat posters.
const vertex = `
varying vec3 normalView;
varying vec3 positionView;
varying vec3 local;
void main() {
  normalView = normalize(normalMatrix * normal);
  positionView = (modelViewMatrix * vec4(position, 1.)).xyz;
  local = position;
  gl_Position = projectionMatrix * vec4(positionView, 1.);
}`;
const fragment = `
varying vec3 normalView;
varying vec3 positionView;
varying vec3 local;
uniform float polish;
uniform float sweep;
float panel(vec3 reflection, vec3 direction, vec2 size) {
  vec3 a = normalize(direction);
  vec3 side = normalize(cross(a, vec3(0., 1., 0.)));
  vec3 up = cross(side, a);
  float depth = max(.001, dot(a, reflection));
  vec2 p = abs(vec2(dot(side, reflection), dot(up, reflection)) / depth);
  vec2 d = p - size;
  return exp(-length(max(d, 0.)) * 5.5) * (1. - .55 * smoothstep(-.1, .2, max(d.x, d.y)));
}
void main() {
  vec3 n = normalize(normalView), eye = normalize(-positionView);
  vec3 r = reflect(-eye, n);
  float rim = pow(1. - max(0., dot(n, eye)), 3.);
  float key = panel(r, vec3(-3.1, 3.7, 3.), vec2(.31, .79));
  float edge = panel(r, vec3(2.7, 1.6, -1.7), vec2(.18, .86));
  float top = panel(r, vec3(-1.2, 5.3, -.4), vec2(.59, .12));
  float low = panel(r, vec3(1.8, -3.5, 2.4), vec2(.62, .035));
  float moving = panel(r, vec3(mix(-5., 5., sweep), 1.9, 3.2), vec2(.065, .75));
  float grain = sin(local.y * 1700. + sin(local.x * 310.)) * .012;
  float spec = polish * (key * .81 + edge * 1.24 + top * .52 + low * .43);
  spec += moving * sin(clamp(sweep, 0., 1.) * 3.14159) * .34;
  vec3 col = vec3(.009, .012, .014) + (spec * (1. + grain)) * vec3(.94, .97, 1.);
  col += rim * vec3(.12, .145, .155) * (.3 + spec);
  col += pow(max(0., -n.y), 5.) * rim * vec3(.045, .063, .012);
  col = 1. - exp(-col * 1.2);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

export async function createAtelier(canvas: HTMLCanvasElement, first: AtelierPiece, isActive: () => boolean = () => true, signal?: AbortSignal) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: studioContext(canvas), alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 40);
  const sculpture = new THREE.Group();
  scene.add(sculpture);
  const materials: THREE.Material[] = [];
  const uniforms: { value: number }[] = [];
  const models = new Map<AtelierPiece, THREE.Group>();
  const pending = new Map<AtelierPiece, Promise<THREE.Group | undefined>>();
  let current: AtelierPiece = first, generation = 0, disposed = false;
  let frame: AtelierFrame = { turn: 0, x: 0, y: 0, sweep: 1 };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 uv0;void main(){float d=length((uv0-.5)*vec2(1.,1.1));gl_FragColor=vec4(0.,0.,0.,.65*(1.-smoothstep(.08,.5,d)));}"
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.62;
  scene.add(shadow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 uv0;void main(){
      vec2 p=uv0*12.; vec2 footprint=fwidth(p);
      vec2 line=abs(fract(p-.5)-.5)/max(footprint,vec2(.001));
      float grid=1.-min(min(line.x,line.y),1.);
      grid*=1.-smoothstep(.1,.65,max(footprint.x,footprint.y));
      float fade=1.-smoothstep(.13,.48,length(uv0-.5));
      gl_FragColor=vec4(.53,.56,.51,grid*fade*.075);
    }`
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.625;
  scene.add(floor);
  const plinthMaterial = new THREE.MeshPhongMaterial({ color: 0x161a17, shininess: 100, specular: 0x444a43 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.27, 1.3, .085, 96), plinthMaterial);
  plinth.position.y = -1.57;
  scene.add(plinth);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.275, 1.275, .012, 96), new THREE.MeshBasicMaterial({ color: 0x6c7960 }));
  ring.position.y = -1.55;
  scene.add(ring);
  const key = new THREE.DirectionalLight(0xe8eee6, 3);
  key.position.set(-3, 6, 4);
  scene.add(key, new THREE.HemisphereLight(0xd2d9ce, 0x131610, 1.2));

  async function setPiece(piece: AtelierPiece) {
    const request = ++generation;
    let model = models.get(piece);
    if (!model) {
      if (!pending.has(piece)) pending.set(piece, loadPiece(piece).then(model => {
      if (disposed) return undefined;
      const used = new Map<string, THREE.Material>();
      model.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const name = (node.material as THREE.Material).name;
        if (!used.has(name)) {
          let material: THREE.Material;
          if (name === "Citron") material = new THREE.MeshBasicMaterial({ color: 0xb9ed48 });
          else {
            const sweep = { value: frame.sweep };
            uniforms.push(sweep);
            const polish = name === "Recess" ? .025 : name === "Onyx" ? .22 : name === "Palladium" ? 1.9 : name === "Edge" ? 1.2 : .92;
            material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { polish: { value: polish }, sweep } });
          }
          used.set(name, material);
          materials.push(material);
        }
        node.material = used.get(name)!;
      });
      const scale = piece === "king" ? .93 : piece === "rook" ? 1.13 : 1;
      model.scale.setScalar(scale);
      model.position.y = -1.525;
      models.set(piece, model);
      model.visible = false;
      sculpture.add(model);
      return model;
      }).finally(() => pending.delete(piece)));
      model = await pending.get(piece);
    }
    if (request !== generation || disposed || !model) return;
    current = piece;
    models.forEach((value, name) => { value.visible = name === piece; });
    render(frame);
  }
  function render(next: AtelierFrame) {
    if (disposed || !isActive()) return;
    frame = next;
    sculpture.rotation.y = next.turn + (current === "knight" ? .34 : -.24);
    camera.position.set(next.x * .45, 1.42 + next.y * .28, 9.1);
    camera.lookAt(0, -.05, 0);
    uniforms.forEach(uniform => { uniform.value = next.sweep; });
    renderer.render(scene, camera);
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    renderer.setPixelRatio(Math.min(window.matchMedia("(max-width: 767px)").matches ? 1.25 : 1.5, window.devicePixelRatio || 1));
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    render(frame);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  signal?.addEventListener("abort", dispose, { once: true });
  if (signal?.aborted) dispose();
  try { await setPiece(first); if (!disposed) resize(); }
  catch (error) { dispose(); throw error; }
  function dispose() {
    if (disposed) return;
    disposed = true;
    generation++;
    signal?.removeEventListener("abort", dispose);
    observer.disconnect();
    materials.forEach(material => material.dispose());
    for (const mesh of [floor, shadow, plinth, ring]) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
    // Loaded geometry belongs to the shared cache (also used by /play).
    renderer.dispose();
  }
  return { render, setPiece, dispose };
}

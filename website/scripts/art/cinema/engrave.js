// An optical section through the real king. Use the mesh transforms so the
// engraved lines agree on the foot, inlays, crown and cross as the model turns.
import * as T from "three";
import { pullFocus } from "./lens.js";

const etching=`
  float level = vPart.y + .24 * vPart.x - .17 * vPart.z;
  float distanceToCut = level - boundary;
  float scale = 16.;
  float coordinate = level * scale;
  float width = max(.006, fwidth(coordinate));
  float ridge = abs(fract(coordinate + .5) - .5);
  float rings = 1. - smoothstep(.047, .047 + width, ridge);
  rings = mix(rings,.15,smoothstep(.32,.94,width));
  float edgeLight = pow(1. - abs(dot(normalize(norm), normalize(-eye))), 2.);
  vec3 steel = vec3(.006,.033,.064) + vec3(.038,.195,.34) * edgeLight;
  vec3 lines = vec3(.38,.88,1.) * rings * (.26 + edgeLight * .74);
  vec3 front = vec3(.33,.91,1.) * (exp(-10.*abs(distanceToCut))*.29
             + 1. - smoothstep(.002,.016,abs(distanceToCut)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb,steel + lines,
    smoothstep(-.012,.012,distanceToCut)) + front;
  #include <colorspace_fragment>`;

export function installEtching(options) {
  const { scene, templates, studio } = options;
  const boundary={value:0}, pivot=new T.Group();
  const king=templates.k.clone(), rook=templates.r.clone();
  const pair=templates.k.clone();
  king.updateMatrixWorld(true);
  king.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const name=mesh.material.name;
    const mat=studio.finish(name==="Citron"?"Palladium":name,false).clone();
    mat.uniforms.part={value:mesh.matrixWorld.clone()};
    mat.uniforms.boundary=boundary;
    mat.vertexShader="varying vec3 vPart; uniform mat4 part;\n"+mat.vertexShader.replace(
      "local = position;", "local = position; vPart = (part * vec4(position,1.)).xyz;");
    mat.fragmentShader="varying vec3 vPart; uniform float boundary;\n"+mat.fragmentShader.replace(
      "#include <colorspace_fragment>",etching);
    mesh.material=mat;
  });
  for(const model of [rook,pair]) model.traverse(node=>{
    if(node.isMesh)node.material=studio.finish(node.material.name,true);
  });
  pivot.add(king,rook,pair);
  scene.add(pivot);
  return {
    pull:pullFocus(options),
    clear(){pivot.visible=false;},
    draw({turn,tilt,drop,height=0,duo=false,land=1}){
      pivot.visible=true;
      pivot.rotation.set(0,turn,tilt);
      pivot.position.set(0,drop,0);
      king.visible=!duo;
      rook.visible=pair.visible=duo;
      if(duo){
        pair.position.set(.99,.47*(1-land),-.41);
        rook.position.set(-.89,-.08+.69*(1-land),.43);
        rook.rotation.y=-.57;
        rook.scale.setScalar(.89);
      }else boundary.value=height;
    }
  };
}

// A pull between two physical focus marks. Measure distance perpendicular to
// the film plane, so rolling or craning the camera keeps the same actor sharp.
import * as T from "three";

const fragment=`
varying vec2 screen;
uniform sampler2D frameColor, frameDepth;
uniform vec2 texel;
uniform float nearPlane, farPlane, focus, aperture, limit;
float depth(vec2 coord) {
  float z=texture2D(frameDepth,coord).x;
  return nearPlane*farPlane/(farPlane-z*(farPlane-nearPlane));
}
float blur(float d){
  return min(limit,abs(1.-focus/d)*aperture);
}
void main(){
  vec4 center=texture2D(frameColor,screen);
  float d=depth(screen);
  float radius=blur(d);
  vec4 total=center;
  float count=1.;
  if(radius>.45) {
    // Golden-angle samples of the aperture. Keep foreground edges out of
    // the far blur and let close, unfocused details feather into the image.
    vec2 ray=vec2(1.,0.);
    for(int i=0;i<21;i++){
      ray=mat2(-.737369,.675490,-.675490,-.737369)*ray;
      float r=sqrt((float(i)+.5)/21.)*radius;
      vec2 pos=screen+ray*texel*r;
      float td=depth(pos);
      float occlusion=td<d-.05?smoothstep(r-.93,r+.05,blur(td)):1.;
      vec4 sampleColor=texture2D(frameColor,pos);
      float highlight=1.+.7*dot(sampleColor.rgb,vec3(.27,.62,.11));
      total+=sampleColor*(occlusion*highlight);
      count+=occlusion*highlight;
    }
    total=mix(center,total/count,smoothstep(.45,1.65,radius));
  }
  gl_FragColor=total;
  #include <colorspace_fragment>
  // The drawing buffer is composited over a separate layer of motes.
  gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(gl_FragColor.a));
}`;

export function pullFocus({width,height,position}) {
  const depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
  const buffer=new T.WebGLRenderTarget(width,height,{depthTexture,samples:4});
  const post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const uniforms={
    nearPlane:{value:0},farPlane:{value:0},focus:{value:0},aperture:{value:0},
    limit:{value:9*height/1080},texel:{value:new T.Vector2(1/width,1/height)},
    frameColor:{value:buffer.texture},frameDepth:{value:depthTexture}
  };
  const shader=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:"varying vec2 screen; void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:fragment
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
  function mark(camera,sq,y){
    const p=Array.isArray(sq)?new T.Vector3(...sq):position(sq);
    if(y!==undefined)p.y=y;
    return -p.applyMatrix4(camera.matrixWorldInverse).z;
  }
  return (renderer,scene,camera,{from,to=from,mix=0,aperture=15})=>{
    const a=mark(camera,...from),b=mark(camera,...to);
    uniforms.focus.value=a+(b-a)*mix;
    uniforms.aperture.value=aperture*height/1080;
    uniforms.nearPlane.value=camera.near;
    uniforms.farPlane.value=camera.far;
    renderer.setRenderTarget(buffer);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(post,flat);
  };
}

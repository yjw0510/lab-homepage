/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/metal.js by integration/port-topics.mjs. Edit it there. */
import {polymerLight} from "./enamel.js";
import { LIGHT_GLSL } from "../light.js";
import { neighborhood } from "./nearby.js";
import { reflectedBrush, RETURN } from "./return.js";
import { models } from "./geometry.js";
import { FINISH,grain,panels,GOLD_LIGHTS } from "./finish.js";

/* 금의 결정면과 법선은 폴리스타이렌 모델에서 사용한 금 표면에서 읽는다. */
export const RADIUS = 1.55;
export const hardRadius = f => .42 * Math.sqrt(f);

export const TURN = `
vec3 turn(vec4 q, vec3 v) { return v + 2.*cross(q.xyz, cross(q.xyz,v) + q.w*v); }
`;
const SURFACE = `
uniform vec4 uBox;
uniform vec2 uScreen;
uniform float uCurtain, uSmall;
uniform highp sampler2D uShadow;
uniform mat4 uLight;
float shade(vec3 p) {
  vec3 q = (uLight * vec4(p,1.)).xyz * .5 + .5;
  if (any(greaterThan(abs(q.xy-.5),vec2(.498)))) return 1.;
#ifdef MINI
  return 1.-.88*smoothstep(.00072,.0034,q.z-texture(uShadow,q.xy).r);
#else
  float m = 0.;
  for (int j=-1;j<=1;j+=2) for (int i=-1;i<=1;i+=2) {
    float z = texture2D(uShadow,q.xy + 1.05*vec2(float(i),float(j))/float(textureSize(uShadow,0).x)).x;
    m += smoothstep(.00072,.0026,q.z-z);
  }
  return 1. - .235*m;
#endif
}
vec4 finish(vec3 c, float contrast, float opacity) {
  float y=(uScreen.x-gl_FragCoord.y)/uScreen.y;
  float x=gl_FragCoord.x/uScreen.y;
  float dy=max(0.,x-uBox.x+65.);
  float feather=mix(153.,84.,uSmall);
  float edge=uBox.y-1.+dy*dy*.0017;
  float a=opacity*(1.-uCurtain*smoothstep(edge-feather,edge,y));
  vec3 rgb = clamp(1.055*pow(max(studioNeutral(c*contrast),vec3(.0001)),vec3(.416667))-.055,0.,1.);
  return vec4(rgb * a,a);
}
// 공통 스튜디오의 확산광 중 주광을 가린 만큼만 뺀다.
vec3 ambient(vec3 n,float key){
  vec2 uv=studioUV(n);
  return max(vec3(.0),studioLayer(uv,5.)-studioLayer(uv,6.)*(1.-key));
}
vec3 fibre(vec3 n, vec3 eye, vec3 tint, float occlusion, float key, float radius) {
  vec3 r=reflect(-eye,n);
  float fresnel=.031+.969*pow(max(0.,1.-dot(n,eye)),5.);
  vec3 c=mix(tint*ambient(n,key),studioEnv(r,.39),fresnel);
  return c*occlusion;
}
`;

export const SHADE = LIGHT_GLSL + SURFACE + FINISH;
const VERT = TURN + `
#ifdef LATTICE
`+RETURN+`
attribute vec4 iHair;
uniform highp sampler2D uExposure,uShadow;
uniform mat4 uLight;
varying vec4 vReturn;
varying vec4 vLight;
varying float vShelter,vBrush,vRole;
#endif
attribute vec4 iSeat, iQ, iCut, iLook, iSpace;
varying vec3 vN,vP,vLocal;
varying vec4 vQ,vLook,vSpace;
void main() {
  vQ = iQ;
  vLook = iLook;
  vSpace = iSpace;
  vLocal = turn(iCut,position);
  float scale=iSeat.w;
#ifdef DEPTH_PASS
  scale*=smoothstep(.005,.58,iLook.w);
#endif
  vP = iSeat.xyz + turn(iQ,vLocal)*scale;
  vN = turn(iQ,turn(iCut,normal));
#ifdef LATTICE
  // 작은 금은 꼭짓점에서 이웃이 비치는 방향을 찾는다. 표면의 광택은 화소마다 살린다.
  int id=int(iSpace.w+.5);
  vec3 n=normalize(vN), eye=normalize(cameraPosition-vP);
  vRole=iHair.w;
  vReturn=vec4(0.);vLight=vec4(1.);vBrush=0.;
  vShelter=(1.-texelFetch(uExposure,ivec2(id,0),0).g)*clamp(1.16-dot(iSpace.xyz,studioKey),.55,1.45);
  if(dot(n,eye)>-.22){
    vLight=studioLighting(id,vP,n);
    vec3 ray=reflect(-eye,n);
    vBrush=onGold(vLocal,ray,iQ,iHair.x,mix(.52,.48,iHair.z));
    StudioHit h=studioTrace(id,vP,ray,.057);
    if(h.id>=0){
      vec2 exposure=texelFetch(uExposure,ivec2(h.id,0),0).rg;
      vec3 st=(uLight*vec4(h.p,1.)).xyz*.5+.5;
      float visibility=1.-smoothstep(.0008,.0038,st.z-texture(uShadow,st.xy).r);
      vec3 tint=studioColor(h.id).rgb;
      vec3 incoming=studioEnv(reflect(ray,h.n),.24)*tint;
      vReturn=vec4(incoming*exposure.y*(.46+.54*visibility),h.weight*exposure.x);
    }
  }
#endif
  gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const fragment = glsl=> TURN + glsl + SURFACE + FINISH + GOLD_LIGHTS + `

#ifdef CLOSE
uniform highp sampler2D uMirror,uMirrorB;
vec4 mirrored(vec2 uv,float id){
  return id<42.5?texture2D(uMirror,uv):texture2D(uMirrorB,uv);
}
#endif
varying vec3 vN,vP,vLocal;
varying vec4 vQ,vLook,vSpace;
// 가까운 금의 반사는 공통 스튜디오가 비친 금의 이웃까지 다시 살핀다.
#ifdef LATTICE
varying vec4 vReturn;
varying vec4 vLight;
varying float vShelter,vBrush,vRole;
vec3 reflectGroup(int id,vec3 p,vec3 n,vec3 r,vec3 incoming){
  return mix(incoming,vReturn.rgb,.88*vReturn.w)*(.57+.43*vLight.a)+.057*vLight.rgb;
}
#else
uniform highp sampler2D uExposure;
vec3 reflectGroup(int id,vec3 p,vec3 n,vec3 r,vec3 incoming) {
  if(texelFetch(uStudioNear,ivec2(0,id),0).x<0.)return incoming;
  StudioHit h=studioTrace(id,p,r,.033);
  if(h.id>=0){
    vec3 bounced=studioSecondary(h,r,.105);
    float weight=h.weight*texelFetch(uExposure,ivec2(h.id,0),0).r;
    // 주변 사슬을 통과해 이웃 금에 닿는 빛은 두 번 걸러진다.
    float edge=smoothstep(.08,.94,-dot(h.n,r));
    vec3 bounce=mix(studioDiffuse(h.n),bounced/(1.+bounced*.95),.66);
    incoming=mix(incoming,bounce*(.46+.37*shade(h.p)),weight*edge*.52);
  }
  vec4 light=studioLighting(id,p,n);
  return incoming*(.58+.42*light.a)+.085*max(vec3(0.),light.rgb-studioDiffuse(n)*light.a);
}
#endif
void main() {
  vec3 e = normalize(cameraPosition-vP), n = normalize(vN);
  vec3 d=normalize(vLocal);
  vec3 grain=grainAt(vLocal*.88);
  vec3 veins=grainAt(vLocal*.092);
  n=normalize(mix(n,turn(vQ,d),.29)+turn(vQ,.029*grain+.032*veins));
  vec3 r=reflect(-e,n);
  int id=int(vSpace.w+.5);
  float fresnel=pow(1.-clamp(dot(n,e),0.,1.),4.);
  vec3 albedo=mix(vec3(1.,.62,.181)+vec3(.03,.164,.125)*veins.y,vec3(1.,.91,.62),fresnel);
  float rough=.187+.11*veins.r+.075*grain.y;
  // The panels are at finite distance. Intersect the mirror ray with
  // their dome from the actual surface point, not the origin of each Au.
  vec3 offset=vP/max(.50*uBox.w,.80*uScreen.x/uScreen.y);
  offset*=inversesqrt(.61+dot(offset,offset));
  float dLamp=dot(offset,r);
  vec3 localRay=offset+r*(sqrt(max(.0,1.-dot(offset,offset)+dLamp*dLamp))-dLamp);
  float sky=clamp(.76+.64*dot(vSpace.xyz,r),.31,1.);
  vec3 c=vec3(.101,.114,.141)+studioEnv(r,rough+.06)*.106;
  vec3 box=strips(localRay,.056+rough*.62)*.47;
  box+=vec3(1.,.91,.73)*panel(localRay,vec3(-.44,.36,.84),vec2(.37,.15),-.31,.126)*4.54;
  box+=vec3(.71,.83,1.)*panel(localRay,vec3(.69,.28,.92),vec2(.085,.45),.19,.12)*2.71;
  box+=vec3(1.,.71,.37)*panel(localRay,vec3(-.75,-.52,.24),vec2(.085,.29),.43,.118)*2.86;
  box+=vec3(1.,.88,.66)*panel(localRay,vec3(.38,-.78,.23),vec2(.46,.18),.18,.19)*.57;
  c+=box*sky;
#ifdef CLOSE
  // In the microscope resolve the narrow warm edge of the lower softbox.
  c+=vec3(1.,.72,.41)*panel(localRay,vec3(-.46,-.48,.87),vec2(.29,.052),.46,.098)*1.63;
#endif
  float key=shade(vP);
#ifdef CLOSE
  vec3 direction=normalize(mix(turn(vQ,d),n,.37));
  vec2 uv=direction.xy*.5+.5;
  vec2 w=vec2(.009+rough*.04,0.);
  vec4 image=.28*mirrored(uv,vLook.x)+.18*(mirrored(uv+w,vLook.x)+mirrored(uv-w,vLook.x)+
                        mirrored(uv+w.yx,vLook.x)+mirrored(uv-w.yx,vLook.x));
  c=c*(1.-image.a*.90)+image.rgb*.71;
#else
  c=mix(c,vec3(.107,.197,.25)*(.55+.45*key),.79*min(1.,vBrush));
#endif
#ifdef CLOSE
  // At high grafting density the core lies beneath the brush. Only a
  // reflection that finds a clear path emerges at full brightness.
  float load=smoothstep(32.,59.,vLook.y);
  c*=1.-load*(.17+.37*image.a+.25*(1.-key));
#endif
  c*=.48+.52*key;
  c=reflectGroup(id,vP,n,r,c);
#ifdef LATTICE
  // 결정 안에서는 카메라 쪽의 사슬층도 빛을 거른다. 열린 쪽에 비친 주광은 남긴다.
  float cover=uBox.z*vShelter*(1.-smoothstep(.82,4.,c.r));
  c*=(1.-cover)*mix(vec3(1.),albedo,cover*.76);
  // Darker electrum at receding corners, warm reflected light on the
  // centres of the faces. Both are still the same opaque gold.
  float front=smoothstep(.36,1.2,vLook.z);
  float centre=vRole*(1.-uBox.z);
  albedo=mix(albedo,vec3(.79,.76,.65),.69*(1.-front)*(1.-centre));
  c*=mix(vec3(.81,.84,.92),vec3(1.),front);
  c+=centre*vec3(.136,.072,.012);
#endif
  c*=albedo;
  gl_FragColor = finish(c,vLook.z,vLook.w);
}`;

export function dynamic(T, capacity, size) {
  return new T.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage);
}

export function upload(mesh, count, attrs) {
  mesh.visible = count > 0;
  if (!count) return;
  mesh.geometry.instanceCount = count;
  for (const attr of attrs) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  }
}

export function material(T, uniforms, vertexShader, fragmentShader, close = false) {
  return new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader,
    defines: { STUDIO_N: uniforms.uStudioNear.value.image.width*4, ...(close?{CLOSE:1}:{}) }, transparent: true, premultipliedAlpha: true });
}

export async function studio(ctx, T, renderer) {
  const model=await models(T,await ctx.bytes("ps-au8.bin"));
  const tex=grain(T),lights=panels(T,renderer),image=reflectedBrush(T,model.poses);
  const rotations=Array.from({length:42},(_,i)=>new T.Quaternion().setFromEuler(
    new T.Euler(.72*i,1.744*i,3.18*i)));
  const field=neighborhood(T,ctx);
  const res=ctx.small?512:896;
  const target = new T.WebGLRenderTarget(res,res);
  target.depthTexture = new T.DepthTexture(res,res);
  const sun = new T.OrthographicCamera(-1,1,1,-1,.1,10);
  const light = new T.Matrix4(), scene = new T.Scene();
  const common = {
    ...field.uniforms,
    uBox: { value: new T.Vector4() }, uSmall: { value: 0 },
    uCurtain: { value: 1 }, uScreen: { value: new T.Vector2() },
    uShadow: { value: target.depthTexture }, uLight: { value: light }, uGrain: { value: tex }, uPanels:{value:lights.texture},uBrushImage:{value:image},
  };
  const enamel=polymerLight(T,renderer,common);
  common.uPolymer={value:enamel.texture};
  // 그림자를 찍을 때는 색과 조명을 계산하지 않는다.
  const depth = new T.ShaderMaterial({defines:{DEPTH_PASS:1},vertexShader: VERT, fragmentShader: "void main(){gl_FragColor=vec4(1.);}"});
  function shadows(center, span) {
    sun.position.set(-.49,.70,.53).normalize().multiplyScalar(3*span).add(center);
    sun.lookAt(center);
    sun.left = sun.bottom = -span;
    sun.right = sun.top = span;
    sun.near = span;
    sun.far = 5*span;
    sun.updateProjectionMatrix();
    sun.updateMatrixWorld();
    light.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene,sun);
    renderer.setRenderTarget(old);
  }
  return { common, field, model, raw:model.raw, rotations, scene, depth, shadows,
    dispose(){ enamel.dispose();image.dispose(); lights.dispose(); model.dispose();field.dispose();target.dispose(); tex.dispose(); depth.dispose(); } };
}

export class Gold {
  constructor(T, light, capacity, stride) {
    const g = new T.InstancedBufferGeometry(), close = stride === 1;
    const {raw} = light, pos = [], normal = [], index = [];
    const row = 48 / stride + 1;
    for (let face=0;face<6;face++) for (let i=0;i<49;i+=stride) for (let j=0;j<49;j+=stride) {
      const k = ((face*49+i)*49+j)*6, h = pos.length/3;
      for (let c=0;c<3;c++) {
        pos.push(raw[k+c]/18000);
        normal.push(raw[k+3+c]/18000);
      }
      if (i && j) index.push(h-row-1,h-1,h,h-row-1,h,h-row);
    }
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
    g.setIndex(index);
    this.attrs = ["iSeat","iQ","iCut","iLook","iSpace"].map(key=>{
      const attr = dynamic(T,capacity,4);
      g.setAttribute(key,attr);
      return attr;
    });
    this.light = light;
    const glsl=light.field.glsl;
    const mat=material(T,light.common,stride>2?glsl+VERT:VERT,fragment(glsl),close);
    delete mat.defines.STUDIO_N;
    if(stride>2)mat.defines.LATTICE=1;
    if(stride>=6){
      mat.defines.MINI=1;
    }
    this.mesh = new T.Mesh(g,mat);
    this.mesh.frustumCulled = false;
    if (stride < 8) {
      this.cast = new T.Mesh(g,light.depth);
      this.cast.frustumCulled = false;
      light.scene.add(this.cast);
    }
    this.n = 0;
  }
  add(p,q,size,id,contrast=1,alpha=1,growth=60) {
    const [seat,axis,cut,look,open] = this.attrs, k = this.n++;
    const c = this.light.rotations[id % 42];
    seat.setXYZW(k,p.x,p.y,p.z,size);
    axis.setXYZW(k,q.x,q.y,q.z,q.w);
    cut.setXYZW(k,c.x,c.y,c.z,c.w);
    look.setXYZW(k,id,growth,contrast,alpha);
    this.light.field.record(p,size,alpha,open,k);
  }
  flush() {
    upload(this.mesh,this.n,this.attrs);
    if (this.cast) this.cast.visible = this.n > 0;
    this.n = 0;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

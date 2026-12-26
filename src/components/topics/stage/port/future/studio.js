/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/studio.js by integration/port-topics.mjs. Edit it there. */
import { mineral, mineralLight } from "./crystal.js";
import { beadMaterial } from "./bead.js";
import { gold } from "./facet.js";
import { graft, polymer } from "./graft.js";
import { glaze, contact } from "./glaze.js";
import { surface, reflections } from "./surface.js";
import { grainVolume, jade } from "./jade.js";
import { cellOptics } from "./cell.js";
import { createLight, finishes } from "../light.js";
import { surfaces } from "./model.js";

// Blender가 내보낸 순서를 지킨다. position, normal, 사슬의 마디 번호가 한 묶음이다.
export async function loadMeshes(T,ctx) {
  const shapes={strand:await polymer(T,ctx)};
  for(const path of ['forms','sheet','waist']) {
    const bytes=await ctx.bytes(path+'.bin');
    const size=new DataView(bytes).getUint32(0,true);
    const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
    let off=size+4;
    for(const [key,[n,m]] of Object.entries(meta)){
      const g=new T.BufferGeometry(), data=new Float32Array(bytes,off,n*7);
      const coords=new Float32Array(n*3),normals=new Float32Array(n*3);
      for(let i=0;i<n;i++) {
        for(let j=0;j<3;j++) {coords[3*i+j]=data[7*i+j];normals[3*i+j]=data[7*i+j+3];}
      }
      off+=data.byteLength;
      g.setAttribute('position',new T.BufferAttribute(coords,3));
      g.setAttribute('normal',new T.BufferAttribute(normals,3));
      g.setIndex(new T.BufferAttribute(new Uint32Array(bytes,off,m),1)); off+=m*4;
      shapes[key]=g;
    }
    if(off!==bytes.byteLength) throw Error('Unexpected mesh size '+path);
  }
  shapes.guest=shapes.ball.clone();
  shapes.core=gold(T,shapes.large);
  shapes.density=shapes.tiny.clone();
  shapes.prism=mineral(shapes.ball,true);
  shapes.oxide=mineral(shapes.small,false);
  shapes.deepH=mineral(shapes.tiny,true);
  shapes.deepO=mineral(shapes.tiny,false);
  return shapes;
}

const vary = `
  varying vec3 vPos,vNorm,vLocal,vFired;
  uniform vec2 uPair,uAlong;
  uniform float uPressure,uCut;
  #ifdef SUBJECT
    const int uScene=SUBJECT;
  #else
    uniform int uScene;
  #endif
  varying vec4 vStudioIrradiance,vStudioReturn;
  flat varying vec4 vTint;
  flat varying vec4 vFlags;
`;
const vertex = `
  attribute vec4 paint;
  attribute vec4 flags;
  ${surface}
  ${contact}
  #ifdef BRUSH
    attribute float segment;
  #endif
  void main(){
    mat3 basis=mat3(instanceMatrix);
    vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    vPos=(instanceMatrix*vec4(position,1.)).xyz;
    vNorm=normalize(basis*(normal/max(vec3(1.e-9),scale2)));
    vTint=paint;vFlags=flags;
    int id=int(flags.x), kind=int(flags.y);
    // 전달 중인 두 결합은 수소 가까이에서 넓게 벌어지고 중간은 잘록하다.
    if(uScene==1 && kind==STUDIO_LACQUER && scale2.x<.087){
      float h=position.y-.54;
      vec3 rim=normalize(basis*vec3(position.x,0.,position.z));
      vPos+=rim*sqrt(scale2.x)*h*h*2.91;
      vNorm=normalize(vNorm-basis[1]*h*5.82*sqrt(scale2.x)/max(.01,scale2.y));
    }
    // 원자의 경계가 밖에 있는 경우에도 초점 근처에서 화면 안으로 들어올 수 있다.
    // 이 여유 폭까지 벗어나면 보이지 않는 꼭짓점의 비싼 표면 계산을 생략한다.
    vec4 clip=projectionMatrix*viewMatrix*vec4(vPos,1.);
    if((uScene==3 || uGlaze==1.) && any(greaterThan(abs(clip.xy),vec2(clip.w*1.25)))){
      gl_Position=clip;
      return;
    }
    if(uScene==1 && kind==STUDIO_LACQUER && scale2.x>.112 && vPos.z>0.){
      shoulder(vPos,vNorm,id);
    }
    if(uScene==3 && kind==STUDIO_METAL)melt(vPos,vNorm,id);
    #ifdef BRUSH
      id+=int(segment+.5);
      float side=flags.z<1.5?1.:-1.;
      float along=(dot(vPos.xy,uAlong)-(side>0.?uPair.x:uPair.y))*side;
      float t=clamp((along-.24)/.685,0.,1.);
      vec3 offset=vec3(-.12*uAlong+.032*vec2(-uAlong.y,uAlong.x),.025);
      vPos+=t*t*uPressure*side*offset;
      // 단면이 중심을 지날 무렵 외곽 사슬을 비드의 반경 안으로 모은다.
      vec3 radius=vPos-vec3(uAlong*(side>0.?uPair.x:uPair.y),0.);
      float fold=1.-smoothstep(-.647,.868,uCut);
      vPos-=radius*fold*max(0.,1.-.642/length(radius));
      float slope=t>=1.?0.:2.*t*uPressure/.685;
      vNorm=normalize(vNorm-vec3(uAlong,0.)*slope*dot(vNorm,offset)/(1.-.12*slope));
    #endif
    vLocal=position+(uScene==4?vec3(0.):vec3(float(id)*.797,0.,float(id)*.39));
    vFired=position+vec3(flags.w);
    if(uGlaze>=1.)vLocal=vFired;
    gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
    vStudioIrradiance=vStudioReturn=vec4(0.);
    #ifdef BRUSH
      // 가장 긴 사슬 삼각형 변은 0.0191 미만이다. 투영과 굽힘을 감안해
      // 절단선 뒤에 0.048까지 남겨 보이는 삼각형의 빛은 모두 계산한다.
      vec2 xy=vPos.xy*(cameraPosition.z/(cameraPosition.z-vPos.z));
      float edge=-side*(dot(xy,uAlong)-(side>0.?uPair.x:uPair.y))+.082*xy.y;
      if(edge-uCut>.048)return;
    #endif
    vec3 V=normalize(cameraPosition-vPos);
    if(dot(vNorm,V)>-.2 && all(lessThan(abs(gl_Position.xy),vec2(gl_Position.w*1.16)))){
      vStudioIrradiance=studioLighting(id,vPos,vNorm);
      // 움푹한 자리에는 이웃이 여러 번 되비춘 빛도 남는다.
      float fill=kind==STUDIO_LACQUER?.218:.11;
      vStudioIrradiance.rgb+=studioDiffuse(vNorm)*fill*(1.-vStudioIrradiance.a);
      #ifndef PIXEL_RAYS
      if(kind!=STUDIO_POLYMER && !(uScene==3 && kind==STUDIO_METAL)){
        vStudioReturn=studioReturn(id,vPos,reflect(-V,vNorm),paint.a,kind);
      }
      #endif
    }
  }`;
const grain = `
  // 국소 좌표에서 거칠기를 바꾼다. 축소되면 한 화소보다 작은 무늬를 거른다.
  vec3 finishNormal(vec3 q,vec3 n,inout float rough){
    vec3 u=q*49.;
    float amp=1.-smoothstep(1.4,4.7,length(fwidth(u)));
    vec3 ripple=sin(u+cos(1.29*u.zxy))*cos(1.83*u.yzx+sin(u));
    rough+=.021*amp*ripple.y+.012*sin(q.x*7.+q.z*4.);
    return normalize(n+.005*ripple*amp);
  }
  vec3 neutralRGB(vec3 c){ return vec3(dot(c,vec3(.2126,.7152,.0722))); }
`;
const fragmentHead = `
  uniform float uGray;
  ${grain}
  ${reflections}
  ${jade}
  ${glaze}
  ${mineralLight}
  void main(){
    // 조대화 동안 시선 방향으로 같은 단면을 잘라 두 표현을 나란히 보인다.
    #ifdef SECTION
    if(vFlags.z!=0.){
      float side=abs(vFlags.z)<1.5?1.:-1.;
      vec2 xy=vPos.xy*(cameraPosition.z/(cameraPosition.z-vPos.z));
      float edge=-side*(dot(xy,uAlong)-(side>0.?uPair.x:uPair.y))+.082*xy.y;
      if((edge-uCut)*vFlags.z>0.)discard;
    }
    #endif
    int id=int(vFlags.x), kind=int(vFlags.y);`;
// 단면을 자르는 위치와 미세한 요철은 공통으로 쓴다. 반사와 산란은 보이는 재질 하나만 구한다.
function dedicated(subject,brush){
  if(subject===3)return fragmentHead+`
    vec3 V=normalize(cameraPosition-vPos);
    vec3 c=chrome(id,vPos,normalize(vNorm),V,vTint.rgb,vTint.w,vStudioIrradiance.a);
    gl_FragColor=vec4(studioNeutral(neutralRGB(c)),1.);
  }`;
  const finish=brush?'polystyrene(P,N,V,vLocal,vStudioIrradiance)':
    'mineralColor(P,N,V,vFired,vTint.rgb,vStudioIrradiance,vStudioReturn)';
  return fragmentHead+`
    vec3 P=vPos,V=normalize(cameraPosition-P);
    float rough=vTint.w;
    vec3 N=finishNormal(vLocal,normalize(vNorm),rough);
    gl_FragColor=vec4(studioNeutral(${finish}),1.);
  }`;
}
const fragment=fragmentHead+`
    vec3 P=vPos, V=normalize(cameraPosition-P);
    float rough=vTint.w;
    vec3 N=uGray>.5?normalize(vNorm):finishNormal(vLocal,normalize(vNorm),rough);
    if(uScene==3 && kind==STUDIO_METAL){
      vec3 c=chrome(id,P,N,V,vTint.rgb,rough,vStudioIrradiance.a);
      gl_FragColor=vec4(studioNeutral(neutralRGB(c)),1.);return;
    }
    if(uGlaze>=1. && uScene!=0 && kind!=STUDIO_METAL){
      vec3 c=fired(P,N,V,vFired,vTint.rgb,vStudioIrradiance,vStudioReturn,kind);
      gl_FragColor=vec4(studioNeutral(c),1.);return;
    }
    if(uScene==4 && kind==STUDIO_METAL && vFlags.z!=0.){
      vec3 q=vec3(9.78,11.,14.3)*vLocal;
      vec3 etch=vec3(fleck(q),fleck(q.yzx),fleck(q.zxy))-.5;
      N=normalize(N+.052*etch);
      rough+=.074*etch.x;
    }
    vec3 c=studioShade(id,P,N,V,vTint.rgb,rough,kind);
    // 파노라마를 유한한 반경의 스튜디오에 투영해 시료의 위치에 따라 광원이 다르게 비친다.
    vec3 R=reflect(-V,N);
    float visibility=vStudioIrradiance.a;
    float invRadius=uScene==0?.031:uScene==4?.129:.045;
    vec3 offset=P*invRadius;
    if(uScene==4)offset=P*min(.24,3.9/cameraPosition.z);
    vec3 direction=normalize(R+offset*.82);
    vec3 lamp=studioEnv(direction,rough);
    if(kind==STUDIO_METAL){
      vec3 env=studioEnv(R,rough);
      vec3 ratio=clamp((lamp+.064)/(env+.064),vec3(.22),vec3(4.));
      c*=mix(vec3(1.),ratio,.80)*(.62+.38*visibility);
      c+=.082*lamp*vTint.rgb*(.24+.76*visibility);
    }else if(kind==STUDIO_LACQUER){
      float incidence=1.-clamp(dot(N,V),0.,1.);
      vec3 env=studioEnv(R,rough);
      c=max(c*.54,c+(lamp-env)*(.034+pow(incidence,4.)*.42)*visibility);
      vec3 rim=normalize(vec3(.81-offset.x,.54,-.52));
      c+=vTint.rgb*pow(max(dot(N,rim),0.),3.)*(.15+.51*visibility);
    }
    if(uScene==0 && kind==STUDIO_METAL)c+=vTint.rgb*(.093+.187*max(0.,N.y));
    if(kind==STUDIO_LACQUER && (uScene==0 || uScene==1)){
      vec3 back=uScene==0?vec3(-8.,5.,-4.5):vec3(3.64,.43,-2.5);
      vec3 side=uScene==0?vec3(7.,3.,8.):vec3(-6.,1.3,4.57);
      float edge=stripReturn(P,R,back,uScene==0?vec2(19.,2.45):vec2(4.59,.4),uScene==0?.48:1.26,.691);
      float fill=stripReturn(P,R,side,uScene==0?vec2(7.,.49):vec2(5.3,.62),uScene==0?1.13:-.62,.486);
      c+=((uScene==0?.37:.26)*edge*vec3(1.,.88,.76)+.194*fill)*(.36+.64*visibility);
    }
    float edge=dot(offset.xy,offset.xy);
    c*=1.04-.43*smoothstep(.016,.71,edge)-.14*smoothstep(.08,.47,-offset.z);
    if(uScene==1 && P.z<0.){
      c=mix(c,studioDiffuse(N)*vTint.rgb,.245);
      c=mix(c,neutralRGB(c),.129);
    }
    if(uGray>.5){
      // 금속의 어두운 곳에도 옆 광원이 비친다. 반사 방향을 따르므로 격자가 남지 않는다.
      float rim=pow(1.-max(0.,dot(N,V)),3.);
      float nearSite=1.-smoothstep(.11,.61,length(offset.xy));
      if(kind==STUDIO_METAL)c*=.57+.387*nearSite;
      c=neutralRGB(c)+vec3(.051*rim+.014)*vStudioIrradiance.a;
    }
    if(uGlaze>0. && uScene==1 && kind!=STUDIO_METAL){
      c=mix(c,fired(P,N,V,vFired,vTint.rgb,vStudioIrradiance,vStudioReturn,kind),uGlaze);
    }
    gl_FragColor=vec4(studioNeutral(c),1.);
  }`;

const lattice = `
  varying vec3 vN,vP;
  void main(){
    vec3 n=normalize(vN),V=normalize(cameraPosition-vP);
    vec3 env=studioEnv(reflect(-V,n),.31);
    float lit=.66+.34*max(0.,n.y);
    vec3 c=(env*vec3(.244,.305,.392)+.046*studioDiffuse(n))*lit;
    gl_FragColor=vec4(studioNeutral(c),1.);
  }`;

function ambient(T,light,geo){
  const material=new T.ShaderMaterial({
    uniforms:light.uniforms,
    vertexShader:`varying vec3 vP,vN;
    void main(){
      mat4 basis=modelMatrix;
      #ifdef USE_INSTANCING
        basis=basis*instanceMatrix;
      #endif
      vP=(basis*vec4(position,1.)).xyz; vN=mat3(basis)*normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`,
    fragmentShader:light.glsl+lattice
  });
  const mesh=new T.InstancedMesh(geo,material,600);
  mesh.frustumCulled=false;
  return mesh;
}

function batch(T,geo,material,capacity) {
  const mesh=new T.InstancedMesh(geo,material,capacity);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const attr=n=>new T.InstancedBufferAttribute(new Float32Array(n*capacity),n).setUsage(T.DynamicDrawUsage);
  const paint=attr(4),flags=attr(4);
  geo.setAttribute('paint',paint);geo.setAttribute('flags',flags);
  mesh.count=0;
  function add(id,matrix,color,key,cut=0,seed=0,variation){
    const [kind,,rough]=surfaces[key];
    const i=mesh.count++;
    if(i>=capacity) throw Error('Instance capacity '+key);
    mesh.setMatrixAt(i,matrix);
    paint.setXYZW(i,...color,variation??rough); flags.setXYZW(i,id,finishes[kind].index,cut,seed);
  }
  function commit(){
    mesh.visible=mesh.count>0;
    if(mesh.visible) {
      for(const a of [paint,flags,mesh.instanceMatrix]) {
        a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*mesh.count);a.needsUpdate=true;
      }
    }
  }
  return {mesh,add,commit};
}

export function studio(T,ctx,geos) {
  const set=new T.Scene(), M=new T.Matrix4(), q=new T.Quaternion();
  const light=createLight(T,{capacity:1760,small:ctx.small,dark:ctx.dark,shadows:true,
    reflections:true,refraction:false,neighbors:ctx.small?4:8,absorptionDistance:1.55});
  const volume=grainVolume(T);
  const common={...light.uniforms,uGlaze:{value:0},uRelay:{value:new T.Vector4()},uGrain:{value:volume},uAlong:{value:new T.Vector2(1,0)},uCut:{value:1.2},uGray:{value:0},uScene:{value:0},uPressure:{value:0},uPair:{value:new T.Vector2()}};
  // 각 재질을 단독으로 그릴 때는 쓰지 않는 빛과 표면 분기를 컴파일할 때 제외한다.
  function mat(brush,rays=false,cut=false,subject=null){
    const fixed=subject===null?'':'#define SUBJECT '+subject+'\n';
    const finish=subject===null?fragment:dedicated(subject,brush);
    return new T.ShaderMaterial({
      uniforms:common,
      vertexShader:fixed+(brush?'#define BRUSH\n':'')+(rays?'#define PIXEL_RAYS\n':'')+light.glsl+vary+vertex,
      fragmentShader:fixed+(cut?'#define SECTION\n':'')+vary+'\n#define STUDIO_INTERPOLATE\n'+(rays?'':'#define STUDIO_VERTEX_RAYS\n')+light.glsl+finish
    });
  }
  const main=mat(false), polished=mat(false,true,true);
  const liquid=mat(false,false,false,3);
  // 초점 뒤의 결정도 같은 이웃의 그늘을 받는다. 앞면에만 이웃의 반사상을 더한다.
  const fired=mat(false,false,false,0), deep=mat(false,true,false,0);
  const density=beadMaterial(T,light,common), chain=mat(true,false,true,4);
  const groups={}, batches=[];
  for(const [k,n] of Object.entries({prism:230,oxide:300,deepH:230,deepO:300,density:1600,guest:4,ball:650,large:6,core:2,small:1152,tiny:1152,pipe:480,neck:880,arrow:28,strand:2,waist:4})){
    const b=batch(T,geos[k],['prism','oxide'].includes(k)?fired:['deepH','deepO'].includes(k)?deep:k==='density'?density:k==='strand'?chain:(k==='large'||k==='core')?polished:main,n);
    groups[k]=b;batches.push(b);set.add(b.mesh);
  }
  const cell=cellOptics(T,set,light,geos,batch);
  const carbon=ambient(T,light,geos.sheet);
  set.add(carbon);
  const x=new T.Vector3(),y=x.clone(),z=x.clone(),scale=x.clone(),Y=new T.Vector3(0,1,0);
  function sheets(g){
    carbon.count=0;
    for(const dir of [-1,1]) for(let i=-14;i<=14;i++) for(let j=-6;j<4;j++){
      M.makeRotationZ(g.angle);
      x.set(i*Math.sqrt(3)*1.42-g.x,dir*g.gap*.5,j*4.26).applyMatrix4(M);
      carbon.setMatrixAt(carbon.count++,M.setPosition(x));
    }
    carbon.instanceMatrix.needsUpdate=true;
  }
  const brush=graft(T,light,groups.strand,geos.strand.userData.guides,surfaces.strand[1],common.uAlong.value);
  const attitude=new T.Euler(),latticeView=new T.Matrix4(),facets=[];
  function facetRotation(index){
    if(!facets[index]){
      attitude.set(.38+.034*Math.sin(index*2.1),.59+.05*Math.sin(index*1.16),-.16,'XYZ');
      facets[index]=new T.Matrix4().makeRotationFromEuler(attitude);
    }
    return facets[index];
  }
  function draw(s,t,frame){
    if(s.cell){
      carbon.visible=false;
      for(const g of batches)g.mesh.visible=false;
      cell.draw(s,frame);
      return;
    }
    cell.hide();
    // 각 묶음에서도 가까운 층부터 깊이 버퍼를 채운다.
    groups.guest.mesh.renderOrder=-4;
    groups.large.mesh.renderOrder=-3;
    groups.core.mesh.renderOrder=-3;
    groups.ball.mesh.renderOrder=-2;
    groups.small.mesh.renderOrder=-1;
    groups.deepH.mesh.renderOrder=groups.deepO.mesh.renderOrder=1;
    common.uGlaze.value=s.glaze??(s.graphene?1:0);
    common.uRelay.value.fromArray(s.relay??[0,0,0,0]);
    common.uCut.value=s.cut??1.2;
    common.uScene.value=s.size?4:s.pool?3:s.graphene?1:0;
    common.uPressure.value=s.pressure??0;
    if(s.basis)latticeView.makeBasis(x.fromArray(s.basis[0]),y.fromArray(s.basis[1]),z.fromArray(s.basis[2]));
    groups.ball.mesh.material=s.pool?liquid:main;
    groups.small.mesh.material=s.pool?liquid:main;
    groups.large.mesh.material=polished;
    if(s.size){
      common.uPair.value.set(-s.spacing*.5,s.spacing*.5);
      common.uAlong.value.set(Math.cos(s.turn),Math.sin(s.turn));
    }
    common.uGray.value=s.pool?1:0;
    for(const g of batches) g.mesh.count=0;
    // 앞줄에 건네는 수소와 뒷줄의 물을 따로 촬영한다. 그래핀도 뒤쪽 렌즈에 들어간다.
    carbon.visible=!!s.graphene;
    carbon.layers.set(1);
    for(const group of [groups.small,groups.tiny])group.mesh.layers.set(s.graphene?1:0);
    if(carbon.visible)sheets(s.graphene);
    let id=0;
    let glazeId=0;
    const visible=s.pool?[]:null;
    for(const {p,r,m,b,c,shape,cut,facet} of s.parts) {
      const kind=surfaces[m][0], mapping=s.brushes && m==='focus';
      if(b){
        x.fromArray(p);y.fromArray(b).sub(x);const l=y.length();
        q.setFromUnitVectors(Y,y.normalize());
        M.compose(x,q,scale.set(r,l,r));
        light.tube(id,p,b,m==='force'?0:r,c,kind);
      }else{
        if(facet!==undefined){
          M.multiplyMatrices(latticeView,facetRotation(facet)).scale(scale.setScalar(r)).setPosition(...p);
        }else if(m==='core'){
          const {rotation}=s.brushes[cut-1];
          M.makeRotationFromEuler(new T.Euler(...rotation,'ZXY'));
          M.premultiply(new T.Matrix4().makeRotationZ(s.turn)).scale(scale.setScalar(r)).setPosition(...p);
        }else M.makeScale(r,r,r).setPosition(...p);
        light.sphere(id,...p,mapping?0:facet!==undefined && m==='hf'?.885*r:r,c,kind);

      }
      if(m!=='bead' && m!=='focus'){
        const seed=common.uGlaze.value>0&&!b?++glazeId*.233:0;
        const ratio=1-p[2]/s.d;
        const margin=r*(s.pool?1.74:1.25);
        if(b || !frame || (Math.abs(p[0])<frame.x*ratio+margin && Math.abs(p[1])<frame.y*ratio+margin)){
          if(m==='atom')visible.push(id);
          else groups[m==='guest'?'guest':shape].add(id,M,c,m,cut,seed);
        }
      }
      id++;
    }
    // 원래의 이웃 번호를 유지하면서 가까운 표면부터 그려 뒤에 가린 반사를 건너뛴다.
    if(visible){
      visible.sort((a,b)=>s.parts[b].p[2]-s.parts[a].p[2]);
      for(const i of visible){
        const o=s.parts[i];
        M.makeScale(o.r,o.r,o.r).setPosition(...o.p);
        groups[o.shape].add(i,M,o.c,o.m);
      }
    }
    // 투과광은 먼 입자부터 쌓는다. 사슬과 화살표에는 원래 그리던 순서를 쓴다.
    if(s.size)for(let j=s.parts.length-1;j>=0;j--){
      const o=s.parts[j];
      if(o.m!=='bead' && o.m!=='focus')continue;
      const ratio=1-o.p[2]/s.d;
      if(frame && (Math.abs(o.p[0])>frame.x*ratio+.85 || Math.abs(o.p[1])>frame.y*ratio+.85))continue;
      M.makeScale(o.r,o.r,o.r).setPosition(...o.p);
      groups.density.add(j,M,o.c,o.m,o.cut,o.cover??0,o.seed??0);
    }
    if(s.brushes)for(const particle of s.brushes){
      id=brush(s,id,particle);
    }
    light.update(id);
    if(s.pool){
      for(let j=3;j<4*id;j+=4)light.axes[j]=Math.max(1.145,light.axes[j]);
    }
    if(s.size && !s.brushes){
      for(let i=3;i<4*id;i+=4) light.axes[i]=Math.max(1.55,light.axes[i]);
    }
    for(const g of batches)g.commit();
  }
  function dispose(){
    const materials=new Set([main,polished,liquid,fired,deep,density,chain]);
    set.traverse(o=>{if(o.material)materials.add(o.material);if(o.isInstancedMesh)o.dispose();});
    materials.forEach(m=>m.dispose());
    for(const g of Object.values(geos))g.dispose();
    cell.dispose();volume.dispose();light.dispose();
  }
  return {set,draw,dispose,volume};
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/optics.js by integration/port-topics.mjs. Edit it there. */
import { ease, mix, layer } from "./story.js";

import { createLight } from "../light.js";

// Cycles의 축을 고정한다. 카메라가 막 위로 지나가도 광원은 그 자리에 남는다.
const roomLight = `
  uniform vec4 uSceneObjects[9];
  uniform vec2 uExtent;
  uniform highp sampler2D uContact, uRoots, uShade;
  uniform float uProtein;
  uniform bool uOnlyPair;
  vec3 studioSpace(vec3 p){
    return vec3(p.x,.446198*p.y+.894934*p.z,-.894934*p.y+.446198*p.z);
  }
  vec3 transfer(vec2 pair,vec3 colour,float w){
    return vec3(1.)-min(.82,pair.x*w)+colour*(pair.y*w);
  }
  vec2 chainPair(vec3 N,float r,vec4 delta){
    if(delta.w<.001) return vec2(0.);
    float d=max(.001,length(delta.xyz));
    return studioPair(r,delta.w,d,dot(N,delta.xyz)/d)*smoothstep(.015,.35,delta.w);
  }
  vec3 nearestTint(float best,vec3 delta,float w,vec3 N,float r){
    if(best>180.) return vec3(1.);
    float d=sqrt(best+.0001);
    vec2 ab=studioPair(r,uExtent.x,d,dot(delta,N)/d);
    return transfer(ab,mix(vec3(.98,.56,.07),vec3(.1,.32,.34),uProtein),.74*w*(1.-.51*uProtein));
  }
  vec3 bodyTint(vec3 P,vec3 N,float r){
    float best=1e6,w=0.;
    vec3 delta=vec3(1.);
    for(int k=0;k<9;k++){
      if(uOnlyPair && k>=2)break;
      vec4 q=uSceneObjects[uOnlyPair ? k+1 : k];
      if(q.w<.003) continue;
      vec3 d=q.xyz-P;
      d.z+=clamp(-d.z,0.,uExtent.y);
      float len=dot(d,d);
      if(len<best){best=len; delta=d; w=q.w;}
    }
    return nearestTint(best,delta,w,N,r);
  }
  vec3 stain(vec3 rel,int id,float radius){
    float phi=.5+atan(rel.y,rel.x)*.159154943;
    float z=(.5+clamp(rel.z/uExtent.y,0.,1.)*23.)/24.;
    float near=texture(uContact,vec2(phi,(float(id)+z)/9.)).r;
    vec2 ab=studioPair(radius,.69,radius+.69+3.2*(1.-near),.98);
    return transfer(ab,vec3(.43,.23,.62),.84*near);
  }
  vec3 painted(int id,vec3 p,vec3 N,vec3 V,vec3 colour,float rough,int kind,float visibility){
    vec3 n=studioSpace(N);
    vec3 energy=studioShade(id,studioSpace(p),n,studioSpace(V),colour,rough,kind);
    vec3 key=studioLayer(studioUV(n),6.);
    vec3 fraction=clamp(key/max(studioDiffuse(n),vec3(.001)),vec3(0.),vec3(1.));
    return energy*(1.-fraction*(1.-visibility));
  }
`;

export const fade = `
  uniform vec3 uGround;
  uniform vec2 uFog;
  uniform float uCut, uDeck;
  uniform vec3 uBorder;
  varying vec3 vW;
  float veil(){
    float farFade=smoothstep(uFog.x,uFog.y,vW.y-uCut);
    float edge=smoothstep(uBorder.y,uBorder.z,abs(vW.x-uBorder.x));
    return 1.-(1.-farFade)*(1.-edge);
  }
`;

export function studio(ctx,T,renderer,scene) {
  const uniforms = {
    uGround:{value:new T.Color().setStyle(ctx.colors.ground)},
    uFog:{value:new T.Vector2()}, uBorder:{value:new T.Vector3()}, uSize:{value:new T.Vector2()},
    uPosts:{value:Array.from({length:9},()=>new T.Vector4())},
    uCoast:{value:null}, uPx:{value:1}, uCut:{value:0}, uDeck:{value:0}, uTime:{value:0},
    uResin:{value:0}, uSolid:{value:0}, uZone:{value:0}, uRoof:{value:0},
    uWave:{value:1}, uSection:{value:0},uHighDpi:{value:false},uOnlyPair:{value:false},
  };
  const U = uniforms;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  // 사슬을 포함한 주광은 아래의 깊이 지도로 한 번만 가린다.
  const light=createLight(T,{capacity:10,small:ctx.small,dark:ctx.dark,reflections:true,shadows:false});
  Object.assign(U,light.uniforms,{uSceneObjects:U.uPosts,uExtent:U.uSize,uProtein:{value:0}});
  const lighting=light.glsl+roomLight;
  // 그림자 지도를 만들 때만 스튜디오의 주광을 투영한다.
  const key=new T.DirectionalLight(0xffffff,1);
  key.target.position.set(70,22,7);
  key.position.set(-.487711,.696732*.446198-.527525*.894934,.696732*.894934+.527525*.446198)
    .multiplyScalar(198).add(key.target.position);
  scene.add(key,key.target);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(ctx.small ? 768 : 1024);
  Object.assign(key.shadow.camera,{left:-67,right:67,top:55,bottom:-55,near:72,far:320});
  key.shadow.camera.up.set(0,0,1);
  key.shadow.bias=-.00025; key.shadow.normalBias=.094; key.shadow.radius=1.7;
  const toStudio=(x,y,z)=>[x,.446198*y+.894934*z,-.894934*y+.446198*z];
  const amber=new T.Color("#F7BD39"), teal=new T.Color("#27787C"), colour=new T.Color();
  function illuminate(s) {
    U.uOnlyPair.value=s.pair===1 && s.post[0].show===0;
    colour.lerpColors(amber,teal,s.open);
    U.uProtein.value=s.open;
    light.sphere(0,0,0,0,0);
    for(const [j,p] of s.post.entries()){
      const head=p.crown;
      const a=toStudio(p.x,p.y,p.z);
      const b=head ? toStudio(head[0],head[1],head[2]+2.3) : toStudio(p.x,p.y,p.z+s.height);
      light.tube(1+j,a,b,s.radius*p.show,colour,s.open>.5 ? "polymer" : "lacquer");
    }
    light.update(10);
  }
  function dress(mat,{uniforms={},head="",normal,place,frag="",color="",contact="",kind="STUDIO_POLYMER",
    surface="",id="0",vertexLight=false,vertexUniforms="",world="(modelMatrix*vec4(transformed,1.)).xyz"}) {
    // 리본과 사슬에는 화면에 작게 보이는 면이 많다. 이웃의 가림과 물듦은
    // 꼭짓점에서 한 번 구하고 조명 반사와 주광의 그림자는 화소마다 구한다.
    const varying=vertexLight ? "varying vec4 vStudioIrradiance;\n" : "";
    const sample=vertexLight ? `
      vec3 worldN=normalize(transformedNormal*mat3(viewMatrix));
      vec3 response=vec3(1.);
      ${contact}
      // 막의 조명 번호는 반지름이 0인 원점이다. 이웃의 가림은 contact에서 계산한다.
      vStudioIrradiance=${id==="0" ? "vec4(studioDiffuse(studioSpace(worldN)),1.)" :
        `studioLighting(${id},studioSpace(vW),studioSpace(worldN))`};
      vStudioIrradiance.rgb*=response;
      vStudioIrradiance.a*=min(1.,dot(response,vec3(.3333)));
    ` : "";
    // 화소비가 2일 때는 한 칸 안의 네 화소에서 네 방향을 나눠 읽는다.
    // 그림자 지도의 깊이는 하드웨어가 각 표본 주변에서 한 번 더 보간한다.
    const shadow=`
      uniform bool uHighDpi;
      float softShadow(){
        #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS == 1
          if(uHighDpi){
            vec4 q=vDirectionalShadowCoord[0];
            vec3 u=q.xyz/q.w;
            if(!receiveShadow || min(u.x,u.y)<0. || max(max(u.x,u.y),u.z)>1.)return 1.;
            DirectionalLightShadow light=directionalLightShadows[0];
            u.z+=light.shadowBias;
            vec2 f=mod(floor(gl_FragCoord.xy),2.);
            vec2 ray=f.x==0.?vec2(.96,.28):vec2(-.28,.96);
            if(f.y>0.)ray=-ray;
            vec3 d=vec3(ray*(.64*light.shadowRadius)/light.shadowMapSize,0.);
            return mix(1.,texture(directionalShadowMap[0],u+d),light.shadowIntensity);
          }
        #endif
        return getShadowMask();
      }`;
    const shade=`
      vec3 worldN=normalize(normal*mat3(viewMatrix));
      vec3 worldV=normalize(cameraPosition-vW);
      vec3 response=vec3(1.);
      ${vertexLight ? "" : contact}
      ${surface || `outgoingLight=painted(${id},vW,worldN,worldV,diffuseColor.rgb,roughnessFactor,${kind},getShadowMask());
        outgoingLight=studioNeutral(outgoingLight*response+totalEmissiveRadiance);`}
    `;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,U,uniforms);
      let v=shader.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vW;\n"+head);
      if (normal) v=v.replace("#include <beginnormal_vertex>",normal);
      if (place) v=v.replace("#include <begin_vertex>",place);
      shader.vertexShader=(vertexLight ? lighting+varying+vertexUniforms+"\n" : "")+
        v.replace("#include <project_vertex>","#include <project_vertex>\nvW="+world+";"+sample);
      shader.fragmentShader=shader.fragmentShader
        .replace("#include <common>","#include <common>\n"+varying+
          (vertexLight ? "#define STUDIO_INTERPOLATE\n" : "")+lighting+fade+"\n"+frag)
        .replace("#include <shadowmap_pars_fragment>","#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n"+shadow)
        .replace("#include <color_fragment>","#include <color_fragment>\n"+color)
        .replace("#include <opaque_fragment>",shade.replaceAll("getShadowMask()","softShadow()")+"\n#include <opaque_fragment>")
        .replace("#include <colorspace_fragment>","#include <colorspace_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,uGround,veil());");
    };
    mat.customProgramCacheKey=()=>[head,normal,place,frag,color,shade,sample,vertexUniforms,world,light.glsl.length].join("|");
    return mat;
  }
  function depth(params, head, place) {
    const mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,params);
      shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\n"+head)
        .replace("#include <begin_vertex>",place);
    };
    mat.customProgramCacheKey=()=>head+place;
    return mat;
  }
  return {T,U,scene,dress,depth,fade,light,lighting,illuminate,dark:ctx.dark,small:ctx.small,dense:!ctx.small && ctx.dpr>1.7};
}

const rootLight=`
    vec2 uvRoot=vW.xy/vec2(160.,72.);
    float root=texture(uRoots,uvRoot).r;
    float shadeBrush=texture(uShade,uvRoot).r;
    if(shadeBrush>0.){
      vec2 occlusion=studioPair(.42,2.4,2.85+(1.-shadeBrush)*2.15,.58+.42*worldN.z);
      response*=transfer(occlusion,vec3(.39,.19,.53),.89*shadeBrush);
    }
    response*=.85-.16*shadeBrush;
    if(root>0.)response*=transfer(studioPair(.42,.75,1.17+1.1*(1.-root),worldN.z),vec3(.45,.24,.61),.76*root);
`;
// 멀리 있는 지질 위에 드리우는 큰 물체의 영향은 지질 한 개 간격으로 읽는다.
// 원통의 평면 거리와 축까지의 입체 거리가 다르므로 각각 보간한다.
const closest=`
    float dist=10000.,bestSkin=1e6,bodyWeight=0.;
    vec3 deltaSkin=vec3(1.);
    for(int k=0;k<9;k++){
      if(uOnlyPair && k>=2)break;
      vec4 a=uSceneObjects[uOnlyPair ? k+1 : k];
      if(a.w>.001) dist=min(dist,length(vW.xy-a.xy)+8.*(1.-a.w));
      if(a.w>=.003){
        vec3 d=a.xyz-vW;
        d.z+=clamp(-d.z,0.,uExtent.y);
        float len=dot(d,d);
        if(len<bestSkin){bestSkin=len;deltaSkin=d;bodyWeight=a.w;}
      }
    }
`;
const patch=`varying vec4 vNearest; varying vec2 vDistance;`;
export const tint={
  patch,
  vertex:closest+`
    vNearest=vec4(deltaSkin,bodyWeight);
    vDistance=vec2(dist,bestSkin);
  `,
  contact:"response*=bodyTint(vW,worldN,.42);"+rootLight,
  skinContact:"response*=nearestTint(bestSkin,deltaSkin,bodyWeight,worldN,.42);"+rootLight,
  head:`
    uniform vec4 uPosts[9];
    uniform vec2 uSize;
    uniform float uZone,uResin,uTime;
  `,
  color(interpolate=false){
    return (interpolate ? `
    float dist=vDistance.x,bestSkin=vDistance.y,bodyWeight=vNearest.w;
    vec3 deltaSkin=vNearest.xyz;
    ` : closest)+`
    float dg=dist-uSize.x;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.041,.445,.31),uZone*(1.-smoothstep(.35,${layer.side},dg))*.39);
    // 원통의 밑면에 가까운 지질은 위쪽 반구 일부가 가려진다.
    float shoulder=1.-smoothstep(-.3,6.,dg);
    if(shoulder>0.)diffuseColor.rgb*=transfer(studioPair(.42,uSize.x,dist,.86),vec3(.82,.56,.07),
                               shoulder*(1.-.68*uProtein));
  `;
  },
};

export function viewpoint(ctx, s) {
  const { W,H,room:r,small }=ctx;
  const fit=(w,h)=>Math.min(r.w/w,r.h/h);
  const mid= r.y+r.h*.5;
  const pose=(y,z,angle,az,w,h,near,far,x=68)=>({
    x,y,z,angle,az,roll:0,k:fit(w,h),cx:r.x+r.w/2,cy:mid,dist:238,near,far,mask:0,foot:r.y+r.h,guard:64,
    inner:small ? .41 : .4, outer:.522,
  });
  const {t,at}=s;
  const cover={ ...pose(12,13.7,23,-4,76,47.5,22,54,68),
    k:Math.max(W/76,H/47.5),cx:W/2,cy:H/2,dist:238,roll:2.6,mask:H };
  const huddle=pose(11.9,12.9,24,0,small?57:83,45,22,53);
  const wide=pose(31,6,51,3,small?84:106,62,49,65);
  const rim=pose(26,5.8,65,0,small?62:67,36,31,56);
  const plan=pose(26,4,89.97,0,small?44:56,31.4,37,56);
  const end=pose(26,11.45,12.5,0,small?55:58,33.3,18,45);
  if (at===0) {
    const p=blend(cover,huddle,ease(1.28,3.84,t));
    p.mask=cover.mask*(1-ease(1.28,3.32,t));
    p.angle+=5*ease(4.18,10,t); p.az+=5*ease(4.18,10,t);
    return p;
  }
  if (at===1) {
    const p=blend({...huddle,angle:29,az:5},wide,s.travel);
    p.k*=1+.085*s.travel*s.gather;
    return p;
  }
  if (at===2) {
    const p=blend({...wide,k:wide.k*1.085},rim,ease(0,2.85,t));
    p.k*=1+.16*s.close;
    if(small)p.inner+=.037*ease(.8,2.85,t);
    return blend(p,{...plan,k:plan.k*(.81+.19*s.close)},s.rise);
  }
  if (at===3) {
    // 분리하는 동안 화면에 평행한 x축과 왼쪽 원통을 고정한다.
    const growth=ease(12.44,16.94,s.length);
    const p=pose(26,7.7+growth*3.2,15.5,0,small?54:64,31+6*growth,19,46,74.8);
    const q=blend(plan,p,1-s.rise);
    const full=pose(26,16,13,0,small?61:70,46,20,49,74.8);
    const high=blend(q,full,ease(22.8,25.72,t));
    const watch=blend(high,{...end,x:p.x},ease(26.2,29.68,t));
    watch.x=mix(watch.x,68,ease(30.44,32,t));
    // 그래프 왼쪽의 실제 폭 안에 두 원통과 양쪽의 사슬을 함께 넣는다.
    if(!small){
      watch.k=Math.min(watch.k,r.w/67);
      watch.guard=(r.w*.5+4)/watch.k;
    }
    return watch;
  }
  const tilted=pose(26,13.8,15.6,0,small?62:63,39.6,18,45);
  const p=blend(end,tilted,ease(0,1.87,t));
  const turning=pose(21,14.2,17,0,small?81:96,50,33,65);
  const group=pose(12,15.6,18,0,small?65:84,47,18,46);
  return blend(blend(p,turning,s.return),group,ease(14.2,19.84,t));
}

export function blend(a,b,x) {
  const p={};
  for (const k in b) p[k]=k==="k" ? a[k]*(b[k]/a[k])**x : mix(a[k],b[k],x);
  return p;
}

export function look(ctx,renderer,camera,U,p) {
  const {W,H,room}=ctx;
  const rad=Math.PI/180, e=p.angle*rad, a=p.az*rad;
  const si=Math.sin(a), co=Math.cos(a), up=Math.sin(e), across=Math.cos(e);
  camera.position.set(p.x-si*across*p.dist,p.y-co*across*p.dist,p.z+up*p.dist);
  camera.up.set(si*up,co*up,across);
  camera.fov=2*Math.atan(H*.5/p.k/p.dist)/rad;
  camera.lookAt(p.x,p.y,p.z);
  camera.rotateZ(-p.roll*rad);
  camera.setViewOffset(W,H,W/2-p.cx,H/2-p.cy,W,H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  U.uPx.value=p.k*renderer.getPixelRatio();
  if(U.uHighDpi)U.uHighDpi.value=ctx.dpr>=1.72 || renderer.getPixelRatio()>=1.72;
  U.uFog.value.set(p.near,p.far);
  const open=ease(0,.95,p.mask/H);
  U.uBorder.value.set(p.x,mix(Math.min(47,W*p.inner/p.k),34,open),mix(Math.min(66,W*p.outer/p.k),48,open));
  const bottom=ctx.small ? Math.round(p.foot+3+p.mask) : H;
  // 넓은 화면에서는 반투명 글상자의 아래 끝까지 막을 그린다.
  if(renderer.setScissor) {
    const h=Math.min(H,bottom+2);
    renderer.setScissor(0,H-h,W,h);
    renderer.setScissorTest(h<H);
  }
  const fadeHeight=Math.round(Math.min(46,room.h*.115)*(1-open));
  const mask=ctx.small ?
    `linear-gradient(transparent, black ${fadeHeight}px, black ${bottom-fadeHeight}px, transparent ${bottom}px)` :
    `linear-gradient(transparent, black ${fadeHeight}px)`;
  if (ctx.canvas.style.maskImage!==mask) ctx.canvas.style.maskImage=mask;
}

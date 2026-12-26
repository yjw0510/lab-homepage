/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/resin.js by integration/port-topics.mjs. Edit it there. */
// 레진 원통과 그 둘레의 고갈층. 반지름과 높이를 바꾸어도 모서리의 곡률은 유지한다.
import { COAST } from "./membrane.js";
import { ease, layer } from "./story.js";

function mould(T,sculpt,key) {
  const g=sculpt(key,true);
  g.setAttribute("aPost",new T.InstancedBufferAttribute(new Float32Array(9*4),4));
  g.setAttribute("aId",new T.InstancedBufferAttribute(new Float32Array(9),1));
  g.instanceCount=0;
  return g;
}

const form = `
  attribute vec4 aPost;
  uniform vec2 uSize;
  vec3 cylinder(vec3 p) {
    float a=length(p.xy);
    vec2 off=a<.001 ? p.xy : p.xy*(1.+(uSize.x-4.)/a);
    return aPost.xyz+vec3(off,p.z+(p.z>5.?uSize.y-10.:0.));
  }`;
const surface = `
  varying vec3 vL;
  varying float vShow;
  uniform vec2 uSize;
  uniform float uResin,uSolid,uZone;
  uniform vec4 uPosts[9];
`;

const refraction = `
  uniform sampler2D uThrough,uMottle;
  uniform vec2 uViewport, uOffset;
  uniform float uPx;
  vec3 transmitted(vec3 shift){
    vec2 px=gl_FragCoord.xy-uOffset+(mat3(viewMatrix)*shift).xy*uPx;
    vec4 c=texture2D(uThrough,clamp(px/uViewport,vec2(.002),vec2(.998)));
    return max(vec3(0.),c.rgb+(1.-c.a)*uGround);
  }
  // 레진의 옆면, 윗면, 밑면 중 내부 광선이 처음 만나는 면까지의 거리.
  float insideRod(vec3 p,vec3 ray,vec2 size){
    float d=dot(p.xy,ray.xy), a=max(.00001,dot(ray.xy,ray.xy));
    float radial=(sqrt(max(0.,d*d+a*(size.x*size.x-dot(p.xy,p.xy))))-d)/a;
    float vertical=(ray.z<0.?p.z:size.y-p.z)/max(.00001,abs(ray.z));
    return max(0.,min(radial,vertical));
  }
`;

// 수지가 거의 불투명할 때는 배경을 읽지 않는다. 경계에서 갑자기
// 굴절이 바뀌지 않도록 매끄럽게 산란광과 섞는다.
const diffuseOnly=.865;
const amber = `
  float over=uSection>0. ? uSection*(1.-smoothstep(-.5,.27,vW.y-coast(vW.x))) : 0.;
  float seen=vShow*uResin*mix(1.,smoothstep(.3,3.3,vL.z),over);
  if(seen<.003) discard;
  // 주형마다 다른 잔물결에 따라 표면 법선과 광택이 변한다.
  vec3 q=vL+vec3(1.71,3.14,.54)*float(vId);
  vec3 grain=vec3(0.), flow=vec3(0.);
  // 두 종류의 결은 투명한 단백질 모형이 불투명한 원통으로 바뀔 때만 섞는다.
  if(uSolid<1.)grain=sin(13.3*q+2.65*cos(q.zxy*3.8))*cos(7.8*q.yzx);
  if(uSolid>0.){
    vec2 plane=q.xy+q.z*vec2(.423,1.137)+.31*sin(q.yz+.66*q.zx);
    vec3 fleck=texture2D(uMottle,plane*.069).rgb-.5;
    flow=texture2D(uMottle,plane*.0086).bgr-.5;
    grain=mix(grain,.31*fleck+flow*.34,uSolid);
  }
  vec3 n=normalize(worldN+.005*grain+mix(.009,.002,uSolid)*sin(1.8*q.yzx+sin(q)));
  vec3 v=worldV;
  float top=smoothstep(.64,.999,n.z);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 ray=refract(-v,n,1./1.48);
  float path=insideRod(vL,ray,uSize);
  vec3 shift=ray*(path/(1.+.036*path))*mix(.155,.79,uSolid)*seen*seen;
  vec3 blur=vec3(.15,.21,.14)*uSolid*seen;
  vec3 under=mix(vec3(.49,.355,.233),vec3(.97,.797,.556),
                 smoothstep(.03,.85,vL.z/uSize.y)*(.76+.21*n.x));
  if(uSolid<${diffuseOnly}){
    // 투명한 표면에서는 세 굴절점이 일치한다.
    vec3 image=transmitted(shift);
    if(uSolid>0.)image=(transmitted(shift+blur)+transmitted(shift-blur)+image)*.333333;
    under=mix(image,under,smoothstep(.55,${diffuseOnly},uSolid));
  }
  float edge=pow(1.-clamp(dot(n,v),0.,1.),2.25);
  vec3 dye=exp(-path*mix(vec3(.004,.011,.024),vec3(.029,.099,.258),uSolid));
  // 불투명한 모형에서는 넓은 면광원 아래의 부드러운 명암만 남긴다.
  float visibility=(uSolid==1. && top==1.) ? .94 : mix(getShadowMask(),.94,uSolid*(.79+.21*top));
  vec3 ref=studioSpace(reflect(-v,n));
  vec3 env=studioEnv(ref,.096+.032*grain.y);
  vec3 back=top==1. ? vec3(0.) : studioEnv(studioSpace(reflect(ray,vec3(0.,0.,1.))),.235);
  vec4 incident=vStudioIrradiance;
  vec3 contact=top==1. ? vec3(1.) : stain(vL,vId,1.5);
  float foot=exp(-.64*vL.z);
  float cap=1.-smoothstep(.05,.36,uSize.x-length(vL.xy));
  vec3 amber=mix(vec3(.92,.351,.038),vec3(1.,.647,.199),top);
  float band=sin(q.z*1.2+sin(q.y*2.)+q.x)*.034;
  float cloud=.036*grain.y+.039*sin(q.z*2.3+q.x*1.7+cos(q.y))+.046*grain.z;
  amber*=1.+(cloud+band)*mix(1.,.12,uSolid);
  vec3 lit=amber*incident.rgb*(.58+.48*visibility);
  // 뒤쪽 가닥의 상이 윗면에 날카롭게 맺히지 않도록 내부에서 산란시킨다.
  vec3 transmittedLight=mix(under,vec3(.85,.72,.59),uSolid*(.39+.61*top));
  vec3 resin=mix(transmittedLight*dye,lit,mix(.058,.60+.13*top,uSolid));
  resin+=dye*back*(.045+.19*uSolid)*(1.-top);
  resin*=mix(vec3(1.),contact,1.-top);
  resin*=1.-.47*foot;
  vec3 card=normalize(vec3(-.48,.21,.82));
  float panel=exp(-49.*pow(abs(ref.x-card.x),2.))*smoothstep(.3,.79,ref.z);
  float skim=exp(-120.*pow(abs(ref.x-.84),2.))*smoothstep(-.32,.56,ref.z);
  float light=.17+.55*pow(max(.0,1.-abs(2.*vL.z/uSize.y-1.)),.6)+.38*top;
  vec3 sheen=vec3(1.,.88,.69)*(panel+.74*skim)*light*(.65+.35*visibility);
  float scatter=mix(.78,1.,smoothstep(.1,1.,incident.a));
  resin+=sheen*(.44+.31*uSolid)*(1.-top)+(.04+.14*edge+.16*cap*top)*env*scatter;
  resin+=top*vec3(.17,.136,.087)*(.53+.55*sin(vL.x*.47-.85)+.7*cap);
  // 윗면을 스치는 넓은 면광원과 가장자리 안쪽의 밝은 띠.
  resin+=vec3(.18,.15,.09)*top*exp(-.5*pow(abs(vL.x+.47*vL.y+2.13),2.));
  resin*=1.-.12*top*smoothstep(.71,.98,length(vL.xy)/uSize.x);
  resin+=vec3(.17,.081,.018)*exp(-2.1*abs(vL.z-.65))*uSolid;
  // 원통 안쪽에서 가장자리를 따라 빠져나오는 빛과 가닥이 가까운 쪽의 물듦.
  float arc=length(vL.xy)/uSize.x;
  float meniscus=exp(-52.*abs(arc-.935));
  float sideView=1.-abs(n.z);
  float turn=dot(ref,normalize(vec3(-.37,.93,.14)));
  float key=pow(clamp(turn,0.,1.),11.);
  float height=clamp(vL.z/uSize.y,0.,1.);
  float sideBand=pow(max(0.,1.-abs(vL.x/uSize.x-.67)),7.);
  if(uSolid>0.){
  vec3 liquid=resin*(1.-.13*sideView-.15*top*arc*arc);
  liquid*=1.+(.024*grain.x+.021*flow.y);
  liquid*=1.-sideView*(.14+.09*sin(q.z*.53))*sideBand;
  liquid+=vec3(.34,.19,.049)*sideBand*exp(-5.*abs(height-.18));
  liquid+=vec3(.19,.142,.096)*key*sideView*(.28+.72*height);
  liquid+=vec3(.16,.115,.054)*top*(.41+.63*meniscus+.24*grain.y);
  liquid+=vec3(.115,.098,.07)*top*cos(dot(vL.xy,vec2(.45,.31))+.014*vW.x);
  // 사슬에서 온 보랏빛과 부드러운 백색 반사를 그늘 쪽에서 갈라 보인다.
  float edgeGlow=smoothstep(.72,.97,abs(n.x))*(1.-smoothstep(.97,1.,abs(n.x)));
  liquid+=vec3(.22,.18,.235)*edgeGlow*(.44+.56*height)*(.52+.48*visibility);
  liquid+=vec3(.19,.128,.062)*sideView*exp(-1.8*abs(vL.z-.29));
  // 윗면 가장자리의 간접광은 중심보다 따뜻하고 뒤쪽은 좀 더 어둡다.
  liquid*=1.-top*(.092+.085*vL.y/uSize.x+.073*smoothstep(.55,1.,arc));
  liquid+=vec3(.178,.13,.076)*top*exp(-16.*(1.-arc))*max(0.,-n.y+.57);
  resin=mix(resin,liquid,uSolid);
  }
  resin=mix(resin,vec3(.165,.068,.022),rim*(.52+.35*top));
  outgoingLight=studioNeutral(resin);
  diffuseColor.a=seen;
`;

// 카메라에 비친 옆면과 윗면까지의 거리로 광량을 적분한다.
// 두 겹의 투명한 면이 서로를 가리지 않도록 한 번에 합친다.
const haze=`
  uniform vec4 uRims[2];
  uniform vec2 uSize;
  uniform float uJoin,uZone,uRoof,uSideHeight,uSin,uPx,uDark;
  // 카메라 쪽 단면의 바깥을 타원으로 감싼다. 윗면의 층만 가운데에서 자란다.
  vec2 field(vec4 post,vec2 pixel) {
    vec2 p=(pixel-post.xy)/uPx;
    float r=uSize.x, depth=post.z/uPx;
    float dx=abs(p.x), h=max(.0,max(-p.y,p.y-depth));
    float up=max(.12,uSin);
    float d=length(vec2(dx,h/up))-r;
    float face=mix(0.,post.w,smoothstep(.28,.85,uSin));
    float rim=smoothstep(face-.02,face+.26,d);
    float span=abs(pixel.x-.5*(uRims[0].x+uRims[1].x))/uPx;
    float lid=${layer.lid}+${layer.extra}*uJoin*(1.-smoothstep(0.,${layer.halfSpan.toFixed(1)},span));
    float width=${layer.side};
    float above=smoothstep(depth-.62,depth+.32,p.y)*uRoof;
    float yWidth=mix(width*up,lid,above);
    float rho=length(vec2(dx/(r+width),h/(r*up+yWidth)));
    float t=clamp((rho-1.)*(r+width)/width+1.,0.,1.);
    float shade=(1.-smoothstep(.74,1.,t))*(1.-.15*t+.06*sin(4.5*t));
    float side=1.-smoothstep(uSideHeight*depth/uSize.y-.34*r*up,
                           uSideHeight*depth/uSize.y+.89*r*up+.32,p.y);
    side=mix(side,1.,smoothstep(.61,.975,up));
    return vec2(shade*max(side*uZone,above),rim);
  }
  void main(){
    vec2 a=field(uRims[0],gl_FragCoord.xy);
    vec2 b=field(uRims[1],gl_FragCoord.xy);
    float overlap=min(a.x,b.x);
    float density=(mix(.57,.395,uDark)*max(a.x,b.x)+.43*overlap)*min(a.y,b.y);
    if(density<.003)discard;
    vec3 color=mix(vec3(.014,.425,.282),vec3(.035,.47,.315),uDark);
    color=mix(color,mix(vec3(.004,.263,.201),vec3(.078,.63,.43),uDark),overlap);
    gl_FragColor=vec4(color,density);
    #include <colorspace_fragment>
  }`;

export function resin({T,scene,U,sculpt,depth,dress,dark}) {
  const core=mould(T,sculpt,"resin");
  const pixels=new Uint8Array(128*128*4);
  let seed=73939;
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    pixels[i]=seed>>>24;
  }
  const grain=new T.DataTexture(pixels,128,128,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter; grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=grain.needsUpdate=true;
  const own={...U,uMottle:{value:grain},uThrough:{value:null},uOffset:{value:new T.Vector2()},uViewport:{value:new T.Vector2(1,1)},
    uJoin:{value:0},uSideHeight:{value:0},uSin:{value:0},uDark:{value:dark?1:0},
    uBounds:{value:new T.Vector4()},
    uRims:{value:[new T.Vector4(),new T.Vector4()]}};
  const rod=new T.Mesh(core,dress(new T.MeshStandardMaterial({
    transparent:true,color:"#F7BD39",roughness:.17,depthWrite:true
  }),{
    uniforms:own,vertexLight:true,id:"1+vId",head:form+"\nattribute float aId; flat varying int vId; varying vec3 vN,vL; varying float vShow;",
    place:"vec3 transformed=cylinder(position); vL=transformed-aPost.xyz; vShow=aPost.w; vN=normal; vId=int(aId);",
    frag:COAST+surface+refraction+"\nuniform float uSection; flat varying int vId;",
    surface:amber
  }));
  rod.frustumCulled=false; rod.receiveShadow=true; scene.add(rod);
  rod.customDepthMaterial=depth(own, form, "vec3 transformed=cylinder(position);");
  rod.renderOrder=2;
  const mist=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:own,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`uniform vec4 uBounds;
      void main(){gl_Position=vec4(uBounds.xy+position.xy*uBounds.zw,0.,1.);}`,
    fragmentShader:haze
  }));
  mist.userData.preload=true; mist.frustumCulled=false; mist.renderOrder=3; scene.add(mist);
  let plate;
  // 막과 사슬을 다시 그리지 않고, 원통 근처에 해당하는 직사각형만 복사한다.
  const center=new T.Vector3();
  rod.onBeforeRender=(renderer,scene,camera)=>{
    if(U.uSolid.value>=diffuseOnly)return;
    const W=renderer.domElement.width,H=renderer.domElement.height;
    const px=U.uPx.value, size=U.uSize.value;
    // 첫 원통의 굴절 거리는 짧다. 모형에서는 원통 안에서 꺾인 광선까지 포함한다.
    const pad=U.uSolid.value===0 ? 2.8 : 8.3;
    const padX=(size.x+pad)*px*1.15, padY=(size.y*.5+size.x+pad)*px*1.15;
    let x=W,y=H,right=0,top=0;
    for (const p of U.uPosts.value) if(p.w>.002) {
      center.set(p.x,p.y,p.z+size.y*.5).project(camera);
      const u=(center.x+1)*W*.5, v=(center.y+1)*H*.5;
      x=Math.min(x,u-padX); right=Math.max(right,u+padX);
      y=Math.min(y,v-padY); top=Math.max(top,v+padY);
    }
    // 크기가 한 화소 바뀔 때마다 텍스처를 다시 만들지 않는다.
    const w=Math.min(W,Math.max(plate?.image.width || 0,Math.ceil((right-x)/256)*256));
    const h=Math.min(H,Math.max(plate?.image.height || 0,Math.ceil((top-y)/256)*256));
    own.uOffset.value.set(Math.max(0,Math.min(W-w,Math.floor(x))),Math.max(0,Math.min(H-h,Math.floor(y))));
    if (plate?.image.width !== w || plate?.image.height !== h) {
      plate?.dispose();
      plate=own.uThrough.value=new T.FramebufferTexture(w,h);
      plate.minFilter=plate.magFilter=T.LinearFilter;
      own.uViewport.value.set(w,h);
    }
    renderer.copyFramebufferToTexture(plate,own.uOffset.value);
  };
  return {
    update(s, camera) {
      rod.visible = s.resin>.001;
      rod.castShadow = s.open<.5;
      mist.visible=s.zone>.002 || s.roof>.002;
      if(mist.visible){
        const e=camera.matrixWorld.elements;
        const h=s.viewportH,W=s.viewportW;
        own.uSin.value=Math.abs(e[10]);
        for(let k=0;k<2;k++){
          const p=s.post[1+k];
          center.set(p.x,p.y,p.z).project(camera);
          const x=(center.x+1)*W*.5,y=(center.y+1)*h*.5;
          center.set(p.x,p.y,p.z+s.height).project(camera);
          const distance=(camera.position.x-p.x)*e[8]+(camera.position.y-p.y)*e[9]+(camera.position.z-p.z-s.height)*e[10];
          const scale=s.radius*Math.max(0,1/(2*Math.tan(camera.fov*Math.PI/360)*distance*U.uPx.value/h)-1);
          own.uRims.value[k].set(x,y,(center.y+1)*h*.5-y,scale);
        }
        const [a,b]=own.uRims.value;
        const pad=(s.radius+layer.lid+layer.extra+.4)*U.uPx.value;
        const lo=Math.min(a.y,b.y)-pad,hi=Math.max(a.y+a.z,b.y+b.z)+pad;
        own.uBounds.value.set((a.x+b.x)/W-1,(lo+hi)/h-1,(Math.abs(b.x-a.x)+2*pad)/W,(hi-lo)/h);
      }
      own.uJoin.value = ease(.68,.999,s.close);
      own.uSideHeight.value = Math.min(s.length,s.height-.16);
      const list=s.post.filter(p => p.show>.002);
      const dist = p => (p.x-camera.position.x)**2 + (p.y-camera.position.y)**2;
      list.sort((a,b) => dist(b)-dist(a));
      for (const g of [core]) {
        g.instanceCount=list.length;
        list.forEach((p,k) => g.attributes.aPost.setXYZW(k,p.x,p.y,p.z,p.show));
        list.forEach((p,k)=>g.attributes.aId.setX(k,s.post.indexOf(p)));
        g.attributes.aId.needsUpdate=g.attributes.aPost.needsUpdate=true;
      }
    },
    dispose() { grain.dispose(); plate?.dispose(); rod.customDepthMaterial.dispose(); },
  };
}

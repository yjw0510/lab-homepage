/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/fibers.js by integration/port-topics.mjs. Edit it there. */
import { createLight } from "../light.js";

// Blender의 한 마디를 양 끝 사이에 놓는다. 둥근 말단은 길이를 바꿀 때도 같은 반지름이다.
const vertex=`
in vec4 a0,a1,dye;
uniform float texel;
out vec3 pos,normalV;
flat out int sid;
flat out vec4 paint;
void main(){
  vec3 delta=a1.xyz-a0.xyz;
  float len=length(delta);
  vec3 y=len>.000001?delta/len:vec3(0.,1.,0.);
  vec3 x=normalize(cross(y,abs(y.z)>.94?vec3(0.,1.,0.):vec3(0.,0.,1.)));
  mat3 basis=mat3(x,y,cross(x,y));
  float k=step(.5,position.y);
  float radius=max(a0.w,.51*texel);
  vec3 p=mix(a0.xyz,a1.xyz,k)+radius*basis*(position-vec3(0.,k,0.));
  pos=p;
  normalV=basis*normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  sid=int(a1.w+.5);
  paint=vec4(dye.rgb,dye.a*min(1.,a0.w/radius));
}`;
const fragment=`
in vec3 pos,normalV;
flat in int sid;
flat in vec4 paint;
out vec4 frag;
uniform float night;

void main(){
  vec3 N=normalize(normalV), V=normalize(cameraPosition-pos);
  vec4 env=studioLighting(sid,pos,N);
  vec3 albedo=pow((paint.rgb+.055)/1.055,vec3(2.4));
  float nv=max(0.,dot(N,V)),rim=pow(1.-nv,4.);
  vec3 R=reflect(-V,N);
  float wetness=.5+.5*sin(dot(pos,vec3(14.,7.,18.))+2.3*sin(dot(pos,vec3(6.,-12.,1.))));
  float a=abs(paint.a);
  vec3 light;
  if(paint.a<0.){
    vec3 D=refract(-V,N,1./1.333);
    vec3 from=studioEnv(D,.22);
    vec3 exitN=normalize(N+2.*dot(-D,N)*D);
    vec3 exitRay=refract(D,-exitN,1.333);
    vec3 back=studioEnv(exitRay,.15);
    float edge=pow(1.-nv,1.25);
    vec3 pool=mix(vec3(.44,.74,.78),vec3(.043,.24,.31),edge);
    float bend=smoothstep(-.17,.43,exitRay.y);
    vec3 secondary=studioEnv(reflect(D,exitN),.112);
    light=pool*(.094+.241*env.rgb)+.079*from+.148*back+.107*secondary;
    light*=mix(vec3(.43,.56,.61),vec3(1.25),bend);
    light=mix(light,studioEnv(R,.056),.069+.85*rim);
    a*=.709+.275*edge;
  }else{
    vec3 reflected=studioEnv(R,.186+.086*wetness);
    float fresnel=.031+.412*rim;
    vec3 pigment=albedo*(env.rgb*(.92+.08*wetness)+.076+.165*night);
    light=mix(pigment,reflected*(.14+.86*env.a),fresnel);
    light+=.036*studioEnv(R,.068)*env.a*(.55+.4*wetness);
    light+=albedo*.085*(1.-nv)*studioDiffuse(-N);
  }
  vec3 tone=studioNeutral(light*(1.05+.26*night));
  vec3 rgb=1.055*pow(max(tone,vec3(0.)),vec3(1./2.4))-.055;
  frag=vec4(max(vec3(0.),rgb)*a,a);
}`;

export function makeFibers({T,ctx,models,materials,target,renderer,camera}){
  const scene=new T.Scene();
  const capacity=Math.min(4096,renderer.capabilities?.maxTextureSize??4096);
  const light=createLight(T,{capacity,small:ctx.small,dark:ctx.dark,shadows:true});
  const uniforms={...light.uniforms,night:{value:+ctx.dark},texel:{value:1}};
  const paint=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms,vertexShader:vertex,
    fragmentShader:light.glsl+fragment});
  materials.push(light,paint);
  const batch={raw:new Float32Array(15500*12),count:0};
  function instances(model,capacity) {
    const shape=new T.InstancedBufferGeometry();
    shape.index=model.index;
    shape.setAttribute("position",model.attributes.position);
    shape.setAttribute("normal",model.attributes.normal);
    const data=new Float32Array(capacity*12);
    const inst=new T.InstancedInterleavedBuffer(data,12,1);
    inst.setUsage(T.DynamicDrawUsage);
    for (const [key,offset] of [["a0",0],["a1",4],["dye",8]])
      shape.setAttribute(key,new T.InterleavedBufferAttribute(inst,4,offset));
    const mesh=new T.Mesh(shape,paint);
    mesh.frustumCulled=false;
    mesh.userData.batch=batch;
    materials.push(shape);
    scene.add(mesh);
    return {data,n:0,commit(){
      mesh.visible=this.n>0;
      if(this.n>capacity)throw Error("사슬 마디가 너무 많습니다.");
      if(this.n>0){
        inst.clearUpdateRanges();
        inst.addUpdateRange(0,this.n*12);
        inst.needsUpdate=true;
      }
      shape.instanceCount=this.n;
      this.n=0;
    }};
  }
  const thin=instances(models.link,15500), thick=instances(models.bead,2600);
  const {raw}=batch;
  let count=0;
  function line(p,q,r,c,alpha=1) {
    if(Math.abs(alpha)<=.002||r<=.0001)return;
    let i=count++*12;
    raw[i++]=p[0];raw[i++]=p[1];raw[i++]=p[2];raw[i++]=r;
    raw[i++]=q[0];raw[i++]=q[1];raw[i++]=q[2];raw[i++]=0;
    raw[i++]=c[0];raw[i++]=c[1];raw[i++]=c[2];raw[i]=alpha;
  }
  const ball=(p,r,c,a)=>line(p,p,r,c,a);
  const groups=new Int32Array(capacity);
  function arrange(px) {
    // 주광은 고정하고 움직이는 사슬의 새 좌표로 매 프레임 근처 마디를 찾는다.
    const centers=light.centers,axes=light.axes,colors=light.colors;
    let n=0,group=0,prev=-1,run=0,first=0;
    // 표지의 가닥은 원래 마디가 길다. 이웃 탐색용으로만 두 마디씩 묶는다.
    const cover=count>5000;
    const pieces=capacity<=2048?4:cover?2:ctx.small?4:3;
    for(let i=0;i<count*12;i+=12){
      const x=raw[i],y=raw[i+1],z=raw[i+2],r=raw[i+3];
      const dx=.5*(raw[i+4]-x),dy=.5*(raw[i+5]-y),dz=.5*(raw[i+6]-z);
      const isBead=!(dx||dy||dz);
      // 마디에 붙어 있는 작은 돌기는 그 마디와 함께 빛을 받는다.
      const attached=isBead&&prev>=0&&r<.27&&
        (x-raw[prev+4])**2+(y-raw[prev+5])**2+(z-raw[prev+6])**2<r*r*1.6;
      if(!attached){
        const connected=prev>=0&&!isBead&&x===raw[prev+4]&&y===raw[prev+5]&&z===raw[prev+6];
        if(!connected)group++;
        // 짧은 마디의 곡면은 그대로 두고 이웃을 찾을 때만 연속한 구간의 양 끝을 쓴다.
        const join=connected&&run<pieces&&(cover||r<.14)&&r===raw[prev+3];
        if(!join){
          groups[n++]=group;
          run=0;
          first=i;
        }
        run++;
        const at=4*(n-1);
        for(let j=0;j<3;j++){
          const axis=(raw[i+j+4]-raw[first+j])*.5;
          axes[at+j]=axis;
          centers[at+j]=raw[first+j]+axis;
          const c=raw[i+8+j];
          colors[at+j]=c*(c*(.3053*c+.6822)+.0125);
        }
        centers[at+3]=r*Math.min(1,Math.abs(raw[i+11])*2.25);
        colors[at+3]=raw[i+11]<0?4:1;
        prev=isBead?-1:i;
      }
      raw[i+7]=n-1;
      const to=r*px>(cover?6.6:6.15)&&thick.n<2600?thick:thin;
      let j=12*to.n++;
      for(let k=0;k<12;k++)to.data[j++]=raw[i+k];
    }
    if(n>capacity)throw Error("이웃 수가 조명 표의 크기를 넘었습니다. "+n);
    light.update(n,groups);
    thin.commit();thick.commit();
  }
  function finish(px) {
    if(count*12>raw.length)throw Error("사슬을 그릴 공간이 부족합니다");
    const last=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    batch.count=count;
    if(count){
      uniforms.texel.value=ctx.W/(target.width*px);
      arrange(px);
      renderer.render(scene,camera);
    }
    count=0;
    renderer.setRenderTarget(last);
  }
  const waterTint=[.77,.91,.94];
  const water=(p,r,a=1)=>ball(p,r,waterTint,-a);
  return {line,ball,water,finish};
}

export const clamp=x=>Math.min(1,Math.max(0,x)), mix=(a,b,t)=>a+(b-a)*t;
export function ease(a,b,t){ const x=clamp((t-a)/(b-a)); return x*x*(3-2*x); }
export const between=(a,b,f)=>[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
export const move=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export function palette(ctx) {
  function rgb(str){return [1,3,5].map(i=>parseInt(str.slice(i,i+2),16)/255);}
  return {
    blue:rgb(ctx.colors.chain), link:rgb(ctx.colors.link), gold:rgb(ctx.colors.apricot),
    pool:rgb(ctx.colors.gel), ink:rgb(ctx.dark?"#75c4ff":"#0d4f92"),
    deep:rgb(ctx.dark?"#3796d4":"#165789"), mist:rgb(ctx.dark?"#377687":"#9acbd2"),
    bright:rgb(ctx.dark?"#a4dcfd":"#4299d4"), pearl:rgb(ctx.dark?"#aeebf1":"#8ad2dc"),
    shade:rgb(ctx.dark?"#c9edf1":"#185065")
  };
}

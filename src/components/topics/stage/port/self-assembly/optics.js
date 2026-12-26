/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/optics.js by integration/port-topics.mjs. Edit it there. */
import { createLight } from "../light.js";
import { SHADE, material, dynamic, upload } from "./metal.js";

const PLANE=`
varying vec2 vXY;
void main(){
  vXY=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

// 투과상의 명암은 금을 통과한 거리와 격자 방향에 따라 바뀐다.
// 격자 간격이 화소보다 작으면 줄무늬를 평균해 확대할 때 물결이 생기지 않게 한다.
const TEM=SHADE+`
varying vec2 vXY;
uniform vec4 uField;
float hash(vec2 xy) {
  vec3 p=fract(vec3(xy.xyx)*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float noise(vec2 p) {
  vec2 a=floor(p),w=fract(p);
  w=w*w*(3.-2.*w);
  return mix(mix(hash(a),hash(a+vec2(1,0)),w.x),
             mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),w.x),w.y)-.5;
}
float rows(float x,float scale){
  return cos(x*26.72)*smoothstep(7.,24.,scale);
}
void main(){
  float falloff=dot(vXY,vXY);
  if(falloff>1.) discard;
  vec2 p=vXY*uField.xy;
  vec2 coord=vec2(p.x-p.y*.57735,p.y*1.1547)/7.55;
  vec2 id=floor(coord+.5);
  float seed=hash(id)*6.28;
  vec2 d=p-7.55*vec2(id.x+.5*id.y,.8660254*id.y);
  d-=.39*vec2(sin(seed),sin(19.*seed))*min(1.,length(id));
  float r=length(d),a=seed+noise(p*.5)*.065;
  vec2 v=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  float q=max(length(v),max(abs(v.x)*1.044,abs(v.x*.5+v.y*.866)*1.08));
  float grain=hash(floor(gl_FragCoord.xy))-.5;
  float tex=noise(p*3.8)*.045+noise(p*13.)*.055+.109*grain;
  float core=1.-smoothstep(1.505,1.62,q+tex);
  float mask=sqrt(max(0.,1.-q*q*.39));
  float streak=rows(v.x,uField.w)+.62*rows(.5*v.x+.866*v.y,uField.w);
  float halo=.06*exp(-.26*r*r)+.078*(noise(p*1.45)+.28)*exp(-.21*r*r);
  float intensity=.80-.12*falloff+.053*noise(p*.45)-halo;
  intensity-=core*(.19+.4*mask+.07*sin(7.*seed)+.101*streak);
  intensity+=.076*exp(-pow(abs(q-1.66)*14.,2.))+tex;
  vec3 c=vec3(.986,1.,1.013)*clamp(intensity,.05,.98);
  gl_FragColor=finish(c*c,1.,uField.z*(1.-smoothstep(.82,1.,falloff)));
}`;

export function microscope(T,light,scene){
  const field=new T.Vector4();
  const lens=new T.Mesh(new T.PlaneGeometry(2,2),material(T,{...light.common,uField:{value:field}},PLANE,TEM));
  lens.material.depthWrite=lens.material.depthTest=false;
  lens.renderOrder=9;
  lens.frustumCulled=false;
  lens.visible=false;
  scene.add(lens);
  return {
    set(center,rx,ry,k,a){
      lens.visible=a>.002;
      if(!lens.visible)return;
      lens.scale.set(rx,ry,1);
      lens.position.copy(center); lens.position.z+=k*2;
      field.set(rx/k,ry/k,a,k);
    },
    dispose(){lens.geometry.dispose();lens.material.dispose();}
  };
}

const ROD_V=`
attribute vec4 iA,iB,iColor;
varying vec3 vN,vPos;
varying vec4 vColor;
flat varying int vRod;
void main(){
  vRod=gl_InstanceID;
  vec3 u=normalize(iB.xyz-iA.xyz);
  vec3 v=normalize(cross(u,abs(u.z)<.95?vec3(0,0,1):vec3(1,0,0)));
  vec3 w=cross(v,u);
  vPos=mix(iA.xyz,iB.xyz,position.y+.5)+iA.w*(v*position.x+w*position.z);
  vN=normal.x*v+normal.y*u+normal.z*w;
  vColor=vec4(iColor.rgb,iB.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
}`;
const ROD_F=SHADE+`
varying vec3 vN,vPos;
varying vec4 vColor;
flat varying int vRod;
void main(){
  vec3 n=normalize(vN);
  vec3 c=studioShade(vRod,vPos,n,normalize(cameraPosition-vPos),vColor.rgb,.29,STUDIO_POLYMER);
  c=max(c*.34,c-(1.-shade(vPos))*vColor.rgb*studioLayer(studioUV(n),6.));
  gl_FragColor=finish(c,1.,vColor.a);
}`;

// 모서리와 길이 표시는 깊이 검사를 받는다. 금 뒤에 놓인 모서리는 자동으로 가려진다.
export class Struts {
  constructor(T,light,ctx,capacity=96) {
    this.contacts=createLight(T,{capacity,small:ctx.small,dark:ctx.dark});
    this.from=[0,0,0];this.to=[0,0,0];
    const g=new T.InstancedBufferGeometry(),rod=new T.CylinderGeometry(1,1,1,12,1);
    g.index=rod.index;
    for(const key of ["normal","position"])g.setAttribute(key,rod.attributes[key]);
    this.attrs=["iA","iB","iColor"].map(key=>{
      const a=dynamic(T,capacity,4);g.setAttribute(key,a);return a;
    });
    this.mesh=new T.Mesh(g,material(T,{...light.common,...this.contacts.uniforms},ROD_V,ROD_F));
    this.mesh.frustumCulled=false; this.mesh.renderOrder=5;
    this.n=0;
  }
  add(p,q,r,c,a=1){
    if(a<.002||p.distanceToSquared(q)<.0001)return;
    const [start,end,tint]=this.attrs,j=this.n++;
    this.contacts.tube(j,p.toArray(this.from),q.toArray(this.to),r,c);
    start.setXYZW(j,p.x,p.y,p.z,r);
    end.setXYZW(j,q.x,q.y,q.z,a);
    tint.setXYZW(j,c.r,c.g,c.b,1);
  }
  flush(){if(this.n)this.contacts.update(this.n);upload(this.mesh,this.n,this.attrs);this.n=0;}
  dispose(){this.contacts.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}


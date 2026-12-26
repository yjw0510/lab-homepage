/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/lattice.js by integration/port-topics.mjs. Edit it there. */
import { shadowStrip, mask, drape } from "./shadow.js";
import { bends, beginBend, latticeBend } from "./flexible.js";
import { TURN, SHADE, dynamic, upload, material } from "./metal.js";
import { SHAPE, instance, spineTexture, writer } from "./geometry.js";

// One texture holds the full, sparsely grafted and shortened samples.
// Shorten by terminating the chain at a repeat, never by shrinking Au.
export function samples(T,model){
  const atlas=spineTexture(T,59*3);
  const pixels=atlas.image.data,write=writer(T);
  const paths=model.poses[59].map((p,i)=>({
    bend:bends(p[0].clone().normalize(),i*2.39996+.86),
    high:p.map(v=>v.clone()),low:(model.poses[21][i]||p).map(v=>v.clone()),
    short:p.map(v=>v.clone())
  }));
  let prev,lastFlags;
  const tmp=new T.Vector3();
  const fair=Array.from({length:19},()=>new T.Vector3());
  function spline(index,points,end){
    fair[0].copy(points[0]);
    for(let j=1;j<end;j++){
      fair[j].addVectors(points[j-1],points[j+1]).multiplyScalar(.24).addScaledVector(points[j],.52);
    }
    fair[end].copy(points[end]);
    // A second, narrow binomial filter rounds sharp reversals at the
    // resolution used for the lattice. Keep endpoints and all grafts fixed.
    for(let j=1;j<end;j++){
      points[j].addVectors(fair[j-1],fair[j+1]).multiplyScalar(.18).addScaledVector(fair[j],.64);
    }
    if(end<18){
      tmp.subVectors(points[end],points[end-1]).setLength(.075);
      for(let j=end+1;j<19;j++)points[j].copy(points[end]).add(tmp);
    }
    write(pixels,index,points,1);
  }
  function update(t,flags=7){
    if(t===prev&&flags===lastFlags)return;
    prev=t;lastFlags=flags;
    const lowNeeded=flags&2,shortNeeded=flags&4;
    const count=flags===5?46:paths.length;
    for(let i=0;i<count;i++){
      const {bend:c,high,low,short}=paths[i];
      beginBend(c,t);
      for(let j=1;j<19;j++){
        const dl=j===1?.265:.254;
        latticeBend(c,j,high[j],false,high[j-1].length());
        high[j].multiplyScalar(dl).add(high[j-1]);
        if(lowNeeded&&i<21){
          const rest=model.poses[21][i];
          tmp.subVectors(rest[j],rest[j-1]).normalize();
          low[j].subVectors(high[j],high[j-1]).multiplyScalar(j===1?0:1.36*j/18)
            .add(tmp).setLength(dl).add(low[j-1]);
        }
        if(!shortNeeded)continue;
        if(j<=8){
          latticeBend(c,j,short[j],true,short[j-1].length());
          short[j].multiplyScalar(dl).add(short[j-1]);
        }else short[j].copy(short[8]);
      }
      spline(i,high,18);
      if(lowNeeded&&i<21)spline(59+i,low,18);
      if(!shortNeeded)continue;
      spline(118+i,short,8);
      // Preserve a round terminal group at repeat 7.
      for(let j=8;j<19;j++){
        const k=12*19*(118+i)+4*j;
        pixels[k+3]=j===8?.91:0;
        if(j>8)for(let d=0;d<3;d++){
          pixels[k+76+d]=pixels[k+76+d-4];
          pixels[k+152+d]=pixels[k+152+d-4];
        }
      }
    }
    atlas.needsUpdate=true;
  }
  update(0);
  return {texture:atlas,update,dispose:()=>atlas.dispose()};
}

const vertex=TURN+SHAPE+drape+`
attribute vec4 iSeat,iLook,iSpace,iQ,iHair;
varying vec3 vN,vP,vRest;
varying float vWidth;
varying vec4 vStyle;
varying float vRole;
void main(){
  int chain=int(link.y+.5);
  if(link.y>=iLook.y){gl_Position=vec4(2.,2.,2.,1.);return;}
  int row=chain+int(iHair.x+.5)*59;
  vec3 root=texelFetch(uSpine,ivec2(0,row*3),0).xyz;
  vec3 graft=turn(iQ,root/1.51);
  float open=windowAngle(link.y,iLook.x,iHair.z);
  float gap=1.-smoothstep(open-.075,open+.075,graft.z);
  float visible=gap*smoothstep(.0,1.,iLook.y-link.y);
  if(visible<.04){gl_Position=vec4(2.,2.,2.,1.);return;}
  Site s=shape(row);
  if(iHair.x<.5 && iLook.y<46. && link.y<21.){
    Site low=shape(chain+59);
    float v=smoothstep(21.,46.,iLook.y);
    s.pos=mix(low.pos,s.pos,v);
    s.center=mix(low.center,s.center,v);
    s.n=mix(low.n,s.n,v);
  }
  vec3 local=mix(root,s.center,visible)+visible*iHair.y*(s.pos-s.center);
  vec3 normalWorld=turn(iQ,s.n);
  vec3 arm=drape(turn(iQ,local),graft,link,iLook.x,iHair.x,iSpace.xyz,visible,normalWorld);
  vP=iSeat.xyz+arm*iSeat.w;
  vN=normalWorld;
  vWidth=length(position)*8.9;
  vRest=position+vec3(link.y*1.376,link.y*3.51,link.x*.254);
  float ao=clamp(.76+.25*graft.z+.46*dot(graft,iSpace.xyz),.34,1.);
  float sideLight=smoothstep(-2.3,2.9,arm.z);
  vStyle=vec4(length(s.center),ao,iLook.z*mix(.86,1.18,sideLight),iLook.w);
  vRole=iHair.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const fragment=SHADE+`
varying vec3 vN,vP,vRest;
varying float vWidth;
varying vec4 vStyle;
varying float vRole;
void main(){
  vec3 n=normalize(vN),e=normalize(cameraPosition-vP);
  float key=shade(vP);
  float r=vStyle.x;
  vec3 tint=mix(vec3(.096,.193,.196),vec3(.073,.275,.226),vRole);
  tint=mix(tint,vec3(.058,.242,.189),uBox.z);
  tint+=vec3(.044,.020,-.006)*sin(vRest.x*.63+vRest.y*.22);
  tint*=mix(vec3(.51,.66,.65),vec3(1.21,1.10,1.04),smoothstep(1.64,3.8,r));
  vec3 c=psCoat(n,e,vRest,tint,key,vStyle.y,r,vWidth);
  gl_FragColor=finish(c,vStyle.z,vStyle.w);
}`;

export class Brush {
  constructor(T,light,metal,cap,lod){
    const base=light.model[lod],g=instance(T,base);
    for(const key of ["iSeat","iLook","iSpace","iQ"])g.setAttribute(key,metal.mesh.geometry.attributes[key]);
    this.hair=dynamic(T,cap,4);
    g.setAttribute("iHair",this.hair);
    metal.mesh.geometry.setAttribute("iHair",this.hair);
    const mat=material(T,light.common,vertex,fragment);
    if(lod==="far"){mat.defines.MINI=1;mat.defines.PS_SMALL=1;}
    this.mesh=new T.Mesh(g,mat);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=2;
    this.regular=g;
    this.distant=instance(T,light.model.far);
    for(const key of ["iSeat","iLook","iSpace","iQ","iHair"])this.distant.setAttribute(key,g.attributes[key]);
    this.pixelScale=0;this.detailLimit=17;
    this.metal=metal;
    this.solid=true;this.noBlend=T.NoBlending;this.blend=T.NormalBlending;
    this.variants=0;
    this.grafts=0;
    const shadow=shadowStrip(T);
    for(const key of ["iSeat","iLook","iSpace","iQ","iHair"])shadow.setAttribute(key,g.attributes[key]);
    this.cast=new T.Mesh(shadow,new T.ShaderMaterial({uniforms:light.common,vertexShader:TURN+mask,side:T.DoubleSide,
      fragmentShader:"void main(){gl_FragColor=vec4(1.);}"}));
    this.cast.frustumCulled=false;light.scene.add(this.cast);
  }
  add(p,q,k,id,contrast,alpha,variant,width,open,count,role=0){
    this.pixelScale=Math.max(this.pixelScale,k);
    if(alpha<1)this.solid=false;
    this.variants|=1<<variant;
    if(variant===0 && count<46)this.variants|=2;
    this.grafts=Math.max(this.grafts,Math.ceil(count));
    this.hair.setXYZW(this.metal.n,variant,width,open,role);
    this.metal.add(p,q,k,id,contrast,alpha,count);
  }
  flush(){
    this.mesh.geometry=this.pixelScale<this.detailLimit?this.distant:this.regular;
    this.pixelScale=0;
    for(const {geometry:g} of [this.mesh,this.cast])g.setDrawRange(0,g.userData.ends[this.grafts]);
    // Keep the depth order but let an opaque cell skip destination reads.
    this.mesh.material.blending=this.metal.mesh.material.blending=this.solid?this.noBlend:this.blend;
    this.solid=true;this.grafts=0;this.variants=0;
    upload(this.mesh,this.metal.n,[this.hair]);
    this.cast.visible=this.mesh.visible;this.cast.geometry.instanceCount=this.mesh.geometry.instanceCount;
    this.metal.flush();
  }
  dispose(){
    this.metal.dispose();this.regular.dispose();this.distant.dispose();this.mesh.material.dispose();this.cast.geometry.dispose();this.cast.material.dispose();
  }
}

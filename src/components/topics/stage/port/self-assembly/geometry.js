/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/geometry.js by integration/port-topics.mjs. Edit it there. */
/* The guide points and the transverse profiles use nm. See skin-v4.mjs. */
import {alignPortrait} from './contact.js';
export const KNOTS=19, STRANDS=59;
export async function models(T,buffer){
  const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  const data=new Uint8Array(await new Response(stream).arrayBuffer());
  let offset=0;
  function bytes(n){
    if(offset+n>data.length)throw Error('Truncated PS model');
    offset+=n;
    return data.subarray(offset-n,offset);
  }
  function shorts(n){
    const a=bytes(n*2);
    return new Int16Array(a.buffer,a.byteOffset,n);
  }
  if(new TextDecoder().decode(bytes(4))!=="PSA7")throw Error("PS model version");
  const raw=shorts(6*49*49*6);
  // 0 is the root in the Au surface, 1 the attachment, 2..18 the repeat units.
  const poses={};
  for(const f of [21,46,59]){
    const points=shorts(f*KNOTS*3);
    poses[f]=Array.from({length:f},(_,i)=>Array.from({length:KNOTS},(_,j)=>
      new T.Vector3().fromArray(points,3*(KNOTS*i+j)).multiplyScalar(1/4800)));
  }
  alignPortrait(T,poses);
  function surface(){
    const [rows,around,cap,count,slices,sides]=bytes(6);
    const rings=rows+1+2*cap,n=count*(around*rings+17*(slices+1)*sides);
    const block=bytes(6*n),packed=new Int8Array(block.buffer,block.byteOffset,block.length);
    const vertices=new Float32Array(n*8),indices=[],ends=[0];
    let ptr=0;
    // Each patch is closed at both poles. A side group rides on one
    // repeat frame. The backbone is sampled along the whole contour.
    function patch(i,steps,width,repeat){
      for(let j=0;j<=steps;j++){
        const s=repeat||18*Math.min(1,Math.max(0,(j-cap)/rows));
        for(let k=0;k<width;k++,ptr++){
          for(let c=0;c<6;c++)vertices[8*ptr+c]=packed[c*n+ptr]/(c<3?480:127);
          vertices[8*ptr+6]=s;vertices[8*ptr+7]=i;
          if(j===steps)continue;
          const next=k===width-1?ptr+1-width:ptr+1;
          if(j!==0)indices.push(ptr,next,ptr+width);
          if(j!==steps-1)indices.push(next,next+width,ptr+width);
        }
      }
    }
    for(let i=0;i<count;i++){
      patch(i,rings-1,around,0);
      if(sides)for(let k=2;k<=18;k++)patch(i,slices,sides,k);
      ends.push(indices.length);
    }
    return build(T,vertices,indices,ends);
  }
  const macro=surface(),pair=surface(),medium=surface(),far=surface();
  if(offset!==data.length)throw Error("Extra PS data");
  return {raw,poses,pair,medium,far,macro,dispose(){
    for(const m of [pair,medium,far,macro])m.dispose();
  }};
}

function build(T,vertices,indices,ends){
  const geom=new T.InstancedBufferGeometry();
  const buf=new T.InterleavedBuffer(vertices,8);
  for(const [key,count,start] of [['position',3,0],['normal',3,3],['link',2,6]])
    geom.setAttribute(key,new T.InterleavedBufferAttribute(buf,count,start));
  geom.setIndex(indices);
  geom.userData.ends=ends;
  geom.instanceCount=1;
  return geom;
}

export function instance(T,base,draws=1){
  const g=new T.InstancedBufferGeometry();
  for(const [key,a] of Object.entries(base.attributes))g.setAttribute(key,a);
  g.index=base.index;
  g.userData.ends=base.userData.ends;g.instanceCount=draws;
  return g;
}
export function spineTexture(T,n){
  const t=new T.DataTexture(new Float32Array(KNOTS*n*12),KNOTS,n*3,T.RGBAFormat,T.FloatType);
  t.needsUpdate=true;
  return t;
}
export function writer(T){
  const t=new T.Vector3(),x=new T.Vector3(),prev=new T.Vector3(),a=new T.Vector3(.19,.45,.87);
  return (pixels,i,path,size,focus=0,ao=1)=>{
    const row=KNOTS*4;
    for(let j=0;j<KNOTS;j++){
      const k=3*i*row+j*4;
      t.subVectors(path[Math.min(KNOTS-1,j+1)],path[Math.max(j-1,0)]).normalize();
      if(!j)x.crossVectors(t,a);
      else {
        // Minimal rotation of the cross-section from one tangent to the next.
        const w=-x.dot(t)/Math.max(.001,1+prev.dot(t));
        x.addScaledVector(prev,w).addScaledVector(t,w);
      }
      x.addScaledVector(t,-x.dot(t)).normalize();
      prev.copy(t);
      path[j].toArray(pixels,k);pixels[k+3]=size;
      t.toArray(pixels,k+row);pixels[k+row+3]=focus;
      x.toArray(pixels,k+2*row);pixels[k+2*row+3]=ao;
    }
  };
}

export const SHAPE=`
attribute vec2 link;
uniform highp sampler2D uSpine;
struct Site{vec3 pos;vec3 n;vec3 center;float size;float focus;float ao;};
Site shape(int i){
  int j=int(link.x);
  ivec2 p=ivec2(j,i*3);
  vec4 center=texelFetch(uSpine,p,0);
  vec4 along=texelFetch(uSpine,p+ivec2(0,1),0);
  vec4 axis=texelFetch(uSpine,p+ivec2(0,2),0);
#ifndef MINI
  // All vertices of a pendant share a single repeat frame. Interpolate
  // only between the rings on the backbone, never past the terminal cap.
  float w=link.x-float(j);
  if(w>0.){
    ivec2 q=p+ivec2(1,0);
    vec4 b=texelFetch(uSpine,q,0),tb=texelFetch(uSpine,q+ivec2(0,1),0);
    axis=mix(axis,texelFetch(uSpine,q+ivec2(0,2),0),w);
    vec3 segment=b.xyz-center.xyz;
    float len=length(segment);
    vec3 start=len*along.xyz-segment, end=segment-len*tb.xyz;
    center=mix(center,b,w);
    center.xyz+=w*(1.-w)*mix(start,end,w);
    along=mix(along,tb,w);
  }
#endif
  vec3 z=normalize(along.xyz),y=normalize(cross(z,axis.xyz));
  mat3 basis=mat3(cross(y,z),y,z);
  return Site(center.xyz+center.w*(basis*position),basis*normal,center.xyz,center.w,along.w,axis.w);
}`;

// Give the out-of-focus half fewer triangles. The strand order stays fixed,
// so the same draw range covers f roots at every density.
export function pairGeometry(T,model,list){
  const a=[],indices=[],ends=[0];
  for(const {dir,i} of list){
    const g=dir.z>-.14?model.pair:model.medium, arr=g.attributes.position.data.array;
    const range=g.userData.ends,ix=g.index.array;
    const stride=arr.length/STRANDS, offset=a.length/8-i*stride/8;
    for(let k=i*stride;k<(i+1)*stride;k++)a.push(arr[k]);
    for(let j=range[i];j<range[i+1];j++)indices.push(offset+ix[j]);
    ends.push(indices.length);
  }
  return build(T,new Float32Array(a),indices,ends);
}

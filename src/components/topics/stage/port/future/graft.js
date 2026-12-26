/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/graft.js by integration/port-topics.mjs. Edit it there. */
// topics/future/graft.py에서 공통 고분자의 등밀도면을 보존한 채 수치 정밀도만 줄였다.
// 삼각형은 두 입자가 공유한다. 그림자 계산에는 각 가닥의 중심선 여섯 구간을 쓴다.
export async function polymer(T,ctx){
  const bytes=await ctx.bytes('polymer-3.bin');
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data=new DataView(await new Response(stream).arrayBuffer());
  const chains=[];
  let vertices=0,faces=0;
  for(let i=0;i<data.byteLength;){
    const n=data.getUint32(i,true),m=data.getUint32(i+4,true);
    chains.push({offset:i+8,n,m});
    vertices+=n;faces+=m;
    i+=8+84+10*n+8*m;
    if(i>data.byteLength)throw Error("Incomplete polymer surface");
  }
  const positions=new Float32Array(3*vertices),normals=new Float32Array(3*vertices);
  const segment=new Float32Array(vertices),triangles=new Uint32Array(6*faces),guides=[];
  let start=0,base=0;
  for(const {offset,n,m} of chains){
    let j=offset;
    const point=()=>{const x=data.getFloat32(j,true);j+=4;return x;};
    const band=guides.length*6;
    guides.push(Array.from({length:7},()=>[point(),point(),point()]));
    for(let k=0;k<3;k++)for(let i=start;i<start+n;i++,j+=2){
      positions[3*i+k]=data.getInt16(j,true)*(.153/4096);
    }
    for(let k=0;k<3;k++)for(let i=start;i<start+n;i++,j++){
      normals[3*i+k]=data.getInt8(j)/127;
    }
    for(let i=start;i<start+n;i++,j++)segment[i]=data.getUint8(j)+band;
    for(let k=0;k<4;k++){
      let v=start;
      for(let f=0;f<m;f++,j+=2){
        v+=data.getInt16(j,true);
        const a=base+6*f;
        triangles[a+(k===3?5:k)]=v;
        if(k===0)triangles[a+3]=v;
        if(k===2)triangles[a+4]=v;
      }
    }
    start+=n;base+=6*m;
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.BufferAttribute(positions,3));
  surface.setAttribute('normal',new T.BufferAttribute(normals,3));
  surface.normalizeNormals();
  surface.setAttribute('segment',new T.BufferAttribute(segment,1));
  surface.setIndex(new T.BufferAttribute(triangles,1));
  surface.userData.guides=guides;
  return surface;
}

export function graft(T,light,group,guides,paint,along){
  const color=new T.Color(paint).toArray(),a=[0,0,0],b=[0,0,0];
  const mat=new T.Matrix4(),turn=new T.Matrix4(),v=new T.Vector3(),attitude=new T.Euler();
  return function draw(s,id,{p,slot,rotation}){
    const {x:dx,y:dy}=along,dir=slot===1?1:-1;
    mat.makeRotationFromEuler(attitude.set(...rotation,'ZXY'));
    mat.premultiply(turn.makeRotationZ(s.turn)).setPosition(...p);
    group.add(id,mat,color,'strand',slot,-1);
    function curve(point){
      v.fromArray(point).applyMatrix4(mat);
      const depth=dir*((v.x-p[0])*dx+(v.y-p[1])*dy);
      const t=Math.max(0,Math.min(1,(depth-.24)/.685)),f=dir*t*t*s.pressure;
      v.x-=(.12*dx+.032*dy)*f;v.y+=(.032*dx-.12*dy)*f;v.z+=.025*f;
      return v;
    }
    for(const chain of guides){
      curve(chain[0]).toArray(a);
      for(let i=1;i<chain.length;i++){
        curve(chain[i]).toArray(b);
        light.tube(id++,a,b,.037,color,'polymer');
        for(let k=0;k<3;k++)a[k]=b[k];
      }
    }
    return id;
  };
}

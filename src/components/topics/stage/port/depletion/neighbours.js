/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/neighbours.js by integration/port-topics.mjs. Edit it there. */
import { createGrid } from "../light.js";
import { ease } from "./story.js";

// 같은 사슬 위의 연속한 두 마디는 이웃에서 뺀다. 굵은 원통을 이 표에 섞으면
// 한 칸이 원통 지름만큼 커지므로 원통은 따로 두고 표면과의 거리를 직접 구한다.
export function neighbours(T, small, U, pools) {
  // 이웃은 모든 제어점이 아니라 조명에 쓰는 단면마다 저장한다.
  const cap=pools.reduce((sum,b)=>sum+(b.P.length/(4*b.nodes))*(1+(b.nodes-1)/b.step),0);
  const positions=new Float32Array(4*cap), groups=new Uint16Array(cap);
  const grid=createGrid(cap,small ? 2 : 4);
  const K=grid.neighbors;
  const skin=new Uint8Array(48*24*9), roots=new Uint8Array(320*144), shade=new Uint8Array(64*30);
  function map(a,w,h) {
    const tex=new T.DataTexture(a,w,h,T.RedFormat,T.UnsignedByteType);
    tex.magFilter=tex.minFilter=T.LinearFilter;
    return tex;
  }
  U.uContact={value:map(skin,48,24*9)};
  U.uContact.value.wrapS=T.RepeatWrapping;
  U.uRoots={value:map(roots,320,144)};
  U.uShade={value:map(shade,64,30)};
  function mark(a,w,h,x,y,strength,offset,repeat) {
    const i=Math.floor(x),j=Math.floor(y);
    for (let r=0;r<2;r++) for(let c=0;c<2;c++) {
      const a1=repeat ? (i+c+w)%w : i+c, a2=j+r;
      if(a1<0 || a1>=w || a2<0 || a2>=h) continue;
      const k=offset+a1+a2*w;
      const weight=(1-Math.abs(i+c-x))*(1-Math.abs(j+r-y));
      a[k]=Math.min(255,a[k]+strength*weight);
    }
  }
  function update(s) {
    let n=0, id=0;
    const pair=s.pair===1 && !s.post[0].show;
    const startPost=pair?1:0,endPost=pair?3:s.post.length;
    skin.fill(0); roots.fill(0); shade.fill(0);
    for (const pool of pools) {
      const {used,P,nodes,traits}=pool;
      for(let i=0;i<used;i++) {
        const length=traits.array[i*3], reach=length*(nodes-1);
        const first=i*nodes*4;
        mark(roots,320,144,2*P[first]-.5,2*P[first+1]-.5,450*ease(0,.17,length),0,false);
        ++id;
        const step=pool.step;
        for(let j=0;j<nodes;j+=step,n++) {
          const k=first+4*j;
          const x=P[k], y=P[k+1], z=P[k+2];
          const r=P[k+3]*ease(-1,.22,reach-j)*ease(0,.095,length);
          positions[4*n]=x; positions[4*n+1]=y; positions[4*n+2]=z; positions[4*n+3]=r;
          groups[n]=id;
          if(r<.02 || z<-.7 || z>s.height+1.8) continue;
          // 막 위의 낮은 마디를 모아 각 지질에서 보이는 사슬의 면적을 근사한다.
          if (z<10 && !(j%2)) mark(shade,64,30,.4*x-.5,y*(30/72)-.5,
            196*r*(1-ease(2,10,z)),0,false);
          const near=s.radius+4.85;
          for(let k=startPost;k<endPost;k++) {
            const p=s.post[k], dx=x-p.x;
            if (p.show<.01 || Math.abs(dx)>near) continue;
            const dy=y-p.y, d2=dx*dx+dy*dy;
            if (d2>=near*near) continue;
            const dist=Math.sqrt(d2);
            const a=.5+Math.atan2(dy,dx)/(Math.PI*2);
            const h=(z-p.z)/s.height;
            mark(skin,48,24,48*a-.5,23*h,345*ease(near,s.radius+r,dist)*Math.min(1,r*1.5),1152*k,true);
          }
        }
      }
    }
    U.uRoots.value.needsUpdate=U.uContact.value.needsUpdate=U.uShade.value.needsUpdate=true;
    if(!n) return;
    grid.update(positions,n,null,groups);
    let i=0;
    for(const pool of pools) {
      const {nodes,used,links}=pool;
      if(!used) continue;
      const out=links.image.data;
      let offset=0;
      for(let j=0;j<used*(1+(nodes-1)/pool.step);j++,i++) {
        const start=i*K;
        let first=-1, second=-1, best=Infinity, next=Infinity;
        for(let k=start;k<start+grid.used[i];k++){
          const other=grid.indices[k], b=4*other;
          const dx=positions[b]-positions[4*i],dy=positions[b+1]-positions[4*i+1],dz=positions[b+2]-positions[4*i+2];
          const d=dx*dx+dy*dy+dz*dz;
          if(d<best) {
            if(first>=0 && groups[first]!==groups[other]){second=first; next=best;}
            first=other; best=d;
          } else if(!small && d<next && groups[first]!==groups[other]){
            second=other; next=d;
          }
        }
        for(let l=0;l<(small ? 1 : 2);l++) {
          const k=l ? second : first;
          const v=k<0 ? 0 : 1-ease(1.39,1.91,Math.sqrt(l ? next : best)/
              Math.max(.0001,positions[4*i+3]+positions[4*k+3]));
          const b=4*(k<0 ? i : k);
          out[offset++]=positions[b]-positions[4*i];
          out[offset++]=positions[b+1]-positions[4*i+1];
          out[offset++]=positions[b+2]-positions[4*i+2];
          out[offset++]=positions[b+3]*v;
        }
      }
      links.needsUpdate=true;
    }
  }
  return {update,dispose(){U.uContact.value.dispose(); U.uRoots.value.dispose(); U.uShade.value.dispose();}};
}

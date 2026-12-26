/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/nearby.js by integration/port-topics.mjs. Edit it there. */
import { createLight } from "../light.js";

// 검색은 사슬을 포함하는 반경으로 한다. 금 표면에서 실제로 반사할 때는 금의 반경을 쓴다.
export function neighborhood(T,ctx){
  const capacity=64,neighbors=ctx.small?4:8;
  const field=createLight(T,{capacity,small:ctx.small,dark:ctx.dark,neighbors,reflections:true});
  const {grid,centers,axes}=field;
  const opacity=new Float32Array(2*capacity);
  const exposure=new T.DataTexture(opacity,capacity,1,T.RGFormat,T.FloatType);
  const slot=new Uint16Array(capacity), space=[];
  let count=0;
  return {
    glsl:field.glsl,uniforms:{...field.uniforms,uExposure:{value:exposure}},
    record(p,k,alpha,attribute,index){
      const i=count++;
      field.sphere(i,p.x,p.y,p.z,2.65*k,[1,.695,.17],"metal");
      opacity[i*2]=alpha;slot[i]=index;space[i]=attribute;
    },
    update(separate=0){
      // 확대해 보이는 한 알과 그 옆의 격자는 배율이 다르다.
      // 검색할 때만 첫 입자를 별도 공간에 두고, 셰이더에는 원래 좌표를 넘긴다.
      const x0=centers[0],x1=centers[4];
      if(separate)centers[0]+=1e6;
      if(separate===2)centers[4]+=1e6;
      field.update(count);
      centers[0]=x0;centers[4]=x1;
      // 각 사슬이 선 쪽의 혼잡도를 구한다. 숨는 입자는 서서히 영향이 약해진다.
      for(let i=0;i<count;i++){
        const p=4*i;
        let x=0,y=0,z=0,sum=0;
        for(let k=0;k<grid.used[i];k++){
          const j=grid.indices[i*neighbors+k],q=4*j;
          const dx=centers[p]-centers[q],dy=centers[p+1]-centers[q+1],dz=centers[p+2]-centers[q+2];
          const d=Math.max(.001,Math.sqrt(dx*dx+dy*dy+dz*dz));
          const t=Math.min(1,Math.max(0,2.55-1.24*d/(centers[p+3]+centers[q+3])));
          const w=t*t*(3-2*t)*opacity[j*2];
          sum+=w;x+=dx*w/d;y+=dy*w/d;z+=dz*w/d;
        }
        opacity[2*i+1]=1-.39*Math.min(1,sum/10);
        const norm=1/Math.max(4,sum*.85);
        space[i].setXYZW(slot[i],x*norm,y*norm,z*norm,i);
      }
      // 이웃을 찾은 뒤 광선과 만나는 표면은 금 자체로 맞춘다.
      for(let i=3;i<4*count;i+=4){
        centers[i]*=1.55/2.65;
        axes[i]*=2.65/1.55;
      }
      exposure.needsUpdate=true;count=0;
    },
    dispose(){exposure.dispose();field.dispose();}
  };
}


/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/neighbors.js by integration/port-topics.mjs. Edit it there. */
import {createLight} from "../light.js";

// 카메라가 움직여도 스튜디오와 원자의 상대 위치는 바뀌지 않는다.
export function neighbors(T, capacity, stride, ctx, surfaces) {
  const lamp=createLight(T,{
    capacity:capacity*4+256,small:ctx.small,dark:ctx.dark,
    shadows:true,refraction:true,absorptionDistance:1.368,
  });
  const jade=new T.Color(surfaces.colors.jade), glass=new T.Color(surfaces.colors.water);
  const white=new T.Color(surfaces.colors.white), color=new T.Color();
  const p=[0,0,0], end=[0,0,0];
  const parts=new Int32Array(capacity*4+256);
  function update(S,order,marks){
    let total=0;
    parts.fill(0);
    for(const id of order) {
      const q=id*stride, type=S[q+28], opacity=Math.min(1,S[q+27]), paint=S[q+23];
      S[q+32]=total;
      if(type===3 || opacity<.012)continue;
      if(type===2){
        // 결합의 수소 쪽, 목, 받개 쪽에 각기 다른 이웃 목록을 쓴다.
        const scale=.58*(.22+.78*Math.sqrt(paint))*Math.sqrt(opacity);
        for(let c=0;c<3;c++)p[c]=.61*S[q+c]+.39*S[q+4+c];
        for(let k=0;k<3;k++){
          const u=k===2 ? .86667 : (k+1)/3,v=1-u;
          for(let c=0;c<3;c++)end[c]=v*v*v*S[q+c]+3*u*v*v*S[q+4+c]+3*u*u*v*S[q+8+c]+u*u*u*S[q+12+c];
          parts[total]=id+1;
          lamp.tube(total++,p,end,(k===0 ? .181 : k===1 ? .202 : .268)*scale,jade,"gel");
          for(let c=0;c<3;c++)p[c]=end[c];
        }
      } else if(type===1) {
        color.fromArray(S,q+20).convertSRGBToLinear();
        lamp.sphere(total++,S[q],S[q+1],S[q+2],S[q+3],color,"gel");
      } else {
        const coat=paint>.52 ? "lacquer" : "water";
        const weight=Math.sqrt(opacity)*(.66+.34*paint);
        for(let h=0; h<16; h+=4){
          const a=q+h;
          if(!(S[a+3]>0))break;
          if(h===0)color.fromArray(S,q+20).convertSRGBToLinear();
          else color.copy(white);
          color.lerp(glass,1-paint);
          lamp.sphere(total++,S[a],S[a+1],S[a+2],S[a+3]*weight,color,coat);
        }
      }
    }
    lamp.update(marks.update(total),parts);
  }
  return {update,lamp};
}

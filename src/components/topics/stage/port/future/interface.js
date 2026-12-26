/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/interface.js by integration/port-topics.mjs. Edit it there. */
import { length, snapshot, state } from './pathway.js';

// 이 장면에서만 쓰는 표면. 물과 반응물의 산소는 같은 계열의 색으로 구별한다.
export const finishes = {
  face:['metal','#96afbe',.256], base:['metal','#596b7b',.284],
  carbon:['lacquer','#28343e',.24], oxygen:['lacquer','#cd3324',.193],
  proton:['lacquer','#fff9ed',.221], pale:['lacquer','#dbe6e8',.29],
  water:['lacquer','#9f716c',.255], cation:['glass','#8d74bd',.133],
  link:['polymer','#8898a2',.235], polarBond:['polymer','#c9b7a6',.235]
};

export function electrode(bath,colors){
  return (t,small,shot,cache={})=>{
    const f=snapshot(t,small,bath,cache);
    const s=shot(f.w,f.h,f.d,f.focus,f.blur);
    s.cell=f;
    const wide=1-Math.min(1,Math.max(0,(t-4.15)/2.71));
    const opening=wide*wide*(3-2*wide);
    s.pan=[0,(small?.71:.295)*opening,1];
    if(small)s.w+=(17.5-s.w)*opening;
    const parts=s.parts=cache.parts??=[];
    let n=0;
    for(const {p,m,r,role,id} of f.atoms){
      let part=parts[n];
      if(!part){
        // 초점이 맞는 세 줄에 촘촘한 표면을 쓴다. 이동 중에도 같은 메시를 유지한다.
        const near=m==='face'&&(id[0]==='M'||id.startsWith('L0/-1/')||id.startsWith('L0/1/'));
        const shape=role==='metal'?(near?'plane':'deep'):
          role==='active'?'adsorbate':m==='pale'?'hydrogen':role==='solvent'?'liquid':'ion';
        part=parts[n]={p,r,m,c:colors[m],shape,seed:n+1,charge:m==='cation'?1:0};
      }
      if(m==='oxygen' && id[0]==='X'){
        // 음전하 표지를 없앤 뒤 전극에 전달되는 전자를 표시한다.
        const lost=Math.min(1,2*f.process.capture[+id[1]]);
        part.charge=lost*lost*(3-2*lost)-1;
      }
      n++;
    }
    for(const link of f.links){
      const a=f.byId[link.a],b=f.byId[link.b];
      const ra=a.r*(a.role==='metal'?.91:1),rb=b.r;
      // 양 끝이 원자 안에서 끝나도록 반지름에 맞춰 줄인다.
      const d=Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1],b.p[2]-a.p[2]);
      const waist=Math.min(.94*link.r,.43*ra,.43*rb);
      if(waist<=.0001 || d-.74*(ra+rb)<=.0001)continue;
      const part=parts[n++]??={p:[0,0,0],b:[0,0,0]};
      const solvent=a.role==='solvent';
      part.m=solvent||link.b.endsWith('h')?'polarBond':'link';
      part.c=colors[part.m];
      part.r=waist;
      part.shape=solvent?'wetLink':'junction';
      for(let k=0;k<3;k++){
        const u=.74*(b.p[k]-a.p[k])/d;
        part.p[k]=a.p[k]+ra*u;
        part.b[k]=b.p[k]-rb*u;
      }
      part.left=Math.min(.534*ra/waist,2.43);
      part.right=Math.min(.534*rb/waist,2.43);
      part.heat=link.heat;
    }
    parts.length=n;
    return s;
  };
}

// 그래프의 두 높이는 서로 다른 척도를 쓴다. 위는 전위, 아래는 흡착 OH가 차지한 자리의 비율이다.
// 관심 영역에 있는 여섯 자리 중 COOH에 포함된 산소는 흡착 OH에서 제외한다.
function levels(t){
  const {bias,bound}=state(t);
  return [t/length,.58+.32*bias,.071+.79*bound/6];
}
const track=Array.from({length:1+12*length},(_,k)=>levels(k/12));
const potential=track.map(([u,v])=>[u,v]),coverage=track.map(([u,,y])=>[u,y]);
export function trace(ctx,t){
  const u=Math.max(0,Math.min(t,length));
  const [x,v,y]=levels(u),end=Math.ceil(12*u);
  const blueLine=potential.slice(0,end),redLine=coverage.slice(0,end);
  const {blue,r}=ctx.colors;
  blueLine.push([x,v]);redLine.push([x,y]);
  ctx.chart.draw({own:true,x:'Time',
    y:'<b style="color:'+blue+'">Potential</b> &nbsp; <b style="color:'+r+'">OH coverage</b>',
    lines:[{d:blueLine,color:blue},{d:redLine,color:r}],
    dots:[{x,y:v,color:blue},{x,y,color:r}]});
}

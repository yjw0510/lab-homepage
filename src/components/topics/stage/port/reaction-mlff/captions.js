/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/captions.js by integration/port-topics.mjs. Edit it there. */
// 분자의 이름을 그 분자에 붙여 둔다. 매 프레임 이름이 가리키는 원자들의 실제 자리를 재고,
// 둘레의 여덟 자리 가운데 다른 원자와 곡선, 글자를 가리지 않는 곳에 놓는다.
// 자리는 쉽게 바꾸지 않으며, 바꿀 때는 분자를 따라가면서 미끄러지듯 옮긴다.
const SIDES=[[0,1,0],[0,-1,.25],[1,0,.45],[-1,0,.45],[1,1,.8],[-1,1,.8],[1,-1,.9],[-1,-1,.9]];
const GAP=5;

export function captions(ctx){
  const kept=new Map(),widths=new Map(),pen=document.createElement('canvas').getContext('2d');
  function width(text,size){
    const key=text+size;
    if(!widths.has(key)){
      pen.font='625 '+size+'px '+getComputedStyle(ctx.canvas.parentElement).fontFamily;
      widths.set(key,pen.measureText(text).width);
    }
    return widths.get(key);
  }
  return (world,dt,floor)=>{
    const size=Math.min(25,Math.max(17,ctx.W*.0154)),h=size*1.08,out=[];
    // 피해야 할 것: 보이는 원자, 곡선이 지나는 점, 이미 놓인 글자
    const dots=[],boxes=world.labels.map(l=>[l.x-size*.6,l.y-h*.5,l.x+size*.6,l.y+h*.5]);
    for(const m of world.items)for(const a of m.atoms)if(a.op>.12)dots.push([a.p[0],a.p[1],a.r+2]);
    for(const l of world.lines)if(l.opacity>.12)for(const p of [l.a,l.b,l.c])dots.push([p[0],p[1],5]);
    const seen=new Set();
    for(const {text,id,atoms,op} of world.tags){
      if(op<.01||!atoms.length)continue;
      seen.add(id);
      let l=1e9,t=1e9,r=-1e9,b=-1e9;
      for(const a of atoms){
        l=Math.min(l,a.p[0]-a.r);r=Math.max(r,a.p[0]+a.r);
        t=Math.min(t,a.p[1]-a.r);b=Math.max(b,a.p[1]+a.r);
      }
      const w=width(text,size),cx=(l+r)/2,cy=(t+b)/2,was=kept.get(id);
      let best=null;
      SIDES.forEach(([sx,sy,taste],side)=>{
        const x=cx+sx*((r-l)/2+GAP+w/2)*(sy?.8:1),y=cy+sy*((b-t)/2+GAP+h/2)*(sx?.8:1);
        const box=[x-w/2,y-h/2,x+w/2,y+h/2];
        let cost=taste-(was?.side===side?1.2:0);
        cost+=.3*(Math.max(0,6-box[0])+Math.max(0,box[2]-ctx.W+6)+Math.max(0,4-box[1])+Math.max(0,box[3]-floor));
        for(const [px,py,pr] of dots){
          const gap=Math.hypot(Math.max(box[0]-px,0,px-box[2]),Math.max(box[1]-py,0,py-box[3]));
          if(gap<pr)cost+=.3*(pr-gap);
        }
        for(const q of boxes){
          const ox=Math.min(box[2],q[2])-Math.max(box[0],q[0]),oy=Math.min(box[3],q[3])-Math.max(box[1],q[1]);
          if(ox>0&&oy>0)cost+=.4*Math.min(ox,oy)+1;
        }
        if(!best||cost<best.cost)best={side,cost,dx:x-cx,dy:y-cy};
      });
      // 처음 나타날 때는 제자리에서 나타난다.
      const f=was&&!ctx.still?1-Math.exp(-6*dt):1;
      const place={side:best.side,dx:was?was.dx+(best.dx-was.dx)*f:best.dx,dy:was?was.dy+(best.dy-was.dy)*f:best.dy};
      kept.set(id,place);
      const x=Math.min(ctx.W-6-w/2,Math.max(6+w/2,cx+place.dx)),y=Math.min(floor-h/2,Math.max(4+h/2,cy+place.dy));
      boxes.push([x-w/2,y-h/2,x+w/2,y+h/2]);
      out.push({text,x,y,op,style:''});
    }
    for(const id of kept.keys())if(!seen.has(id))kept.delete(id);
    return out;
  };
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/molecules.js by integration/port-topics.mjs. Edit it there. */
import {glass,radius} from './lens.js';
import {clamp,mix,ease,centroid,rotation,rotate,POSE} from './motion.js';

const sizes={C:.501,O:.458,N:.471,H:.265,M:.67};
const mainRing=[1,2,3,4,13,14];
const mats=Object.fromEntries(Object.entries(POSE).map(([k,v])=>[k,rotation(...v)]));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export function getMolecule(m,id,x,y,k,op,t,opt={}) {
  const {u=0,q=m.at?m.at(u):m.q,z=0,pose=null,seed=0,heat=0,hue=0,rim=0}=opt;
  const M=pose||mats[m.name]||rotation(.18,-.18,0);
  const center=rotate(M,centroid(q));
  const dim=m.name==='dimer', mono=m.name==='monomer', ring=dim||mono||m.name==='ring';
  const atoms=[];
  const ba=m.name.endsWith('Ba');
  for(let i=0;i<m.el.length;i++){
    const e=m.el[i], [rx,ry,rz]=sub(rotate(M,q,i),center);
    const index=dim&&i>=40?(i<60?i-39:i-36):i;
    const side=ring&&!(mono?i>=8&&i<=13:mainRing.includes(index));
    const r=ring?radius(i,e,side,mono):(i===7&&/^H(K|Ba)$/.test(m.name)?.292:sizes[e]);
    const amp=(opt.jig??.009)*(e==='H'?1:.62), f=seed+i*2.171;
    const p=[x+k*(rx+amp*Math.sin(t*5.1+f)),y-k*(ry+amp*Math.sin(t*4.3+1.2*f)),z+k*(rz+amp*Math.sin(t*5.8+f+.5))];
    const finish=m.materials[e==='M'?((opt.barium??ba)?'Ba':'K'):e];
    const a={i,e,p,r:r*k,side,op,c:glass(e,i,side)??finish.rgb,finish,coat:finish.metal,rim:e==='H'?0:rim};
    if(opt.change)opt.change(a);
    atoms.push(a);
  }
  return {m,id,atoms,k,u,q,op,heat,hue,t,ring,ba:opt.barium??ba};
}

// 한 전자 이동에 참여하는 결합의 차수는 같은 비율로 주고받는다.
// 카복실기의 수소가 물로 옮겨 가는 단계가 먼저 끝나고, 그 뒤에 탈탄산이 일어난다.
export function extent(name,u,a,b){
  if(name==='acetB')return b===7?ease(u,.369,.613):ease(u,.644,.83);
  if(name==='ureaA'||name==='ureaC')return ease(u,.37,.635);
  return ease(u,.265,.735);
}
export function orderAt(name,u,[a,b,start=1,end=start]){
  return mix(start,end,extent(name,u,a,b));
}
export function drawMolecules(world,renderer,H) {
  for(const mol of world.items) {
    const {atoms,k,u,m,heat,hue,t,ring}=mol;
    const view=atoms.map(a=>({...a,p:[a.p[0],H-a.p[1],a.p[2]]}));
    for(const a of view)if(a.op>.004)renderer.atom(a);
    if(mol.blur)continue;
    for(const [i,j,r=1,s=r] of m.bonds){
      const a=view[i],b=view[j];
      if(Math.min(a.op,b.op)<.005)continue;
      const h=a.e==='H'||b.e==='H', slim=ring&&(a.side||b.side);
      const base=k*(a.rodScale??1)*(slim?(h?.058:.086):ring?.19:h?.103:.149);
      const flow=.50+.25*Math.sin(t*4.1+i*.23);
      if(!r||!s){
        const amount=orderAt(m.name,u,[i,j,r,s]);
        if(amount<.0001)continue;
        const moving=4*amount*(1-amount);
        const onset=m.name==='acetB'&&i===0&&j===1?ease(u,.556,.685):1;
        const power=onset*heat*(.86+.14*moving)*(.95+.05*Math.sin(t*4.1+(r?0:Math.PI)));
        const radius=base*Math.sqrt(amount);
        renderer.bond(a,b,radius,0,power,hue,r?flow:1-flow,ease(amount,.015,.32));
      }else{
        const order=orderAt(m.name,u,[i,j,r,s]);
        const twin=clamp(order-1), sep=base*1.05;
        const power=r===s?0:.49*4*twin*(1-twin)*heat*(m.name==='acetB'?ease(u,.562,.695):1);
        if(order===3){
          for(const off of [-1,0,1])renderer.bond(a,b,base*.41,off*base*1.11,0,0,.5,1);
        }else{
          renderer.bond(a,b,base*(1-.46*twin),-sep*twin,power,hue,flow,1);
          if(twin>.0001)renderer.bond(a,b,base*.54*Math.sqrt(twin),sep*twin,power,hue,1-flow,ease(twin,0,.24));
        }
      }
    }
  }
}

// 페이지와 노드 검사기에서 완전히 같은 버퍼를 채운다.
export function drawWorld(w,paint,land,H) {
  paint.begin(w);
  drawMolecules(w,paint,H);
  const toWorld=p=>[p[0],H-p[1],-335];
  for(const d of w.lines)paint.wire(toWorld(d.a),toWorld(d.b),toWorld(d.c),
    [d.width,d.grow,d.head],[...d.color,d.opacity]);
  for(const b of w.beads)paint.atom({...b,p:[b.p[0],H-b.p[1],-295]});
  land.draw(w.terrain);
  paint.commit();
}

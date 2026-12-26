/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/contact.js by integration/port-topics.mjs. Edit it there. */
import {bends, beginBend, bend as curl, portraitBend} from "./flexible.js";
/* The two measured groups in 005 have different nearest-neighbour distances.
   Only the motion between those samples is interpolated. */
export const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const {sin,cos,sqrt}=Math;
export const dense=f=>smooth((f-33.2)/(46.2-33.2));
export const spacing=f=>mix(6.32+.31*(f-21.4)/11.8,7.60+.60*(f-46.2)/12.4,dense(f));
export const occupancy=(f,i)=>i<21?1:smooth((f-i)/Math.min(3.6,59-i));

function orientation(T,poses,side){
  const x=new T.Vector3(1,0,0);
  const basis=new T.Quaternion().setFromUnitVectors(poses[59][0][0].clone().normalize(),x);
  return basis.premultiply(new T.Quaternion().setFromAxisAngle(x,side?1.17:-.12));
}

// The close-up is a different particle. Match its roots to the nearest
// visible grafts, without changing either specimen or the strand in focus.
export function alignPortrait(T,poses){
  const q=orientation(T,poses,0);
  const old=poses[46],order=old.map((_,i)=>i);
  const distance=old.map((_,i)=>{
    const root=poses[59][i][0].clone().applyQuaternion(q);
    return old.map(p=>root.distanceToSquared(p[0])**1.5);
  });
  let changed;
  do{
    changed=false;
    for(let i=1;i<order.length;i++)for(let j=i+1;j<order.length;j++){
      const a=order[i],b=order[j];
      if(distance[i][a]+distance[j][b]>distance[i][b]+distance[j][a]+1e-7){
        order[i]=b;order[j]=a;changed=true;
      }
    }
  }while(changed);
  poses[46]=order.map(i=>old[i]);
}

// Low and high have the same first 21 grafts. The 46-chain macro is a
// different specimen. Orient the two facing grafts before measuring pressure.
export function prepare(T,poses,side){
  const basis=orientation(T,poses,side);
  const oriented=list=>list.map(p=>p.clone().applyQuaternion(basis));
  const tangents=p=>p.slice(1).map((v,j)=>v.clone().sub(p[j]).normalize());
  const list=poses[59].map((path,i)=>{
    const high=oriented(path),low=i<21?oriented(poses[21][i]):high;
    const close=side?high:poses[46][i]||high,dir=high[0].clone().normalize();
    return {i,dir,flex:bends(dir,i*2.39996+side*1.341+.86),high:tangents(high),low:tangents(low),macro:tangents(close),
      root:high[0],start:close[0],phase:i*2.39996+side*1.341+.86,near:[],
      steps:high.map(p=>p.clone())};
  });
  for(const c of list){
    const first=c.low[1];
    for(const other of list){
      if(c===other||other.i<21)continue;
      const dot=c.dir.dot(other.dir);
      if(dot<.46)continue;
      const d=other.dir.clone().addScaledVector(c.dir,-dot).normalize();
      const w=Math.exp(8.3*(dot-1))*(1+1.8*Math.max(0,d.dot(first)));
      c.near.push({j:other.i,d,w});
    }
  }
  return {list,basis};
}

function pressure(c,f){
  // Empty and completely filled neighbourhoods have no net lateral load.
  if(f===21||f===59){c.dx=c.dy=c.dz=0;return f===21?0:1;}
  let load=0,all=0,dx=0,dy=0,dz=0;
  for(const {j,d,w} of c.near){
    const weight=w*occupancy(f,j);
    all+=w;load+=weight;
    dx-=weight*d.x;dy-=weight*d.y;dz-=weight*d.z;
  }
  const local=load/Math.max(.01,all);
  const k=.66*(1-local)/Math.max(.5,all);
  c.dx=k*dx;c.dy=k*dy;c.dz=k*dz;
  return smooth(.74*local+.26*smooth((f-21)/35));
}

// Interpolate the directions, then accumulate fixed-length links. During
// contact, slide the tips along the facing brush before they reach its CPB.
export function trace(c,f,t,half,pair,close,pull,limit){
  const {i,dir,phase,steps}=c;
  const q=pressure(c,f),grow=occupancy(f,i),pack=dense(f);
  const radial=i<21?q:1, scale=.015+.985*grow;
  const freedom=smooth((radial-.36)/.64);
  const reach=pair*smooth((dir.x-.1)/.46)*(1-close);
  const squeeze=reach*smooth((5.65-half)/1.78);
  // Pressure damps the free fold on the facing hemisphere. The incoming
  // segment still flexes, then slides along the other brush at the interface.
  const loaded=pair*smooth((dir.x-.04)/.28)*smooth((6.42-half)/1.9);
  const free=squeeze*(1-pack),r=.42*sqrt(f);
  const a=.93*t+phase, bob=sin(a), bend=cos(.78*a+phase);
  beginBend(c.flex,t);
  const approach=free>0?1.04+.19*sin(phase*2+.5*bob):0;
  const depth=mix(Math.min(half-r-.12,1.11+.21*cos(phase*2.62)), .145+.049*bob,pack);
  const bound=half+depth;
  // At the edges of the contact the free ends can curl across their
  // neighbours. Keep full pressure where the two brushes face head on.
  const margin=loaded*(1-smooth((dir.x-.47)/.40))*smooth((f-45.7)/13.3)*(1-close);
  const crowding=smooth((f-45.7)/13.3)*(1-loaded+.26*margin)*(1-close);
  const root=steps[0].copy(c.root).lerp(c.start,close).normalize().multiplyScalar(1.51);
  root.x=mix(root.x,-1.51,pull);root.y*=1-pull;root.z*=1-pull;
  for(let j=1;j<=18;j++){
    const prev=steps[j-1],d=steps[j],b=c.low[j-1],h=c.high[j-1],m=c.macro[j-1];
    const outside=smooth((j-3.5-3.4*radial)/5.6);
    const wave=(.024+.19*outside)*(1-.55*radial);
    if(freedom>0||close>0)curl(c.flex,j,d,false,smooth((prev.length()-r+.02)/.91),crowding);
    const contour=smooth((j-1)/5);
    const fold=(.33+.66*contour)*(1-.83*loaded+.26*margin*smooth((j-5)/4))*freedom;
    let x=mix(b.x,mix(h.x,d.x,fold),radial);
    let y=mix(b.y,mix(h.y,d.y,fold),radial);
    let z=mix(b.z,mix(h.z,d.z,fold),radial);
    if(close){
      if(!i)portraitBend(t,j,d);
      const blend=i?.43*contour:contour;
      x=mix(x,mix(m.x,d.x,blend),close);
      y=mix(y,mix(m.y,d.y,blend),close);
      z=mix(z,mix(m.z,d.z,blend),close);
    }
    if(j>1){
      const tilt=(1-close)*(1-outside);
      x+=c.dx*tilt+wave*sin(.77*j+1.81*a);
      y+=c.dy*tilt+wave*cos(.97*j-2.16*a);
      z+=c.dz*tilt+wave*sin(1.21*j+2.81*a);
      // The first few repeats remain reclining. Longer free ends turn
      // towards the contact at different heights and azimuths.
      // On the reclining chains the local tangent turns as well as
      // stretching towards the gap. Keep the first grafts stationary.
      if(radial<1 && j>4){
        const relax=(1-radial)*(1-close)*smooth((j-4)/6);
        const a1=.462*j+c.flex.angle+phase, a2=.789*j-1.63*c.flex.angle;
        const u=relax*(.49*sin(a1)+.19*cos(a2));
        const v=relax*(.43*cos(.89*a1)+.24*sin(a2+phase));
        const {a:sideways,b:up}=c.flex;
        x+=sideways.x*u+up.x*v;
        y+=sideways.y*u+up.y*v;
        z+=sideways.z*u+up.z*v;
      }
      if(free>0&&j>4){
        const toward=free*smooth((j-4)/5);
        x+=toward*approach;
        y+=toward*(.49*sin(.78*j+phase+bend*.61)-.31*prev.y);
        z+=toward*(.45*cos(.66*j+2*phase+bob*.45)-.28*prev.z);
      }
      // Pick a consistent sideways sense *before* the normal component
      // turns back. A head-on tangent otherwise has no defined azimuth.
      const turn=smooth((prev.x-bound+1.72)/1.03)*pair;
      if(turn>0){
        const phi=phase*2.61+.59*bend+.34*j;
        const ny=cos(phi),nz=sin(phi);
        const along=y*ny+z*nz;
        const side=turn*Math.max(0,.64-along);
        y+=side*ny;z+=side*nz;
      }
      const radius2=prev.lengthSq();
      if(radius2<3.52){
        const dot=x*prev.x+y*prev.y+z*prev.z;
        const avoid=Math.min(0,dot)*smooth((3.52-radius2)/.38)/radius2;
        x-=avoid*prev.x;y-=avoid*prev.y;z-=avoid*prev.z;
      }
    }
    x=mix(x,-1,pull); y*=1-pull; z*=1-pull;
    const dl=mix((j===1?.265:.254)*scale,(limit-1.51)/18,pull);
    d.set(x,y,z).normalize();
    const into=smooth((prev.x-bound+.69)/.65)*pair;
    if(into>0){
      // A thin brush can advance farther before the end turns to run
      // parallel to the interface. Keep the centreline on its own side.
      const sparse=mix(d.x,Math.min(d.x,-.50+.18*sin(phase+j*.56)),into);
      const gap=half-prev.x-.071-.018*sin(phase+j*.56+.4*bob);
      const slide=Math.min(d.x,.76*gap/dl)-smooth((j-13)/5)*.23*into;
      const next=mix(sparse,slide,pack*pair*smooth(into/.17));
      const norm=Math.max(1e-6,Math.hypot(d.y,d.z));
      const k=sqrt(Math.max(0,1-next*next))/norm;
      d.set(next,d.y*k,d.z*k).normalize();
    }
    d.multiplyScalar(dl).add(prev);
  }
  return grow;
}

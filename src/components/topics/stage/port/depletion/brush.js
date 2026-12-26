/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/brush.js by integration/port-topics.mjs. Edit it there. */
import { neighbours } from "./neighbours.js";
import { tubes } from "./tubes.js";
import { folds, section } from "./folds.js";
import { ease, mix } from "./story.js";
import { swell } from "./membrane.js";

const { sin, cos, sqrt, abs, max, min } = Math;
const fraction = x => x - Math.floor(x);
const wave = (s, x, y) => s.wave * swell(x, y, s.membraneTime);

// 지점마다 바뀌는 위상과 시간에 따라 바뀌는 위상을 분리한다.
const arc=new Float64Array(65*10);
for(let k=0;k<65;k++){
  const u=k/64, f=min(1,u*3);
  const terms=[[k*.275,(.55+.68*u)*f],[k*.213,1.14*ease(.21,.63,u)],
    [10.9*u,ease(.17,.51,u)],[k*.237,.86*f],[k*.334,.46*f]];
  terms.forEach(([a,r],j)=>{arc[10*k+2*j]=r*cos(a);arc[10*k+2*j+1]=r*sin(a);});
}

// 표지에서 쓴 가닥은 같은 자리에 심는다. 위로 갈수록 큰 폭으로 함께 기운다.
function cover(pool, source, bounds, s, U) {
  pool.begin();
  const a = pool.P, t = s.membraneTime;
  for (let j = 0; j < source.length && s.cover > 0; j += 65*4) {
    const b=bounds[j/260], border=U.uBorder.value;
    if (b.xmax<border.x-border.z-6 || b.xmin>border.x+border.z+6 || b.ymin>U.uFog.value.y+4) continue;
    const phase = j*.0077, x = source[j], y = source[j+1];
    if (!b.visible) continue;
    const last=s.at===4;
    const length = last ? 1 : ease(0, .73, s.cover - .25*fraction(phase));
    if (length < .002 || x < 2 || x > 158) continue;
    // 마지막 단면은 넓게 펼쳐진 무리를 감싼 채 함께 좁혀 온다.
    // 앞줄은 양옆으로, 뒷줄은 막 안쪽으로 움직인다. 리본 위로 넘어간 끝은 덜 움직인다.
    const side=x<68 ? -1 : 1;
    const spread=last ? 1-ease(side<0?14.75:15.82,side<0?18.67:19.87,s.t) : 0;
    const rear=last ? 1-ease(16.08,20.47,s.t) : 0;
    const behind=y>24.8 || (x>50 && x<85.5);
    const across=behind ? 0 : 20.4*side*spread;
    const retreat=last?1-s.cover:0;
    const back=(behind ? (24+11*ease(72,83,x))*rear : last ? s.cut : 0)+retreat*76;
    if(abs(x+across-68)>border.z+19) continue;
    if(b.ymin+.59*back>U.uFog.value.y+s.cut+4) continue;
    const z = wave(s,x+across,y+back), push = s.load * (1 - ease(0, 13, Math.abs(x-68)-21));
    const lean = .8 * Math.sin(t*.9 + phase);
    const lift = .65 * Math.cos(t*.71 + phase);
    const dx = Math.sign(68-x)*push*(1.65 + 1.2*sin(t*1.62+.31*cos(phase)));
    // 뒤쪽 가닥 중 앞으로 넘어오는 굽이의 폭도 함께 바뀐다.
    const tilt=(1.5+.95*sin(t*.46+phase))*ease(23,31,y);
    const wobble=t*.95+phase, sway=phase*.65+.73*t, bow=phase*.38-.67*t;
    const roll=.82*t+phase, curl=phase-.72*t;
    const x1=sin(wobble),x2=cos(wobble),x3=cos(sway),x4=sin(sway),x5=sin(bow),x6=cos(bow);
    const y1=cos(roll),y2=sin(roll),z1=sin(curl),z2=cos(curl);
    let p = pool.add(length, .66*sin(phase), push*.18-.19, y<12 && abs(x-68)<43 ? 2 : y<25 ? 1:0);
    for (let k = 0; k < 65; k++) {
      const i=j+4*k, u=k/64, f=min(1,u*3), h=k*10, r=k*2;
      const room=b.effects[r];
      const ex=source[i]+lean*u+dx*f+across*room+
        x1*arc[h]+x2*arc[h+1]+x3*arc[h+2]-x4*arc[h+3]+tilt*(x5*arc[h+4]+x6*arc[h+5]);
      a[p++]=ex+side*b.effects[r+1]*max(0,20.6-side*(ex-68))*(1-spread);
      a[p++] = source[i+1]+lift*u+y1*arc[h+6]-y2*arc[h+7]+back*room;
      a[p++] = source[i+2]+z*(1-.68*u)-.24*(1-f)+z1*arc[h+8]+z2*arc[h+9];
      a[p++] = .52*source[i+3];
    }
  }
  relax(pool,1,.392);
  pool.finish();
}

// 긴 굽이의 양 끝은 두고 중간의 촘촘한 꺾임을 이웃 마디에 나눈다.
function relax(pool,step,amount) {
  const {P,used,nodes}=pool;
  for(let k=0;k<used;k++){
    const first=k*nodes*4,last=first+4*(nodes-1);
    const span=4*step;
    for(let j=last-span;j>=first+span;j-=4){
      const l=j-span,r=j+span;
      P[j]+=amount*(P[l]+P[r]-2*P[j]);
      P[j+1]+=amount*(P[l+1]+P[r+1]-2*P[j+1]);
      P[j+2]+=amount*(P[l+2]+P[r+2]-2*P[j+2]);
    }
  }
}

// 단단한 벽의 바깥으로 굽힌다. 윗면을 넘는 높이부터는 안으로도 휠 수 있다.
function clearWalls(pool, s) {
  const { P, used, nodes } = pool;
  const end = used * nodes * 4;
  const solid=[],r=s.radius+.36+2.45*s.pair,alpha=ease(.1,.27,s.resin);
  let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
  for(const q of s.post){
    if(q.show<.02)continue;
    solid.push({x:q.x,y:q.y,gain:ease(.02,.65,q.show)});
    left=min(left,q.x);right=max(right,q.x);
    low=min(low,q.y);high=max(high,q.y);
  }
  // 원통 무리의 경계에서 단면 반지름보다 멀면 개별 원통에 닿지 않는다.
  for (let k = 0; k < end; k += 4) {
    const tip = P[k+2] - s.height;
    if (tip > 3.64) continue;
    const reach=r+P[k+3]*1.39;
    if(P[k]<left-reach || P[k]>right+reach || P[k+1]<low-reach || P[k+1]>high+reach)continue;
    // 윗모서리를 돌아 나갈 때 옆면의 구속을 연속으로 푼다.
    const hold=(1-ease(P[k+3],3.64,tip))*alpha;
    for (let i=0;i<solid.length;i++) {
      const q=solid[i], dx=P[k]-q.x;
      if(abs(dx)>=reach)continue;
      const dy=P[k+1]-q.y, d2=dx*dx+dy*dy;
      if (d2 >= reach*reach) continue;
      const m = hold*(reach/sqrt(d2+.00001)-1)*q.gain;
      P[k] += dx*m; P[k+1] += dy*m;
    }
  }
}

function roots(small) {
  const list = [];
  for (let j = small ? 0 : -7; j < 17; j++) for (let i = 0; i < 33; i++) {
    const k = (j<0?j+24:j)*33+i, a = k*2.39996, b = k*1.281, c = k*3.962;
    list.push({
      x: 68 + (i-16 + (j%2)*.5)*3.91 + .87*sin(b),
      y: 7 + 3.76*j + .9*cos(c), phase: a, noise: cos(b),
      plant: fraction(.013 + .75487766*i + .5698403*j), size: .353+.029*cos(c),
    });
  }
  return list;
}

// 마디 몇 개에 걸쳐 방향이 이어지는 굽이를 미리 만든다. 느리게 바뀌는 큰 굽이와
// 그 사이의 작은 되접힘을 따로 두면, 접합점이 멎어 있어도 자유단이 풀리고 감긴다.
function shortCoils(roots,knots) {
  for(const q of roots) {
    const a=q.phase, w=knots[(a*7|0)%knots.length];
    const p=q.coil=new Float32Array(25*3);
    for(let j=1;j<25;j++){
      const u=j/24, v=ease(0,.27,u);
      const b=u*(8.23+3.47*q.noise)+a+.66*sin(8.8*u+a), c=u*(13.4+4.52*cos(a))-.63*a;
      const swell=1+.32*sin(4*u+1.43*a);
      for(let d=0;d<3;d++) {
        let z=0;
        for(let k=-3;k<=3;k++)z+=w[3*max(0,j*2+k)+d]*(4-abs(k))/16;
        p[3*j+d]=z*.74;
      }
      p[3*j]+=v*(1.87*swell*cos(b)+.69*sin(c));
      p[3*j+1]+=v*(1.91*sin(b)+.67*swell*cos(c+.31));
      p[3*j+2]+=v*(1.29*cos(b*1.34)+.66*sin(c+1.46*a))-1.36*u*u;
    }
    // 임의의 짧은 꺾임이 인접한 굽이와 매끄럽게 이어지게 한다.
    for(let k=3;k<p.length-3;k++)p[k]+=.3*(p[k-3]+p[k+3]-2*p[k]);
  }
  return roots;
}

// 같은 굽이에 놓인 마디들은 시간 위상이 같다. 사인 덧셈 정리로
// 한 가닥의 위치를 통째로 구해 매 마디마다 삼각함수를 다시 부르지 않는다.
const fieldWave=Array.from({length:25},(_,j)=>{
  const u=j/24, v=ease(0,.23,u);
  return {u,v,bx:cos(7*u),by:sin(7*u),cx:cos(18*u),cy:sin(18*u),
          fx:cos(8.47*u),fy:sin(8.47*u)};
});
function field(pool,list,s,coastAt,U) {
  const { P, nodes } = pool, t = s.clock;
  for (const q of list) {
    if (q.y<5 && q.y<coastAt(q.x)-2)continue;
    if (abs(q.x-U.uBorder.value.x)>U.uBorder.value.z+4 || q.y>U.uFog.value.y+s.cut+1.8) continue;
    const phase = q.phase, jitter = q.noise;
    const plant = ease(q.plant*.86, q.plant*.86+.14, s.density);
    // 확대할 두 원통에서 먼 줄부터 차례로 단면 밖으로 보낸다.
    const outer=ease(12,53,abs(q.x-68)+.43*abs(q.y-26));
    let w=plant*(1-ease(.045+.21*(1-outer),.65+.17*(1-outer)-.21*q.plant,1-s.field));
    if(w<.018)continue;
    let x=q.x+.48*sin(.91*t+phase),y=q.y+.44*cos(.68*t+phase);
    let press = 0;
    for (let j = 0; j < 8; j++) {
      const post = s.post[j];
      if (post.show < .01) continue;
      const dx=x-post.x, dy=y-post.y, d2=dx*dx+dy*dy;
      if (d2 > 225) continue;
      const d = sqrt(d2), r = s.radius + 2.55, u = ease(.01,1,post.show);
      const out = max(0,r+1.6-d);
      // 막 위에서 옆으로 미끄러지는 뿌리. 벽 뒤에 갇히는 가닥은 단면에서 걷는다.
      const held=s.at===2 && j!==1 && j!==2 ? ease(.01,.28,post.show):u;
      w *= mix(1,ease(r-2.8,r-.15,d),held);
      const m = u * out*out / ((out+2.6)*max(.01,d));
      x += m*dx; y += m*dy;
      press = max(press, u * (1-ease(r,r+4,d)));
    }
    w*=ease(.14,1.42,y-coastAt(x));
    if (w < .047) continue;
    const z = wave(s,x,y);
    const h=s.length*(.84+.16*jitter+.12*cos(phase));
    const tilt=2.7*sin(phase+t*.62), turn=2.21*cos(phase*2+t*.54);
    const size=q.size, sample=q.coil;
    const a=.53*sin(phase*.17+.76*t), ca=cos(a),sa=sin(a);
    const bend=phase+t*.81, curl=phase*.72-t*1.24;
    const B=cos(bend), A=sin(bend), C=cos(curl), D=sin(curl), E=cos(1.21*bend), F=sin(1.21*bend);
    let p=pool.add(w,jitter*.73,.15*press-.22,q.y<27 && w>.35?1:0);
    for (let j=0; j<nodes; j++) {
      const {u,v,bx,by,cx,cy,fx,fy}=fieldWave[j], k=j*3;
      const h1=C*cx-D*cy, h2=C*cy+D*cx;
      const dx=sample[k]+v*(.86*(A*bx+B*by)+.34*h1);
      const dy=sample[k+1]+v*(.95*(B*bx-A*by)+.44*h2);
      const lift=h*u+sample[k+2]+v*(.73*(F*fx+E*fy)+.29*h1);
      P[p++]=x+dx*ca-dy*sa+tilt*u;
      P[p++]=y+dy*ca+dx*sa+turn*u;
      P[p++]=z+(j ? .5*(lift+.42+sqrt((lift-.42)**2+.35)) : -.31);
      P[p++]=size;
    }
  }
}

// 무릎이 펴질 때 리본의 관절마다 함께 이동하는 구면을 따라 가닥을 옆으로 민다.
// 단백질과 같은 높이에 있는 마디만 검사한다.
function shoulders(pool,s) {
  const {P,nodes,used}=pool;
  const end=4*nodes*used;
  for(let i=0;i<end;i+=4) {
    const z=P[i+2];
    if(z>24)continue;
    for(const post of s.post) {
      if(!post.shell || abs(P[i]-post.x)>13 || abs(P[i+1]-post.y)>13)continue;
      const strength=ease(.08,.52,s.open*post.show);
      for(const a of post.shell) {
        const r=a[3]+1.37*P[i+3]+.73, dz=z-a[2];
        if(abs(dz)>r)continue;
        const dx=P[i]-a[0],dy=P[i+1]-a[1], rr=r*r-dz*dz, d2=dx*dx+dy*dy;
        if(d2>=rr) continue;
        const force=strength*(sqrt((rr+.015)/(d2+.015))-1);
        P[i]+=dx*force; P[i+1]+=dy*force;
      }
    }
  }
}

// 접힌 단백질 사이에서 시작하는 가닥. 뿌리가 움직이는 막 위의 세 자리와
// 앞뒤로 비키는 때를 가닥별로 다르게 잡았다.
const lanes=[
  [48,26, 34,32, 39,23, 12.1,14.31],
  [51,28, 39,30, 44,26, 12.3,14.58],
  [55,23, 58,33, 56,39, 12.3,14.84],
  [57,31, 56.6,47, 50,43, 12.55,15.73],
  [61,21, 60,27, 57,34, 12.1,16.2],
  [74,21, 75,32, 74,30, 12.4,15.22],
  [78,27, 77,37, 78,43, 13.5,16.1],
  [83,23, 98,30, 94,24, 12.9,15.23],
  [89,20, 97,28, 90,19, 13.3,15.83],
  [41,32, 33,26, 40,12, 13.6,15.3],
  [94,30, 104,32, 96,14, 13.5,16.2],
  [33,13, 34,16, 44,10, 13.4,17.1],
  [107,12, 105,16, 95,11, 14.1,17.7],
];
const count=25+lanes.length;
function glycocalyx(pool,s,knots) {
  const {P,nodes}=pool, t=s.reprise ? 20.5+s.membraneTime : s.t;
  const rear=ease(16.4,20.45,t), reach=ease(13.08,16.28,t);
  for(let i=0;i<count;i++) {
    const phase=i*2.4, sign=i===0 ? -1 : 1;
    let x,y,r;
    if(i<3) {
      const push=ease(12.7+i*.55,15.82+i*.67,t);
      const sweep=ease(13.86,16.89,t);
      x=i===1 ? 67.4 : i===0 ? 45.4+3.05*sweep : 91.9-2.22*sweep;
      y=i===1 ? 11-13*reach : i===0 ? 9.6-8.25*push : 9.6-6*push+5.65*ease(17,19.3,t);
      r=.61*ease(-.55,2.3,y);
    } else if(i<25) {
      const column=(i-3)%11, row=i>=14 ? 1 : 0;
      x=68+((column-5)*6.65+row*2.8+sin(phase))*(1-.19*rear);
      y=53.5+row*5.6+2.2*sin(phase)-18.5*rear;
      r=.56+.07*cos(phase);
    } else {
      const [a,b,c,d,e,f,on,off]=lanes[i-25];
      const u=ease(on,off,t), v=ease(off,20.5,t);
      x=mix(mix(a,c,u),e,v); y=mix(mix(b,d,u),f,v);
      r=.59+.07*sin(phase);
    }
    if (r<.001) continue;
    // 무리 뒤에서 들어오는 네 가닥은 접힌 머리를 돌아서 제자리로 온다.
    if (!s.reprise && i>=25) {
      const side=i===25 || i===26 ? 5.25 : i===36 ? -6.25 : i===35 ? 4.2 : 0;
      x+=side*ease(10.2,10.92,t)*(1-ease(11.27,12.24,t));
    }
    const root=y+s.cut+72*(1-(s.reprise || s.cover));
    if(root>76+s.cut)continue;
    const z=wave(s,x,root);
    const sample=knots[(i*13)%knots.length];
    let k=pool.add(1,cos(phase),i<3 ? -.4 : i<25 ? .05 : -.17,root<20 ? 2:1);
    for(let j=0;j<nodes;j++) {
      const u=j/(nodes-1), v=ease(0,.25,u);
      const a=phase+u*(14.5+3.71*cos(phase))+t*.72;
      const b=u*(29.4+6.3*sin(phase))-.36*t+phase*.74;
      const bow=ease(.53,.88,u);
      const bend=i===2 ? 5*ease(16.3,18.4,t)*ease(0,.37,u)*(1-ease(.64,.85,u)) : 0;
      P[k++]=x+v*(1.82*sin(a)+1.18*cos(b)+.63*sin(.67*a+phase))+bow*(4.2*sin(phase+t*.39)+.32*(68-x))+bend+1.44*sample[j*3];
      P[k++]=root+v*(1.58*cos(a*.93)+1.24*sin(b+phase))+bow*(i<3 ? 9 : i<25 ? -12 : 3.1*cos(phase))+1.33*sample[j*3+1];
      P[k++]=z-.27+u*((s.reprise ? 38 : s.length)+4.2*sin(phase))+v*(1.72*sin(1.13*a)+1.16*cos(b*.94))+.94*sample[j*3+2];
      P[k++]=.637*r;
    }
  }
}

export function brush(options, bytes, data) {
  const model=folds(data);
  const raw=new Int16Array(bytes);
  const source=Float32Array.from(raw, (v,i) => v/(i%4 === 3 ? 1000 : 150));
  // 표지 자료에 남아 있는 짧은 직선들을 긴 곡선으로 잇는다. 양 끝의 접선은
  // 바깥으로 연장한 뒤 평균을 내므로 접합점과 자유단의 위치가 바뀌지 않는다.
  const original=source.slice();
  for(let i=0;i<source.length;i+=260){
    for(let j=1;j<64;j++)for(let d=0;d<3;d++){
      const at=i+d+4*j;
      let sum=5*original[at];
      for(let k=1;k<=4;k++){
        const x=j<k ? 2*original[i+d]-original[i+d+4*(k-j)] : original[at-k*4];
        const y=j+k>64 ? 2*original[i+d+256]-original[i+d+4*(128-j-k)] : original[at+k*4];
        sum+=(5-k)*(x+y);
      }
      source[at]=sum/25;
    }
  }
  // 보이는 부분에서 멀리 떨어진 가닥은 그림자까지 닿을 수 있는 거리를 남기고 덜어 낸다.
  const bounds=Array.from({length:source.length/260},(_,i)=>{
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity;
    for(let k=i*260;k<(i+1)*260;k+=4) {
      xmin=min(xmin,source[k]); xmax=max(xmax,source[k]); ymin=min(ymin,source[k+1]);
    }
    const visible=ymin<=36 && (source[260*i+1]<=32 || ymin<=27 || i%2!==0) && abs(source[260*i]-68)<=52;
    const effects=new Float64Array(130);
    for(let k=0;k<65;k++){
      const j=i*260+k*4;
      effects[2*k]=1-.41*ease(19,42,source[j+2]);
      effects[2*k+1]=(1-ease(15,28,source[j+2]))*(1-ease(10,18,source[j+1]));
    }
    return {xmin,xmax,ymin,visible,effects};
  });
  // 한 번도 보이지 않는 뒷줄은 위치와 이웃을 보낼 배열에서도 제외한다.
  const full=tubes(options,65,bounds.filter(b=>b.visible).length,true);
  const list=shortCoils(roots(options.small).filter(q=>q.y<=58 && (q.y<=38 || q.plant<=.56)),model.knots);
  const pool=tubes(options,25,list.length+count);
  const close=tubes(options,65,model.strands.length);
  const lighting=neighbours(options.T,options.small,options.U,[full,pool,close]);

  return {
    update(s,coastAt,lens) {
      cover(full,source,bounds,s,options.U);
      pool.begin();
      const active=(s.at===4 && s.cover>0) || s.reprise;
      if(s.field) field(pool,list,s,coastAt,options.U);
      if(active)glycocalyx(pool,s,model.knots);
      if(pool.used){ relax(pool,1,.32); relax(pool,1,.27); }
      if(pool.used && s.resin>.1)clearWalls(pool,s);
      if(active)shoulders(pool,s);
      pool.finish();
      close.begin();
      if(s.pair) section(close,s,lens,model,options.small);
      close.finish();
      lighting.update(s);
    },
    dispose() { full.dispose(); pool.dispose(); close.dispose(); lighting.dispose(); },
  };
}

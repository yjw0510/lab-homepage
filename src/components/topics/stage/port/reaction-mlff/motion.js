/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/motion.js by integration/port-topics.mjs. Edit it there. */
// 길이는 Å, 시간은 초, 반응 진행도는 0(반응물), 1/2(전이 상태), 1(생성물)이다.
export const clamp = x => Math.max(0, Math.min(1, x));
export const mix = (a,b,u) => a + u*(b-a);
export function ease(t, start = 0, end = 1) {
  const x = clamp((t - start)/(end - start));
  return x*x*x*(10 + x*(6*x-15));
}

// 처음과 끝에서 속도와 가속도가 0이다. 고개에 가까워질수록 천천히 간다.
export function travel(u, a = .19, b = .35) {
  u = clamp(u);
  const ramp = x => x*x*x*(1-.5*x), area = 1 - (a+b)/2;
  if (u < a) return a*ramp(u/a)/area;
  if (u > 1-b) return 1-b*ramp((1-u)/b)/area;
  return (u-a/2)/area;
}
// 0에서 출발하여 먼 구간에서 속도를 얻고, 가운데 절반에 들어가기 전에 감속한다.
// 속도 곡선을 적분하므로 30, 60, 120 Hz에서 같은 시각의 위치가 같다.
function ascend(u) {
  const ramp=(t,w)=>{const v=clamp(t/w); return w*v*v*v*(1-v*.5)+Math.max(0,t-w);};
  u=clamp(u);
  return (2.2*ramp(u,.1)-1.2*ramp(u-.16,.21)-ramp(u-.8,.2))/1.108;
}
export function progress(t, [start, up, down, hold = 1.04]) {
  const d = t-start-up;
  return d < 0 ? .5*ascend(1+d/up) : 1-.5*ascend(1-(d-hold)/down);
}

export const point = (p,i) => [p[i*3],p[i*3+1],p[i*3+2]];
export const diff = (a,b) => a.map((v,i)=>v-b[i]);
export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = a => { const d = Math.sqrt(dot(a,a)); return a.map(v=>v/d); };
const cross = ([a,b,c],[d,e,f]) => [b*f-c*e,c*d-a*f,a*e-b*d];
export const dist = (p,a,b) => Math.hypot(p[3*a]-p[3*b],p[3*a+1]-p[3*b+1],p[3*a+2]-p[3*b+2]);

// 자연 3차 스플라인의 삼대각 연립식. 좌표 성분마다 같은 분해를 쓴다.
function spline(x, q) {
  const n = x.length-1, m = q[0].length;
  const h = x.slice(1).map((v,i)=>v-x[i]), w = [0];
  const z = x.map(()=>new Float64Array(m));
  for(let i=1;i<n;i++){
    const a=h[i-1], b=h[i], s=1/(2*(a+b)-a*w[i-1]);
    w[i]=s*b;
    for(let k=0;k<m;k++)
      z[i][k]=s*(6*((q[i+1][k]-q[i][k])/b-(q[i][k]-q[i-1][k])/a)-a*z[i-1][k]);
  }
  for(let i=n-1;i>0;i--) for(let k=0;k<m;k++) z[i][k]-=w[i]*z[i+1][k];
  return (t,out=new Float64Array(m))=>{
    let i=0, j=n;
    while(j-i>1){const mid=(i+j)>>1; if(x[mid]<t) i=mid; else j=mid;}
    const v=clamp((t-x[i])/h[i]), u=1-v, r=h[i]*h[i]/6;
    const a=(u*u*u-u)*r, b=(v*v*v-v)*r;
    for(let k=0;k<m;k++) out[k]=q[i][k]*u+q[j][k]*v+z[i][k]*a+z[j][k]*b;
    return out;
  };
}

// 곁가지의 수소까지 포함한다. 각 구간에서 가장 멀리 움직인 원자는 서로 다를 수 있다.
function distance(a,b) {
  let d=0;
  for(let i=0;i<a.length;i+=3){
    const x=a[i]-b[i],y=a[i+1]-b[i+1],z=a[i+2]-b[i+2];
    d=Math.max(d,x*x+y*y+z*z);
  }
  return Math.sqrt(d);
}
function lengths(q) {
  const x=[0];
  for(let i=1;i<q.length;i++) x.push(x[i-1]+distance(q[i],q[i-1]));
  return x;
}

// 메틸기의 C–H 세 방향은 탄소에 붙인 한 좌표계에서 함께 돈다.
function axes(v) {
  const a=unit(v.slice(0,3)), c=unit(cross(a,v.slice(3,6)));
  return [a,cross(c,a),c];
}
function groupMotion(q,x,[c,...hs]) {
  const vectors=q.map(p=>hs.map(h=>diff(point(p,h),point(p,c))));
  const bases=vectors.map(v=>axes(v.flat()));
  const frame=spline(x,bases.map(b=>b.flat()));
  const local=spline(x,vectors.map((v,i)=>v.flatMap(h=>bases[i].map(d=>dot(h,d)))));
  return (p,t)=>{
    const basis=axes(frame(t)), xyz=local(t);
    hs.forEach((h,i)=>{
      for(let k=0;k<3;k++) p[3*h+k]=p[3*c+k]+basis[0][k]*xyz[i*3]+basis[1][k]*xyz[i*3+1]+basis[2][k]*xyz[i*3+2];
    });
  };
}
export const POSE={
  HK:[.56,-.095,-.045], HBa:[.56,-.095,-.045], MeK:[.78,-.105,-.045], MeBa:[.78,-.105,-.045],
  ureaA:[-.68,-.53,.12], ureaC:[-.68,-.53,.12], ureaB:[.08,.64,-.085],
  acetB:[-.3,.18,.10], acetA:[-.64,-.26,.25], ring:[.12,Math.PI-.28,.04], dimer:[.1,Math.PI-.32,-.66],
};
export const centroid=p=>{
  let x=0,y=0,z=0;
  for(let i=0;i<p.length;i+=3){x+=p[i];y+=p[i+1];z+=p[i+2];}
  return [x*3/p.length,y*3/p.length,z*3/p.length];
};
function path(q, spec, key) {
  const knots=spec.frames.map(i=>q[i]), x=lengths(knots), ts=x[(x.length-1)/2];
  const sample=spline(x,knots);
  const groups=(spec.groups??[]).map(g=>groupMotion(knots,x,g));
  // 사슬이 돌아가도 공유 결합이 줄어들지 않도록 방향과 길이를 따로 잇는다.
  const fixed = key.startsWith('Me') ? [[1,2],[2,7],[4,6]] :
    key.startsWith('H') ? [[1,2],[2,8],[3,5],[5,6],[5,9],[5,10]] :
    key.startsWith('urea') ? [[0,4],[3,6],[7,8],[7,9],[11,12],[11,13]] : [];
  if(key==="ureaC")fixed.push([0,5]);
  const sizes=spline(x,knots.map(p=>fixed.map(([a,b])=>dist(p,a,b))));
  // 자료의 중간 칸에서 수소가 원자 안쪽으로 파고드는 곳을 교정한다.
  const bridging = {
    HK:[[7,1,3,1.10]],HBa:[[7,1,3,1.10]],ureaA:[[10,7,11,1],[14,11,2,.97]],
    ureaB:[[5,0,3,.955]],ureaC:[[14,2,3,.95]],acetA:[[4,0,8,.96]],acetB:[[7,3,8,.96]]
  }[key]??[];
  function shape(t) {
    const p=sample(t), base=p.slice(), l=sizes(t);
    fixed.forEach(([a,b],i)=>{
      // ureaC의 중간 구조 중 N–H 두 길이는 양 끝 구조에서 잰 값을 잇는다.
      const len=key==="ureaC"&&a===0?mix(dist(q[0],a,b),dist(q.at(-1),a,b),ease(t/x.at(-1))):l[i];
      const f=len/dist(base,a,b);
      for(let j=0;j<3;j++)p[3*b+j]=p[3*a+j]+f*(base[3*b+j]-base[3*a+j]);
    });
    for(const [h,a,b,min] of bridging) for(const c of [a,b]){
      const len=dist(p,c,h);
      if(len<min) for(let k=0;k<3;k++)p[3*h+k]=p[3*c+k]+(p[3*h+k]-p[3*c+k])*min/len;
    }
    for(const apply of groups) apply(p,t);
    return p;
  }
  // 양쪽 길이를 따로 재서 전이 상태의 좌표가 보간으로 밀려나지 않게 한다.
  // 안쪽 표본은 누적 거리로 다시 매개화한다. 재생 중에는 3차식 하나만 평가한다.
  const sides=[[0,ts],[ts,x.at(-1)]].map(([a,b])=>{
    const samples=Array.from({length:257},(_,i)=>shape(mix(a,b,i/256)));
    const M=rotation(...POSE[key]);
    const d=lengths(samples.map(p=>{
      const q=new Float64Array(p.length), c=rotate(M,centroid(p));
      for(let i=0;i<p.length/3;i++){
        const v=rotate(M,p,i);
        q[3*i]=v[0]-c[0];q[3*i+1]=v[1]-c[1];q[3*i+2]=.14*(v[2]-c[2]);
      }
      return q;
    })), length=d.at(-1);
    return {length, at:spline(d.map(s=>s/length),samples)};
  });
  return { length:sides.map(s=>s.length), at:(u,out)=>u<=.5?sides[0].at(u*2,out):sides[1].at(u*2-1,out) };
}
const decode = a=>Float64Array.from(a,v=>v/100);
export function models(rx,c,buf,control,materials) {
  const bin = new Int16Array(buf), r={};
  for(const [name,spec] of Object.entries(control)){
    if(name==='note') continue;
    const isRing=name==='ring';
    const {el,bonds}=isRing?c:rx.paths[name];
    const q=isRing?Array.from({length:c.end+1},(_,i)=>Float64Array.from(bin.subarray(i*120,i*120+120),v=>v/1000)):rx.paths[name].q.map(decode);
    const links=isRing?[...ringBonds(bonds,true),[4,13,1,0]]:bonds;
    r[name]={name,el,bonds:links,...path(q,spec,name),q:q[0],ts:q[spec.frames[(spec.frames.length-1)/2]],end:q.at(-1)};
  }
  for(const [name,s] of Object.entries(rx.species)) r[name]={...s,name,q:decode(s.q)};
  r.proton=protonation(r.carb);
  const second=c.keep, offset=i=>40+second.indexOf(i);
  r.dimer={name:'dimer',el:c.el+second.map(i=>c.el[i]).join(''),
    q:decode([...rx.dimer.one,...second.flatMap(i=>point(rx.dimer.two,i))]),
    bonds:[...ringBonds(c.bonds,false),[4,13],[14,offset(1)],...ringBonds(c.bonds,false).filter(([a])=>a!==0).map(([a,b,n])=>[offset(a),offset(b),n]),[offset(4),offset(13)]]};
  for(const model of Object.values(r))model.materials=materials;
  return r;
}

// 카바메이트 산소의 연장선에서 암모늄이 양성자 하나를 건넨다.
// NH₄⁺의 세 수소는 정사면체의 한 면에 놓고, NH₃가 멀어질 때 함께 보낸다.
function protonation(carb){
  const q=Array.from(carb.q),o=point(q,3),axis=unit(diff(point(q,6),o));
  const b=[-axis[1],axis[0],0],center=o.map((v,i)=>v+axis[i]*2.63);
  q.push(...center);
  for(let j=0;j<3;j++){
    const phi=.68+2*Math.PI*j/3;
    q.push(...center.map((v,i)=>v+1.02*(axis[i]/3+Math.sqrt(8)/3*(b[i]*Math.cos(phi)+(i===2?Math.sin(phi):0)))));
  }
  const bonds=[...carb.bonds.slice(0,-1),[7,6,1,0],[3,6,0,1],[7,8],[7,9],[7,10]];
  return {name:'proton',el:carb.el+'NHHH',bonds,at(u){
    const p=Float64Array.from(q);
    for(let i=0;i<3;i++)p[18+i]=o[i]+axis[i]*mix(1.61,.98,u);
    return p;
  }};
}

export function rotation(ax=0,ay=0,az=0){
  const a=Math.cos(ax),b=Math.sin(ax),c=Math.cos(ay),d=Math.sin(ay),e=Math.cos(az),f=Math.sin(az);
  return [c*e,e*d*b-f*a,e*d*a+f*b, f*c,f*d*b+e*a,f*d*a-e*b, -d,c*b,c*a];
}
export function rotate(m,q,i=0){
  const x=q[3*i],y=q[3*i+1],z=q[3*i+2];
  return [m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
}

// cycle.json에는 연결만 있다. 벤젠 고리 둘과 곁가지 카보닐의 차수를 복원한다.
function ringBonds(bonds,opening) {
  const doubles = new Set(['5,6','7,8','9,10','11,12','15,16','17,18','19,20']);
  return bonds.map(([a,b])=>{
    const n=doubles.has(a+','+b)?2:1;
    return [a,b,n,opening&&a===13&&b===14?2:n];
  });
}

export const seconds=[20.8,19.4,39.5,44.6,22.1];
export const cues={
  opening:[11.42,2.58,2.93,1.35],
  pair:[[.78,3.16,3.68,1.13],[10.68,2.62,3.81,1.13]],
  add:[2.70,4.18,2.84,1.18], split:[12.48,4.36,3.84,1.16],
  proton:[26.13,1.83,1.91,1.16],
  methyl:[.94,1.84,2.18,1.15], acid:[7.07,2.48,3.20,1.13],
  close:[16.85,2.68,3.01,1.35]
};
export function sweep(u) { return ease(u*seconds[1],8.92,10.52); }
// 가로축은 온도다. 전체 반응 자유 에너지의 최솟값과 평형 수율의 최댓값이 일치한다.
// 첫 껍질에 있는 암모니아 수와 양성자화 비율은 각기 다른 단위로 잰 양이다.
export function equilibrium(x){
  const near=Math.exp(-(((x-.25)/(x<.25?.203:.37))**2));
  return {yield:.18+.74*near,delta:.83-.64*near,
    fraction:.19+.77*(1-Math.exp(-3.3*x)),shell:.96-.82*ease(x,.03,.86)};
}
export function barrier(m,ba) {
  const h=m?mix(28.3,26.7,ba):mix(21,29.2,ba);
  return [.21,.21+.76*h/29.2,m?.115:.067];
}
export function level(u,[a,b,c]){
  return b-((u<.5?b-a:b-c)*Math.cos(Math.PI*u)**2);
}
// 두 궤적의 시계는 이온을 바꾸는 손잡이와 독립이다. 두 반응의 구조가 서로 바뀌지 않는다.
export function pair(t,ba) {
  // 자동 전환에서 곡선 높이가 같은 순간과 K⁺ 표기가 Ba²⁺로 바뀌는 순간을 맞춘다.
  const position=7.3*ba/(2.5*(1-ba)+7.3*ba);
  const profiles=[barrier(0,position),barrier(1,position)];
  const low=+(ba>=.5);
  return {low,profiles,coords:cues.pair.map(c=>progress(t,c))};
}

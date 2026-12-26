/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/pathway.js by integration/port-topics.mjs. Edit it there. */
// 알칼리성 용액의 CO 산화 중 흡착과 카복실 중간체 형성. 길이는 Å이다.
// Blender와 웹이 이 좌표를 함께 쓴다. 시간은 느린 구간을 따로 둔 연출 시간이다.
const {PI,sin,cos,abs,sqrt,max,min}=Math;
const mix=(a,b,f)=>a+(b-a)*f;
function rise(t,a,b) {
  const x=min(1,max(0,(t-a)/(b-a)));
  return x*x*(3-2*x);
}
const add=(a,b,f=1)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
const diff=(a,b)=>add(a,b,-1);
const radial=(a,e)=>[cos(a)*cos(e),sin(a)*cos(e),sin(e)];
const pitch=2.78, height=pitch*sqrt(2/3);
const columns=[-2,3,1,1];
const arrivals=[2.92,4.03,5.32,11.09];
export const length=12, transition=7.82;

// 반응 좌표는 단조 증가한다. 중간에서 속도가 작아지지만 멈추거나 되감기지 않는다.
function slow(t,mid,half) {
  const x=rise(t,mid-half,mid+half)*2-1;
  return .5+.5*x*(.19+.81*x*x);
}
export function state(t){
  const bias=rise(t,1.52,3.6);
  const capture=arrivals.map(a=>slow(t,a,.54));
  const join=slow(t,transition,1.68);
  const coupled=rise(join,.207,.793);
  const exchanged=capture.reduce((a,b)=>a+b,0);
  const bound=exchanged-coupled;
  return {bias,capture,join,coupled,exchanged,bound};
}
const site=i=>'M'+i;
const layer=[];
for(let k=0;k<3;k++)for(let j=-5;j<=4;j++)for(let i=-10;i<=10;i++){
  const x=(i-.5+.5*(j+k))*pitch,y=(j+k/3)*pitch*sqrt(.75);
  if(abs(x)>23 || y>8.1 || y< -10 || k===2 && y>3)continue;
  layer.push({id:!j&&!k?site(i):'L'+k+'/'+j+'/'+i,xyz:[x,y,-height*k],k,n:layer.length});
}

// 재생할 때는 같은 원자의 좌표를 덮어 쓴다. 한 시점을 따로 저장할 때에는 새 버퍼를 쓴다.
export function snapshot(t,small,bath,cache={}){
  const process=state(t),{join,capture,bias}=process;
  const tight=rise(t,4.03,7.14)-.408*rise(t,9.29,11.58);
  // 화면의 가로축을 따라 눕히지 않고 금속과 용액을 비스듬히 가른다.
  const turn=rise(t,9.34,10.57);
  const az=-.115+.144*rise(t,0,6.1)+.238*turn;
  const elev=.322-.148*tight-.068*turn;
  const twist=-.357+.106*tight+.062*sin(.49*t)+.116*turn;
  const pivot=[-.59*tight-.12*turn,0,2.8-.533*tight];
  const project=([x,y,z])=>{
    const a=cos(az)*x-sin(az)*y,b=sin(az)*x+cos(az)*y;
    const c=sin(elev)*b+cos(elev)*z;
    return [cos(twist)*a-sin(twist)*c,sin(twist)*a+cos(twist)*c,sin(elev)*z-cos(elev)*b];
  };
  const basis=[[1,0,0],[0,1,0],[0,0,1]].map(project);
  const view=p=>project(diff(p,pivot));
  const atoms=cache.atoms??=[],byId=cache.byId??={},links=cache.links??=[],lights=[];
  let count=0,numLinks=0;
  let transfer=null;
  const place=(id,x,y,z,r,m,role)=>{
    const a=atoms[count++]??=(byId[id]={id,p:[0,0,0],r,m,role});
    x-=pivot[0];y-=pivot[1];z-=pivot[2];
    for(let k=0;k<3;k++)a.p[k]=x*basis[0][k]+y*basis[1][k]+z*basis[2][k];
  };
  const atom=(id,p,r,m,role)=>{
    place(id,p[0],p[1],p[2],r,m,role);
    return p;
  };
  const bond=(a,b,r,order=1,heat=0,frac=.5)=>{
    if(order<=0)return;
    const x=byId[a].p,y=byId[b].p;
    const l=links[numLinks++]??={};
    l.a=a;l.b=b;l.r=r;l.order=order;l.heat=heat;
    if(heat>1e-7)lights.push([...add(x,diff(y,x),frac),heat]);
  };
  const sites={};
  for(const {id,xyz,k,n} of layer) {
    const u=1.38*t+2.72*n;
    const x=xyz[0]+.021*sin(u),y=xyz[1]+.024*cos(.87*u),z=xyz[2]+.028*cos(1.74*t+5.31*n);
    place(id,x,y,z,1.354,k?'base':'face','metal');
    if(id[0]==='M')sites[id]=[x,y,z];
  }
  for(const [j,p] of bath.ions.entries()){
    const u=t*.69+j*4.46;
    atom('A'+j,add(p,[.092*cos(u),.084*sin(1.4*u),.105*bias+.064*sin(u)]),.854,'cation','ion');
  }
  for(const [i,{o,pair,phase}] of bath.solvent.entries()){
    const u=phase+t*1.41;
    const px=o[0]+.083*sin(u),py=o[1]+.049*cos(u*1.71),pz=o[2]+.062*sin(.882*u+phase);
    const key='W'+i;
    place(key,px,py,pz,.58,'water','solvent');
    const a=.119*sin(1.34*u)+.056*sin(2.18*t+phase)+.143*bias*cos(phase);
    const b=.125*cos(u)+.108*sin(phase)*bias;
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
    for(let j=0;j<2;j++){
      const [x,y,z]=pair[j],q=cb*y-sb*z,h=key+'h'+j;
      place(h,px+.964*(x*ca-q*sa),py+.964*(x*sa+q*ca),pz+.964*(sb*y+cb*z),.383,'pale','solvent');
      bond(key,h,.198);
    }
  }
  // 빈자리에 다음 OH가 접근하면 카복실기가 옆으로 돌아선다.
  // M–C와 두 C–O가 이루는 평면과 결합각을 보존하면서 전체를 조금 기울인다.
  const axis=-1.069*turn;
  const lean=.175*turn;
  const incline=([x,y,z])=>[x*cos(lean)-z*sin(lean),y,x*sin(lean)+z*cos(lean)];
  const footing=sites.M0;
  const flex=.152*sin(PI*join)+.026*sin(t*2.63)*(1-join);
  const c=atom('C',add(footing,incline([flex,0,1.85+.105*join])),.628,'carbon','active');
  // CO는 탄소 쪽으로 선다. 결합이 생기면서 탄소 주위의 세 방향이 한 평면을 이룬다.
  const angle=PI/2-1.045*join-.029*sin(t*1.98)*(1-join);
  atom('O',add(c,incline(radial(axis+PI,angle)),1.153+.069*join),.572,'oxygen','active');
  bond('M0','C',.255);
  bond('C','O',.327-.073*join,3-process.coupled);
  for(const [i,col] of columns.entries()){
    const a=arrivals[i],f=capture[i];
    const approach=rise(t,max(1.55,a-(i===3?1.68:2.07)),a-.28);
    const slide=(1-approach);
    const p=sites[site(col)],u=1.64*t+i*2.89;
    const lateral=[-.39,.54,1.04,2.16][i];
    const top=[5.79,5.02,5.82,9.21][i];
    const entry=add(p,[(lateral+.21*sin(u))*slide,(-.36+.24*cos(u))*slide,
      2.043+(top-2.68+.15*sin(u))*slide+.637*(1-f)]);
    const key='X'+i;
    const active=i===2;
    const r=active?join:0;
    let x=entry;
    if(active){
      const direction=incline(radial(axis,.535));
      const end=add(c,direction,1.356);
      x=add(entry,diff(end,entry),r);
      x[2]+=.147*sin(PI*r);
    }
    const hAngle=mix(.37+.091*sin(2.15*t+i)+.47*slide,1.79,r);
    const hAxis=mix(i===0?PI:.143*cos(t+i),axis,r);
    const role=active?'active':'reagent';
    atom(key,x,.579,'oxygen',role);
    const arm=radial(hAxis,hAngle);
    atom(key+'h',add(x,active?incline(arm):arm,.968),.376,'proton',role);
    bond(key,key+'h',.192);
    // 전하 표지는 형식 전자 한 개가 넘어가는 방향을 나타낸다. 전자 궤적이 아니다.
    if(t>a && t<a+.74){
      const progress=rise(t,a,a+.74);
      transfer={source:key,p:view(add(p,[.34,0,1.11-1.53*progress])),
        alpha:rise(t,a,a+.14)*(1-rise(t,a+.44,a+.74))};
    }
    const coupled=active?process.coupled:0;
    const attached=f*(1-coupled);
    bond(site(col),key,.181*sqrt(attached),attached,1.08*sin(PI*f)**2+.43*sin(PI*coupled)**2,.66);
    if(active)bond('C',key,.183*sqrt(coupled),coupled,1.54*sin(PI*coupled)**2);
  }
  links.length=numLinks;
  const h=mix(10.36,5.72,tight);
  const d=37-9*tight;
  const focus=byId.X2.p[2]*.32+.35;
  return {t,process,transfer,atoms,byId,links,lights,basis,h,w:(small?1.18:2.24)*h,d,focus,blur:mix(.196,.144,tight)};
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/folds.js by integration/port-topics.mjs. Edit it there. */
// 목표 4의 한 가닥, 윗면을 넘는 가닥들, 그 곁의 짧은 접힘을 같은 자료에서 읽는다.
import {ease,mix,layer} from "./story.js";
const {abs,cos,sin,min,max,sqrt}=Math;
const part=(x)=>x-Math.floor(x);
const clamp=(x,a,b)=>min(b,max(a,x));
const floorAt=(x,b,d=.63)=>{const a=max(0,d-abs(x-b));return max(x,b)+.25*a*a/d;};

// 평면에 눌린 자리에 긴 직선이 생기지 않도록, 벽에 닿는 굽이를 다시 밖으로 돌린다.
function deflect(x,edge,amount){
  const d=x-edge;
  return edge+d*(.5-.5*amount)+(.5+.5*amount)*sqrt(d*d+.082);
}

export function folds(bytes) {
  const a=new Int16Array(bytes);
  const paths=Array.from({length:a.length/453},(_,i)=>{
    const n=a[i*453],src=i*453+3;
    const p=Float32Array.from(a.subarray(src,src+3*n),x=>x/384);
    return {p,n};
  });
  // 제각기 다른 길이의 곡선에서 짧은 되접힘을 가져온다. 접합점에서 끝까지 이어진다.
  const knots=paths.slice(3,48).map(({p,n},i)=>{
    const start=17*(i%6);
    const points=new Float32Array(3*65);
    for(let j=0;j<65;j++) {
      const k=3*(start+j);
      for(let a=0;a<3;a++){
        let mean=0;
        for(let b=-6;b<=6;b++) mean+=p[3*clamp(start+j+b,0,n-1)+a];
        points[3*j+a]=(p[k+a]-mean/13)*ease(0,4,j);
      }
    }
    return points;
  });
  // 사슬마다 다른 긴 굽이와 되접힘을 두고, 첫 마디만 막에 고정한다.
  // 같은 시간과 높이에서는 건너뛰어 재생해도 같은 곡선을 쓴다.
  const strands=Array.from({length:230},(_,i)=>coil(i,knots[(i*17+3)%knots.length]));
  return {knots,strands};
}

// 사슬을 따라 퍼지는 큰 굽이와 작은 굽이의 파장을 달리한다.
// 시간에 무관한 부분은 한 번만 구하고, 프레임마다 각 모드의 크기를 바꾼다.
function coil(id,knot){
  const phase=2.399963*(id+.63), a=phase, b=id*3.311, c=id*1.378;
  const shape=new Float32Array(65*12);
  for(let j=0;j<=64;j++){
    const u=j/64, v=ease(0,.19,u), w=ease(0,.075,u);
    const i=j*12, f=u*(7+3.31*sin(b)), g=u*(14.73+4.8*cos(c)), h=u*(23.4+4.7*sin(c));
    // 막을 따라 돌아 나가는 굽이에 넓이와 감기는 방향을 따로 준다.
    // 마주 보이는 쪽의 한 굽이가 좁아질 때 다른 쪽은 바깥으로 열린다.
    const angle=a+u*(10.7+3.4*sin(b))+1.27*sin(f+.7*c)+.42*sin(g+b);
    const turn=1+.38*cos(1.36*f+b)+.17*sin(h+c);
    const along=2.06*turn*cos(angle)+.47*sin(g+2.8)+.81*sin(.61*f+b);
    const around=(sin(c)>.26?1:-1)*(1.85*turn*sin(angle)+.54*cos(h*.67+c)+.74*cos(.48*g+a));
    // 색과 운동의 위상을 따로 정해, 나란히 있는 두 자유단이 함께 돌지 않게 한다.
    for(let d=0;d<3;d++){
      const p=a+1.92*d, q=b-1.32*d, r=c+d*2.14;
      const scale=d===2?.76:1;
      let z=0;
      for(let k=-4;k<=4;k++)z+=(5-abs(k))*knot[3*clamp(j+k,0,64)+d]/25;
      shape[i+d]=scale*v*(d<2 ? (d===0?along:around)+.44*sin(f+p) :
        1.47*sin(f+p)+.78*cos(g+q)+.34*sin(h+r))+.42*z;
      shape[i+3+d]=scale*w*(1.27*cos(1.07*f+q)+.71*sin(g+p)+.51*cos(h+r)+1.08*sin(1.79*h+q)+.58*sin(2.39*h+p))+.75*z;
      shape[i+6+d]=scale*v*.79*(.94*sin(u*6.3+p)+.61*sin(u*13.1+q)+.25*cos(h+r));
      shape[i+9+d]=scale*w*.82*(.74*cos(u*8.7+r)+.42*cos(g+p)+.35*sin(1.31*h+q));
    }
  }
  // 네 개의 느슨한 고리에서 가닥마다 다른 구간을 지나도록 한다.
  // 굽이에서 안쪽으로 들어오는 길이와 수직으로 솟는 양은 서로 독립이다.
  const tip=new Float32Array(65*4);
  for(let j=0;j<=64;j++){
    const v=j/64, w=ease(0,.21,v);
    const m=v*(13.4+5.3*cos(a))+a, n=v*(25+7*sin(c))+b;
    tip[j*4]=w*(1.83*cos(m)+.88*sin(n)+.53*cos(1.72*n+c));
    tip[j*4+1]=w*(1.39*sin(m)+1.17*cos(n+.37)+.47*sin(n*1.76));
    tip[j*4+2]=w*(1.73*sin(m+c)+1.09*cos(.91*n+a)+.55*sin(1.58*n));
    tip[j*4+3]=w*(.91*cos(.65*m+c)+.63*sin(n+.9));
  }
  return {shape,tip,phase,noise:sin(a*.53),rough:part(.72+id*.754877666),size:.353+.031*cos(c),tint:.84*sin(c+1.3)};
}

// 고갈층 바깥에 사슬의 가장 두꺼운 마디와 보간에 필요한 여유를 둔다.
// 시점이 낮을 때는 멀리 있는 가닥도 가까운 원통 위로 투영되지 않아야 한다.
function sectionView(s,lens,seed) {
  const angle=lens.angle*Math.PI/180, up=sin(angle), front=cos(angle);
  const topY=(s.height-lens.z)*front, dt=lens.dist-(s.height-lens.z)*up;
  return {s,lens,seed,up,front,topY,dt,plan:ease(50,84,lens.angle),
    wide:ease(14,36,s.length),join:ease(.68,.999,s.close),
    mid:.5*(s.post[1].x+s.post[2].x), tilt:front/up};
}

function crown(view,y,width,size,inset=0){
  const {s,lens,up,front,dt,topY}=view;
  // 옆에서 본 윗면은 타원이다. 양끝의 굽이까지 꼭대기 높이로 밀어 올리지 않는다.
  const lip=s.radius*up+width-inset;
  const v=topY/dt+lip/lens.dist;
  return s.height+max(width+size-.88*inset,(lip*dt/lens.dist+size-y*(up-front*v))/(front+up*v));
}

// 한 가닥은 한 원통 쪽에서 감겨 올라가고, 자유단은 윗면에서 되돌거나 위로 풀린다.
// 굽어드는 시점, 감기는 반경, 뻗어 나가는 방향이 저마다 다르다.
function outside(pool,view,strand,side,row,col) {
  const {s,lens,seed,plan,wide,join,up,front,mid}=view;
  const {shape:p,tip,phase:a,noise,rough,size,tint}=strand;
  const post=s.post[side<0?1:2], r=s.radius;
  const t=s.clock, slow=sin(t*(.61+.22*noise)+a), fast=cos(t*(1.12+.19*noise)+a*.47);
  const back=68*(1-seed);
  const y0=-8.23+4.44*row+.84*noise+.57*fast;
  if(y0+back+26>lens.far+s.cut+4)return;
  const free=s.at===2 ? s.release : 1;
  const follow=1-.81*ease(0,5,col);
  const stretch=s.at===2 ? (1-free)*s.close*1.57*follow : 0;
  const gap=layer.side+1.26*size+.106;
  const base=r+gap-.54+4.19*col+1.63*rough+stretch;
  const dx=(post.x-68-side*6.66)*(follow-1);
  const root=base+side*dx+.88*slow+.36*fast-plan*(.9+min(5.1,.065*y0*y0))
    -.59*s.contact*follow-.68*wide*ease(10,13,s.gap);
  const near=col<2 && row<4 && s.pair>.86;
  const height=s.length*(.85+.236*rough+.064*noise+.04*wide);
  const lean=1.49*slow+.86*fast;
  const amplitude=.88+.33*wide+.24*noise+.35*free*s.close;
  const high=col===0 || col===1 && (row===1 || row===3 || row===5 || row%1!==0);
  const lead=col===0 && row===(side<0?3:2);
  const late=lead ? (side<0?0:.86) : col*2.66+.13+rough*2.41;
  const over=high ? ease(12.56+late,16.83+late,s.length) : 0;
  const large=high ? ease(16.86+late,35.9,s.length) : 0;
  const bend=mix(.5+.09*noise,.165+.097*rough+.05*noise,large);
  const arc=mix(.24,.19+.105*rough,large);
  // 몇 가닥은 길게 건너기 전에 막 쪽으로 되감긴다. 안쪽과 바깥쪽의 굽이가
  // 돌아오는 자리를 엇갈리게 두어 두 원통이 떨어져도 가운데가 비지 않게 한다.
  const nearTop=col===1 && row%1!==0 || col===0 && row===(side===1?1:2) ? 1 : 0;
  const span=mix(.5+.5*sin(1.565*a),.61+.081*row+.175*slow,nearTop);
  const reach=mix(3.27+3.33*span,4.95+span*(16.85+.33*s.gap),large);
  const arcRadius=.58+rough*2.83+1.23*slow+large*nearTop*.8;
  const cosPhase=cos(a*.87);
  const peak=(lead?.56:.95+1.66*noise+2.04*rough)+large*(.74+noise);
  const tail=.21+.26*over+.31*large;
  const drift=.12+.45*rough;
  const level=1-ease(12.52,15.72,s.length);
  const extra=join*layer.extra;
  const blur=1.32*size+.14;
  // 위쪽에서 생기던 빈 세로 틈을 옆 줄의 느슨한 굽이가 오가게 한다.
  const sway=!high && col<=2 ? wide*(.68+.31*sin(a*.73+slow)) : 0;
  const strength=seed*(s.at===4 ? 1-ease(9.59,11.29,s.t) : 1);
  const shade=lead ? -.53 : row<2?-.17:.01+.094*noise;
  const {P}=pool;
  let m=pool.add(1,tint,shade,near && row>0 ? 2 : col<3 && row<5 ? 1 : 0);
  for(let j=0;j<65;j++) {
    const u=j/64, i=j*12, v=ease(0,.25,u);
    const xw=mix(p[i],p[i+3],wide)+slow*p[i+6]+fast*p[i+9];
    const yw=mix(p[i+1],p[i+4],wide)+slow*p[i+7]+fast*p[i+10];
    const zw=mix(p[i+2],p[i+5],wide)+slow*p[i+8]+fast*p[i+11];
    let y=y0+1.25*yw-.68*u*lean;
    let z=height*u-.24+zw;
    const out=root+amplitude*xw+u*lean;
    // 맨 앞 가닥은 먼저 둥글게 휘며 원통의 뒤쪽까지 돌아간다.
    const turn=over*ease(bend-.2,bend+arc+.04,u);
    y+=turn*(1.33*fast-.45*y0+1.16*noise+1.8);
    const distance=lens.dist+y*front-(z-lens.z)*up;
    const screen=(r+layer.side)*distance/lens.dist+blur+
        side*(post.x-lens.x)*(distance/(lens.dist+lens.z*up)-1);
    const wall=max(screen,r+gap);
    const visible=max(0,abs(y)*up-front*max(0,y>0?s.height-z:z)-.72);
    const corner=plan*min(5.52,.047*visible*visible);
    const contact=wall-corner;
    let x=deflect(out,contact,.57-.29*plan);
    if(over>0){
      // 주어진 굽이에서 옆면의 법선을 윗면의 법선으로 연속 회전시킨다.
      // 자유단은 이 선을 따라가는 대신 각자의 속도로 다음 고리를 만든다.
      const f=u+.014*zw+.016*fast*v;
      const theta=clamp((f-bend)/arc,0,1)*Math.PI*.5;
      const before=max(0,1-f/bend);
      const after=clamp((f-bend-arc)/(1-bend-arc),0,1);
      const sample=after*tail*64,l=4*(sample|0),mu=sample-(sample|0);
      const tx=mix(tip[l],tip[l+4],mu),ty=mix(tip[l+1],tip[l+5],mu);
      const tz=mix(tip[l+2],tip[l+6],mu),live=mix(tip[l+3],tip[l+7],mu);
      const radius=deflect(arcRadius+1.42*xw+lean*(u-.31),.02,.71);
      const xStart=mix(wall-r+radius,x-r,before);
      const slide=after*(1.16-.16*after)+.071*slow*sin(6.28*after);
      const roll=large*ease(.08,.64,after);
      const cross=reach*slide+tx+live*fast+.69*slow*ty+roll*(.94*tx+1.32*ty+.93*xw)
        -large*nearTop*ease(0,.16,after)*3.44*cos(a+12.4*after+1.48*fast+.31*ty);
      const across=r+xStart*cos(theta)-cross;
      const dist=abs(post.x+side*across-mid);
      const lift=extra*(1-ease(0,layer.halfSpan,dist-1.24));
      y+=ty+slow*live+.37*fast*tx+roll*(1.31*yw-.83*tz-2.31*(1+cosPhase)-nearTop*(2.86+.43*y0));
      const nearest=abs(dist-(r+.5*s.gap));
      const dip=ease(2.42,10.7,nearest)*(.81+.4*rough)+ease(8.8,12.9,nearest)*(1.26+.73*slow);
      const top=crown(view,y,layer.lid+lift,blur,dip);
      // 중심선의 같은 길이를 넓게 펴는 구간에서도 작은 굽이가 남는다.
      // 회전한 뒤의 가로 거리로 위상을 잡아 마디 간격이 넓어져도 파장이 늘지 않는다.
      const curl=large*ease(.0,.12,after)*(1.84*sin(.58*cross+.18*ty+a+slow)
             +.77*cos(.99*cross+y*.21+a*.39+fast));
      const heightWave=.82*curl+peak+.83*zw+1.47*tz+live*slow+.67*fast*ty
        +large*(.42+span*2.74)*(1+sin(a+15.2*after+slow*.69))
        +large*ease(.02,.34,after)*(1.2*xw+1.41*live+.65*ty);
      const climb=large*max(0,height-top-max(.16,peak))*ease(drift*.84,.99,after);
      // 같은 높이까지 눌러 펴면 단면이 직선이 된다. 가까운 굽이 중 일부만
      // 층에 바싹 붙고, 멀어질수록 다시 제 폭을 찾는다.
      const nest=large*ease(.03,.23,after)*(1-ease(.54,.92,after))*(.19+.17*cosPhase);
      const coil=deflect(heightWave*(1-nest)+climb,.02,.78)+.85*large*floorAt(curl,0,1.15);
      const loop=large*nearTop*(1-ease(.671+.09*noise,.97,after));
      const returning=(2.91+1.69*rough)*(1+sin(a+12.4*after+1.48*fast+.31*ty))+.012*coil;
      const loose=mix(coil,returning-.335*ease(.0,.21,after),loop);
      const z0=top-gap;
      const wrap=(1-before)*(z0+.24)-.24+(gap+loose)*sin(theta)+before*zw;
      x=mix(x,across,ease(.41,1,over));
      z=mix(z,wrap,ease(0,.54,over));
    }
    if(sway>0){
      const rise=ease(s.height+layer.lid+3.8,s.height+layer.lid+13.9+3.42*noise,z);
      x-=sway*rise*(9.3+2.74*fast+1.2*yw);
      y+=sway*rise*(1.6*slow+.94*zw);
    }
    z=mix(z,min(s.height-.32,z),level);
    P[m++]=post.x+side*x;
    P[m++]=26+y+back;
    P[m++]=j ? floorAt(z,.32,.65) : -.24;
    P[m++]=strength*size;
  }
}

// 두 원통의 앞과 뒤에도 같은 밀도로 접합점을 놓는다. 카메라가 올라가면 단면의
// 바깥에 있던 가닥들이 보이고, 원통이 비운 곳으로 바깥 굽이부터 파고든다.
function banks(pool,view,strands,small) {
  const {plan,s,mid,up,front}=view;
  const rear=ease(21,31,view.lens.angle);
  if(!rear)return;
  const {P}=pool, [a,b]=[s.post[1],s.post[2]];
  // 글상자 너머의 앞줄은 시점이 높아지면서 드러난다. 원통과 가까운
  // 두 줄의 뿌리는 유지하고, 멀어진 줄의 간격만 조금씩 더 벌린다.
  for(let side of [-1,1]) for(let row=0;row<(side<0 && !small && plan>0?5:2);row++)for(let i=0;i<16;i++){
    const id=row<2 ? 76+32*(side+1)/2+16*row+i : 176+16*(row-2)+i;
    const {shape:p,phase,rough,noise,tint,size}=strands[id];
    const slow=sin(phase+.86*s.clock),fast=cos(phase*.83+1.35*s.clock);
    const w=view.seed*(side>0 ? rear:ease(52+4*rough,66+3*rough,view.lens.angle))*(row>1?plan:1);
    if(w<.001)continue;
    const x0=mid+(i-7.5+.43*(row%2))*(2.56+.05*s.gap+.81*max(0,row-1))+.91*noise+.55*fast;
    const xSide=min(abs(x0-a.x),abs(x0-b.x));
    // 낮은 시점에서는 뒷줄 전체를 깊이 방향으로 물린다. 마디마다 원통의
    // 윤곽에 맞추면 뒷줄이 얇은 고리로 보인다.
    const oblique=front*front/up;
    const drift=side>0 ? (s.height+7+2.17*noise)*oblique:6.2*oblique;
    const y0=10.78+4.72*row+1.77*max(0,row-1)+1.73*rough+1.39*slow-min(3.9,xSide*xSide*.058)+drift;
    const h=s.length*(.82+.26*rough+.07*noise);
    let m=pool.add(1,tint,side<0?-.23:.08,row===0?1:0);
    for(let j=0;j<=64;j++){
      const k=j*12,u=j/64;
      const x=x0+p[k]+p[k+6]*slow+fast*p[k+9]+u*fast;
      const z=j ? floorAt(h*u+p[k+2]+p[k+8]*slow+p[k+11]*fast,.32):-.24;
      const dx=max(0,min(abs(x-a.x),abs(x-b.x))-.13-2.34*front*front);
      const r=s.radius+layer.side+1.26*size+.105;
      const depth=sqrt(max(0,r*r-dx*dx));
      const y=y0+.93*p[k+1]+slow*p[k+7]+fast*p[k+10]+.38*noise;
      const rearLift=side>0?s.height-z*(.26+.74*plan):z;
      const floor=(depth+front*(rearLift+(side>0?.093:0)*depth)+.72*front)/up;
      P[m++]=x;
      P[m++]=26+side*deflect(y,floor,.34);
      P[m++]=z;
      P[m++]=size*w;
    }
  }
}

// 두 고갈층 사이에서 움직이는 가닥. 앞뒤로 빠져나가는 순서와 출구가 다르다.
function channel(pool,view,strands) {
  const {P}=pool,{s,seed,mid,plan,wide}=view;
  // 막을 내려다보면 앞뒤에 둘씩 더 보인다. 단면 바깥으로 넘어간 가닥은 차츰 감춘다.
  for(let i=plan>0?-4:0;i<4;i++){
    const {phase,shape:p,noise,rough,tint,size,tip}=strands[146+i];
    const lane=(i+4)%4, sign=i%2?-1:1, side=lane<2?-1:1;
    const extra=i<0;
    // 긴 가닥은 틈이 충분히 벌어졌을 때 휜 채로 들어온다.
    // 가느다란 틈에 좌우 굽이를 눌러 넣으면 한동안 수직선이 된다.
    const soft=ease(12.5,17,s.length);
    // 원통 위로 막 넘어온 짧은 자유단은 먼저 작은 곡선을 그린다.
    // 충분히 자라면 안쪽으로 길게 건넌다.
    const partial=soft*(1-ease(22,31,s.length));
    const travel=1-ease(6.64+.33*lane+1.54*soft,8.58+.91*lane+(2.85-.32*lane)*soft,s.gap);
    const slow=sin(phase+s.clock*.88), fast=cos(phase*.73+s.clock*1.22);
    const radius=size*(.991-.047*(1-plan));
    const w=seed*(extra?plan:mix(1-ease(.55,.99,travel),1,plan));
    const width=max(.01,s.gap*.5-layer.side-1.36*radius-.282);
    const h=s.length*(.74+.25*rough+.09*noise+.08*wide);
    const y0=(lane-1.5)*(3.22+.31*plan)+.93*slow+(extra ? (i%2?1.54:-1.54) : 0);
    const bow=soft*(1-ease(1.25,3.72,width)*(1-.76*partial));
    const withdrawal=plan>0 ? 0 : travel*(30.3+4*i);
    let m=pool.add(1,tint,i===0?-.48:i===1?-.26:.04,2);
    for(let j=0;j<=64;j++){
      const u=j/64,k=j*12;
      const dx=sign*((extra?-1:1)*(1.95+.27*plan)+.78*slow)+mix(p[k],p[k+3],wide)+p[k+6]*slow+p[k+9]*fast;
      const dy=mix(p[k+1],p[k+4],wide)+p[k+7]*slow+p[k+10]*fast;
      const dz=mix(p[k+2],p[k+5],wide)+p[k+8]*slow+p[k+11]*fast;
      let z=j ? floorAt(h*u+dz,.37):-.24;
      const folded=.53*(dx-sign*1.46)+.61*p[k+9]-.43*p[k+7];
      // 끝만 젖히면 직각이 된다. 허리에서 시작한 굽이가 끝까지 이어지게 한다.
      let sweep=mix(dx*1.33/width,folded,bow);
      if(partial && u>.36){
        const turn=sign*(1.14*sin(10.85*(u-.84)+.35*slow+.81*noise)+.45*cos(18.6*u+phase));
        sweep=mix(sweep,.16*folded+turn,.88*partial*ease(.36,.65,u));
      }
      let x=width*Math.tanh(sweep);
      let y=y0+dy+withdrawal;
      if(plan && travel>0) {
        const outside=ease(.25,.97,travel);
        x=mix(x,dx+sign*(1.54+.92*noise),outside);
        const d=max(0,s.radius+s.gap*.5-abs(x)-.22);
        const wall=s.radius+layer.side+1.49*radius+.26;
        const entrance=(sqrt(max(0,wall*wall-d*d))+view.front*(side>0?s.height-z:z))/view.up;
        y=side*floorAt(side*y+travel*(6.98+1.78*rough),entrance-6.5*(1-ease(0,.49,travel)),1.54);
      }
      if(wide>0 && w>0){
        // 말단의 작은 굽이가 틈 밖에서 휘도록 한다.
        // 앞뒤로 물러나는 양을 빼고 원통 위로 휘는 시점을 정한다.
        // 그래야 원근이 바뀌는 순간에도 자유단이 옆으로 튀지 않는다.
        const cap=crown(view,y-withdrawal,layer.lid,1.46*radius+.35);
        const theta=ease(-2.3,5.5+1.47*noise,z-cap);
        const curl=ease(.24,1,theta);
        // 4장 끝과 5장의 자유단이 한 방향으로 선 채 따라가지 않게 한다.
        x+=theta*sign*(1-.64*partial)*(4.55+1.55*dy+.81*fast+1.59*noise)+curl*(1.85*tip[j*4]+1.64*dx);
        y+=curl*1.75*tip[j*4+1];
        z=mix(z,floorAt(z+curl*(1.43*tip[j*4+2]+1.46*cos(.76*x+phase+fast)),cap+.52+.43*slow,2.1),ease(0,.24,theta));
      }
      P[m++]=mid+x; P[m++]=26+y;
      P[m++]=z; P[m++]=radius*w;
    }
  }
}

export function section(pool,s,lens,{strands},small) {
  const seed=ease(.18,.946,s.pair)*(s.at===4 ? 1-ease(9.6,11.36,s.t):1);
  if(!seed)return;
  const view=sectionView(s,lens,seed);
  const maxX=min(51,lens.cx/lens.k+4);
  for(const side of [-1,1]){
    const post=s.post[side<0?1:2];
    for(let col=0;col<6;col++){
      if(col>1 && col*4.26+9+side*(post.x-lens.x)>maxX+3)continue;
      for(let row=0;row<6;row++){
        if(col>=2 && (small && row>3 || row===5 && col%2))continue;
        const id=(side<0?0:36)+col*6+row;
        outside(pool,view,strands[id],side,row,col);
        // 앞줄 사이와 뒷줄 사이에 독립된 뿌리를 심는다. 이웃 둘의 중간 높이에서 휘기 시작한다.
        if((row===0 || row===2 || row===4) && col<4 && (!small || col<3)){
          const extra=152+(side<0?0:12)+3*col+row/2;
          outside(pool,view,strands[extra],side,row+.51,col);
        }
      }
    }
  }
  banks(pool,view,strands,small);
  channel(pool,view,strands);
  // 표면의 반지름보다 짧은 꺾임을 이웃과 나눠 가진다. 고정된 양 끝은 건드리지 않는다.
  const {P}=pool;
  const edge=lens.guard;
  for(let k=0;k<pool.used;k++){
    const root=k*260;
    for(let j=1;j<=63;j++) {
      const m=root+4*j,l=j===1?4:8,r=j===63?4:8;
      const w=.24-.039*view.wide;
      for(let b=m;b<m+3;b++)P[b]+=w*(P[b-l]+P[b+r]-2*P[b]);
    }
    const smooth=.162-.073*view.wide;
    for(let j=root+4*61;j>=root+12;j-=4){
      for(let b=j;b<j+3;b++)P[b]+=smooth*(P[b-12]+P[b+12]-2*P[b]);
    }
    // 마디 한두 개 사이에서 방향이 반전되는 뾰족한 주름까지 부드럽게 잇는다.
    for(let j=root+4;j<root+256;j+=4){
      for(let b=j;b<j+3;b++)P[b]+=.398*(P[b-4]+P[b+4]-2*P[b]);
    }
    // 화면의 한쪽에서 굵기를 잘라 내면 끝이 허공에 떠 있는 가닥이 생긴다.
    // 그래프 가까이에서 휘는 구간을 조금 안으로 모으고, 바깥쪽 가닥은 통째로 줄인다.
    if(!small && edge<54){
      const d0=lens.dist+(P[root+1]-lens.y)*view.front-(P[root+2]-lens.z)*view.up;
      const off=Math.abs(P[root]-lens.x)*lens.dist/d0;
      const weight=1-ease(edge-4.8,edge+1.08,off);
      for(let j=root;j<=root+256;j+=4){
        const depth=lens.dist+(P[j+1]-lens.y)*view.front-(P[j+2]-lens.z)*view.up;
        const dx=P[j]-lens.x, anchor=depth/lens.dist, over=Math.abs(dx)/anchor-edge+5.4;
        if(over>0)P[j]=lens.x+Math.sign(dx)*anchor*(edge-5.4+5.4*over/sqrt(29.16+over*over));
        P[j+3]*=weight;
      }
    }
  }
}

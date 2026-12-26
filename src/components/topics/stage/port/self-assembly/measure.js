/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/measure.js by integration/port-topics.mjs. Edit it there. */
import { material, SHADE, RADIUS } from "./metal.js";
import { ease } from "./crystal.js";
import { i, math } from "../math.js";

export const FEW=21, MANY=59;
// 논문 005의 좋은 용매 모형. L은 바깥 부분을 폈을 때의 길이다.
export function lengths(f,w=1) {
  const R=.42*Math.sqrt(f);
  const remaining=1800/104.15-((R-RADIUS)/.252)**1.25;
  const r=RADIUS+(R-RADIUS)*w, l=3*RADIUS+(.256*remaining+.2-3*RADIUS)*w;
  return {r,l,y:l/r};
}

export function instruments(ctx,T,light,scene,rods) {
  const V=(...v)=>new T.Vector3(...v), C=s=>new T.Color(s);
  const {colors,dark}=ctx, hard=C(colors.hard), soft=C(colors.soft);
  const amber=C(dark?"#fad37d":"#c4820e");
  const base=C(colors.ground);
  const layer=document.createElement("canvas");
  layer.className="view";layer.setAttribute("aria-hidden","true");
  layer.style.pointerEvents="none";
  ctx.canvas.after(layer);
  const g=layer.getContext("2d");
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,16,12),material(T,light.common,`
    varying vec3 vN,vP,vColor;
    void main(){
      vN=normal;
      vP=(instanceMatrix*vec4(position,1.)).xyz;
      vColor=instanceColor;
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`,SHADE+`
    varying vec3 vN,vP,vColor;
    void main(){
      vec3 n=normalize(vN), e=normalize(cameraPosition-vP);
      gl_FragColor=finish(fibre(n,e,vColor,1.,1.,4.),1.,1.);
    }`),32);
  beads.frustumCulled=false;beads.renderOrder=7;
  scene.add(beads);
  const m=new T.Matrix4();
  function joint(p,r,c){
    if(r<=.05)return;
    const k=beads.count++;
    beads.setMatrixAt(k,m.makeScale(r,r,r).setPosition(p));
    beads.setColorAt(k,c);
  }
  const axisName=math(`<mrow style="color:var(--soft)">${i("λ")}</mrow>`);
  const X=f=>(f-FEW)/(MANY-FEW);
  let baseY=.24,slope=.411;
  const Y=v=>baseY+slope*(v-.60);
  let track=null;
  function graph(f){
    const x=X(f);
    if(track?.dot.isConnected&&track.x===x)return;
    if(!track?.dot.isConnected){
      const svg=ctx.canvas.parentElement.querySelector?.(".plot");
      const span=Math.max(40,(svg?.getBoundingClientRect().height||150)-38);
      baseY=ctx.small?Math.max(.31,26/span):.24;
      slope=ctx.small?Math.min(.406,(1+6/span-baseY)/1.63):.411;
      const curve=Array.from({length:101},(_,k)=>[k/100,Y(lengths(FEW+(MANY-FEW)*k/100).y)]);
      const trajectory={d:curve,color:colors.soft};
      const samples=[21.4,33.2,46.2,58.6].map(f=>({x:X(f),y:Y(lengths(f).y),color:f<40?colors.soft:colors.hard}));
      ctx.chart.draw({lines:[trajectory],dots:[...samples,{x,y:Y(lengths(f).y),color:colors.grip}],y:axisName});
      const dot=svg?.querySelector("circle:last-child");
      if(!dot)return;
      const {width,height}=svg.getBoundingClientRect();
      for(const sample of svg.querySelectorAll("circle"))sample.setAttribute("r",ctx.small?4.2:5.5);
      dot.setAttribute("r",ctx.small?7:9);
      track={dot,width,height};
    }
    track.x=x;
    track.dot.setAttribute("cx",15+(track.width-30)*x);
    track.dot.setAttribute("cy",38+(track.height-38)*(1-Y(lengths(f).y)));
  }
  function begin(){
    beads.count=0;
    if(layer.width!==Math.floor(ctx.W*ctx.dpr)||layer.height!==Math.floor(ctx.H*ctx.dpr)){
      layer.width=ctx.W*ctx.dpr;layer.height=ctx.H*ctx.dpr;track=null;
    }
    g.setTransform(ctx.dpr,0,0,ctx.dpr,0,0);
    g.clearRect(0,0,ctx.W,ctx.H);
  }
  function flush(){
    beads.visible=beads.count>0;
    if(beads.visible){beads.instanceMatrix.needsUpdate=true;beads.instanceColor.needsUpdate=true;}
  }
  function sign(s,p,size,color,alpha){
    if(alpha<.002)return;
    const x=p.x+ctx.W/2,y=ctx.H/2-p.y;
    g.globalAlpha=alpha;g.textAlign="center";g.textBaseline="middle";
    g.font=`600 ${size}px "NewCM Topics",serif`;
    g.lineWidth=size*.25;g.strokeStyle=colors.ground;g.lineJoin="round";
    g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y);g.globalAlpha=1;
  }

  function phaseName(p,name,opacity){
    if(opacity<.002)return;
    const size=ctx.small?17:23, color=name==="FCC"?colors.hard:colors.soft;
    g.globalAlpha=opacity;g.textAlign="center";g.textBaseline="middle";
    g.font='650 '+size+'px Pretendard,sans-serif';
    g.lineWidth=size*.24;g.strokeStyle=colors.ground;g.lineJoin="round";
    g.strokeText(name,p.x+ctx.W*.5,ctx.H*.5-p.y);
    g.fillStyle=color;g.fillText(name,p.x+ctx.W*.5,ctx.H*.5-p.y);g.globalAlpha=1;
  }
  function names({left,right,size,stack},w,alpha){
    const offset=stack?V(.62*size,.28*size):V(0,ctx.small?.54*size+7:.5*size+23);
    phaseName(left.clone().add(offset),"BCC",alpha*w);
    if(stack)offset.x*=-1;
    phaseName(right.clone().add(offset),"FCC",alpha*w);
  }
  function cellName(p,size,phase,alpha,stack){
    const label=p.clone().add(stack?V(-.68*size,0):V(0,ctx.small?.54*size+7:.5*size+23));
    label.y=Math.min(ctx.H*.5-(ctx.small?11:16),label.y);
    phaseName(label,"BCC",alpha*(1-ease(phase,.19,.48)));
    phaseName(label,"FCC",alpha*ease(phase,.52,.81));
  }

  // Trace the two regions on the open side, without drawing a closed skin.
  function regions(center,k,r,weight,f,core){
    const opacity=weight*ease(f,32,48);
    if(opacity<.002)return;
    const small=ctx.small, size=small?14:20, side=small?1.0:1.13;
    for(const j of [0,1]){
      // Track two repeats of the same strand, including the tilt of Au.
      const c=j?soft:hard, col=j?colors.soft:colors.hard;
      const strand=core.brush.list[6].steps;
      const knot=j?strand[12].clone():strand[3].clone().lerp(strand[4],ease(r,2.51,2.89));
      const reach=knot.applyQuaternion(core.spin).multiplyScalar(k).add(center);
      reach.z=6.6*k;
      const label=V(-(small?(j?4.64:.97):6.9)*k,(small?5.84+j*.75:1.15+2.91*j)*k,6.6*k).add(center);
      if(small){
        label.x=Math.max(label.x,-ctx.W*.5+30);
        if(!j)label.x=Math.max(label.x,center.x-4.64*k+56);
        label.y=Math.min(label.y,ctx.H*.5-size-1);
      }
      if(!small){
        label.x=Math.max(label.x,-ctx.W*.5+49);
        label.y=Math.min(label.y,ctx.H*.5-size-3);
      }
      const end=label.clone().add(V(small?0:1.97*size,small?-size*.74:0));
      if(label.y>ctx.H*.5-size)continue;
      const dir=end.clone().sub(reach).normalize();
      const lead=reach.clone().addScaledVector(dir,side*2);
      rods.add(lead,end,side+1.15,base,opacity*.89);
      rods.add(lead.clone().add(V(0,0,2)),end.clone().add(V(0,0,2)),side,c,opacity);
      joint(reach.clone().add(V(0,0,3)),side*2.72*opacity,c);
      sign(j?"SDPB":"CPB",label,size,col,opacity);
    }
  }

  function ruler(center,k,measure,alpha){
    if(alpha<=.002)return;
    const {r,l}=measure;
    const width=Math.max(ctx.small?1.54:2.7,k*.053);
    const at=(d,h=0,z=0)=>center.clone().add(V(-d*k,h,6.3*k+z));
    const tall=width*2.7;
    const mark=(a,b,c,size=width)=>{
      rods.add(a,b,size+1.35,base,alpha*.94);
      rods.add(a.clone().add(V(0,0,size+2)),b.clone().add(V(0,0,size+2)),size,c,alpha);
    };
    const tint=hard;
    mark(at(0),at(r),tint);mark(at(r),at(r+l),soft);
    for(const d of [0,r,r+l]){
      mark(at(d,-tall,width*2),at(d,tall,width*2),d===r+l?soft:tint,width*.63);
    }
    joint(at(0,0,4*width),width*1.32*alpha,tint);
    const z=ctx.small?Math.min(20,Math.max(16,2*k)):Math.min(37,Math.max(25,k*.48));
    const h=tall+.78*z;
    sign("𝑅",at(r*.5,h),z,colors.hard,alpha);
    sign("𝐿",at(r+l*.5,h),z,colors.soft,alpha);

  }
  return {begin,flush,graph,ruler,regions,names,cellName,invalidate(){track=null;},
    dispose(){layer.remove();beads.geometry.dispose();beads.material.dispose();beads.dispose();}};
}

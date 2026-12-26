/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/metal.js by integration/port-topics.mjs. Edit it there. */
import { makeBalls } from "./balls.js";

const N = 4096, row = N * 4, probe = N - 1;
export const radius = type => type === 2 ? 2.45 : type ? .346 : .49;
const clamp = x => Math.max(0,Math.min(1,x));
const ease = x => (x=clamp(x),x*x*(3-2*x));

/* 실제 거리로 깊이를 정한다. 투명한 가장자리에서만 그리기 순서가 필요하다. */
export function studio(ctx,T,scene,camera,model,plate=false) {
  const spheres=makeBalls(T,scene,N,model,ctx.small,plate), {data:d,U,seq}=spheres;
  const X=new Float32Array(N), Y=new Float32Array(N), visible=new Int32Array(N);
  const probeIds=new Int32Array(40),probeD=new Float32Array(40);
  const ids=new Int32Array(10),distances=new Float32Array(10);
  const cells=new Int32Array(64*64), link=new Int32Array(N), depths=new Float64Array(N);
  let linked=false;
  let n=0, count=0, bottom, scale, e, px, py, size, cam, from, oldProbe, blend=1, actual;
  const aim=new T.Matrix4(),rotation=new T.Matrix4();
  const orientation=new T.Matrix4();
  if(model.lighting){
    orientation.makeRotationX(model.lighting[0]).multiply(rotation.makeRotationZ(model.lighting[1]));
  }
  U.uGround.value.fromArray(new T.Color(ctx.colors.ground).convertLinearToSRGB().toArray());

  function start(goal,change,mix,bounds,ratio,edge=ctx.H) {
    if(change) {
      from=mix<1?cam:null; oldProbe=from?actual:null;
    }
    blend=from ? ease(mix) : 1;
    cam={...goal};
    if(blend<1) for(const k of Object.keys(goal)) cam[k]=from[k]+(goal[k]-from[k])*blend;
    n=count=0; if(!linked)cells.fill(-1); size=0; actual=null;
    const {x,y,s,cx,cy,tilt}=cam, a=tilt*Math.PI/180;
    const dist=ctx.H/(2*s*Math.tan(camera.fov*Math.PI/360));
    camera.position.set(x,y-dist*Math.sin(a),dist*Math.cos(a)); camera.up.set(0,Math.cos(a),Math.sin(a));
    camera.lookAt(x,y,0); camera.rotateZ(-cam.bank); camera.near=.28*dist; camera.far=dist*2.6;
    camera.setViewOffset(ctx.W,ctx.H,ctx.W/2-cx,ctx.H/2-cy,ctx.W,ctx.H);
    camera.updateMatrixWorld(); e=camera.matrixWorldInverse.elements; scale=s*dist;
    // 확대와 기울기 변화가 있어도 같은 표본 안에서는 스튜디오가 제자리에 있다.
    aim.makeRotationZ(goal.bank).multiply(rotation.makeRotationX((tilt-goal.tilt)*Math.PI/180))
      .multiply(rotation.makeRotationZ(-cam.bank));
    U.uBasis.value.setFromMatrix4(aim.premultiply(orientation));
    U.uUp.value.set(e[8],e[9],e[10]); U.uX.value.set(e[0],e[1],e[2]); U.uY.value.set(e[4],e[5],e[6]);
    U.uRes.value.set(ctx.W*ratio,ctx.H*ratio);
    U.uDistance.value=dist;
    U.uGlyphCount.value=0;
    U.uClear.value.set(...bounds).multiplyScalar(ratio);
    bottom=Math.min(ctx.H,edge+12);
    U.uSoft.value.set(ctx.W*(ctx.small?.54:.24),Math.min(ctx.H*.16,ctx.small?52:156)).multiplyScalar(ratio);
    U.uR.value=.001; U.uP.value.set(0,0,100);
  }

  function put(i,x,y,z,r,type,blue,alpha,quiet,id=0,side=0,load=0) {
    const a=e[0]*x+e[4]*y+e[8]*z+e[12], b=e[1]*x+e[5]*y+e[9]*z+e[13];
    const c=e[2]*x+e[6]*y+e[10]*z+e[14], f=-scale/c;
    const sx=cam.cx+a*f,sy=cam.cy-b*f,m=(r+1.3)*f;
    if(!plate&&i!==probe&&(alpha<.003 || sx< -m || sx>ctx.W+m || sy< -m || sy>bottom+m))return;
    const o=4*i;
    d[o]=a; d[o+1]=b; d[o+2]=c; d[o+3]=r;
    if(linked){
      if(i!==probe)n++;
    }else{
      d[o+row]=type; d[o+row+1]=blue; d[o+row+2]=alpha; d[o+row+3]=(id*37%101)/100;
      d[o+4*row]=quiet;
      d[o+4*row+2]=side; d[o+4*row+3]=load;
      X[i]=x;Y[i]=y;
      if(i!==probe) {
        const cell=(32+Math.floor(x/1.68))+64*(32+Math.floor(y/1.68));
        link[i]=cells[cell];cells[cell]=i;
        visible[n++]=i;
      }
    }
    // 화면 밖의 이웃도 반사와 그늘에는 참여하되 그릴 목록에는 넣지 않는다.
    const border=r*1.34*f+3;
    if(sx>=-border&&sx<=ctx.W+border&&sy>=-border&&sy<=bottom+border&&!(plate&&model.hidden.has(id)))
      depths[count++]=Math.round((a*a+b*b+c*c-r*r)*64)*N+i;
  }
  function atom(x,y,z,type,blue=0,alpha=1,quiet=0,id=0,side=0,load=0) {
    if(n>=probe) return;
    const radius=model.radius[type]??(model.radius[0]+(model.radius[1]-model.radius[0])*type);
    put(n,x,y,z,radius,type,blue,alpha,quiet,id,side,load);
  }
  function bead(x,y,z=.04,alpha=1) {
    const p=oldProbe;
    if(blend<1 && p) { x=p.x+(x-p.x)*blend; y=p.y+(y-p.y)*blend; z=p.z+(z-p.z)*blend; }
    px=x; py=y; actual={x,y,z}; size=alpha;
    put(probe,x,y,z,model.radius[2],2,0,alpha,0);
    U.uR.value=model.radius[2]*ease(alpha); U.uP.value.set(d[4*probe],d[4*probe+1],d[4*probe+2]);
  }

  function finish(){
    if(!actual && oldProbe && blend<1) {
      const {x,y,z}=oldProbe; bead(x,y,z,1-blend); actual=null;
    }
    // 고정된 표지에서는 원자 번호와 이웃 목록을 유지한다. 각 원자와
    // 탐침의 좌표, 반사광이 부딪히는 곳과 가림은 움직일 때마다 다시 구한다.
    if(!linked){
      updateLinks();
      linked=plate;
    }
    const sorted=depths.subarray(0,count).sort();
    for(let j=0;j<count;j++) seq[j]=sorted[count-1-j]&(N-1);
    spheres.commit(count);
  }
  function updateLinks(){
    const near=U.uNear.value.fill(-1),limit=ctx.small?5:8,cap=ctx.small?22:36;
    probeD.fill(1.52);probeIds.fill(-1);
    U.uBudget.value=limit;U.uProbeBudget.value=cap;
    for(let k=0;k<n;k++){
      const i=visible[k], x=X[i],y=Y[i],o=4*i;
      if(size>.02 && d[4*row+o]<1.5 && (x-px)**2+(y-py)**2<22){
        const k0=4*probe;
        const gap=Math.sqrt((d[o]-d[k0])**2+(d[o+1]-d[k0+1])**2+(d[o+2]-d[k0+2])**2)-d[o+3]-model.radius[2];
        insert(probeIds,probeD,cap,gap,i);
      }
      neighbors(x,y,d[o],d[o+1],d[o+2],d[o+3],i,limit);
      for(let j=0;j<8;j++) d[(j<4?2:3)*row+o+(j&3)]=ids[j];
      d[o+4*row+1]=distances[limit];
    }
    near.set(probeIds.subarray(0,cap));
    U.uProbeLimit.value=probeD[cap];
    if(!plate && size>.002){
      // 탐침 주위의 입자를 방위각으로 묶는다. 광선 하나가 지나는 부채꼴과
      // 양옆 부채꼴을 함께 검사하므로 경계를 지날 때 이웃이 사라지지 않는다.
      const sectors=U.uSectors.value;
      sectors.fill(-1);
      for(let k=0;k<cap && near[k]>=0;k++){
        const id=near[k],a=Math.floor(Math.atan2(Y[id]-py,X[id]-px)*16/Math.PI);
        for(let j=-2;j<=2;j++){
          const base=((a+j+32)%32)*9;
          for(let r=base;r<base+9;r++)if(sectors[r]<0){sectors[r]=id;break;}
        }
      }
    }
  }

  function insert(order,ds,limit,gap,i){
    if(gap>=ds[limit])return;
    let j=limit;
    while(j>0 && ds[j-1]>gap){ds[j]=ds[j-1];order[j]=order[j-1];j--;}
    ds[j]=gap;order[j]=i;
  }
  function neighbors(x,y,a,b,c,r,i,limit){
    const cell=32+Math.floor(x/1.68)+64*(32+Math.floor(y/1.68));
    ids.fill(-1);distances.fill(.68);
    for(let v=cell-64;v<=cell+64;v+=64)for(let u=v-1;u<=v+1;u++){
      for(let h=cells[u];h>=0;h=link[h]){
        if(h===i || (i>=0&&d[i*4+4*row+2]!==d[h*4+4*row+2]))continue;
        const j=h*4,radius=d[j+3]+r,dx=a-d[j],dy=b-d[j+1],dz=c-d[j+2];
        const square=dx*dx+dy*dy+dz*dz;
        if(square>(radius+distances[limit])**2)continue;
        insert(ids,distances,limit,Math.sqrt(square)-radius,h);
      }
    }
  }
  // 접점의 화살표에도 가장 가까운 세 원자가 비친다.
  function wireNeighbors(x,y,z,r){
    neighbors(x,y,e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],
      e[2]*x+e[6]*y+e[10]*z+e[14],r,-1,3);
    return [ids[0],ids[1],ids[2],distances[3]];
  }
  const tube=(points,col)=>spheres.tube(points,col,wireNeighbors);
  function vector(x,y,z,length,thickness,color,opacity=1) {
    const l=Math.abs(length), f=Math.sign(length);
    if(l*cam.s<3)return;
    const index=U.uGlyphCount.value;
    if(index<24){
      U.uGlyphs.value.set([e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],
        length,opacity*ease(l*cam.s/8)],4*index);
      U.uGlyphCount.value++;
    }
    const r=Math.min(l/5,thickness), head=Math.min(.5*l,r*4.6);
    const points=[[0,.05],[r*.22,.94],[r*.46,1],[l-head,1],[l-head+.004,2.45],
      [l-head+.12*r,2.55],[l-.12*r,.13],[l,.01]];
    tube(points.map(([a,b])=>[x+f*a,y,z,b*r,opacity*ease(l*cam.s/8)]),color);
  }
  return {U,start,atom,bead,finish,vector,tube,hide:()=>spheres.commit(0),
    get view(){return cam;},dispose(){spheres.dispose();}};
}

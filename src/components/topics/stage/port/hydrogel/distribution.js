/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/distribution.js by integration/port-topics.mjs. Edit it there. */
// 전원자 좌표를 투영해 얻은 분포를 고정한다. 파란 곡선의 위치와 폭은 장면의 길이·각도와 함께 움직인다.
export function comparison(layer,ctx){
  const canvas=document.createElement("canvas");
  canvas.style.cssText="position:absolute;translate:-50% -50%;pointer-events:none";
  layer.append(canvas);
  const g=canvas.getContext("2d");
  let lastLength=-1,lastAngle=-1,lastPhase=-1;
  return function update(out,alpha){
    const m=out.compare;
    canvas.hidden=!m;
    if(!m)return;
    const {room,small,dark}=ctx;
    const w=Math.min(m.narrow?282:390,room.w*(m.narrow ? .78 : .31));
    const h=Math.min(m.narrow?142:239,room.h*(m.narrow ? .40 : .62));
    const x=m.narrow?out.cx:out.cx+room.w*.305;
    const y=m.narrow?out.cy+room.h*.265:out.cy;
    const font=small?16:Math.min(23,Math.max(18,ctx.W*.0156));
    const style=canvas.style;
    style.left=x+"px";style.top=y+"px";style.opacity=alpha*m.fit;
    if(canvas.width!==Math.ceil(2*w)||canvas.height!==Math.ceil(2*h)){
      canvas.width=Math.ceil(2*w);
      canvas.height=Math.ceil(2*h);
      style.width=w+"px";style.height=h+"px";
    }else if(m.lengthFit===lastLength&&m.angleFit===lastAngle&&m.phase===lastPhase)return;
    lastLength=m.lengthFit;lastAngle=m.angleFit;lastPhase=m.phase;
    g.setTransform(2,0,0,2,0,0);
    g.clearRect(0,0,w,h);
    const model=dark?"#92d3ff":"#0c467e",target=dark?"#ffb994":"#a83b1b";
    const text=dark?"#f9f4eb":"#152d39";
    const bottom=h-font*1.6;
    const top=font*1.48;
    g.font="590 "+font+"px Pretendard, sans-serif";
    g.textBaseline="middle";
    g.lineJoin=g.lineCap="round";
    g.textAlign="center";
    for(const [name,c,d] of [["All-atom",target,.254],["MARTINI",model,.745]]){
      g.fillStyle=c;
      g.fillText(name,d*w,font*.63);
    }
    g.strokeStyle=text;g.globalAlpha=.55;g.lineWidth=1.35;
    g.beginPath();g.moveTo(8,top);g.lineTo(8,bottom);g.lineTo(w-8,bottom);g.stroke();
    for(const [key,caption,factor,show] of [["length","Bond length",m.lengthFit,1-m.phase],["angle","Bond angle",m.angleFit,m.phase]]){
      if(show<.001)continue;
      g.globalAlpha=Math.max(0,show*2-1);
      g.fillStyle=text;g.fillText(caption,.5*w,h-.62*font);
      g.globalAlpha=show;
      const samples=ctx.close[key];
      // 두 분포가 일치해도 실선 위의 점선이 끝까지 남는다.
      for(let j=1;j>=0;j--){
        const delta=j?1-factor:0;
        g.beginPath();
        for(let i=0;i<samples.length;i++){
          const a=i/(samples.length-1);
          const xp=.68+(a-.68)*(1+.27*delta)-.312*delta;
          if(xp<0||xp>1)continue;
          const yp=samples[i]*(1-.16*delta);
          g.lineTo(8+xp*(w-16),bottom-(bottom-top)*yp);
        }
        g.strokeStyle=j?model:target;
        g.lineWidth=j?(small?3.3:4.45):(small?2.4:3.35);
        if(!j)g.setLineDash([5,8]);
        g.stroke();
        g.setLineDash([]);
      }
    }
    g.globalAlpha=1;
  };
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/budget.js by integration/port-topics.mjs. Edit it there. */
// 넓은 화면은 재생 도중에 표본 수를 바꾸지 않는다. 1440×900, 화소비 2에서는
// 모든 프레임을 2880×1800으로 그린다. 좁은 화면에서는 기기 부하를 따라간다.
export function budget(ctx,renderer) {
  const gl=renderer.getContext?.();
  const timer=(ctx.small || ctx.gpuProbe) && gl?.getExtension("EXT_disjoint_timer_query_webgl2");
  const pending=[];
  let quality=0, normal=1, slow=0, quick=0, tick=0, fixed=false, current=null;
  function setScale() {
    const ratio=Math.max(1,normal*[1,.85,.73][quality]);
    if(renderer.setPixelRatio && renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  }
  function pace(ms) {
    if(ms>5.68){slow++;quick=0;}
    else if(ms<2.4){quick++;slow=Math.max(0,slow-1);}
    else {quick=0;slow=Math.max(0,slow-1);}
    // CPU에서 가닥과 이웃을 정하고 명령을 보낼 시간도 남겨 둔다.
    if(slow>=4 && quality<2)quality++;
    else if(quick>=48 && quality>0)quality--;
    else return;
    slow=quick=0;
    setScale();
  }
  function read() {
    if(!pending.length)return;
    if(gl.getParameter(timer.GPU_DISJOINT_EXT)){
      for(const p of pending)gl.deleteQuery(p.q);
      pending.length=0;
      return;
    }
    while(pending.length && gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {q,index,log,level,track}=pending.shift();
      const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
      gl.deleteQuery(q);
      if(log && index>=0)log[index]=ms;
      if(track && !fixed && level===quality && ms>0)pace(ms);
    }
  }
  return {
    resize(){
      normal=Math.min(Math.max(ctx.dpr,1.5),Math.sqrt(5184000/(ctx.W*ctx.H)));
      slow=quick=quality=0;
      setScale();
    },
    update(freeze){
      fixed=!ctx.small || freeze;
      if(!timer)return;
      if(ctx.gpuProbe || tick%4===0)read();
    },
    begin(){
      if(!timer)return;
      const probe=ctx.gpuProbe;
      const track=tick++%4===0 && !fixed;
      if(!track && !probe || pending.length>=6)return;
      const q=gl.createQuery();
      if(!q)return;
      current={q,index:probe?.index,log:probe?.log,level:quality,track};
      gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
    },
    end(){
      if(!current)return;
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      pending.push(current);
      current=null;
    },
    read,
    dispose(){for(const p of pending)gl.deleteQuery(p.q);pending.length=0;}
  };
}

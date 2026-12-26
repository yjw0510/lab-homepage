/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/scene.js by integration/port-topics.mjs. Edit it there. */
import { contactLens } from "./pair-focus.js";
import { shelter } from "./crowd.js";
/* 자기조립. 초와 사슬 수로 장면을 정하므로 같은 시각으로 돌려도 같은 위치가 나온다. */
import { studio, Gold } from "./metal.js";
import { Filaments } from "./brush.js";
import { crystal, ease, lerpScale } from "./crystal.js";
import { dense, spacing } from "./contact.js";
import { mirror } from "./reflection.js";
import { microscope, Struts } from "./optics.js";
import { instruments, lengths, FEW, MANY } from "./measure.js";

const seconds=[15.6,15.3,16,23,15.5];
const elapsed=seconds.map((_,i)=>seconds.slice(1,i).reduce((a,b)=>a+b,0));
const more=[[0,46],[.85,46],[3.25,FEW],[7.22,FEW],[14.45,MANY],[seconds[2],MANY]];
const tour=[[0,MANY],[5.8,MANY],[8.65,43.8],[10.25,36.1],[12.76,FEW],
  [14.16,FEW],[16.68,35.9],[18.83,44.1],[21.78,MANY],[seconds[3],MANY]];
function sweep(u,at){
  const list=at===2?more:tour, t=seconds[at]*u;
  let j=1;
  while(j<list.length-1 && t>list[j][0])j++;
  const [a,x]=list[j-1],[b,y]=list[j];
  return (x+(y-x)*ease(t,a,b)-FEW)/(MANY-FEW);
}

export default {
  light:{gold:"#8a5a12",hard:"#425d70",soft:"#745399",grip:"#e9b949",chain:"#a6b6c1",tip:"#ad9bbe"},
  dark:{gold:"#e9b949",hard:"#b0c8d8",soft:"#c6b4d6",grip:"#e9b949",chain:"#a7bac8",tip:"#c1b5d3"},
  seconds,chart:[3],cover:{hold:.72,fade:1.06,text:5.94,zoom:[50,50,1]},
  hand:{scenes:[2,3],min:FEW,max:MANY,value:FEW,sweep,
    format:(v,lang)=>(lang==="en"?["Low","Intermediate","High"]:["적음","중간","많음"])[v<32?0:v<48?1:2]},
  async setup(ctx){
    const {T,renderer,camera,scene}=await ctx.three({fov:15});
    const {lerp,colors}=ctx;
    const light=await studio(ctx,T,renderer);
    const V=(...a)=>new T.Vector3(...a),common=light.common;
    Object.assign(common,{uDistance:{value:0},uTime:{value:0},uFibre:{value:new T.Color(colors.chain)},
      uLavender:{value:new T.Color(colors.tip)}});
    const metal=new Gold(T,light,2,1);
    const rods=new Struts(T,light,ctx), lensField=microscope(T,light,scene);
    const cores=[0,1].map(side=>{
      const brush=new Filaments(T,light,side,ctx.small);
      const reflection=mirror(T,renderer,camera,light,brush,ctx);
      const spin=new T.Quaternion(),origin=V();
      scene.add(brush.mesh,brush.hero);
      return {brush,reflection,spin,origin};
    });
    scene.add(metal.mesh,rods.mesh);
    const lensPair=contactLens(T,ctx,renderer,camera,scene,cores,metal),occlude=shelter();
    const set=crystal(ctx,T,scene,light,rods,renderer,camera);
    for(const core of cores)set.attach(core.brush.rear,core.brush.hero);
    const tool=instruments(ctx,T,light,scene,rods);
    const holder=ctx.canvas.parentElement;
    // 표지와 캔버스의 알파를 합해야 초점 밖 가장자리도 전환 중에 짙어지지 않는다.
    const cover=holder.querySelector?.('img.cover');
    if(cover){holder.style.isolation='isolate';cover.style.mixBlendMode='plus-lighter';}
    const euler=new T.Euler();
    const say=holder.querySelector?.(".say"),tabs=holder.querySelector?.(".tabs"),deck=holder.querySelector?.(".box");
    const toWorld=(x,y)=>V(x-ctx.W/2,ctx.H/2-y);
    let state=null,prev=null,room,box;
    // 되풀이할 때 두 가지 시료를 걷은 뒤 새 실험의 결정으로 들어간다.
    // 직전 장면을 한 번 담아 두면 원근이 달라져도 마지막 두 격자가 일그러지지 않는다.
    const lastFrame=new T.WebGLRenderTarget(1,1);
    function prepareTransition(){
      const dim=Math.min(1.25,ctx.dpr);
      lastFrame.setSize(Math.ceil(ctx.W*dim),Math.ceil(ctx.H*dim));
      return dim;
    }
    const dissolve=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:false,
      uniforms:{previous:{value:lastFrame.texture},weight:{value:0}},
      vertexShader:"varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader:`varying vec2 st; uniform sampler2D previous; uniform float weight;
        void main(){gl_FragColor=weight*texture2D(previous,st);}`
    }));
    dissolve.visible=false;dissolve.renderOrder=20;dissolve.frustumCulled=false;
    // The outgoing lattices can fade over the cached cover on repeat.
    // No geometry in the opening moves until well after the fade.
    dissolve.layers.enable(1);
    scene.add(dissolve);
    // From the end of setup until the first flex the geometry, light and
    // viewpoint are stationary. Reuse that exact framebuffer at native DPR.
    // Recapture it after a resize.
    const still=new T.Mesh(dissolve.geometry,new T.ShaderMaterial({
      vertexShader:dissolve.material.vertexShader,fragmentShader:dissolve.material.fragmentShader,
      uniforms:{previous:{value:null},weight:{value:1}},blending:T.NoBlending,
      premultipliedAlpha:true,depthTest:false,depthWrite:false
    }));
    still.layers.set(1);still.frustumCulled=false;
    scene.add(still);
    let stillFrame=null,copyOpening=false;
    const onRendered=scene.onAfterRender;
    scene.onAfterRender=function(...args){
      onRendered?.apply(this,args);
      if(!copyOpening||renderer.getRenderTarget())return;
      copyOpening=false;
      const {width,height}=renderer.domElement;
      stillFrame?.dispose();
      stillFrame=new T.FramebufferTexture(width,height);
      renderer.copyFramebufferToTexture(stillFrame);
      still.material.uniforms.previous.value=stillFrame;
    };
    function layout(at){
      room={...ctx.room};
      const panel=holder.querySelector?.('.panel'),chart=holder.querySelector?.('.graph');
      if(ctx.small){
        const compact=at===3?Math.min(51,Math.max(0,181-room.h-room.y)):0;
        if(panel&&chart){
          panel.style.paddingTop=compact?compact+'px':'';
          chart.style.height=compact?(130-compact)+'px':'';
        }
        room.h+=compact;
        box=[ctx.W+50,room.y+room.h+6+(at===3?16:0)];
      }else{
        // The chart occupies the lower right only. Measure in stage coordinates
        // after the common layout has set the deck height and the panel state.
        if(panel&&chart){panel.style.paddingTop='';chart.style.height='';}
        const floor=ctx.texts?.[at]?.y??room.y+room.h+10;
        room.floor=floor;
        room.right=panel?.offsetWidth||ctx.W*.31;
        room.ledge=floor-(at>=2&&at<=3?(panel?.offsetHeight||(at===2?84:208)):0);
        box=[ctx.W,floor];
      }
      tool.invalidate();
    }

    function shot(s) {
      const {at,t,touched,value}=s, {x,y,w,h}=room, narrow=ctx.small;
      const cx=x+w*.5,cy=y+h*.5, k=Math.min(w,h)/10.7;
      const S={at,t,clock:t+elapsed[at],book:0,perspective:0,field:0,rx:0,ry:0,alpha:0,scale:k,x:cx,y:cy,
        f:value,spin:0,open:0,macro:0,roll:0,inspect:0,pull:0,tape:0,cell:0,pair:0,apart:0};
      if(at===0 || at===4){
        S.book=1;S.perspective=at===0?1-ease(t,1.86,6.34):0;
      }else if(at===1){
        const focus=ease(t,.5,5.96),model=ease(t,3.48,5.94),detail=ease(t,6.1,9.5);
        S.field=1-model;S.macro=1;
        S.rx=Math.min(w*.49,h*.98);S.ry=Math.min(h*.5,w*.55);
        const view=lerpScale(S.ry/18.5,Math.min(w/10.35,h/10.77),focus);
        S.alpha=ease(t,3.34,4.72);
        S.scale=lerpScale(view,narrow?Math.min(w/6.22,h/3.85):Math.min(w/8.21,h/3.92),detail);
        S.x=cx-(narrow?2.64:1.54)*S.scale*detail;S.y=cy+(narrow?.36:.30)*S.scale*detail;
        S.roll=-.35*detail;
        S.spin=-.043*detail*Math.sin(.65*(t-9.5));
        S.f=46;
        S.inspect=detail;
      }else if(at===2){
        const pan=touched?1:ease(t,.46,3.42);
        S.alpha=1;
        S.open=touched?1:ease(t,0,1.72);
        S.macro=touched?0:1-ease(t,.4,2.48);
        S.pair=touched?1:ease(t,.65,2.52);
        S.apart=touched?0:(1-ease(t,2.37,5.95))*3.85;
        const half=.5*(spacing(value)+S.apart);
        // The reclining and upright brushes have different silhouettes.
        // Keep both particles large, using the room above the slider as well.
        const rise=ease(value,22,41),settle=ease(value,48,59);
        let close=Math.min(w/20.8,h/12.62)*(1+.17*(1-ease(value,21,32))*pan);
        let centre=cx;
        if(!narrow){
          const span=7.20+3.68*rise-.97*settle;
          const width=14.83+3.0*rise-.83*settle+S.apart;
          const tall=ease(h/w,.384,.53);
          const shift=44*ease(value,31,45)*tall-32*(1-tall);
          centre+=shift;
          const trial=Math.min((w-2*Math.abs(shift))/width,h/span);
          const overhang=(ctx.W-room.right-centre)/Math.max(1,trial);
          const spare=Math.max(26*tall,17*ease(overhang,3.45,4.35)+58*ease(overhang,4.45,6.20));
          const free=Math.min(h+5,room.ledge-y-1+spare);
          close=Math.min((w-2*Math.abs(shift))/width,free/span);
          S.y=cy+.5*pan*(free-h);
        }
        S.scale=lerpScale(Math.min(w/10.3,h/11.55),close,pan);
        S.x=cx+pan*(centre-cx-half*S.scale);
        S.spin=.095*Math.sin(t*.64)*pan;
      }else{
        S.alpha=S.open=S.pair=1;
        const manual=touched||ctx.still;
        S.pull=manual?1:ease(t,.44,2.82);
        S.tape=manual?1:ease(t,1.29,3.04);
        const compare=manual?1:ease(t,3.78,5.62);
        S.cell=manual?1:ease(t,4.12,5.69);
        // 긴 화면에서는 접촉면을 위에 크게 두고 그 아래의 격자가 그래프로 이어지게 한다.
        if(narrow){
          const stack=h>Math.min(w*.62,215);
          const lift=Math.max(0,y-(stack?13:7)), height=h+lift;
          const span=w*lerp(1,stack?.837:.61,compare);
          S.y=cy-lift*.5-(stack?.235*height*compare:0);
          S.scale=Math.min(span/20.7,height*(stack?1-.422*compare:1)/12.32);
          S.x=x+span*.5+(.48*S.pull-.5*spacing(value))*S.scale;
          S.cellX=x+w*(stack?.737:.817);
          S.cellY=stack?y+h-.207*height:S.y+9;
          S.cellSize=stack?Math.min(height*.472,w*.555):Math.min(w*.338,(height-22)*.90);
          S.stack=stack;
        }else{
          // The ruler belongs to the specimen. The unit cell and the graph
          // share the second column, one above the other.
          const peak=ease(value,27,43)*(1-ease(value,48,59));
          const upright=ease(value,24,40);
          S.scale=Math.min((w+8)/(16.82+1.1*upright+.63*peak),h/(8.24+1.76*upright+.95*peak));
          S.x=cx+((1.18-.55*upright)*S.pull-.5*spacing(value))*S.scale;
          const right=room.right||ctx.W*.31, head=room.ledge||h-190;
          const beside=right>1.47*head;
          S.cellX=ctx.W-.5*right+(beside?19:0);
          S.cellY=head*.5+(beside?0:18);
          S.cellSize=Math.max(46,Math.min(right-(beside?88:38),head-(beside?16:55)));
          S.stack=beside;
        }
        S.spin=.076*Math.sin(.64*(t+seconds[2]))*(1-S.pull*.3);
      }
      return S;
    }
    function transition(S,mix){
      if(!prev)return S;
      const w=mix,old=prev.state;
      if(w>=1){prev=null;return S;}
      for(const key of ["x","y","scale","f","alpha","spin","pair","apart","open","pull","field","tape",
        "perspective","macro","roll","inspect","book","cell"]){
        if(!old.alpha && (S.alpha||S.field) && ["x","y","scale","f"].includes(key))continue;
        if(!S.alpha && old.alpha && ["x","y","scale","f"].includes(key)){S[key]=old[key];continue;}
        S[key]=lerp(old[key],S[key],w);
      }
      if(!S.rx){S.rx=old.rx;S.ry=old.ry;}
      return S;
    }
    function lens(S) {
      const {W,H,dpr}=ctx,d0=Math.max(W/45.6,H/28.5)*66;
      const d=d0/lerp(.034,1,S.perspective);
      camera.position.set(0,0,d);
      camera.fov=Math.atan(.5*H/d)*360/Math.PI;
      camera.near=.22*d;camera.far=2*d;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      common.uDistance.value=d;
      // Wide screens have a translucent deck. The full field remains
      // visible through it. Phones still need the clear text area.
      common.uCurtain.value=ctx.small?(S.at===2?ease(S.inspect,0,.18):S.inspect):0;
      common.uBox.value.set(...box,S.perspective,ctx.W);
      common.uSmall.value=ctx.small?1:0;
      common.uScreen.value.set(H*dpr,dpr);
      common.uTime.value=S.at===4?S.t-seconds[4]:S.at===0?Math.max(0,S.t-1.85):S.t;
    }
    const worldCenter=V();
    function render(s){
      if(s.touched && (s.at===2||s.at===3))prev=null;
      const S=transition(shot(s),s.mix);
      if(dissolve.visible){
        if(s.at===0)S.book=s.mix;
        if(s.at===4)S.book=ease(s.mix,.08,1);
        if(s.at===1)S.field*=ease(s.mix,0,1);
        dissolve.material.uniforms.weight.value=1-s.mix;
        if(s.mix>=1)dissolve.visible=false;
      }
      camera.layers.set(0);
      lens(S);
      if(say&&tabs){
        const intro=S.at===0&&!ctx.still?ease(S.t,5.75,6.26):1;
        const vis=intro===1?"":String(intro);
        if(say.style.opacity!==vis)say.style.opacity=vis;
        if(tabs.style.opacity!==vis)tabs.style.opacity=vis;
        if(deck&&deck.style.opacity!==vis)deck.style.opacity=vis;
      }
      tool.begin();
      const {at,t,scale:k,alpha}=S;
      const holding=at===0&&t<=1.85&&!prev;
      copyOpening=false;
      if(holding&&renderer.copyFramebufferToTexture){
        const {width,height}=renderer.domElement;
        if(stillFrame&&stillFrame.image.width===width&&stillFrame.image.height===height){
          still.material.uniforms.weight.value=S.book;
          camera.layers.set(1);
          state=S;
          return;
        }
        // After resizing mid-fade, never bake the departing lattice into the cache.
        copyOpening=!dissolve.visible;
      }
      if(S.book>.001){
        const current=at===0||at===4, book=current?S:prev.state;
        const ending=book.at===4;
        const layout=set.bookend(current?room:prev.room,book.t,ending,S.book,seconds[4]);
        if(current)tool.names(layout,ending?ease(t,9.1,11.2):ease(t,10.8,12.3),S.book);
      }
      lensField.set(toWorld(S.x,S.y),S.rx,S.ry,k,S.field);
      const f=Math.max(FEW,S.f), measure=lengths(f);
      for(let side=0;side<2;side++){
        const {origin,spin,brush}=cores[side];
        const opacity=alpha*(side?S.pair:1);
        origin.copy(toWorld(S.x+side*(spacing(f)+S.apart)*k,S.y));
        spin.setFromEuler(euler.set(S.spin,0,S.roll+side*Math.PI,"ZXY"));
        if(opacity>.002){
          const q=spin.clone().multiply(brush.basis);
          metal.add(origin,q,k,42+side,1,opacity,S.f);
        }
        brush.set({origin,spin,scale:k,f:S.f,time:S.clock,open:S.open,inspect:S.inspect,
          pull:S.pull,opacity,limit:measure.r+measure.l,pair:S.pair,apart:S.apart,macro:S.macro,spot:1+17*ease(t,8.1,13.7)});
      }
      metal.flush();
      if(alpha>.002)occlude(cores);
      const {origin}=cores[0];
      if(at===2)tool.regions(origin,k,measure.r,S.open*ease(S.pair,.85,1),S.f,cores[0]);

      if(at===3 && S.tape>.001)tool.ruler(origin,k,measure,S.tape*alpha);
      if(at===3&&!s.warming)tool.graph(f);
      const comparing=S.cell>.001 && at===3;
      if(comparing){
        const panel=S;
        // 두 실험 시료 사이에서만 전환한다. 손으로 멈춘 화면에는 하나의 배열만 남긴다.
        const dissolveCell=ease(dense(f),.53,.99);
        const phase=s.touched||ctx.still?Number(dissolveCell>=.5):dissolveCell;
        const pos=toWorld(panel.cellX,panel.cellY);
        const size=panel.cellSize;
        set.experiment(pos,size/(ctx.small?21.35:23.6),f,phase,t,S.cell);
        if(at===3)tool.cellName(pos,size,phase,S.cell,S.stack);
      }
      rods.flush();set.flush();tool.flush();
      light.field.update(comparing && S.book<=.001 && alpha>.002?2:0);
      const span=lerp(Math.max(ctx.W,ctx.H)*.71,Math.max(ctx.W,1.6*ctx.H)*1.05,S.perspective);
      if(S.book>.001)light.shadows(worldCenter,span);
      else if(alpha>.002){
        const middle=origin.clone().lerp(cores[1].origin,.5*S.pair).lerp(worldCenter,S.cell);
        light.shadows(middle,lerp((6.55+4.9*S.pair)*k,span,S.cell));
      }
      for(const b of cores)if(b.brush.cast.visible)b.reflection.render();
      lensPair.render(alpha>.002&&S.macro<.002,k,S.cell);
      set.background(S.inspect,S.macro>.8&&S.pair<.002&&alpha>.002?metal.mesh:null,k);
      state=S;
    }
    function snapshotScene(){
      const dim=prepareTransition();
      const screen=common.uScreen.value, saved=renderer.getRenderTarget();
      screen.set(lastFrame.height,dim);
      renderer.setRenderTarget(lastFrame);
      renderer.render(scene,camera);
      renderer.setRenderTarget(saved);
      screen.set(ctx.H*ctx.dpr,ctx.dpr);
    }
    if(renderer.compileAsync){
      await renderer.compileAsync(scene,camera);
      await renderer.compileAsync(light.scene,camera);
      await set.prewarm();
      await lensPair.prewarm();
      for(const core of cores)await core.reflection.prewarm();
      // Some drivers defer linking and attribute uploads until the first
      // draw into each framebuffer. Exercise the camera paths under the cover.
      box=[ctx.W,ctx.H];
      room={x:0,y:0,w:ctx.W,h:ctx.H*.62,right:ctx.W*.31,ledge:ctx.H*.54};
      camera.aspect=ctx.W/ctx.H;
      renderer.setPixelRatio(ctx.dpr);
      renderer.setSize(ctx.W,ctx.H,false);
      prepareTransition();
      renderer.initRenderTarget?.(lastFrame);
      dissolve.visible=true;
      for(const [at,t] of [[4,.32],[1,2],[1,4],[1,5.9],[2,1.35],[2,14],[3,6],[4,14],[1,11],[0,14],[0,0]]){
        render({at,t,mix:t<.4&&at===4?.33:1,touched:false,value:59,warming:true});
        renderer.render(scene,camera);
        // The transition target uses a different output colour space from
        // the canvas. Link its shader variants once, before playback starts.
        if((at===3||at===4||at===0)&&t>=6)snapshotScene();
      }
      const gl=renderer.getContext();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      state=null;
      tool.invalidate();
    }
    return {
      enter(at,last){
        dissolve.visible=false;
        const snapshot=((at===0&&last===4)||(at===1&&last===0)||(at===4&&last===3))&&state?.at===last&&!ctx.still;
        if(snapshot){
          snapshotScene();
          dissolve.visible=true;
        }
        prev=state&&last!==at&&!ctx.still&&!snapshot?{state,room}:null;
        layout(at);
      },
      resize(){layout(state?.at??0);},
      frame(s){render(s);},
      dispose(){
        scene.onAfterRender=onRendered;
        stillFrame?.dispose();still.material.dispose();
        lastFrame.dispose();dissolve.geometry.dispose();dissolve.material.dispose();
        for(const {reflection,brush} of cores){reflection.dispose();brush.dispose();}
        lensPair.dispose();lensField.dispose();
        for(const obj of [tool,set,rods,metal,light])obj.dispose();
      }
    };
  }
};

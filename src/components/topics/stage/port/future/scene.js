/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/scene.js by integration/port-topics.mjs. Edit it there. */
import { closeUp, enterLens } from "./opening.js";
import { trace } from "./interface.js";
import { i, math, sup, o } from "../math.js";
import { prepare, seconds, stills, field, ease, mix } from "./model.js";
import { loadMeshes, studio } from "./studio.js";

// 투명한 화면에 초점 거리와 장면 전환을 적용한다. 깊이 차가 작은 곳은 한 번만 읽는다.
function lens(T,ctx,scene,renderer,camera,poster) {
  const target=()=>{
    const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:ctx.dpr>=1.6?0:2});
    rt.texture.generateMipmaps=true;
    rt.texture.minFilter=T.LinearMipmapLinearFilter;
    return rt;
  };
  // 먼저 뒤쪽만 찍는다. 그래핀에 난 구멍 안과 물 분자의 외곽에도 흐림이 똑같이 이어진다.
  // 이렇게 하면 앞에 있는 흰 수소를 읽어서 배경에 두 번째 윤곽을 그리지 않는다.
  const rear=target();
  const wet=new T.ShaderMaterial({
    uniforms:{image:{value:rear.texture},depth:{value:rear.depthTexture},stepUV:{value:new T.Vector2()},
              lens:{value:new T.Vector4()}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D image,depth;
      uniform vec2 stepUV;
      uniform vec4 lens;
      void main(){
        float z=texture2D(depth,st).r;
        float distanceToLens=lens.x*lens.y/mix(lens.y,lens.x,z);
        float radius=clamp(abs(distanceToLens-lens.z)*lens.w-.34,0.,5.92*lens.w);
        float level=max(0.,log2(max(1.,radius*.68)));
        vec2 d=stepUV*radius*.46;
        vec4 sum=textureLod(image,st,level)*2.;
        sum+=textureLod(image,st+d*vec2(.84,.52),level);
        sum+=textureLod(image,st+d*vec2(-.52,.84),level);
        sum+=textureLod(image,st-d*vec2(.84,.52),level);
        sum+=textureLod(image,st-d*vec2(-.52,.84),level);
        gl_FragColor=sum/6.;
      }`
  });
  const back=new T.Mesh(new T.PlaneGeometry(2,2),wet);
  back.frustumCulled=false;back.renderOrder=-20;
  // 전극으로 넘어갈 때 고해상도 텍스처를 다시 할당하지 않는다.
  // 물과 전극, 액체 금속은 각각 독립된 깊이 버퍼를 쓴다.
  const plates=[target(),target(),target(),target()];
  // 양쪽을 한 화면에 합성하지 않는 물과 비드는 같은 공간을 쓸 수 있다.
  plates.push(plates[1]);
  let current=plates[0],previous=null,changed=false,valid=false;
  const u={
    poster:{value:poster},anchor:{value:new T.Vector4()},iris:{value:new T.Vector4()},
    screenSize:{value:new T.Vector2()},opening:{value:false},
    now:{value:null},old:{value:null},distanceMap:{value:null},
    stepUV:{value:new T.Vector2()},crop:{value:1},lastCrop:{value:1},ends:{value:new T.Vector2()},
    focus:{value:0},tilt:{value:new T.Vector3()},aperture:{value:1},blurLimit:{value:12},progress:{value:1},neutral:{value:false},wetRim:{value:false},fade:{value:new T.Vector2()}
  };
  const m=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:u,
    vertexShader:`varying vec2 st;
    void main(){ st=uv;gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D now,old,distanceMap;
      uniform vec2 stepUV,ends,fade;
      uniform float focus,aperture,progress,crop,lastCrop,blurLimit;
      uniform bool neutral,wetRim;
      uniform vec3 tilt;
      ${enterLens}
      void main(){
        float a=smoothstep(fade.x,fade.y,st.y);
        if(a<=0.){gl_FragColor=vec4(0.);return;}
        vec2 p=vec2(st.x,1.-(1.-st.y)*crop);
        if(opening && iris.x==0.){
          vec4 cover=arrive(p,vec4(0.));
          gl_FragColor=vec4(cover.rgb/max(cover.a,.0001),cover.a*a);
          #include <colorspace_fragment>
          gl_FragColor.rgb*=gl_FragColor.a;
          return;
        }
        float z=texture2D(distanceMap,p).r;
        // 계면의 먼 분자와 금속도 외곽에서 배경 쪽으로 초점이 번진다.
        // 투명한 화소의 깊이를 바로 옆의 실제 물체에서 구해 초점에 있는 원자는 선명하게 둔다.
        bool outside=wetRim && z>=.999999;
        if(outside){
          vec2 o=stepUV*blurLimit*.65;
          float h=min(texture2D(distanceMap,p+vec2(o.x,0.)).r,texture2D(distanceMap,p-vec2(o.x,0.)).r);
          float v=min(texture2D(distanceMap,p+vec2(0.,o.y)).r,texture2D(distanceMap,p-vec2(0.,o.y)).r);
          z=min(h,v);
        }
        float depth=ends.x*ends.y/mix(ends.y,ends.x,z);
        float r=min(blurLimit,max(0.,abs(depth-focus-dot(tilt,vec3(st,1.)))*aperture-.34));
        vec4 c=textureLod(now,p,0.);
        if(r>.44 && z<.999999){
          // 먼저 넓이만큼 평균한 영상을 읽어 아주 멀리 있는 세선에 격자 무늬가 생기지 않게 한다.
          float level=max(0.,log2(r*.664));
          vec2 d=stepUV*r*.469;
          vec4 blur=textureLod(now,p,level)*2.;
          blur+=textureLod(now,p+d*vec2(.84,.52),level);
          blur+=textureLod(now,p+d*vec2(-.52,.84),level);
          blur+=textureLod(now,p-d*vec2(.84,.52),level);
          blur+=textureLod(now,p-d*vec2(-.52,.84),level);
          c=mix(c,blur/6.,smoothstep(.44,1.24,r));
          if(outside)c*=smoothstep(0.,.32,c.a);
        }
        if(opening)c=arrive(p,c);
        if(progress<1.){
          vec2 q=vec2(st.x,1.-(1.-st.y)*lastCrop);
          q=(q-.5)*(1.-.076*progress)+.5;
          vec4 before=q.y>=0.?texture2D(old,q):vec4(0.);
          if(neutral)before.rgb=vec3(dot(before.rgb,vec3(.2126,.7152,.0722)));
          c=mix(before,c,progress);
        }
        gl_FragColor=vec4(c.rgb/max(c.a,.0001),c.a*a);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=gl_FragColor.a;
      }`
  });
  const display=new T.Mesh(new T.PlaneGeometry(2,2),m);
  display.frustumCulled=false;
  scene.add(display);
  // 본문의 행 수가 바뀌면 제목이 시작되는 곳까지만 큰 입자 무리를 보여 준다.
  const root=ctx.canvas.parentElement,copy=root.querySelector('.say'),tops=[];
  const pages=Array.from(copy.querySelectorAll('section'));
  const panel=root.querySelector('.panel');
  let allowance=0;
  function fit(){
    // 휴대 화면에서 가장 긴 설명을 위해 남겨 둔 여백을 이 장면에 돌린다.
    const free=ctx.small?parseFloat(root.style.getPropertyValue('--copy'))-pages[index].offsetHeight-78:0;
    const spare=ctx.small && (index===0 || (ctx.H<780 && index===2))?
      Math.min(119,Math.max(0,free||0)):0;
    allowance=spare-(ctx.small && index===2?10:0);
    // 표시 중인 본문만 옮긴다. 다음 장면이 쓸 긴 본문은 공통 틀의 자리에 둔다.
    pages.forEach((page,i)=>{
      page.style.transform=i===index && spare?'translateY('+spare+'px)':'';
    });
    panel.style.translate=allowance?'0 '+allowance+'px':'';
  }
  const captions=new ResizeObserver(()=>{
    fit();
    for(const [i,section] of pages.entries()) tops[i]=copy.offsetTop+section.offsetTop;
  });
  for(const e of [root,copy,...pages])captions.observe(e);
  let index=0;
  function enter(at,prev){
    index=at;fit();
    // 탭으로 건너뛸 때는 이전 그림을 겹치지 않는다. 액체 금속으로 넘어갈 때도 색을 남기지 않는다.
    previous=current;current=plates[at];
    changed=false;
    if(!valid||ctx.still||at!==(prev+1)%seconds.length)return;
    u.lastCrop.value=u.crop.value;
    changed=true;
  }
  function shoot(light,s,t,introTime,room=ctx.room){
    const set=light.set;
    const {W,H,dpr}=ctx, r={...room,h:room.h+allowance};
    const stop=Math.min(r.y+r.h,(tops[index]??H)+allowance-9);
    // 초점이 흐린 테두리와 장면 전환에 필요한 여유만 남기고 본문 뒤는 그리지 않는다.
    // 전극은 화소비 2까지 그린다. 글의 길이가 달라져도 버퍼는 그대로 둔다.
    const bound=s.cell?(ctx.small?.58*H:40+.56*H):
      !ctx.small && s.size?Math.max(stop,Math.min(r.y+.6*H,Math.max(tops[2]??H,tops[4]??H)-9)):stop;
    // 넓은 화면에서는 그림이 반투명한 글상자 뒤로 이어지다 그 가운데에서 사라진다.
    const under=ctx.small?0:.62*ctx.texts[index].h;
    const height=introTime!==null?H:Math.min(Math.ceil(H*(ctx.small?.74:1)),Math.ceil(bound+32+under));
    // 합성과 글, 그래프는 화면의 전체 해상도를 쓴다.
    const resolution=s.pool||s.size?1.62:s.P!==undefined && introTime===null?1.54:2;
    const scale=ctx.small?dpr:Math.min(dpr,resolution);
    const w=Math.round(W*scale),h=Math.round(height*scale);
    if(t>=.88 ||ctx.still)changed=false;
    const f=changed?ease(t/.88):1;
    let bottom=stop;
    const [px,py,follow]=s.pan??[0,0,0];
    // 낮은 휴대 화면에서는 위 여백 일부를 분극 모형에 돌린다.
    const extra=ctx.small && s.P!==undefined?Math.min(r.y-6,Math.max(0,110-r.h)):0;
    const available=Math.max(1,r.h+extra-(r.y+r.h-bottom)*follow);
    let unit=Math.max(s.w/r.w,s.h/available)*(1+.084*(1-f));
    let cx=r.x+.5*r.w+px/unit,cy=r.y-extra+.5*available-py/unit;
    u.opening.value=introTime!==null;
    if(introTime!==null){
      const plan=closeUp(ctx,s,introTime,unit,cx,cy);
      ({unit,cx,cy}=plan);
      u.anchor.value.set(...plan.at);
      u.iris.value.set(...plan.focus);
      u.screenSize.value.set(W,H);
      bottom=mix(H+84,bottom,ease((introTime-2.39)/1.015));
    }
    // 표지의 투과율이 0인 동안은 매 프레임 같은 결정을 다시 그릴 필요가 없다.
    if(introTime!==null && u.iris.value.x===0. && valid){
      u.fade.value.set(-1,0);u.progress.value=1;
      return {cx,cy,unit};
    }
    const feather=ctx.small?Math.min(r.h*(s.P!==undefined?.048:.119),57):0;
    u.fade.value.set(1-(bottom+3+under)/H,1-(bottom-feather)/H);
    // 전극의 비중이 0인 전환 첫 화면에서는 물만 보인다. 그때는 앞 그림을 재사용한다.
    if(s.cell && changed && f===0){
      u.old.value=previous.texture;
      u.progress.value=0;
      u.neutral.value=false;
      return {cx,cy,unit};
    }
    current.setSize(w,h);
    camera.position.set(0,0,s.d);
    camera.fov=2*Math.atan(H*unit/(2*s.d))*180/Math.PI;
    camera.near=Math.max(.08,s.d*.135);camera.far=s.d*3.9;
    camera.setViewOffset(W,H,W*.5-cx,H*.5-cy,W,height);
    camera.updateMatrixWorld();
    // 3차원 좌표에서 시야를 벗어난 원자도 이웃의 반사와 그늘 계산에는 남긴다.
    light.draw(s,t,{x:unit*Math.max(cx,W-cx),y:unit*Math.max(cy,height-cy)});
    const original=renderer.getRenderTarget();
    back.visible=!!s.graphene;
    if(back.visible){
      if(!back.parent)set.add(back);
      const ratio=ctx.small?Math.min(1.56,scale):Math.min(scale,1.48);
      rear.setSize(Math.round(W*ratio),Math.round(height*ratio));
      wet.uniforms.stepUV.value.set(1/rear.width,1/rear.height);
      wet.uniforms.lens.value.set(camera.near,camera.far,s.d-s.focus,.44*ratio/s.blur);
      const mask=camera.layers.mask;
      camera.layers.set(1);
      renderer.setRenderTarget(rear);
      renderer.render(set,camera);
      camera.layers.mask=mask;
    }
    renderer.setRenderTarget(current);
    renderer.render(set,camera);
    renderer.setRenderTarget(original);
    valid=true;
    u.now.value=current.texture; u.old.value=changed?previous.texture:current.texture;
    u.distanceMap.value=current.depthTexture;
    u.stepUV.value.set(1/w,1/h);u.ends.value.set(camera.near,camera.far);
    u.focus.value=s.d-s.focus;
    // 위쪽 결정면을 따라 초점면을 기울이면 양옆의 같은 층이 함께 선명해진다.
    const [tx,ty]=s.plane??[0,0];
    u.tilt.value.set(tx*W,ty*H,-tx*cx+ty*(cy-H)).multiplyScalar(unit);
    u.aperture.value=.44*scale/s.blur;
    u.blurLimit.value=(s.size?14:8.6)*scale;
    u.wetRim.value=!!s.cell;
    u.progress.value=f;u.neutral.value=!!s.pool;u.crop.value=H/height;
    return {cx,cy,unit};
  }
  // 처음 재생할 때 장면 전환과 셰이더 컴파일이 겹치지 않게 한다.
  // 전극과 물을 그릴 버퍼도 이때 준비한다.
  function warm(light,shots,cellCache){
    const {W,H,small}=ctx;
    const area=small?{x:0,y:0,w:W,h:H}:{x:40,y:40,w:W-80,h:.6*H};
    for(const [i,section] of pages.entries())tops[i]=copy.offsetTop+section.offsetTop;
    for(const [i,t] of [[4,4.12],[3,6.88],[2,2.90],[1,2.25]]){
      index=i;current=plates[i];
      shoot(light,shots[i](t,small,null,cellCache),t,null,!small&&i===2?{...area,h:.56*H}:area);
    }
    current=plates[0];
    valid=false;
    index=0;
  }
  function dispose(){
    back.removeFromParent();rear.dispose();back.geometry.dispose();wet.dispose();
    captions.disconnect();display.geometry.dispose();m.dispose();poster?.dispose();
    for(const plate of new Set(plates))plate.dispose();
  }
  return {shoot,enter,dispose,fit,warm};
}

function signs(ctx) {
  const wrapper=document.createElement('div');
  wrapper.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:1;font-size:clamp(18px,2.9cqh,27px);line-height:1';
  function sign(name,ink){
    const e=document.createElement('span');
    e.style.cssText='position:absolute;left:0;top:0;opacity:0;color:'+ink+';text-shadow:0 0 3px '+ctx.colors.ground;
    e.innerHTML=math(i(name));wrapper.append(e);return e;
  }
  const E=sign('E',ctx.colors.grip),P=sign('P',ctx.colors.p);
  const electron=sign('e','#d2f0ff');
  electron.innerHTML=math(sup(i('e'),o('−')));
  electron.style.textShadow='0 1px 3px #102e45,0 0 4px #153f65';
  electron.setAttribute('aria-hidden','true');
  // 표면의 분자는 화학식으로 이름을 붙인다. 결합이 생기면 CO와 OH가 COOH로 바뀐다.
  const species=['CO','OH','COOH'].map(name=>{
    const e=sign('E','#f4f8fb');
    e.textContent=name;e.style.fontSize='clamp(16px,2.9cqh,23px)';e.style.fontWeight='650';e.style.letterSpacing='-.01em';
    e.style.textShadow='0 1px 3px #0d2130,0 0 6px #0d2130';
    return e;
  });
  function names(s,view){
    const {byId,process}=s.cell,on=ease((process.coupled-.35)/.3),held=ease((process.capture[2]-.35)/.3);
    [['O',1-on,1],['X2',held*(1-on),-1],['O',on,1]].forEach(([id,alpha,side],j)=>{
      const e=species[j],a=byId[id],k=s.d/(s.d-a.p[2])/view.unit;
      const x=view.cx+a.p[0]*k-side*(a.r*k+9),y=view.cy-a.p[1]*k;
      e.style.opacity=x>30&&x<ctx.W-30&&y>14?alpha:0;
      e.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate('+(side>0?-100:0)+'%,-50%)';
    });
  }
  ctx.canvas.after(wrapper);
  function discharge(s,view){
    names(s,view);
    const a=s.cell.transfer;
    if(!a){electron.style.opacity=0;return;}
    const k=s.d/(s.d-a.p[2])/view.unit;
    const x=view.cx+a.p[0]*k,y=view.cy-a.p[1]*k;
    const size=Math.max(15,Math.min(25,k*.62));
    electron.style.opacity=x>size && x<ctx.W-size && y<ctx.room.y+ctx.room.h-22?a.alpha:0;
    electron.style.fontSize=size.toFixed(1)+'px';
    electron.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) translate(-50%,-50%)';
  }
  function place(el,p,s,view,alpha){
    if(!p){el.style.opacity=0;return;}
    const k=s.d/(s.d-p[2])/view.unit;
    const x=view.cx+(p[0]+.68)*k+(el===P && k<5?.5:3),y=view.cy-p[1]*k;
    el.style.opacity=x>0 && x<ctx.W-25 && y>13 ? alpha:0;
    el.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) translateY(-50%)';
  }
  const trail=[];
  let lastT=0;
  const value=math(i("P")).replace('<math','<math style="color:var(--p)"');
  function chart(s,t,view,alpha) {
    place(E,s.eLabel,s,view,alpha*ease((Math.abs(s.E)-.12)/.2));
    place(P,s.pLabel,s,view,alpha);
    const x=(s.E+1)*.5,y=(ctx.small?.61:.56)+(ctx.small?.298:.336)*s.P;
    if(t<lastT)trail.length=0;
    lastT=t;
    const last=trail.at(-1);
    if(!last||Math.hypot(last[0]-x,last[1]-y)>.006)trail.push([x,y]);
    if(trail.length>750)trail.shift();
    ctx.chart.draw({own:false,y:value,lines:[{d:trail,color:ctx.colors.p}],
      marks:[{x:.5,name:"0",color:ctx.colors.faint}],dots:[{x,y,color:ctx.colors.p}]});
  }
  return {chart,discharge,hide(){for(const e of [electron,P,E,...species])e.style.opacity=0;trail.length=0;},dispose(){wrapper.remove();}};
}

export default {
  light:{r:"#bc3426",p:"#704697",grip:"#3d3b4f",faint:"#b5a5c7",blue:"#215f98",jade:"#186451",silver:"#535353",h:"#8f5a00",force:"#80590f",ball:"#1f6b80"},
  dark:{r:"#fa7664",p:"#c6b4e6",grip:"#dbd9cf",faint:"#7f7293",blue:"#85ccff",jade:"#8dd7bc",silver:"#d8d8d8",h:"#f6a631",force:"#e3b04e",ball:"#86cbe0"},
  seconds,chart:[0,2],cover:{hold:0,fade:.001,text:3.19},
  hand:{scenes:[0],min:-1,max:1,value:0,sweep:u=>(field(u*seconds[0])+1)*.5,
    format:(v,lang)=>Math.abs(v)<.04?(lang==='en'?'Off':'없음'):v>0?(lang==='en'?'Up':'위로'):(lang==='en'?'Down':'아래로')},
  async setup(ctx) {
    const {T,scene,camera,renderer}=await ctx.three({fov:18});
    const [{shots,wall},geos]=await Promise.all([prepare(T,ctx),loadMeshes(T,ctx)]);
    const cover=ctx.canvas.parentElement.querySelector('.cover');
    let poster=null;
    if(cover && !ctx.still){
      try{
        await cover.decode();
        poster=new T.Texture(cover);
        poster.colorSpace=T.SRGBColorSpace;
        poster.needsUpdate=true;
      }catch{poster=null;}
      cover.hidden=true;
    }
    const light=studio(T,ctx,geos),view=lens(T,ctx,scene,renderer,camera,poster),labels=signs(ctx);
    const cellCache={};
    if(!ctx.still)view.warm(light,shots,cellCache);
    return {
      resize(){view.fit();},
      enter(at,prev){
        labels.hide();view.enter(at,prev);
        if(at===0)wall.reset();
      },
      frame({at,t,total,touched,value}){
        if(ctx.still)t=[16.89,7.2,stills[2],6.95,4.12][at];
        const introTime=at===0 && poster && total<3.58?total:null;
        const s=shots[at](t,ctx.small,touched?value:null,cellCache);
        const where=view.shoot(light,s,t,introTime);
        if(at===2){labels.discharge(s,where);trace(ctx,t);}
        if(at===0)labels.chart(s,t,where,(introTime===null?1:ease((total-2.85)/.684))*ease(t/.73));
      },
      dispose(){labels.dispose();light.dispose();view.dispose();}
    };
  }
};

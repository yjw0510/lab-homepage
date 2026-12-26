/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/lens.js by integration/port-topics.mjs. Edit it there. */
// 거리별 초점 흐림. 배경을 따로 그리지 않고 깊이와 색을 같은 프레임에서 읽는다.
export function lensPass(ctx,T,renderer,scene,speed) {
  if(!renderer.setRenderTarget) return null;
  const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const image=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const base=new T.Color().setStyle(ctx.colors.ground);
  const opts={
    uPlate:{value:rt.texture}, uDepth:{value:rt.depthTexture},
    uBase:{value:base},uDisplay:{value:base.clone().convertLinearToSRGB()},
    uFocus:{value:new T.Vector4()},uPixel:{value:new T.Vector2()},uResolve:{value:0},uDense:{value:false}
  };
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:opts,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform highp sampler2D uPlate,uDepth;
      uniform vec4 uFocus;
      uniform vec2 uPixel;
      uniform vec3 uBase,uDisplay;
      uniform float uResolve;
      uniform bool uDense;
      varying vec2 vUv;
      float distanceAt(vec2 p){
        float d=texture2D(uDepth,p).r;
        return 13000./(520.-495.*d);
      }
      // 두 배 해상도에서는 이웃 네 화소가 각각 다른 축의 양끝을 읽는다.
      // 앞 가닥의 빛이 먼 배경으로 새지 않도록 같은 깊이 가중치를 쓴다.
      vec4 pairBlur(vec4 center,float f,float aperture){
        vec2 parity=mod(floor(gl_FragCoord.xy),2.);
        vec2 ray=parity.x==0.?vec2(.612,.254):vec2(-.254,.612);
        if(parity.y>0.)ray=mat2(.707,.707,-.707,.707)*ray;
        vec2 d=ray*(aperture*uPixel);
        vec2 delta=vec2(distanceAt(vUv+d),distanceAt(vUv-d));
        vec2 w=1.-.95*smoothstep(2.,10.,f-abs(delta-uFocus.x));
        return (center*1.04+texture2D(uPlate,vUv+d)*w.x+texture2D(uPlate,vUv-d)*w.y)/(1.04+w.x+w.y);
      }
      void main(){
        vec4 color=texture2D(uPlate,vUv);
        if(uDense && color.a<.001){gl_FragColor=vec4(0.);return;}
        float z=distanceAt(vUv);
        float f=abs(z-uFocus.x);
        float aperture=smoothstep(uFocus.y,uFocus.z,f)*uFocus.w;
        float soft=smoothstep(.28,1.4,aperture)*mix(step(.015,color.a),smoothstep(.015,.45,color.a),uResolve*1.25);
        if(!uDense && uResolve>0. && soft<1.){
          // 선형 색과 불투명도를 함께 섞어 반투명한 윤곽에 검은 선이 생기지 않게 한다.
          vec2 d=.49*uPixel;
          vec4 local=.25*(texture2D(uPlate,vUv+d)+texture2D(uPlate,vUv-d)
                   +texture2D(uPlate,vUv+vec2(d.x,-d.y))+texture2D(uPlate,vUv+vec2(-d.x,d.y)));
          vec4 change=abs(color-local);
          float edge=max(max(change.a,change.g),max(change.r,change.b));
          color=mix(color,local,uResolve*(1.-soft)*smoothstep(.018,.16,edge));
        }
        if(color.a<.001){gl_FragColor=vec4(0.);return;}
        if(uDense && soft>0.){
          color=mix(color,pairBlur(color,f,aperture),soft);
        }else if(soft>0.){
          vec4 sum=color*1.55;
          float weight=1.55;
          vec2 ray=vec2(.27,.137);
          for(int i=0;i<9;i++){
            vec2 at=vUv+ray*(aperture*uPixel);
            vec4 c=texture2D(uPlate,at);
            float w=1.-.95*smoothstep(2.,10.,f-abs(distanceAt(at)-uFocus.x));
            sum+=c*w;
            weight+=w;
            ray=mat2(-.737,.676,-.676,-.737)*ray*sqrt((float(i)+2.)/(float(i)+1.));
          }
          color=mix(color,sum/weight,soft);
        }
        // 막 위와 투명한 빈자리에 걸친 고갈층을 같은 선형 색 공간에서 합성한다.
        // 화면에 다시 섞일 바탕의 몫은 sRGB로 변환한 뒤 뺀다.
        if(uDense && color.a>=1.){
          gl_FragColor=vec4(color.rgb,1.);
          #include <colorspace_fragment>
          return;
        }
        float a=mix(color.a,1.,min(1.,uResolve*1.25));
        gl_FragColor=vec4((color.rgb+(a-color.a)*uBase)/max(.001,a),a);
        #include <colorspace_fragment>
        vec3 rgb=gl_FragColor.rgb*a;
        if(a>color.a){
          vec3 extra=(rgb-uDisplay*a)/max(vec3(.001),1.-uDisplay);
          float alpha=min(a,max(color.a,max(extra.r,max(extra.g,extra.b))));
          gl_FragColor=vec4(max(vec3(0.),rgb-uDisplay*(a-alpha)),alpha);
        }else gl_FragColor.rgb=rgb;
      }`
  }));
  quad.frustumCulled=false;
  image.add(quad);
  const bounds=new T.Vector4();
  // 표지와 겹쳐 정지한 동안에는 완성된 색과 깊이를 다시 사용한다.
  let preparing=true, still=false, saved=false, reuse=false, clear=true;
  const autoShadow=renderer.shadowMap.autoUpdate;
  scene.onBeforeRender=()=>{
    if(preparing)return;
    speed.begin();
    const canvas=renderer.domElement;
    const W=canvas.width,H=canvas.height;
    if(rt.width!==W || rt.height!==H){rt.setSize(W,H);saved=false;}
    reuse=still && saved;
    if(reuse){
      clear=renderer.autoClear;
      renderer.autoClear=false;
      renderer.shadowMap.autoUpdate=false;
      scene.visible=false;
    }
    opts.uPixel.value.set(1/W,1/H);
    renderer.getScissor(bounds);
    rt.scissorTest=renderer.getScissorTest();
    rt.scissor.copy(bounds).multiplyScalar(renderer.getPixelRatio()).round();
    renderer.setRenderTarget(rt);
  };
  scene.onAfterRender=()=>{
    if(preparing)return;
    if(reuse){
      scene.visible=true;
      renderer.autoClear=clear;
      renderer.shadowMap.autoUpdate=autoShadow;
    }
    saved=still;
    renderer.setRenderTarget(null);
    renderer.render(image,cam);
    speed.end();
  };
  return {
    async prepare(camera,place) {
      // 표지가 보이는 동안 뒤 장면의 재질까지 같은 선형 색 공간에서 미리 컴파일한다.
      renderer.setRenderTarget(rt);
      const ready=renderer.compileAsync(scene,camera);
      renderer.setRenderTarget(null);
      await ready;
      // 처음 나타나는 고갈층과 화살표, 근접 사슬의 정점도 미리 전송한다.
      // 다른 물체는 잠시 숨기고, 같은 조명과 그림자로 화면 밖 한 화소에 그린다.
      place();
      const hidden=scene.children.filter(o=>o.isMesh && o.visible &&
        !o.userData.preload && o.geometry.name!=="brush");
      for(const o of hidden)o.visible=false;
      const preview=camera.clone();
      preview.position.set(68,26,120);
      try {
        renderer.setRenderTarget(rt);
        renderer.render(scene,preview);
      } finally {
        preparing=false;
        renderer.setRenderTarget(null);
        for(const o of hidden)o.visible=true;
      }
    },
    update(p,s) {
      still=s.at===0 && s.clock===0 && p.mask===ctx.H;
      opts.uResolve.value=.8*(1-p.mask/ctx.H);
      // 느린 기기에서 표본 수를 낮춘 순간 비용이 큰 필터가 다시 켜지지 않게 한다.
      opts.uDense.value=ctx.dpr>=1.72 || renderer.getPixelRatio()>=1.72;
      const model=1-s.open;
      const focus=p.dist-(s.open*8.6+model*3.3);
      const far=19+6*model+9*(1-Math.min(1,p.k/12));
      opts.uFocus.value.set(focus,2.35,far,Math.min(11,p.k*renderer.getPixelRatio()*(.253-.05*p.mask/ctx.H)));
    },
    dispose(){
      scene.onBeforeRender=scene.onAfterRender=()=>{};
      quad.geometry.dispose();quad.material.dispose();rt.dispose();
    }
  };
}

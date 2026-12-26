/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/focus.js by integration/port-topics.mjs. Edit it there. */
/* 초점 밖의 입자는 따로 그린다. 가장자리에서도 색이 번지지 않게 알파를 곱한 채 합친다. */
export function depthOfField(T,ctx,renderer,camera,scene,light,brush) {
  const background=new T.Scene();
  background.add(brush.metal.mesh,brush.mesh);
  // 가는 사슬의 가장자리가 계단으로 깨지지 않게 한 화소를 네 번 표본으로 뽑는다.
  const target=new T.WebGLRenderTarget(2,2,{samples:4});
  target.depthTexture=new T.DepthTexture(2,2);
  // The focused strand samples the out-of-focus colour before compositing.
  // Only the microscope has this uniform. Never sample the active target.
  const spread={value:new T.Vector2()},lens={value:new T.Vector4()};
  const crop={value:new T.Vector4(0,0,1,1)};
  const quad=new T.PlaneGeometry(2,2);
  const blur=new T.ShaderMaterial({
    transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:false,
    uniforms:{uCrop:crop,uScene:{value:target.texture},uSpread:spread,uLens:lens,uDepth:{value:target.depthTexture}},
    vertexShader:`
      varying vec2 vUV;
      uniform vec4 uCrop;
      void main(){vUV=mix(uCrop.xy,uCrop.zw,uv); gl_Position=vec4(vUV*2.-1.,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D uScene;
      uniform vec2 uSpread;
      uniform vec4 uLens;
      uniform highp sampler2D uDepth;
      varying vec2 vUV;
      void main(){
        vec4 c=texture2D(uScene,vUV);
        float focal=1.;
        if(uLens.w>0.){
          float z=texture2D(uDepth,vUV).r;
          float eye=uLens.x*uLens.y/(uLens.y-z*(uLens.y-uLens.x));
          float distanceNM=abs((uLens.z-eye)/uLens.w-.72);
          focal=.14+.86*smoothstep(.09,2.5,distanceNM);
        }
        vec2 dir=vec2(1.,0.);
        int samples=uLens.w>0.?19:9;
        for(int i=0;i<samples;i++){
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          c+=texture2D(uScene,vUV+dir*sqrt(float(i+1)/float(samples))*uSpread*focal);
        }
        gl_FragColor=c/float(samples+1);
      }`
  });
  // 화소비가 높을 때는 초점 밖의 올만 원래 해상도에서 흐린 뒤 확대한다.
  // 앞쪽의 또렷한 마디와 금 표면은 화면 해상도로 그린다.
  const blurred=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
  const pass=new T.Scene(),filter=new T.Mesh(quad,blur);
  filter.frustumCulled=false;
  pass.add(filter);
  const copy=new T.ShaderMaterial({
    transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:false,
    uniforms:{uCrop:crop,uScene:{value:blurred.texture}},vertexShader:blur.vertexShader,
    fragmentShader:"uniform sampler2D uScene; varying vec2 vUV; void main(){gl_FragColor=texture2D(uScene,vUV);}"
  });
  const plane=new T.Mesh(quad,blur);
  plane.renderOrder=-10;plane.frustumCulled=false;scene.add(plane);
  const rear=[];
  return {
    attach(mesh,hero){
      rear.push(mesh);background.add(mesh);
      hero.material.uniforms.uRear={value:target.texture};
    },
    async prewarm(){
      await renderer.compileAsync(background,camera);
      await renderer.compileAsync(pass,camera);
    },
    render(radius,detail,body,scale) {
      const macro=rear.some(m=>m.visible);
      plane.visible=brush.mesh.visible||macro;
      if(macro)radius=ctx.small?1.25+1.41*detail:1.8+3.5*detail;
      if(!plane.visible)return;
      const {W,H,dpr}=ctx;
      const k=Math.min(dpr,body?1.3:macro?1.1:ctx.small?.70:.80);
      // Do not convolve the whole empty margin around the two particles.
      // Bracket the full contour length plus the defocus footprint on both sides.
      if(macro && !brush.mesh.visible && !body){
        let x0=1,x1=0,y0=1,y1=0;
        for(const m of rear)if(m.visible){
          const {x,y,w}=m.material.uniforms.uOrigin.value;
          const r=6.84*w+2*radius+4;
          x0=Math.min(x0,.5+(x-r)/W);y0=Math.min(y0,.5+(y-r)/H);
          x1=Math.max(x1,.5+(x+r)/W);y1=Math.max(y1,.5+(y+r)/H);
        }
        crop.value.set(Math.max(0,x0),Math.max(0,y0),Math.min(1,x1),Math.min(1,y1));
      }else crop.value.set(0,0,1,1);
      lens.value.set(camera.near,camera.far,camera.position.z,body?scale:0);
      if(body){background.add(body);radius=1.35+detail*(ctx.small?2.36:5.22);}
      target.setSize(Math.ceil(W*k),Math.ceil(H*k));
      const saved=renderer.getRenderTarget(),screen=light.common.uScreen.value;
      screen.set(target.height,k);
      renderer.setRenderTarget(target);
      renderer.render(background,camera);
      if(body){scene.add(body);body.visible=false;}
      spread.value.set(radius/W,radius/H);
      if(dpr>1.25){
        blurred.setSize(target.width,target.height);
        renderer.setRenderTarget(blurred);
        renderer.render(pass,camera);
        plane.material=copy;
      }else plane.material=blur;
      renderer.setRenderTarget(saved);
      screen.set(H*dpr,dpr);
    },
    dispose(){quad.dispose();blur.dispose();copy.dispose();target.dispose();blurred.dispose();}
  };
}

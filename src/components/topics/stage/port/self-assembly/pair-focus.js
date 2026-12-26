/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/pair-focus.js by integration/port-topics.mjs. Edit it there. */
// A single depth buffer for the two brushes. The focal plane crosses their
// contact. Blur depends on optical depth in nm, across individual pendants too.
export function contactLens(T,ctx,renderer,camera,scene,cores,metal){
  // 화소마다 네 번 표본을 뽑아 사슬의 가장자리를 다듬는다.
  const specimen=new T.Scene(),target=new T.WebGLRenderTarget(1,1,{samples:4});
  target.depthTexture=new T.DepthTexture(1,1);
  const used={value:new T.Vector2()},screen={value:new T.Vector4()},lens={value:new T.Vector4()};
  const glass=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,transparent:true,premultipliedAlpha:true,
    uniforms:{screen,used,lens,frame:{value:target.texture},rangeMap:{value:target.depthTexture}},
    vertexShader:`
      varying vec2 st;
      uniform vec4 screen;
      uniform vec2 used;
      void main(){st=uv*used;gl_Position=vec4(mix(screen.xy,screen.zw,uv)*2.-1.,0.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform highp sampler2D rangeMap,frame;
      uniform vec4 lens;
      void main(){
        vec4 col=texture2D(frame,st);
        float z=texture2D(rangeMap,st).x;
        float depth=lens.x*lens.y/(lens.y-z*(lens.y-lens.x));
        float nm=(lens.z-depth)/lens.w;
        float blur=.24+clamp(abs(nm-1.34)-.85,0.,3.8)*.44;
        if(z>.99999)blur=.40;
        vec2 r=vec2(blur)/vec2(textureSize(frame,0));
        vec4 ring=texture2D(frame,st+r*vec2(.81,.33))+texture2D(frame,st+r*vec2(-.33,.81))
                 +texture2D(frame,st-r*vec2(.81,.33))+texture2D(frame,st-r*vec2(-.33,.81));
        gl_FragColor=mix(col,ring*.25,.36+.49*smoothstep(.32,1.45,blur));
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),glass);
  plane.frustumCulled=false;plane.renderOrder=1;plane.visible=false;
  scene.add(plane);
  const meshes=[metal.mesh,...cores.map(c=>c.brush.mesh)];
  const rotation=new T.Matrix4();
  let active=false;
  return {
    prewarm:async()=>{
      for(const item of meshes)specimen.add(item);
      await renderer.compileAsync(specimen,camera);
      for(const item of meshes)scene.add(item);
    },
    render(on,scale,comparison){
      if(on!==active){
        for(const mesh of meshes)(on?specimen:scene).add(mesh);
        plane.visible=active=on;
      }
      if(!on)return;
      const {W,H,dpr}=ctx;
      // Bound the pair in camera space from its current guide points.
      // Allow room for pendants, curvature, perspective and the blur kernel.
      let left=W,right=0,top=H,bottom=0;
      for(const {origin,brush,spin} of cores){
        if(!brush.cast.visible)continue;
        const e=rotation.makeRotationFromQuaternion(spin).elements;
        let lo=-1.61,hi=1.61,up=1.61,down=-1.61;
        const a=brush.pixels;
        for(let i=0;i<brush.count;i++)for(let j=228*i;j<228*i+76;j+=4){
          const x=e[0]*a[j]+e[4]*a[j+1]+e[8]*a[j+2];
          const y=e[1]*a[j]+e[5]*a[j+1]+e[9]*a[j+2];
          lo=Math.min(lo,x);hi=Math.max(hi,x);
          up=Math.max(up,y);down=Math.min(down,y);
        }
        const x=origin.x+W*.5,y=H*.5-origin.y;
        left=Math.min(left,x+lo*scale);right=Math.max(right,x+hi*scale);
        top=Math.min(top,y-up*scale);bottom=Math.max(bottom,y-down*scale);
      }
      // Align moving viewports on a common pixel grid. Moving an edge does
      // not change the sample phase at stationary parts of the specimen.
      const margin=.45*scale+7;
      const x0=Math.max(0,Math.floor((left-margin)/10)*10);
      const y0=Math.max(0,Math.floor((top-margin)/10)*10);
      const w=Math.min(W,Math.ceil((right+margin)/10)*10)-x0;
      const h=Math.min(H,Math.ceil((bottom+margin)/10)*10)-y0;
      if(w<=0||h<=0){plane.visible=false;return;}
      plane.visible=true;
      const allocated=Math.min(dpr>1?1.60:1.32,1510/W*1.60);
      const k=allocated*(1-(dpr>1?.125:0)*comparison);
      const cols=Math.ceil(k*w),rows=Math.ceil(k*h);
      screen.value.set(x0/W,1-(y0+h)/H,(x0+w)/W,1-y0/H);
      lens.value.set(camera.near,camera.far,camera.position.z,scale);
      const saved=renderer.getRenderTarget();
      target.setSize(Math.ceil(allocated*W),Math.ceil(allocated*H));
      target.viewport.set(0,0,cols,rows);
      used.value.set(cols/target.width,rows/target.height);
      camera.setViewOffset(W,H,x0,y0,w,h);
      renderer.setRenderTarget(target);renderer.render(specimen,camera);
      renderer.setRenderTarget(saved);
      camera.clearViewOffset();
    },
    dispose(){target.dispose();glass.dispose();plane.geometry.dispose();}
  };
}

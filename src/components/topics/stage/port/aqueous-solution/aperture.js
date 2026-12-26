/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/aperture.js by integration/port-topics.mjs. Edit it there. */
// 이웃과 주인공이 서로 가리는 순서를 정한 다음 렌즈를 통과시킨다.
// 초점에서 멀수록 넓은 원 안의 색을 모은다. 초점 밖의 물체도 가운데는 불투명하다.
export function aperture(T,renderer,scene,camera,blend,groups,ctx){
  if(!renderer.isWebGLRenderer)return {draw(){},dispose(){}};
  const shape=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
  shape.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const focus={value:new T.Vector4()};
  const bounds={value:new T.Vector4(0,0,1,1)};
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.RawShaderMaterial({
    ...blend,uniforms:{image:{value:shape.texture},distanceMap:{value:shape.depthTexture},focus,bounds},
    vertexShader:`precision highp float;
      uniform vec4 bounds;
      in vec3 position; out vec2 p;
      void main(){
        p=mix(bounds.xy,bounds.zw,position.xy*.5+.5);
        gl_Position=vec4(p*2.-1.,0.,1.);
      }`,
    fragmentShader:`precision highp float;
      uniform highp sampler2D image, distanceMap;
      uniform vec4 focus;
      in vec2 p;
      out vec4 color;
      // 투영 행렬에서 얻은 카메라 공간의 거리로 착란원의 반경을 정한다.
      float radius(vec2 q){
        float z=texture(distanceMap,q).r;
        float d=focus.y/(2.*z-1.+focus.x);
        return z>.999999 ? .74 : clamp(abs(d-focus.z)*.79,.32,1.);
      }
      void main(){
        vec2 texel=1./vec2(textureSize(image,0));
        vec4 c=texture(image,p);
        if(focus.w==0.){color=c;return;}
        if(c.a==0. && texture(image,p+texel*vec2(2.,2.)).a+
            texture(image,p-texel*vec2(2.,2.)).a+texture(image,p+texel*vec2(-2.,2.)).a+
            texture(image,p+texel*vec2(2.,-2.)).a==0.)discard;
        vec2 r=texel*focus.w*radius(p);
        // 두 겹의 원을 엇갈려 놓고 모은다.
        vec2 d=vec2(.947,.229);
        for(int i=0;i<10;i++){
          c+=texture(image,p+r*d*(i%2==0?1.:.545));
          d=mat2(.809017,.587785,-.587785,.809017)*d;
        }
        color=c/11.;
      }`
  }));
  screen.frustumCulled=false;
  scene.add(screen);screen.renderOrder=3.7;screen.visible=false;
  const pieces=groups.flatMap(g=>[g.mesh,g.solid]).filter(m=>m && m.parent===scene);
  for(const m of scene.children)if(m.userData.instruments)pieces.push(m);
  // 빈 곳까지 매번 다섯 번씩 읽지 않도록 앞쪽 분자와 눈금이 보이는 곳만 합성한다.
  // 투영된 구의 반경은 중심에서 카메라 쪽으로 반지름만큼 다가간 깊이로 넉넉히 잡는다.
  const front=groups.filter(g=>g.mesh.parent===scene);
  const marks=pieces.find(m=>m.userData.instruments)?.userData.instruments || [];
  const point=new T.Vector3();
  function crop(m,w,h){
    let left=1,right=0,bottom=1,top=0;
    function include(source,i,r){
      point.fromArray(source,i).applyMatrix4(camera.matrixWorldInverse);
      const d=-point.z;
      if(d<=r){left=bottom=0;right=top=1;return;}
      const x=m[0]*point.x/d, y=m[5]*point.y/d;
      const rx=r*(m[0]+Math.abs(x))/(d-r), ry=r*(m[5]+Math.abs(y))/(d-r);
      left=Math.min(left,(1+x-rx)*.5); right=Math.max(right,(1+x+rx)*.5);
      bottom=Math.min(bottom,(1+y-ry)*.5); top=Math.max(top,(1+y+ry)*.5);
    }
    for(const {geo,ib} of front)for(let i=0;i<geo.instanceCount;i++){
      const q=i*ib.stride;
      include(ib.array,q+16,ib.array[q+19]+.4);
    }
    for(const [,,a,b,r] of marks){include(a,0,r);include(b,0,r);}
    const pad=4+Math.ceil(focus.value.w);
    bounds.value.set(Math.max(0,(Math.floor(left*w)-pad)/w),Math.max(0,(Math.floor(bottom*h)-pad)/h),
      Math.min(1,(Math.ceil(right*w)+pad)/w),Math.min(1,(Math.ceil(top*h)+pad)/h));
  }
  return {
    draw(on,scale,speed,wide,resolution=.87,sharp=false){
      if(on!==screen.visible){
        for(const obj of pieces)obj.layers.set(+on);
        screen.visible=on;
      }
      if(!on)return;
      const ratio=renderer.getPixelRatio();
      const w=Math.round(ctx.W*ratio*resolution),h=Math.round(ctx.H*ratio*resolution);
      shape.setSize(w,h);
      const {elements:m}=camera.projectionMatrix;
      focus.value.set(m[10],-m[14],camera.position.z-.43,sharp?0:(Math.min(2.37,scale*ratio*.026)*(1.-.61*wide)+speed*scale*ratio*.087)*(resolution/.87));
      crop(m,w,h);
      const state=renderer.getRenderTarget();
      camera.layers.set(1);
      renderer.setRenderTarget(shape);
      renderer.render(scene,camera);
      renderer.setRenderTarget(state);
      camera.layers.set(0);
    },
    dispose(){
      shape.dispose();screen.removeFromParent();
      screen.material.dispose();screen.geometry.dispose();
    }
  };
}

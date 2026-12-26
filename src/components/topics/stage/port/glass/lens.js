/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/lens.js by integration/port-topics.mjs. Edit it there. */
// 먼저 깊이 검사를 마친 금속 단면을 찍고, 표면까지의 거리로 초점을 맞춘다.
// 용지와 맞닿는 마지막 경계에서만 사진 전체를 걷는다. 원자 사이의 틈은
// 이웃 구와 뒤의 단면이 차지하므로 초점이 흐려져도 바탕색이 스며들지 않는다.
export function closeup(ctx,T,scene,camera,renderer,intro){
  if(!ctx._gl)return {sample:scene,expose(){},dispose(){}};
  const sample=new T.Scene();
  const target=new T.WebGLRenderTarget(1,1,{
    depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true
  });
  const u={...intro.uniforms,photo:{value:null},depthMap:{value:null},
    crop:{value:new T.Vector2()},size:{value:new T.Vector2()},plane:{value:new T.Vector4()},frame:{value:new T.Vector4()}};
  const plate=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 st;
    uniform sampler2D photo,depthMap,coat,coatDepth;
    uniform vec4 nearPlane;
    uniform vec2 film;
    uniform float focus,image,develop;
    uniform bool hasCoat;
    float fade(float x,float w){return 1.-exp(-x*x/(w*w));}
    vec4 foreground(){
      float z=texture2D(coatDepth,st).r;
      float d=nearPlane.x/(nearPlane.y-z);
      float r=min(8.,nearPlane.w*(.008*abs(d-nearPlane.z)+.033*focus));
      vec4 c=textureLod(coat,st,max(0.,log2(max(1.,r))));
      c.rgb=max(vec3(0.),(c.rgb-.085*c.a)*1.09);
      if(develop>=1.)return c;
      // 표지 렌더와 같은 필름 좌표를 쓴다. 겹치는 동안에도
      // 가장자리에서 사진과 모형을 합친 불투명도가 a가 되도록 한다.
      vec2 p=(st-.5)*film+.5;
      float x=p.x,y=p.y;
      float a=fade(x,.076+.074*y*y)*fade(1.-x,.082+.081*(1.-y)*(1.-y))*
        fade(y,.057+.27*(x-.33)*(x-.33))*fade(1.-y,.076+.24*(x-.66)*(x-.66));
      float matte=a*(1.-image)/max(.00001,1.-a*image);
      return c*mix(matte,1.,develop);
    }
    uniform float strength;uniform vec2 size,crop;
    uniform vec4 plane,frame;
    vec4 section(float y,vec2 rect){
      vec2 uv=min(st*crop,crop-.5/size);
      float z=textureLod(depthMap,uv,0.).r;
      float depth=plane.x/(plane.y-z);
      float gap=abs(depth-plane.z);
      float edge=dot(rect,rect);
      bool probe=frame.z>0.;
      // 탐침의 앞면과 그 위의 힘 표시는 카메라에 가깝다.
      if(probe&&depth<plane.z)gap*=.084;
      float coc=clamp((gap-.105)*plane.w,0.,size.x*.0068);
      float mip=max(0.,log2(max(coc,.5))-.48);
      vec4 c=textureLod(photo,uv,mip);
      if(coc>1.){
        vec2 d=coc/size*.52;
        vec2 a=vec2(.866,.5)*d,b=vec2(-.866,.5)*d;
        c=mix(c,(textureLod(photo,uv+a,mip)+textureLod(photo,uv+b,mip)+
          textureLod(photo,uv-vec2(0.,d.y),mip))*.333333,smoothstep(1.,2.,coc)*.73);
      }
      // 단면 뒤쪽까지 닿지 않은 광선에는 깊은 틈의 어두운 반사만 남긴다.
      c+=vec4(.082,.099,.117,1.)*(1.-c.a);
      float windowLight=1.-.31*smoothstep(.052,.57,edge);
      float flag=.84+.19*smoothstep(-.48,.22,rect.x-.48*rect.y);
      c.rgb*=windowLight*flag;
      if(frame.w>0.)c.rgb*=.38+.62*smoothstep(.0,frame.w,y);
      // 희뿌연 이중 노출 없이 깊은 암부와 밝은 금속의 대비를 유지한다.
      c.rgb=max(vec3(0.),(c.rgb-.094*c.a)*1.116);
      return c;
    }
    void main(){
      float y=1.-st.y;
      if(y>=frame.x)discard;
      vec2 rect=vec2(st.x-.5,y/frame.x-.48);
      vec4 c=hasCoat?foreground():vec4(0.);
      // 앞면이 가린 곳에서는 뒤쪽 시료의 초점과 색을 다시 구하지 않는다.
      if(c.a<.9999&&strength>0.)c+=section(y,rect)*(strength*(1.-c.a));
      // 합성한 뒤에 한 번만 가장자리를 부드럽게 한다.
      float fall=rect.x*rect.x*(1.+.28*rect.x);
      float edgeWidth=frame.y*(.87+1.36*fall);
      float contour=frame.y*(1.27*fall+.042*sin(13.*rect.x+.75));
      float mask=smoothstep(.0,edgeWidth,frame.x-y-contour);
      gl_FragColor=c*(hasCoat?mix(1.,mask,develop):mask);
    }`
  }));
  plate.frustumCulled=false;plate.renderOrder=2;scene.add(plate);
  function expose(at,room,ratio,cam,s,bottom=room.bottom){
    const W=Math.floor(ctx.W*ratio),H=Math.floor(ctx.H*ratio);
    const first=at===0,probe=at===1||at===3;
    const scale=cam.s;
    u.frame.value.set(bottom/ctx.H,Math.min(1.68*scale,.31*bottom)/ctx.H,
      probe?1:0,first?Math.min(ctx.small?74:116,room.bottom*.46)/ctx.H:0);
    if(!u.strength.value&&s.total!==0)return;
    target.setSize(W,H);
    u.photo.value=target.texture;u.depthMap.value=target.depthTexture;
    // 표지 뒤에 가려진 단면은 초점이 옮겨 가는 속도에 맞춰 해상도를 높인다.
    // 버퍼는 그대로 두고 사용하는 영역만 바꾼다.
    const q=u.hasCoat.value&&ratio>1?.39+.61*ctx.smooth((s.total-2.02)/1.33):1;
    const w=Math.round(W*q),h=Math.round(H*q),rows=Math.min(h,Math.ceil(bottom*ratio*q)+18);
    u.crop.value.set(w/W,h/H);
    target.viewport.set(0,0,w,h);
    target.scissorTest=true;
    target.scissor.set(0,h-rows,w,rows);
    const {near,far}=camera;
    const dist=near/.28;
    u.size.value.set(W,H);
    u.plane.value.set(near*far/(far-near),far/(far-near),dist-(probe?.42:.28),
      (probe?.017:.029)*ratio*q*cam.s);
    const old=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try{renderer.render(sample,camera);}finally{renderer.setRenderTarget(old);}
  }
  return {sample,expose,dispose(){
    scene.remove(plate);plate.geometry.dispose();plate.material.dispose();target.dispose();
  }};
}

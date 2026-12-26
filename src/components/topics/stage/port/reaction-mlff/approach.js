/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/approach.js by integration/port-topics.mjs. Edit it there. */
// 단량체의 반응 중심에서 본 접근 방향. 파란빛이 차지하는 각도가 줄어든다.
// 화면의 두 반응 중심을 잇는 결합으로 보이지 않게 바깥 호에서 안쪽으로 빛을 흩는다.
export function approach(ctx,{T,scene}) {
  const geometry=new T.PlaneGeometry(2,2);
  const center={value:new T.Vector2()},radius={value:0},angle={value:0},weight={value:0};
  const tint={value:new T.Vector3(...(ctx.dark?[.38,.73,1]:[.102,.359,.682]))};
  const material=new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,
    uniforms:{center,radius,angle,weight,tint},
    vertexShader:`
      uniform vec2 center;
      uniform float radius;
      out vec2 local;
      void main(){
        local=vec2(.5-.5*position.x,position.y)*1.12;
        vec2 p=center+radius*vec2(-local.x,local.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,-360.,1.);
      }`,
    fragmentShader:`
      uniform float angle,weight;
      uniform vec3 tint;
      in vec2 local;
      out vec4 frag;
      void main(){
        float r=length(local),a=atan(local.y,max(.001,local.x))/angle;
        float width=max(fwidth(a),.055);
        float mask=1.-smoothstep(1.-width,1.+width,abs(a));
        float streak=.5+.5*cos(12.56637*a);
        float fan=smoothstep(.19,.91,r)*(1.-smoothstep(.989,1.012,r));
        float tip=exp(-abs(r-1.)*31.);
        float rays=mix(.155,.345,streak*streak)*(1.-smoothstep(.44,1.2,width));
        frag=vec4(tint,weight*mask*(fan*rays+.45*tip));
      }`});
  const mesh=new T.Mesh(geometry,material);
  mesh.renderOrder=-.75;mesh.frustumCulled=false;scene.add(mesh);
  return {draw(window){
    mesh.visible=!!window&&window.op>.001;
    if(!mesh.visible)return;
    center.value.set(window.x,ctx.H-window.y);
    radius.value=window.radius;angle.value=window.angle;weight.value=window.op;
  },dispose(){scene.remove(mesh);material.dispose();geometry.dispose();}};
}

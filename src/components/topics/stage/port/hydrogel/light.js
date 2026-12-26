/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/light.js by integration/port-topics.mjs. Edit it there. */
// 크기가 크게 바뀔 때 앞 장면을 잠시 겹친다. 이미 그린 입체를 한 번만 저장한다.
export function dissolve({T,scene,renderer,camera,materials,plane,blend}){
  const buffer=new T.WebGLRenderTarget(2,2);
  const size=new T.Vector2();
  const u={prior:{value:buffer.texture},fade:{value:0},anchor:{value:new T.Vector2()},zoom:{value:0}};
  const mat=new T.ShaderMaterial({...blend,blendDst:T.OneFactor,glslVersion:T.GLSL3,uniforms:u,
    vertexShader:`out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`precision highp float;
      uniform sampler2D prior;
      uniform float fade,zoom;
      uniform vec2 anchor;
      in vec2 v;
      out vec4 frag;
      void main(){
        vec2 p=anchor+(v-anchor)*(1.+zoom);
        frag=texture(prior,p)*fade;
      }`});
  const mesh=new T.Mesh(plane,mat);
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.renderOrder=12;
  scene.add(mesh);
  materials.push(mat,buffer);
  function remember(x,y){
    mesh.visible=false;
    u.anchor.value.set(x,y);
    renderer.getDrawingBufferSize(size);
    buffer.setSize(size.x,size.y);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(buffer);
    renderer.clear();
    renderer.render(scene,camera);
    renderer.setRenderTarget(previous);
  }
  function fade(f,zoom=0){
    mesh.visible=f<.999;
    u.fade.value=1-f;
    u.zoom.value=zoom*f;
  }
  return {remember,fade};
}

// 시편 아래의 그늘과 굴절된 빛이 퍼지는 범위가 시편의 길이와 두께를 따른다.
export function footprint({T,scene,materials,plane,blend,ctx}){
  const u={shade:{value:0},night:{value:+ctx.dark}};
  const mat=new T.ShaderMaterial({...blend,glslVersion:T.GLSL3,uniforms:u,
    vertexShader:`out vec2 v; void main(){
      v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`precision highp float;
      uniform float shade,night;
      in vec2 v;
      out vec4 frag;
      void main(){
        vec2 q=max(abs(v)-vec2(.43,.45),0.)*vec2(3.2,3.7);
        float a=exp(-2.7*dot(q,q))*(1.-smoothstep(.7,.99,max(abs(v.x),abs(v.y))));
        float rim=exp(-pow(abs(length(v*vec2(.93,1.1))-.65)*13.,2.))*(.28+.46*v.y+.26*v.x);
        vec3 color=mix(vec3(.055,.26,.28),vec3(.065,.15,.17),night);
        float k=.22*a;
        frag=(vec4(color,1.)*k+vec4(.36,.82,.88,1.)*max(0.,rim)*.33)*shade;
      }`});
  const mesh=new T.Mesh(plane,mat);
  mesh.renderOrder=-2;
  mesh.frustumCulled=false;
  mesh.rotation.x=-Math.PI*.5;
  scene.add(mesh);
  materials.push(mat);
  return {
    show(length,radius,alpha){
      mesh.scale.set(1.54*length,1.53*radius,1);
      mesh.position.set(.46,-radius-.03,-.18);
      mesh.visible=alpha>.001;
      u.shade.value=alpha;
    },
    hide(){mesh.visible=false;}
  };
}

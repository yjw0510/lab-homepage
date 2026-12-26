/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/network-lit.js by integration/port-topics.mjs. Edit it there. */
// 사슬의 각 마디에 카메라를 향한 사각형을 놓고, 그 안에서 광선과 구면의 교점을 구한다.
// 실제 깊이와 이웃 두 개의 중심을 사용한다. 모서리로 갈수록 굴절 때문에 마디가 조금씩 밀린다.
export const surface=`
uniform float load,clock,travel,offY;
uniform mat3 viewAxes;
uniform vec3 pivot;
uniform vec2 halfField;
uniform float distanceToEye;
vec3 pull(vec3 p) {
  float a=p.x*.070;
  // 중심에서 멀어질수록 변형률이 작아진다. 길이 방향 미분의 제곱근으로 두께와 폭을 나눈다.
  float k=1.+load*inversesqrt(1.+a*a);
  float r=inversesqrt(1.+load*pow(1.+a*a,-1.5));
  return vec3(p.x*k,p.y*r,p.z*r);
}
vec3 cameraView(vec3 p){
  return viewAxes*(p-pivot);
}
vec4 projectView(vec3 p){
  float w=1.-p.z/distanceToEye;
  return vec4(p.xy/halfField+vec2(0.,offY*w), -p.z*w/32.,w);
}`;
export const particle=`
uniform float behind,focal,focusSpan;
// 한 층에 빛이 전혀 닿지 않으면 이웃 위치와 반사광을 계산하기 전에 제외한다.
bool invisible(float z){
  float k=abs(z-focal)/focusSpan;
  return behind>.5?k<=.31:k>=1.18;
}
out vec2 disk;
flat out vec3 pigment;
#ifdef MICELLE
flat out vec3 metric;
#endif
flat out vec4 first,second;
flat out float depth,radius,seed,weight;
void paint(vec3 p,vec4 a,vec4 b,float r,vec3 color){
  pigment=color;weight=1.;
  first=vec4((a.xyz-p)/r,a.w/r);
  second=vec4((b.xyz-p)/r,b.w/r);
  seed=float(gl_InstanceID);
  disk=position.xy*1.121;
  radius=r;
  depth=p.z;
  #ifdef MICELLE
    // 젖은 말단과 가운데 사슬은 각자 바로 옆의 마디가 당기는 방향으로 길어진다.
    // 납작해지는 방향도 사슬의 방향과 함께 움직인다.
    vec2 tangent=b.xy-a.xy;
    tangent/=max(.00001,length(tangent));
    float m=.065*sin(seed*1.36),s=.047*sin(seed*2.49);
    mat2 shape=mat2(1.+m,s,s,1.-m)+.106*outerProduct(tangent,tangent);
    mat2 invShape=inverse(shape);
    first.xy=invShape*first.xy;
    second.xy=invShape*second.xy;
    metric=vec3(invShape[0],invShape[1].y);
    p.xy+=r*(shape*disk);
  #else
    p.xy+=r*disk;
  #endif
  gl_Position=projectView(p);
}`;
export const wet=`
in vec2 disk;
flat in vec3 pigment;
#ifdef MICELLE
flat in vec3 metric;
#endif
flat in vec4 first,second;
flat in float depth,radius,seed,weight;
uniform float focal,behind,focusSpan;
out vec4 pixel;
// 매끈하게 합친 세 구면의 거리장. 중심 마디 양편에서 같은 법선으로 수렴한다.
vec4 weld(vec4 a,vec3 p,vec4 b){
  vec3 v=p-b.xyz;
  float d=max(.00001,length(v));
  float f=d-b.w;
  #ifdef MICELLE
    float k=.545*min(1.,b.w);
  #else
    float k=.32*min(1.,b.w);
  #endif
  float t=clamp(.5+.5*(a.w-f)/max(.0001,k),0.,1.);
  return vec4(mix(a.xyz,v/d,t),mix(a.w,f,t)-k*t*(1.-t));
}
vec4 surfaceAt(vec3 p){
  float d=max(.00001,length(p));
  vec4 ball=vec4(p/d,d-1.);
  return weld(weld(ball,p,first),p,second);
}
vec2 neighborLight(vec4 adj,vec3 n){
  float d=max(.001,length(adj.xyz));
  return studioPair(1.,adj.w,d,dot(n,adj.xyz)/d);
}
void main(){
  float h=1.-dot(disk,disk);
  float aa=max(.012,.36*fwidth(h));
  float k=abs(depth-focal)/focusSpan;
  float blur=smoothstep(.31,1.18,k);
  // 초점을 통과할 때 앞뒤 층에 들어가는 빛의 합이 끊기지 않는다.
  float amount=behind>.5?smoothstep(.31,.87,k):1.-blur;
  amount*=weight;
  if(h<-.247||amount<.001)discard;
  vec3 n0=vec3(disk,sqrt(max(.014,h)));
  // 먼 층은 마지막에 조리개 폭만큼 퍼진다. 초점 앞의 세 구면 교차는 가까운 층에서만 푼다.
  if(behind>.5){
    if(h<0.)discard;
    float shadow=(1.-.72*neighborLight(first,n0).x)*(1.-.72*neighborLight(second,n0).x);
    vec3 lit=pigment*pigment*(.18+studioDiffuse(n0))*(.4+.6*shadow);
    lit+=.084*studioEnv(reflect(vec3(0.,0.,-1.),n0),.19)*shadow;
    vec3 haze=mix(pow(studioNeutral(lit),vec3(.454545)),vec3(.43,.66,.74),
       .052+.54*(1.-exp(-.32*max(0.,(focal-depth)/focusSpan))));
    gl_FragDepth=.5-(depth+radius*n0.z)/64.;
    pixel=vec4(haze,1.)*amount;
    return;
  }
  vec4 hit=surfaceAt(n0);
  if(hit.w>.012&&h<0.)discard;
  for(int j=0;j<2;j++){
    n0.z-=clamp(hit.w/max(.31,hit.z),-.26,.21);
    hit=surfaceAt(n0);
  }
  float coverage=smoothstep(-aa,.01,max(h,-hit.w));
  if(h<0.)coverage*=1.-smoothstep(.0,.013,hit.w);
  if(coverage<.001)discard;
  float m=sin(dot(n0,vec3(1.93,3.21,-2.45))+seed*1.254);
  // 수막 두께의 느린 변화가 정반사 위치를 옮긴다. 구의 외곽과 이웃의 접점은 유지한다.
  vec3 ripple=sin(n0.zxy*4.21+seed*vec3(.89,2.3,.38)+m);
  #ifdef MICELLE
    hit.xy=mat2(metric.xy,metric.yz)*hit.xy;
    vec3 N=normalize(hit.xyz+.102*ripple+.043*sin(8.1*n0.yzx+vec3(m,seed,.38)));
  #else
    vec3 N=normalize(hit.xyz+.068*ripple+.017*sin(9.6*n0.yzx+vec3(m,seed,.38)));
  #endif
  vec2 a=neighborLight(first,N),b=neighborLight(second,N);
  float ao=(1.-a.x)*(1.-b.x);
  float spec=.117+.033*cos(seed*1.079)+.019*m;
  vec3 R=reflect(vec3(0.,0.,-1.),N);
  vec3 light=studioDiffuse(N);
  vec3 reflected=studioEnv(R,spec);
  vec3 through=studioEnv(refract(vec3(0.,0.,-1.),N,.73),.28);
  float rim=pow(1.-clamp(N.z,0.,1.),3.);
  float phase=sin(seed*.272+1.7*N.y);
  vec3 c=pigment*pigment*(.842+.114*phase+.098*m)*(.16+1.03*light+.26*through)*(.34+.66*ao);
  c+=.45*(a.y+b.y)*light*pigment*pigment*ao;
  c+=(.091+.142*rim)*reflected*(.24+.76*ao);
  c+=vec3(.041,.085,.149)*pow(max(-.63*N.x-.78*N.y,0.),6.)*(.54+.46*phase);
  c+=vec3(.005,.017,.036)*(.5+rim);
  float window=dot(N,normalize(vec3(.59+.121*ripple.x,.69+.095*m,.42+.081*ripple.z)));
  c+=vec3(.43,.66,.89)*(.19+.101*phase)*smoothstep(.941,1.,window);
  #ifdef MICELLE
    float caustic=dot(N,normalize(vec3(-.72+.16*phase,-.63+.075*m,.24)));
    c+=vec3(.24,.52,.78)*(.32+.21*phase)*smoothstep(.916,.999,caustic)*ao;
  #endif
  c+=.033*studioEnv(normalize(vec3(R.z,-R.x,R.y)),.14)*(.44+.56*ao);
  float z=depth+radius*n0.z;
  gl_FragDepth=.5-z/64.;
  float haze=.052+.54*(1.-exp(-.32*max(0.,(focal-depth)/focusSpan)));
  vec3 glaze=pow(studioNeutral(c),vec3(.454545));
  glaze=mix(glaze,vec3(.43,.66,.74),haze);
  pixel=vec4(glaze,1.)*(amount*coverage);
}`;

// 조밀한 구름을 한 번에 보낸다. 앞뒤 마디를 같은 텍스처에서 찾아 표면을 잇는다.
export function beads(env,world,num,vertex,uniforms,attrs,defines={}) {
  const {T,plane,studio,materials}=env;
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',plane.attributes.position);
  g.setIndex(plane.index);
  for(const [name,a] of Object.entries(attrs)){
    g.setAttribute(name,new T.InstancedBufferAttribute(a,a.length/num));
  }
  const mat=new T.ShaderMaterial({defines,glslVersion:T.GLSL3,uniforms:{...studio.uniforms,...uniforms},
    vertexShader:surface+particle+vertex,fragmentShader:studio.glsl+wet});
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;
  g.instanceCount=num;
  world.add(mesh);
  materials.push(g,mat);
  return mesh;
}

export function table(env,buffer,rows=1){
  const {T,materials}=env,n=buffer.length/(4*rows);
  const h=Math.ceil(n/256);
  const pixels=new Float32Array(256*h*rows*4);
  for(let k=0;k<rows;k++)pixels.set(buffer.subarray(k*n*4,(k+1)*n*4),k*h*1024);
  const image=new T.DataTexture(pixels,256,h*rows,T.RGBAFormat,T.FloatType);
  image.needsUpdate=true;
  materials.push(image);
  return {value:image};
}

export function axes(T,yaw,pitch,roll){
  const z=new T.Vector3(yaw,pitch,1).normalize();
  const u=new T.Vector3(1,0,-yaw).normalize();
  const v=new T.Vector3().crossVectors(z,u);
  const x=u.clone().multiplyScalar(Math.cos(roll)).addScaledVector(v,-Math.sin(roll));
  const y=v.multiplyScalar(Math.cos(roll)).addScaledVector(u,Math.sin(roll));
  return new T.Matrix3().set(...x.toArray(),...y.toArray(),...z.toArray());
}

// 버퍼가 덮는 화면의 높이. 넓은 화면의 그림은 글상자의 윗변까지 내려온다. 모자라면 맨 아랫줄이 늘어져 줄무늬가 생긴다.
export const depth=({small})=>small?.70:.78;
export function maps(env,u){
  const {T,materials,ctx,renderer,camera,plane,scene,blend}=env;
  const world=new T.Scene();
  u.behind={value:0};
  u.focusSpan??={value:1};
  u.offY??={value:0};
  // 시편과 미셀은 동시에 노출하지 않는다. 전환 직전에 저장한 한 장을 쓰므로 버퍼도 같이 쓴다.
  if(!env.layers){
    const options={minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true};
    const nodes=new T.WebGLRenderTarget(2,2,options),rear=new T.WebGLRenderTarget(2,2,options);
    env.layers={nodes,rear};
    materials.push(nodes,rear);
  }
  const {nodes,rear}=env.layers;
  u.visibleHeight={value:1};
  const uniforms={...u,rear:{value:rear.texture},sites:{value:nodes.texture},alpha:{value:1},
    size:{value:new T.Vector2()},bottom:{value:0},night:{value:+ctx.dark}};
  const screen=(fragmentShader)=>{
    // 바닥부터 새로 합친 색이다. 투명한 바탕을 다시 읽어 섞을 필요가 없다.
    const mat=new T.ShaderMaterial({...blend,blending:T.NoBlending,glslVersion:T.GLSL3,uniforms,
      vertexShader:`uniform float visibleHeight;
        out vec2 tex;
        void main(){
          tex=vec2(uv.x,1.-(1.-uv.y)*visibleHeight);
          gl_Position=vec4(position.x,2.*tex.y-1.,0.,1.);
        }`,fragmentShader});
    const m=new T.Mesh(plane,mat);
    m.frustumCulled=false;m.renderOrder=2;m.visible=false;
    materials.push(mat);scene.add(m);
    return m;
  };
  function resize(){
    // 화면의 전경은 고해상도로 유지하고, 초점 뒤쪽은 흐림 반경보다 성기지 않게 표본을 둔다.
    // 가로 2304 표본이면 1440 화면에서 수막 아래의 가는 사슬까지 분리된다.
    const d=ctx.small?Math.max(1.6,Math.min(2,ctx.dpr)):Math.max(1.6,Math.min(ctx.dpr,2304/ctx.W));
    nodes.setSize(Math.ceil(ctx.W*d),Math.ceil(ctx.H*depth(ctx)*d));
    rear.setSize(Math.ceil(nodes.width*.49),Math.ceil(nodes.height*.49));
    uniforms.size.value.set(ctx.W,ctx.H);
  }
  function expose(alpha,height=1){
    uniforms.alpha.value=alpha;
    const prev=renderer.getRenderTarget();
    // 보이지 않는 아래쪽은 합성에 쓰지 않는다. 굴절과 흐림에 필요한 둘레는 시편에서 남긴다.
    for(const target of [rear,nodes]){
      const keep=Math.min(target.height,Math.ceil(height*target.height));
      target.scissorTest=keep<target.height;
      target.scissor.set(0,target.height-keep,target.width,keep);
    }
    u.behind.value=1;
    renderer.setRenderTarget(rear);renderer.render(world,camera);
    u.behind.value=0;
    renderer.setRenderTarget(nodes);renderer.render(world,camera);
    renderer.setRenderTarget(prev);
  }
  return {world,uniforms,screen,resize,expose,nodes};
}

export const lens=`
uniform sampler2D sites,rear;
uniform vec2 size,halfField;
uniform float focal,night,alpha,clock;
in vec2 tex;
out vec4 pixel;
vec4 aperture(vec2 uv,float level){
  vec2 stepSize=exp2(level)*.54/vec2(textureSize(sites,0));
  vec2 x=stepSize*vec2(.86,.5),y=stepSize*vec2(-.5,.86);
  return .25*(textureLod(sites,uv+x,level)+textureLod(sites,uv-x,level)
             +textureLod(sites,uv+y,level)+textureLod(sites,uv-y,level));
}
vec4 develop(vec2 uv,vec3 bath,float strength,float maxBlur){
  float level=clamp(log2(.82+1.82*strength),.85,maxBlur);
  vec2 dx=exp2(level)*.53/vec2(textureSize(rear,0));
  vec2 x=dx*vec2(.5,.86),y=dx*vec2(.86,-.5);
  vec4 farField=.25*(textureLod(rear,uv+x,level)+textureLod(rear,uv-x,level)
                    +textureLod(rear,uv+y,level)+textureLod(rear,uv-y,level));
  farField.rgb=mix(farField.rgb,bath*farField.a,.22);
  vec4 nearField=textureLod(sites,uv,.27);
  // 미셀의 가까운 층에서는 화면에 투영한 마디의 가장자리만 살짝 흐린다.
  if(maxBlur<4.)nearField=mix(nearField,textureLod(sites,uv,1.39),.16);
  else nearField=mix(nearField,aperture(uv,.98),.16);
  return nearField+(1.-nearField.a)*farField;
}`;

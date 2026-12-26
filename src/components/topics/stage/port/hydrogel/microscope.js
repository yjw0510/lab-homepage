/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/microscope.js by integration/port-topics.mjs. Edit it there. */
// 접사 전용이다. 한 초점면에 있는 주사슬과 멀리 있는 가닥은 따로 모아 렌즈에서 합친다.
import {filaments} from "./filament.js";
import {createLight} from "../light.js";

const vertex=`
in vec4 site,tip,ink;
out vec3 point,normal0,albedo;
flat out float kind,strength;
out vec3 local;
out vec4 illumination;
uniform float scale;
// 원자가 모이는 도중 사라지는 원자의 그림자도 함께 줄인다.
vec4 mappingLight(int id,vec3 p,vec3 n){
  vec4 own=studioBody(id);
  ivec4 ids=ivec4(texelFetch(uStudioNear,ivec2(0,id),0));
  float sky=1.,beam=1.;
  vec3 bounce=vec3(0.);
  for(int i=0;i<4;i++){
    if(ids[i]<0)break;
    vec4 other=studioBody(ids[i]);
    vec3 delta=other.xyz-own.xyz;
    float d=max(.0001,length(delta));
    float exposed=smoothstep(0.,1.6*min(own.w,other.w),d+other.w-own.w);
    exposed*=1.-smoothstep(1.1,1.62,d/(other.w+own.w));
    if(exposed<=0.)continue;
    vec2 pair=studioPair(own.w,other.w,d,dot(n,delta)/d)*exposed;
    sky*=1.-pair.x;
    beam*=1.-exposed*studioShadow(other.xyz-p,vec3(0.),other.w);
    bounce+=pair.y*studioColor(ids[i]).rgb;
  }
  vec3 light=studioDiffuse(n);
  vec3 key=min(light,studioLayer(studioUV(n),6.));
  vec3 lit=(light-key)*sky+key*beam*(.31+.69*sky);
  return vec4(lit+light*bounce*(.023+.71*sky),sky*beam);
}
void main(){
  int sid=int(ink.w+.5);
  kind=tip.w;strength=tip.y;
  vec3 N=normal,origin=site.xyz;
  float r=site.w;
  albedo=ink.rgb;
  local=normal+vec3(.157,.193,.127)*mod(tip.x,41.);
  point=origin+N*r;
  normal0=N;
  if(kind>.001){
    // 이웃의 빛과 그늘은 받되 각 비드의 표면은 따로 둔다.
    float id=scale>1.?float(sid):tip.x;
    vec3 axes=vec3(1.)+kind*.029*cos(vec3(1.37,2.64,1.026)*id+vec3(0.,1.57,.71));
    point=origin+N*r*axes;
    normal0=normalize(N/axes);
  }
  if(kind<0.)illumination=vec4(studioDiffuse(N),1.);
  else if(scale<1.)illumination=mappingLight(sid,point,normal0);
  else illumination=studioLighting(sid,point,normal0);
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

const fragment=`
in vec3 point,normal0,albedo;
in vec4 illumination;
flat in float kind,strength;
in vec3 local;
uniform sampler2D grain;
uniform float scale,focus;
out vec4 pixel;
vec3 textureAt(vec3 p){
  return texture(grain,vec2(p.x+.62*p.z,p.y-.45*p.z)).rgb-.5;
}
void main(){
  // 큰 비드에서는 매끈한 수막이 확산광보다 먼저 보인다. 무늬를 반사 법선에서 분리한다.
  float polish=1.-step(1.,scale);
  vec3 p=point*scale;
  vec3 low=textureAt(.016*p), mid=textureAt(.083*p),fine=textureAt(.305*p);
  // 표면의 결을 비드와 함께 움직여 사슬이 이동할 때 수면의 반사가 미끄러지지 않게 한다.
  vec3 grainN=textureAt(.128*local);
  if(kind>0.&&polish>.5){
    low=textureAt(.017*local);
    mid=textureAt(.062*local);
    fine=grainN;
  }
  float gel=kind== -1.?.57:clamp(kind,0.,1.);
  vec3 n=normalize(normal0+gel*(1.-.29*polish)*(.109*low+.075*mid+.044*fine));
  vec3 v=normalize(cameraPosition-point);
  float facing=clamp(dot(n,v),0.,1.);
  vec3 R=reflect(-v,n);
  float rim=pow(1.-facing,3.);
  vec4 env=illumination;
  float visibility=.32+.68*env.a;
  float rough=mix(.195,.184+.177*low.x+.066*mid.y,gel);
  vec3 reflection=studioEnv(R,clamp(mix(rough,.114+.079*mid.y+.044*grainN.z,polish*gel),.046,.32));
  float drift=sin(dot(p,vec3(1.69,1.12,1.6))+2.*low.x);
  drift*=1.-.81*polish;
  low*=1.-.62*polish;mid*=1.-.63*polish;fine*=1.-.52*polish;
  vec3 tint=albedo*albedo*(1.+gel*(.27*drift+.33*low.z+.32*mid.y+.182*fine.x));
  float body=gel*smoothstep(.08,.29,albedo.b-albedo.r);
  float diffuse=1.-.46*body;
  vec3 c=tint*diffuse*(.167+1.09*env.rgb);
  if(kind< -1.5){
    vec3 rd=refract(-v,n,.75);
    vec3 exitN=normalize(n-2.*dot(rd,n)*rd);
    vec3 exitRay=refract(rd,-exitN,1.333);
    vec3 refracted=studioEnv(exitRay,.16);
    c=mix(vec3(.092,.32,.48),vec3(.666,.977,1.06),smoothstep(-.2,.86,-exitRay.y));
    c=.52*c+.27*refracted+.18*env.rgb;
    c=mix(c,reflection,.067+.84*rim);
  }else{
    float gleam=gel*(.042+.054*low.x+.032*drift)+.035;
    float key=mix(1.,.13+.87*smoothstep(-.09,.28,n.y),gel);
    c+=visibility*reflection*key*(gleam*.77+.125*rim);
    if(gel>0.){
      vec3 through=studioEnv(refract(-v,n,.71),.25);
      vec3 edge=studioEnv(normalize(vec3(n.xy,-n.z)),.135);
      vec3 fold=studioEnv(normalize(vec3(R.z,-R.x,R.y)),.171+.074*low.x);
      c+=gel*fold*visibility*(.013+.029*rim)*vec3(.76,.89,1.);
      // 주광이 곡면을 한 번 통과한 뒤 남긴 좁은 밝은 띠와 주변의 푸른 반사광.
      float ring=dot(n,normalize(vec3(.15+.47*low.y,-.85+.16*mid.y,.59)));
      float glint=smoothstep(.84,.994,ring)*(1.-smoothstep(.95,1.,ring));
      c+=body*visibility*(.062+.056*grainN.x)*glint*vec3(.25,.67,.96);
      c+=body*(.065+.028*mid.z)*through*vec3(.44,.76,.88)*(.43+rim);
      // 아래쪽 가장자리를 통과한 빛. 밝은 부분의 폭은 곡률과 입사각을 따른다.
      float lower=smoothstep(-.13,.95,-n.y);
      float refracted=dot(R,normalize(vec3(.47+.16*low.x,-.73,.37+.19*mid.z)));
      vec3 caustic=vec3(.16,.51,.87)*smoothstep(.856,1.,refracted);
      c+=body*(.17+.18*grainN.y)*caustic*visibility;
      c+=body*lower*pow(1.-facing,1.48)*vec3(.18,.31,.43)*(.56+.23*mid.x);
      c+=gel*(diffuse*tint*(.404*through+.23*edge)*(.4+.6*visibility)+
         vec3(.24,.48,.93)*pow(max(0.,dot(n,vec3(.24,.74,-.61))),3.)*.64);
      c+=gel*vec3(.48,.73,.93)*(.031+.076*low.y+.018*mid.x);
      // 젖은 계면에 생기는 좁은 빛은 비드마다 다른 방향으로 퍼진다.
      float sky=dot(n,normalize(vec3(.63+low.z,.72+.8*mid.y,.34)));
      c+=gel*visibility*vec3(.55,.82,1.)*smoothstep(.957,1.,sky)*(.23+.17*drift);
      // 곡면의 뒤쪽에서 돌아온 푸른 빛은 아래를 향한 일부 면에서만 세다.
      float internal=smoothstep(.838,.998,dot(n,normalize(vec3(-.53+1.23*low.z,-1.,.286+.35*mid.x))));
      c+=body*internal*internal*vec3(.079,.251,.91)*(.285+.244*drift+.195*mid.z);
      c+=gel*max(0.,-n.y)*(.024+.16*rim)*vec3(.113,.308,.76);
    }
  }
  // 좁은 반사띠 옆의 얇은 음영으로 물과 맞닿는 경계를 살린다.
  c*=1.-.32*gel*pow(1.-facing,1.52);
  float streak=dot(n,normalize(vec3(.64,.741,.263)));
  c+=vec3(.23,.40,.66)*gel*visibility*smoothstep(.988,.999,streak);
  float depth=-(viewMatrix*vec4(point,1.)).z-focus;
  float fog=.022+.343*(1.-exp(-.181*max(0.,depth*scale)));
  c=mix(c,vec3(.14,.359,.49),fog);
  pixel=vec4(pow(studioNeutral(c*1.076),vec3(.45455)),1.)*strength;
}`;

const fieldVertex=`
in vec4 site;
in vec2 tone;
uniform float scale,time;
out vec3 paint;
out vec2 disk;
void main(){
  vec3 p=site.xyz;
  p+=vec3(.113*sin(time*.51+p.y),.091*cos(time*.47+.6*p.x),0.);
  disk=position.xy;
  vec4 spot=viewMatrix*vec4(scale*p,1.);
  spot.xy+=disk*scale*site.w*.76;
  float depth=clamp(-p.z*.13,.0,1.);
  vec3 tint=mix(vec3(.102,.295,.524),vec3(.29,.581,.714),tone.x);
  tint=mix(tint,vec3(.981,.34,.185),tone.y);
  paint=mix(tint,vec3(.31,.55,.66),depth*.75);
  gl_Position=projectionMatrix*spot;
}`;
const composite=`
in vec2 uv0;
out vec4 frag;
uniform vec4 area;
uniform vec2 clip;
uniform sampler2D closeMap,depthMap,field,grain;
uniform float night,time,alpha,focus,zoom,entry,compare,stacked,footer,height;
vec4 aperture(sampler2D image,vec2 p,float level){
  vec2 t=exp2(level)*.58/vec2(textureSize(image,0));
  vec2 b=vec2(.89,.35)*t,a=vec2(.35,-.89)*t;
  return .25*(textureLod(image,p+b,level)+textureLod(image,p-b,level)
             +textureLod(image,p+a,level)+textureLod(image,p-a,level));
}
void main(){
  vec2 f=(uv0-area.xy)/area.zw;
  if(footer<2.&&f.y< -1.11)discard;
  vec3 n=texture(grain,.028*f+vec2(.00077*time,.00054*time)).rgb-.5;
  vec3 k=texture(grain,.095*f+.002*n.xy).rgb-.5;
  float rise=.5+.34*f.y-.16*f.x+.21*n.x+.09*k.y;
  float v=smoothstep(-.14,1.22,rise);
  vec3 lower=mix(vec3(.447,.604,.683),vec3(.149,.255,.348),night);
  vec3 upper=mix(vec3(.92,.975,.994),vec3(.749,.89,.942),night);
  vec3 pool=mix(lower,upper,v);
  pool+=vec3(.072,.095,.116)*sin(5.5*f.x+3.*f.y+2.*n.y+.21*time)*(.46+.54*v);
  vec2 film=vec2(uv0.x,1.-(1.-uv0.y)/height);
  vec2 uv=film+.005*(n.xy+.36*k.zy);
  // 넓은 화면에서는 물이 반투명한 글상자 뒤까지 이어진다. 사슬을 그린 버퍼의 밑은 비워 둔다.
  float drawn=footer<2.?1.:smoothstep(.0,.05,film.y);
  vec4 behind=aperture(field,uv,2.61+.35*n.z)*drawn;
  float atten=.37-.08*night;
  pool=pool*(1.-atten*behind.a)+atten*behind.rgb;
  float z=texture(depthMap,film).r;
  float d=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
  float blur=clamp(abs(d-focus)*zoom,.0,5.2);
  float lod=.26+log2(1.+.69*blur);
  vec4 hero=textureLod(closeMap,film,.213);
  if(z<.99999&&blur>.395) hero=mix(hero,aperture(closeMap,film,lod),smoothstep(.395,1.31,blur));
  if(z>=.99999){
    hero=mix(hero,textureLod(closeMap,film,1.09),.135);
  }
  hero*=drawn;
  vec3 result=hero.rgb+(1.-hero.a)*pool;
  float fade=footer>0. ? 1.-smoothstep(footer-.245,footer,-f.y)
                       : 1.-smoothstep(.54,1.075,-f.y);
  float sides=1.-smoothstep(.80,1.23,abs(f.x));
  float frame=mix(.41,1.,sides)*fade;
  float gap=mix(smoothstep(-.1,.39,f.x),smoothstep(-.15,.22,-f.y),stacked);
  frame*=1.-.952*compare*gap;
  float show=mix(.44,.988,entry)*mix(frame,fade,hero.a);
  frag=vec4(result,1.)*(show*alpha);
}`;

export function makeMicroscope({ctx,T,camera,scene,renderer,plane,materials,models,blend},data){
  const detail=new T.PerspectiveCamera();
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),test=new T.Sphere();
  const capacity=640;
  const lights=createLight(T,{capacity,small:ctx.small,shadows:true,neighbors:4,dark:ctx.dark});
  const nearScene=new T.Scene(),farScene=new T.Scene();
  const options={minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true};
  const target=new T.WebGLRenderTarget(2,2,{...options,depthTexture:new T.DepthTexture(2,2)});
  const field=new T.WebGLRenderTarget(2,2,options);
  const texels=new Uint8Array(128*128*4);
  let seed=1603;
  for(let i=0;i<texels.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    texels[i]=seed>>>24;
  }
  const grain=new T.DataTexture(texels,128,128);
  grain.minFilter=grain.magFilter=T.LinearFilter;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.needsUpdate=true;
  materials.push(lights,grain,target,field);
  const time={value:0},scale={value:0},focus={value:0};
  function cloud(dest,model,v,f,uniforms){
    const g=new T.InstancedBufferGeometry();
    g.setIndex(model.index);
    for(const key of ["position","normal"])g.setAttribute(key,model.attributes[key]);
    const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms,vertexShader:v,fragmentShader:f});
    const mesh=new T.Mesh(g,mat);
    mesh.frustumCulled=false;
    materials.push(mat,g);
    dest.add(mesh);
    return g;
  }
  const front=cloud(nearScene,models.bead,lights.glsl+vertex,lights.glsl+fragment,
    {...lights.uniforms,time,scale,focus,grain:{value:grain}});
  const tubes=filaments(T,nearScene,materials,lights,lights.glsl+fragment,nearScene.children[0].material.uniforms);
  const raw=new Float32Array(capacity*12);
  const batch=nearScene.children[0].userData.batch={raw,count:0};
  const inst=new T.InstancedInterleavedBuffer(raw,12,1);
  inst.setUsage(T.DynamicDrawUsage);
  for(const [attr,k] of [["site",0],["tip",4],["ink",8]])
    front.setAttribute(attr,new T.InterleavedBufferAttribute(inst,4,k));

  const farScale={value:1};
  // 초점에서 멀리 벗어난 가닥은 각 마디의 원형 투영만 그린다.
  const rear=cloud(farScene,plane,fieldVertex,`
    in vec3 paint;
    in vec2 disk;
    out vec4 color;
    void main(){
      float depth=1.-dot(disk,disk);
      if(depth<0.)discard;
      float l=dot(vec3(disk,sqrt(depth)),vec3(-.46,.81,.37));
      color=vec4(paint*(.64+.44*max(0.,l)),1.);
    }`,{time,scale:farScale});
  const net=new T.InstancedInterleavedBuffer(new Float32Array(data.field.flat()),6,1);
  rear.setAttribute("site",new T.InterleavedBufferAttribute(net,4,0));
  rear.setAttribute("tone",new T.InterleavedBufferAttribute(net,2,4));
  rear.instanceCount=data.field.length;

  const lens={time,focus,height:{value:1},grain:{value:grain},depthMap:{value:target.depthTexture},field:{value:field.texture},
    closeMap:{value:target.texture},clip:{value:new T.Vector2()},
    night:{value:+ctx.dark},area:{value:new T.Vector4()},zoom:{value:0},alpha:{value:1},
    entry:{value:1},compare:{value:0},stacked:{value:0},footer:{value:0}};
  const mat=new T.ShaderMaterial({...blend,blending:T.NoBlending,glslVersion:T.GLSL3,uniforms:lens,
    vertexShader:`out vec2 uv0;uniform float height,footer;
      void main(){
        uv0=vec2(uv.x,1.-(1.-uv.y)*max(height,step(2.,footer)));
        gl_Position=vec4(uv0*2.-1.,0.,1.);
      }`,
    fragmentShader:composite});
  const screen=new T.Mesh(plane,mat);
  screen.frustumCulled=false;
  screen.visible=false;
  screen.renderOrder=2;
  scene.add(screen);
  materials.push(mat);
  let count=0,bodies=0;
  function emit(p,r,c,kind,id=0,alpha=1){
    if(r<.003)return;
    if(count>=capacity)throw new Error("접사에 쓸 수 있는 마디 수를 넘었습니다.");
    const j=12*count++;
    raw[j]=p[0];raw[j+1]=p[1];raw[j+2]=p[2];raw[j+3]=r;
    raw[j+4]=id;raw[j+5]=alpha;raw[j+6]=0;raw[j+7]=kind;
    raw[j+8]=c[0];raw[j+9]=c[1];raw[j+10]=c[2];raw[j+11]=bodies;
    // 원자 속으로 들어가는 결합 축은 빛을 두 번 가리지 않도록 이웃에서 제외한다.
    if(kind>=0){
      lights.sphere(bodies,p[0],p[1],p[2],r,c);
      bodies++;
    }
  }
  return {
    line:tubes.line,
    ball(p,r,c,alpha=1,soft=1,id=0){emit(p,r,c,soft,id,alpha);},
    water(p,r){emit(p,r,[.51,.82,.95],-2);},
    hide(){screen.visible=false;},
    resize(){
      // 글과 재생 막대 아래의 빈 영역을 빼고 윗부분만 그린다.
      const h=Math.min(ctx.H,Math.ceil(ctx.small ? ctx.H*.68 : 20+ctx.H*.73));
      lens.height.value=h/ctx.H;
      // 접사용 정점의 크기는 1440 화면에서 1.83배로 표본을 뽑던 촬영과 맞춘다.
      const d=ctx.small?Math.min(2,Math.max(1.83,ctx.dpr)):1.83;
      target.setSize(Math.ceil(ctx.W*d),Math.ceil(h*d));
      field.setSize(Math.ceil(ctx.W*.43),Math.ceil(h*.43));
    },
    finish(out,t,alpha){
      screen.visible=true;
      time.value=t;
      scale.value=out.compare ? .95 : 3.69;
      farScale.value=out.compare?1.87:1.32;
      focus.value=out.distance-out.focus;
      lens.clip.value.set(camera.near,camera.far);
      lens.area.value.set(out.cx/ctx.W,1-out.cy/ctx.H,.5*ctx.room.w/ctx.W,.5*ctx.room.h/ctx.H);
      lens.zoom.value=out.px*target.width/ctx.W*(out.compare ? .006+.005*out.fit : .00835);
      lens.alpha.value=alpha;
      lens.entry.value=out.enter??1;
      lens.compare.value=out.fit;
      lens.stacked.value=out.compare?.narrow?1:0;
      lens.footer.value=!ctx.small ? 9 : !out.compare ? (ctx.room.y+ctx.room.h-49-out.cy)*2/ctx.room.h : 0;
      detail.position.copy(camera.position);
      detail.quaternion.copy(camera.quaternion);
      detail.fov=camera.fov;
      detail.near=camera.near;
      detail.far=camera.far;
      detail.updateMatrixWorld();
      detail.setViewOffset(ctx.W,ctx.H,.5*ctx.W-out.cx,.5*ctx.H-out.cy,ctx.W,ctx.H*lens.height.value);
      // 화면 밖의 마디도 이웃의 빛을 가린다. 조명 표에는 남기고 그릴 목록에서 뺀다.
      lights.update(bodies);
      tubes.flush();
      let visible=count;
      if(!out.compare){
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(detail.projectionMatrix,detail.matrixWorldInverse));
        visible=0;
        for(let i=0;i<count*12;i+=12){
          test.center.fromArray(raw,i);
          test.radius=raw[i+3]*1.35;
          if(!frustum.intersectsSphere(test))continue;
          if(visible*12<i)raw.copyWithin(visible*12,i,i+12);
          visible++;
        }
      }
      inst.clearUpdateRanges();inst.addUpdateRange(0,visible*12);
      inst.needsUpdate=true;
      batch.count=front.instanceCount=visible;
      const saved=renderer.getRenderTarget();
      renderer.setRenderTarget(field);
      if(!renderer.autoClear)renderer.clear();
      renderer.render(farScene,detail);
      renderer.setRenderTarget(target);
      if(!renderer.autoClear)renderer.clear();
      renderer.render(nearScene,detail);
      renderer.setRenderTarget(saved);
      count=bodies=0;
    }
  };
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/cell.js by integration/port-topics.mjs. Edit it there. */
import {reflections} from './surface.js';

// Blender의 둥근 육각 면과 같은 식이다. 법선은 등위면의 기울기에서 구한다.
function facets(T,source){
  const geo=source.clone(),p=geo.attributes.position,n=geo.attributes.normal;
  const planes=[[0,0,1/.93]];
  for(let i=0;i<3;i++)planes.push([Math.cos(i*Math.PI/3)/.98,Math.sin(i*Math.PI/3)/.98,0]);
  const a=new T.Vector3(),b=new T.Vector3(),normal=new T.Vector3();
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i).normalize();
    normal.copy(a);
    let field=1;
    for(const dir of planes){
      b.fromArray(dir);
      const h=a.dot(b);
      field+=h**18;
      normal.addScaledVector(b,h**17);
    }
    a.multiplyScalar(field**(-1/18));
    p.setXYZ(i,a.x,a.y,a.z);
    normal.normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return geo;
}

const shared=`
  varying vec3 P,N,local;
  varying vec4 irradiance,adjacent;
  flat varying vec4 pigment,info;
`;
const vertex=`
  attribute vec4 paint,flags;
  void main(){
    mat3 frame=mat3(instanceMatrix);
    vec3 pos=position;
    vec3 n=normal;
    int kind=int(flags.y);
    if(kind==STUDIO_POLYMER){
      // 양쪽이 다른 포물선을 중심에서 잇는다. 굵기 변화에 맞춰 법선도 돌린다.
      float t=pos.y*2.;
      float shoulder=(t<0.?flags.z:flags.w)-1.;
      pos.xz*=1.+shoulder*t*t;
      pos.y+=.5;
      n.y=-4.*t*shoulder*length(frame[0])/length(frame[1]);
    }
    P=(instanceMatrix*vec4(pos,1.)).xyz;
    N=normalize(normalize(frame[0])*n.x+normalize(frame[1])*n.y+normalize(frame[2])*n.z);
    info=flags;pigment=paint;local=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    irradiance=adjacent=vec4(0.);
    vec3 v=normalize(cameraPosition-P);
    if(dot(N,v)<-.2||any(greaterThan(abs(gl_Position.xy),vec2(gl_Position.w*1.18))))return;
    int id=int(flags.x);
    irradiance=studioLighting(id,P,N);
    irradiance.rgb+=.14*studioDiffuse(N)*(1.-irradiance.a);
    // 흐린 면에도 그늘과 이웃이 되비춘 색은 남긴다. 정반사상만 초점에서 멀어지며 지운다.
    float detail=1.-smoothstep(2.8,4.4,abs(P.z));
    if(kind!=STUDIO_POLYMER && detail>0.)adjacent=detail*studioRayLight(id,P,reflect(-v,N),.132,.128);
  }
`;

const fragment=`
  ${reflections}
  uniform vec4 glowA,glowB;
  vec3 spread(vec4 lamp,vec3 p,vec3 n,vec3 r,float metal){
    vec3 d=lamp.xyz-p+vec3(0.,0.,.195);
    float r2=dot(d,d);
    d*=inversesqrt(r2+.00001);
    float hit=max(0.,dot(d,n));
    float reflected=pow(max(0.,dot(r,d)),mix(16.,28.,metal));
    float w=(.49*hit+1.41*reflected+.058)*lamp.w/(.3+3.12*r2);
    return vec3(1.,.373,.055)*w;
  }
  void main(){
    int kind=int(info.y);
    vec3 v=normalize(cameraPosition-P);
    vec3 q=local+vec3(info.w*.317,0.,info.w*.193);
    vec3 g=q*43.;
    float pixels=1.-smoothstep(1.,4.,length(fwidth(g)));
    vec3 marks=sin(g+sin(g.zxy*1.41))*cos(g.yzx*2.1);
    vec3 curl=sin(q*7.+sin(q.yzx*9.))*cos(q.zxy*11.);
    float metal=kind==STUDIO_METAL?1.:0.;
    vec3 n=normalize(N+.013*pixels*marks+mix(.019,.008,metal)*curl);
    vec3 r=reflect(-v,n);
    float side=1.-clamp(dot(n,v),0.,1.);
    float vis=irradiance.a;
    float grain=.06*pixels*marks.x+.032*curl.y;
    vec3 env=studioEnv(normalize(r+P*.057),.218+grain);
    env*=.65-.42*smoothstep(.72,.966,dot(r,studioKey));
    float key=stripReturn(P,r,vec3(-3.,5.4,-2.2),vec2(9.15,1.19),.53,.65+grain);
    float fill=stripReturn(P,r,vec3(4.38,2.71,4.35),vec2(6.,.93),1.32,.82+grain);
    float left=stripReturn(P,r,vec3(-4.1,2.41,4.78),vec2(4.7,.31),1.06,.41);
    float edge=stripReturn(P,r,vec3(.5,6.1,-1.91),vec2(4.2,.91),.19,.68);
    vec3 lamps=env+key*vec3(3.56,3.15,2.83)+fill*vec3(2.18,2.74,3.39)
      +left*vec3(2.11,1.87,1.52)+edge*vec3(2.54,3.09,3.4);
    vec3 spec=lamps*(1.-adjacent.a)+adjacent.rgb*.79;
    vec3 c;
    if(kind==STUDIO_METAL){
      vec3 coating=mix(pigment.rgb,vec3(.887,.948,.99),.46*pow(side,4.));
      c=spec*coating*(.39+.61*vis);
      c+=.055*irradiance.rgb*coating;
    }else if(kind==STUDIO_POLYMER){
      float fire=pigment.w;
      vec3 core=vec3(1.,.43,.061)*(.52+.81*(1.-side*side));
      c=(.46*spec+.34*irradiance.rgb)*pigment.rgb*(.67+.33*vis);
      c=mix(c,.124*spec,min(1.,fire*2.))+core*fire;
    }else{
      float depth=smoothstep(1.39,6.,-P.z);
      float fresnel=.064+.44*pow(side,4.);
      vec3 base=pigment.rgb*(1.+.096*curl.y+.024*marks.z*pixels);
      vec3 body=base*(irradiance.rgb*.83+studioDiffuse(-n)*(.074+.046*side))*(.84+.19*vis);
      if(kind==STUDIO_GLASS){
        vec3 through=studioEnv(refract(-v,n,.745),.18);
        body=base*(.42*through+.26*irradiance.rgb+vec3(.16,.235,.28)*pow(side,2.));
        fresnel+=.08;
      }
      c=mix(body,spec*(.31+.69*vis),fresnel);
      // 초점 밖 용매의 명암을 낮추되 수소 두 개는 계속 구별한다.
      c=mix(c,vec3(.132,.162,.188),.174*depth);
      c*=1.-.125*depth;
      // 흡착할 때 음전하 표지를 지운다.
      if(abs(info.z)>.0001){
        vec2 a=abs(local.xy);
        float mark=max(a.x-.26,a.y-.046);
        if(info.z>0.)mark=min(mark,max(a.y-.26,a.x-.046));
        float aa=max(.008,fwidth(local.x));
        c=mix(c,vec3(1.6),abs(info.z)*(1.-smoothstep(-aa,aa,mark)));
      }
    }
    if(glowA.w>0.)c+=spread(glowA,P,n,r,metal);
    if(glowB.w>0.)c+=spread(glowB,P,n,r,metal);
    gl_FragColor=vec4(studioNeutral(c),1.);
  }
`;

// 전극과 분자는 같은 이웃 표를 쓴다. 화면에 보이지 않아도 바로 옆의 반사와 그림자에는 참여한다.
export function cellOptics(T,set,light,geo,batch){
  const a=new T.Vector4(),b=new T.Vector4();
  const material=new T.ShaderMaterial({
    uniforms:{...light.uniforms,glowA:{value:a},glowB:{value:b}},
    vertexShader:light.glsl+shared+vertex,fragmentShader:light.glsl+shared+fragment
  });
  const layers={
    adsorbate:[geo.large.clone(),6],ion:[geo.ball.clone(),16],
    junction:[new T.CylinderGeometry(1,1,1,32,18,true),20],
    plane:[facets(T,geo.ball),224],deep:[facets(T,geo.small),450],
    liquid:[geo.small.clone(),128],hydrogen:[geo.tiny.clone(),256],
    wetLink:[new T.CylinderGeometry(1,1,1,10,3,true),350]
  };
  const groups={};
  let order=-7;
  for(const [k,[shape,cap]] of Object.entries(layers)){
    const group=batch(T,shape,material,cap);
    group.mesh.visible=false;
    group.mesh.renderOrder=order++;
    groups[k]=group;
    set.add(group.mesh);
  }
  const all=Object.values(groups);
  const M=new T.Matrix4(),basis=new T.Matrix4(),x=new T.Vector3(),y=x.clone(),z=x.clone();
  const q=new T.Quaternion(),axis=new T.Vector3(0,1,0),zero=[0,0,0,0];
  function draw(s,frame){
    const {lights,basis:axes}=s.cell;
    a.fromArray(lights[0]??zero);b.fromArray(lights[1]??zero);
    basis.makeBasis(x.fromArray(axes[0]),y.fromArray(axes[1]),z.fromArray(axes[2]));
    for(const g of all)g.mesh.count=0;
    let id=0;
    for(const part of s.parts){
      const {p,b,r,m,c,shape}=part;
      const slab=shape==='plane'||shape==='deep';
      const ratio=1-p[2]/s.d;
      const dx=frame?Math.abs(p[0])-frame.x*ratio:0;
      const dy=frame?Math.abs(p[1])-frame.y*ratio:0;
      if(dx>4.4||dy>4.4)continue;
      if(b)light.tube(id,p,b,r,c,'polymer');
      else light.sphere(id,...p,r,c,slab?'metal':m==='cation'?'glass':'lacquer');
      if(dx<(b?1.8:r+.1)&&dy<(b?1.8:r+.1)){
        if(b){
          x.fromArray(p);y.fromArray(b).sub(x);
          const len=y.length();
          q.setFromUnitVectors(axis,y.normalize());
          M.compose(x,q,z.set(r,len,r));
          groups[shape].add(id,M,c,m,part.left,part.right,part.heat);
        }else{
          if(slab)M.copy(basis).scale(z.setScalar(r));
          else M.makeScale(r,r,r);
          M.setPosition(...p);
          groups[shape].add(id,M,c,m,part.charge,part.seed);
        }
      }
      id++;
    }
    light.update(id);
    for(let j=3;j<id*4;j+=4)light.axes[j]=Math.max(1.24,light.axes[j]);
    for(const g of all)g.commit();
  }
  function hide(){for(const g of all)g.mesh.visible=false;}
  function dispose(){for(const g of all)g.mesh.geometry.dispose();}
  return {draw,hide,dispose};
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/terrain.js by integration/port-topics.mjs. Edit it there. */
import {ease,travel} from './motion.js';

// Blender 지형의 골짜기 중심을 지나는 반응 좌표. 수소가 닿는 점과 새긴 길의 끝이 같다.
const track=x=>.035+.145*Math.sin(6.45*x+.18)+.05*Math.cos(11*x-.43);
const pit=(x,c,s)=>Math.exp(-(((x-c)/s)**2));
export function landscape(r,t,u,v){
  const one=.87*travel((t-.35)/2.93,.33,.39),two=.88*travel((t-10)/3.18,.43,.23);
  const x=.62*(u+v-1),z=track(x);
  const level=.019*Math.sin(9*x)-.97*(1-one)*pit(x,-.62,.18)-.84*(1-two)*pit(x,0,.163)-1.04*pit(x,.62,.19);
  const phone=r.w<880;
  const w=Math.min(r.w*(phone?.446:.3963),610);
  const depth=r.h*.211,height=r.h*.131;
  const cx=r.x+r.w*.5-x*w*(phone?.19:.30),cy=r.y+r.h*.631;
  return {x,z,one,two,cx,cy,w,depth,height,px:cx+w*(x-.095*z),py:cy+z*depth-height*level,
    alpha:1-ease(t,21.95,24.39)};
}

// Blender가 내보낸 원래 표면, 두 골짜기의 편향, 가장자리와 삼각형 색인을 읽는다.
// 곡면의 두 접선은 높이에 선형이다. 각 높이의 미분을 미리 구해 두면 움직이는 면을
// 프레임마다 다시 만들지 않고도 그때의 법선과 그림자를 구할 수 있다.
function relief(T,bytes){
  const [n,m]=new Uint32Array(bytes,0,2),cols=n+1,count=cols*(m+1);
  if(8+count*24+n*m*12!==bytes.byteLength||count>=65536)throw Error('지형 자료를 확인하세요.');
  const geo=new T.BufferGeometry(),buf=new Float32Array(bytes,8,count*6);
  const pos=new Float32Array(count*3),h=pos.slice(),xSlope=pos.slice(),zSlope=pos.slice();
  for(let j=0;j<count;j++){
    const k=6*j,a=k-(j%cols?6:0),b=k+(j%cols<n?6:0);
    const c=k-(j>=cols?6*cols:0),d=k+(j<count-cols?6*cols:0);
    const ux=buf[b]-buf[a],uz=buf[b+1]-buf[a+1],vx=buf[d]-buf[c],vz=buf[d+1]-buf[c+1];
    const det=ux*vz-vx*uz;
    pos[3*j]=buf[k];pos[3*j+1]=buf[k+1];pos[3*j+2]=buf[k+5];
    for(let l=2;l<5;l++){
      const i=3*j+l-2,du=buf[b+l]-buf[a+l],dv=buf[d+l]-buf[c+l];
      h[i]=buf[k+l];
      xSlope[i]=(du*vz-dv*uz)/det;
      zSlope[i]=(dv*ux-du*vx)/det;
    }
  }
  for(const [name,arr] of Object.entries({position:pos,h,xSlope,zSlope}))
    geo.setAttribute(name,new T.BufferAttribute(arr,3));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes,8+count*24),1));
  return geo;
}

export function topography(ctx,{T,scene},source,light){
  const geo=relief(T,source.relief);
  const size={value:new T.Vector4()},state={value:new T.Vector4()},alpha={value:0};
  const contact={value:new T.Vector4()},bodies={value:new Float32Array(15*4)};
  const material=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,transparent:true,
    uniforms:{...light.uniforms,size,state,alpha,contact,bodies},
    vertexShader:`
      in vec3 h,xSlope,zSlope;
      uniform vec4 size,state,contact,bodies[15];
      out vec3 normal0;
      out vec4 relief;
      out vec2 pos;
      out float shadow;
      void main(){
        vec2 p=position.xy;
        vec3 f=vec3(1.,state.xy);
        float high=dot(h,f);
        float rise=high-h.x;
        float w=size.z;
        vec2 slope=vec2(dot(xSlope,f),dot(zSlope,f))*size.w;
        normal0=normalize(vec3(-slope.x/w,1.,(state.z-slope.y-.095*slope.x)/(.30*w)));
        pos=size.xy+vec2(w*(p.x-.095*p.y),size.w*high-state.z*p.y);
        relief=vec4(p,high,rise);
        shadow=1.;
        vec2 delta=pos-contact.xy;
        if(abs(delta.x)<4.8*contact.z&&abs(delta.y)<2.8*contact.z){
          for(int i=0;i<15;i++){
            vec4 b=bodies[i];
            float rad=max(.01,b.w);
            float far=max(0.,b.y-rad-contact.y)+abs(b.z)*.18;
            vec2 d=(pos-vec2(b.x+.41*far,contact.y+.12*far-.16*b.z));
            vec2 q=d/(rad+.52*far+2.);
            shadow*=1.-.75*exp(-dot(q,q*vec2(1.,2.6))-far/contact.z);
          }
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,-493.+p.y*.30*w,1.);
      }`,
    fragmentShader:light.glsl+`
      in vec3 normal0;
      in vec4 relief;
      in vec2 pos;
      in float shadow;
      uniform vec4 size,state,contact;
      uniform float alpha;
      out vec4 frag;
      float grain(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec2 p=relief.xy;
        float h=relief.z,fill=relief.w;
        float channel=.035+.145*sin(6.45*p.x+.18)+.05*cos(11.*p.x-.43);
        float d=p.y-channel;
        float front=smoothstep(.30,.84,p.y);
        float tone=smoothstep(-1.02,1.04,h);
        float wet=smoothstep(.005,.48,fill);
        vec3 color=mix(vec3(.007,.016,.025),vec3(.065,.21,.208),tone);
        vec3 brass=mix(vec3(.153,.043,.006),vec3(.53,.214,.033),smoothstep(.04,.83,fill));
        color=mix(color,brass,wet);
        // 등고선의 골과 양쪽 턱. 투영했을 때 한 화소보다 좁아진 선은 합쳐진다.
        float level=6.525*h;
        float band=fract(level+.5)-.5;
        float footprint=max(.006,fwidth(level));
        float width=.026+footprint*.34;
        float incised=(1.-smoothstep(.005,width+footprint*.43,abs(band)))*(1.-smoothstep(.25,.84,footprint));
        float lip=sin(3.14159*clamp(band/(width*1.65),-1.,1.))*(1.-smoothstep(.16,.38,footprint));
        float g=grain(floor(p*vec2(973.,348.)))-.5;
        float fleck=grain(floor(p*vec2(1654.,624.)))-.5;
        vec3 n=normalize(normal0+vec3(.054*g,.042*fleck,.048*fleck)+.30*lip*vec3(normal0.x,0.,normal0.z));
        float gloss=.339+.074*g-.037*wet-.10*incised;
        vec3 R=reflect(vec3(0.,0.,-1.),n);
        vec3 env=studioEnv(R,gloss);
        float edge=1.-clamp(n.z,0.,1.);
        vec3 light=studioDiffuse(n);
        float fresnel=pow(edge,4.);
        float ao=.515+.485*smoothstep(-1.02,.25,h);
        vec3 metal=mix(color,vec3(.434,.516,.413),incised*.427);
        vec3 c=metal*(.72*light+.44*env)+env*(.043+.25*fresnel);
        c*=ao*(1.+.102*fleck+.14*lip)*(1.-.54*front);
        vec2 q=(pos-contact.xy)/contact.z;
        float shade=exp(-dot(q,q*vec2(6.,21.)));
        c*=shadow*(1.-.50*shade);
        // 반응 좌표를 지나온 구간만 밝힌다. 그림자 아래의 바닥도 분자와 함께 올라간다.
        float span=smoothstep(-.627,-.615,p.x)*(1.-smoothstep(state.w-.004,state.w+.004,p.x));
        float gap=abs(d)/max(.0003,length(vec2(dFdx(d),dFdy(d))));
        float path=span*(1.-smoothstep(.92,2.82,gap));
        float rim=span*exp(-abs(d)*24.);
        float halo=exp(-dot(q,q*vec2(3.,7.)));
        c+=vec3(1.,.333,.035)*(.13*rim+.34*halo);
        c*=1.-.42*wet*(1.-smoothstep(2.,6.,gap))*span;
        c=mix(c,vec3(2.05,1.18,.23),path);
        // 바닥에 닿은 수소 아래에서만 빛이 가려진다.
        c*=1.-.89*exp(-dot(q,q*vec2(25.,106.)));
        frag=vec4(linearToOutputTexel(vec4(studioNeutral(c),1.)).rgb,alpha);
      }`});
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;
  material.forceSinglePass=true;
  mesh.renderOrder=-1;scene.add(mesh);
  return {
    draw(s){
      mesh.visible=!!s&&s.alpha>.001;
      if(!mesh.visible)return;
      size.value.set(s.cx,ctx.H-s.cy,s.w,s.height);
      state.value.set(s.one,s.two,s.depth,s.x);
      contact.value.set(s.px,ctx.H-s.py,s.molecule.k,0);
      for(let j=0;j<s.molecule.atoms.length;j++){
        const {p,r}=s.molecule.atoms[j],b=bodies.value;
        b[j*4]=p[0];b[j*4+1]=ctx.H-p[1];b[j*4+2]=p[2];b[j*4+3]=r;
      }
      alpha.value=s.alpha;
    },
    dispose(){scene.remove(mesh);material.dispose();geo.dispose();}
  };
}

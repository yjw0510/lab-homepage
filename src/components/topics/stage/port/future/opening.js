/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/opening.js by integration/port-topics.mjs. Edit it there. */
import {ease,mix} from './model.js';

// 두 표지의 1600×1000 원본에서 가운데 붉은 산소의 중심과 반지름을 읽었다.
// 화면을 채우는 첫 자세는 공통 틀의 object-fit:cover와 같다.
const x=472.85,y=732.55,r=13.18;
const step=(t,a,b)=>ease((t-a)/(b-a));
export function closeUp(ctx,s,t,unit,cx,cy){
  const {W,H,dpr}=ctx;
  const k=Math.max(W/1600,H/1000);
  const travel=step(t,.22,1.73),spin=step(t,.92,2.03)*.454;
  const scale=k*(Math.min(.191*H,.211*W)/(k*r))**step(t,.55,2.12);
  const tx=W*.5+(x-800)*k*(1-travel);
  const ty=H*.5+(y-500)*k*(1-travel)-.064*H*travel;
  const pull=step(t,2.15,3.58);
  const [ax,ay,az]=s.anchor;
  const ratio=s.d/(s.d-az);
  const u0=s.anchorR*ratio/(r*scale);
  const size=unit*(u0/unit)**(1-pull);
  // 확대하는 동안에는 두 투영의 중심을 맞춘다. 초점이 잡힌 다음 카메라가 결정의 옆으로 빠진다.
  return {
    unit:size, cx:mix(tx-ax*ratio/size,cx,pull),cy:mix(ty+ay*ratio/size,cy,pull),
    at:[tx,ty,r*scale,spin],
    focus:[step(t,1.368,1.99),step(t,1.546,2.248),step(t,1.124,1.64)*(1-step(t,2.07,2.88)),dpr],
    pull
  };
}

export const enterLens=`
  uniform sampler2D poster;
  uniform vec4 anchor,iris;
  uniform vec2 screenSize;
  uniform bool opening;
  vec4 bokeh(sampler2D image,vec2 uv,float radius,vec2 texel){
    float level=max(0.,log2(radius*.64));
    vec2 d=texel*radius*.43;
    vec4 light=textureLod(image,uv,level)*2.;
    light+=textureLod(image,uv+vec2(-.47,.84)*d,level);
    light+=textureLod(image,uv+vec2(.84,.47)*d,level);
    light+=textureLod(image,uv-vec2(-.47,.84)*d,level);
    light+=textureLod(image,uv-vec2(.84,.47)*d,level);
    return light/6.;
  }
  vec4 arrive(vec2 p,vec4 c){
    vec2 pixel=vec2(st.x,1.-st.y)*screenSize;
    vec2 offset=(pixel-anchor.xy)/anchor.z;
    float radius=length(offset);
    float co=cos(anchor.w),si=sin(anchor.w);
    vec2 source=vec2(${x},${y})+mat2(co,-si,si,co)*offset*${r};
    vec2 uv=vec2(source.x/1600.,1.-source.y/1000.);
    vec4 cover=vec4(0.);
    float defocus=smoothstep(.47,1.26,radius);
    // 산소 앞을 가린 회색 원자도 먼저 초점 밖으로 보낸다.
    float oldBlur=smoothstep(.26,.86,radius);
    float newBlur=smoothstep(.91,1.74,radius);
    if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))>0. && iris.y<1.){
      float texel=max(0.,log2(${r}/(anchor.z*iris.w)));
      cover=textureLod(poster,uv,texel);
      if(iris.z>0.){
        vec4 far=bokeh(poster,uv,${r}*.68*iris.z,vec2(1./1600.,1./1000.));
        cover=mix(cover,far,oldBlur*smoothstep(0.,.31,iris.z));
      }
      cover.rgb*=cover.a;
    }
    if(iris.x==0.)return cover;
    if(iris.z>0.){
      vec4 far=bokeh(now,p,max(1.,anchor.z*.67*iris.w*iris.z),stepUV);
      c=mix(c,far,newBlur*smoothstep(0.,.52,iris.z));
    }
    // 붉은 산소를 먼저 잇는다. 다른 원자는 초점이 벗어난 동안에만 교체한다.
    return mix(cover,c,mix(iris.x,iris.y,defocus));
  }`;

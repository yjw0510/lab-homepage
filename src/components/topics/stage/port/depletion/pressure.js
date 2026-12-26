/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/pressure.js by integration/port-topics.mjs. Edit it there. */
import {ease} from "./story.js";

// 방향과 길이는 서로 다른 두 기여를 나타낸다. 둘 다 막과 나란하다.
export function indicators(s) {
  const marks=[];
  if(s.at===3 || s.at===4) {
    const show=s.at===3 ? ease(25.9,27.4,s.t) : 1-ease(8.96,9.62,s.t);
    if(show>0) for(const sign of [-1,1]) {
      const p=s.post[sign<0?1:2], h=s.height;
      const pulse=.31*Math.sin(2.8*s.clock);
      marks.push({kind:"top",x:p.x+sign*(.72+pulse),y:p.y-2.1,z:p.z+h+3.18,
        dir:sign,length:7.25*show,radius:.73*show});
      const strength=ease(1,18.5,h);
      marks.push({kind:"side",x:p.x+sign*(s.radius-.42-pulse),y:p.y-s.radius-3.38,
        z:p.z+.4*h+1.98,dir:-sign,length:(3.53+6.73*strength)*show,radius:(.48+.37*strength)*show});
    }
  }
  if(s.arrows>.001) {
    const p=s.post[3], phase=s.reprise ? 20.5+s.membraneTime : s.t;
    marks.push({kind:"brush",x:p.x+7.32+.65*Math.cos(2.17*phase),y:p.y-16.8,z:p.z+13.4,
      dir:-1,length:9.42*s.arrows,radius:.9*s.arrows});
  }
  return marks;
}

// 단백질이 서로 기우는 동안에는 리본과 막의 움직임을 그대로 보여 준다.
export function pressure({T,scene,dark,sculpt,dress}) {
  const geometry=sculpt("push");
  const arrow=(color,glow)=>{
    const mat=new T.MeshStandardMaterial({color,transparent:true,roughness:.19,emissive:glow,emissiveIntensity:.26});
    dress(mat,{kind:"STUDIO_LACQUER",surface:`
      vec3 n=studioSpace(worldN), v=studioSpace(worldV);
      float rim=pow(1.-clamp(dot(n,v),0.,1.),2.35);
      vec3 glint=studioEnv(reflect(-v,n),.18);
      vec3 body=diffuseColor.rgb*studioDiffuse(n)*(.54+.46*getShadowMask());
      outgoingLight=studioNeutral(body+totalEmissiveRadiance+glint*.1+vec3(.43,.30,.19)*rim);
    `});
    const o=new T.Mesh(geometry,mat);
    o.userData.preload=true;
    o.frustumCulled=false; o.renderOrder=4; o.receiveShadow=true;
    scene.add(o);
    return o;
  };
  const top=()=>arrow(dark?"#2BACA2":"#107368","#106159");
  const lateral=()=>arrow("#BD3828","#8B2317");
  const arrows=[top(),lateral(),top(),lateral(),arrow("#F1DBFF","#A659D0")];
  return s=>{
    s.indicators=indicators(s);
    for(const o of arrows)o.visible=false;
    s.indicators.forEach((p,i)=>{
      const o=arrows[p.kind==="brush"?4:i];
      o.visible=p.length>.01;
      o.rotation.y=p.dir*Math.PI*.5;
      o.position.set(p.x,p.y,p.z);
      o.scale.set(p.radius,p.radius,p.length/8.2);
    });
  };
}

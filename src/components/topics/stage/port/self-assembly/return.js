/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/return.js by integration/port-topics.mjs. Edit it there. */
// The remote cores use the same PS coordinates as their own visible brush.
// Each texel records the angular footprint at three depths, in crystal space.
// We rotate the reflected ray into that space before testing each layer.
export function reflectedBrush(T,poses){
  const w=128,h=64,texels=new Uint8Array(w*h*3*4),p=new T.Vector3();
  function imprint(slot,v,b){
    const d=v.length(),x=(.5+Math.atan2(v.x,-v.z)/(2*Math.PI))*w-.5;
    const y=Math.acos(Math.max(-1,Math.min(1,v.y/d)))*h/Math.PI-.5;
    const u=Math.max(.12,Math.hypot(v.x,v.z)/d),r=h*.34/(Math.PI*d)+.6;
    const k=d<2.5?0:d<3.67?1:2;
    for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(h-1,y+r);j++){
      for(let i=Math.floor(x-r/u);i<=x+r/u;i++){
        const a=1-(((i-x)*u)**2+(j-y)**2)/(r*r);
        if(a<=0)continue;
        const id=4*((j+h*slot)*w+(i+w)%w)+k;
        texels[id]=Math.max(texels[id],Math.round(255*a*a*b));
      }
    }
  }
  for(const [s,set] of [poses[59],poses[21],poses[59].slice(0,46)].entries()){
    for(const points of set){
      for(let j=1;j<(s===2?9:19);j++){
        imprint(s,points[j],1);
        imprint(s,p.copy(points[j]).lerp(points[j-1],.5),.94);
      }
    }
  }
  const t=new T.DataTexture(texels,w,h*3);
  t.magFilter=t.minFilter=T.LinearFilter;
  t.wrapS=T.RepeatWrapping;t.needsUpdate=true;
  return t;
}

export const RETURN=`
uniform highp sampler2D uBrushImage;
vec3 probeLayer(vec3 dir,float variant){
  vec2 uv=studioUV(normalize(dir));
  uv.y=(clamp(uv.y,.009,.991)+variant)/3.;
  return texture2D(uBrushImage,uv).rgb;
}
float onGold(vec3 p,vec3 view,vec4 q,float variant,float opening){
  vec3 d=turn(vec4(-q.xyz,q.w),view);
  float t=dot(p,d);
  vec3 ra=p+(sqrt(max(0.,t*t+4.5-dot(p,p)))-t)*d;
  vec3 rb=p+(sqrt(max(0.,t*t+9.2-dot(p,p)))-t)*d;
  vec3 rc=p+(sqrt(max(0.,t*t+19.-dot(p,p)))-t)*d;
  float a=probeLayer(ra,variant).x;
  float b=probeLayer(rb,variant).y;
  float c=probeLayer(rc,variant).z;
  float g=turn(q,normalize(rb)).z;
  return (.66*a+.46*b+.39*c)*(1.-smoothstep(opening-.21,opening+.28,g));
}
`;

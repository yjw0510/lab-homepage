/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/jade.js by integration/port-topics.mjs. Edit it there. */
// 사슬과 비드, 결정 표면과 전자 구름에는 같은 3차원 노이즈를 서로 다른 크기로 쓴다.
export function grainVolume(T){
  const size=48,values=new Uint8Array(size**3);
  let n=0x32ab4e;
  for(let j=0;j<values.length;j++){
    n^=n<<13;n^=n>>>17;n^=n<<5;
    values[j]=n>>>24;
  }
  const volume=new T.Data3DTexture(values,size,size,size);
  volume.format=T.RedFormat;volume.minFilter=volume.magFilter=T.LinearFilter;
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping;
  volume.needsUpdate=true;
  return volume;
}

export const jade = `
  uniform highp sampler3D uGrain;
  float fleck(vec3 p){
    vec3 f=fract(p);
    return texture(uGrain,(floor(p)+f*f*(3.-2.*f)+.5)/48.).r;
  }
  vec3 polystyrene(vec3 p,vec3 n,vec3 v,vec3 local,vec4 light){
    // 공통 모델의 가닥 전체에 같은 색역을 쓴다. 곁가지가 얇은 곳은 뒤에서 들어온 빛을 더 받는다.
    vec3 q=local/.153;
    float dye=.55*fleck(q*.77)+.29*fleck(q.yzx*1.7)+.16*fleck(q.zxy*4.19);
    float fine=fleck(q*6.7);
    vec3 color=mix(vec3(.062,.112,.176),vec3(.10,.284,.317),smoothstep(.227,.537,dye));
    color=mix(color,vec3(.318,.562,.57),smoothstep(.525,.811,dye));
    vec3 outward=normalize(local),r=reflect(-v,n);
    float radial=smoothstep(.215,.72,length(local)),a=light.a;
    float air=.32+.58*radial+.10*dot(n,outward);
    vec3 illum=light.rgb*(.372+.403*a)+.278*studioDiffuse(n)*(.4+.6*a);
    vec3 edge=studioDiffuse(-n);
    float fresnel=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 body=color*(illum+(.09+.32*fresnel)*edge+.063);
    float warm=stripReturn(p,r,vec3(-1.63,.08,.54),vec2(.157,1.45),.18,.062);
    float top=stripReturn(p,r,vec3(.12,.61,.26),vec2(.65,.162),.8,.092);
    float window=stripReturn(p,r,vec3(1.51,.23,.71),vec2(2.21,.283),1.16,.146);
    vec3 reflected=studioEnv(normalize(r+.36*p),.108+.16*fine);
    reflected+=warm*vec3(5.9,3.8,1.3)+top*vec3(4.1,4.5,5.1)+window*vec3(2.8,3.9,4.5);
    vec3 c=body+reflected*(.064+.29*fresnel)*(.26+.74*a);
    c+=vec3(.214,.091,.014)*pow(max(0.,dot(-outward,n)),2.)*(1.-radial);
    return c*(.935+.15*fine)*air*(1.07+.22*p.y);
  }
`;

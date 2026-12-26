/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/crystal.js by integration/port-topics.mjs. Edit it there. */
// Blender의 four/build.py에서 만든 결정면을 같은 Blender 구의 방향망에 옮긴다.
// 평면까지의 거리로 반지름을 구하고, 같은 식의 기울기로 법선을 구한다.
export function mineral(source,hafnium) {
  const mesh=source.clone(),p=mesh.attributes.position,n=mesh.attributes.normal;
  const square=hafnium?.823:.946,corner=(hafnium?.887:.965)*Math.sqrt(3);
  const planes=[[1,0,0,square],[0,1,0,square],[0,0,1,square],
    [1,1,1,corner],[1,1,-1,corner],[1,-1,1,corner],[1,-1,-1,corner]];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    let sum=1,nx=x,ny=y,nz=z;
    for(const [u,v,w,h] of planes){
      const c=(x*u+y*v+z*w)/h;
      const slope=Math.sign(c)*Math.abs(c)**36/h;
      sum+=Math.abs(c)**37;
      nx+=slope*u;ny+=slope*v;nz+=slope*w;
    }
    const r=sum**(-1/37),l=Math.hypot(nx,ny,nz);
    p.setXYZ(i,x*r,y*r,z*r);
    n.setXYZ(i,nx/l,ny/l,nz/l);
  }
  return mesh;
}

export const mineralLight=`
  vec3 mineralColor(vec3 P,vec3 N,vec3 V,vec3 local,vec3 color,vec4 lit,vec4 bounce){
    float red=1.-smoothstep(.09,.21,color.b);
    float white=smoothstep(.6,.82,color.g);
    float purple=1.-white-red;
    float detail=1.-smoothstep(.017,.095,length(fwidth(local)));
    vec3 micro=vec3(fleck(local*37.),fleck(local.yzx*48.),fleck(local.zxy*31.))-.5;
    vec3 n=normalize(N+micro*(.008+.025*detail));
    vec3 r=reflect(-V,n);
    float edge=1.-clamp(dot(n,V),0.,1.);
    float light=lit.a;
    float rough=.19+.049*white+.077*micro.x;
    vec3 k=P*.097;
    vec3 env=studioEnv(normalize(r+.34*k),rough);
    float strip=stripReturn(k,r,vec3(-.91,.57,1.75),vec2(1.65,.096),-.51,.108);
    float right=stripReturn(k,r,vec3(1.26,.42,.81),vec2(1.83,.13),1.14,.171);
    float rim=stripReturn(k,r,vec3(-1.58,1.33,-.57),vec2(2.62,.42),-.52,.24);
    float floorLight=stripReturn(k,r,vec3(.12,-1.17,1.24),vec2(2.06,.44),-.18,.31);
    vec3 lamps=env*.64+strip*vec3(4.1,3.92,3.74)+right*vec3(1.92,2.34,2.7)
        +rim*vec3(5.41,4.65,3.51)+floorLight*vec3(.64,.73,.98);
    vec3 opposite=studioDiffuse(refract(-V,n,.553));
    float polish=.20+.166*purple+.054*red+.44*pow(edge,4.);
    vec3 faces=color*(.30+.64*light)*(.107+.56*lit.rgb+.093*opposite);
    vec3 reflected=mix(lamps,bounce.rgb/max(bounce.a,.001),.67*bounce.a);
    reflected*=mix(vec3(1.),color,.56-.31*white);
    vec3 c=faces*(1.-.57*polish)+reflected*polish*(.16+.84*light);
    c+=color*(.28+.53*edge)*red;
    c+=color*vec3(.14,.15,.24)*pow(max(0.,dot(n,normalize(vec3(.46,1.28,-.37)-k*.43))),2.);
    return c*(.98+.076*micro.y)*(.56+.44*smoothstep(-5.,1.,P.z));
  }
`;

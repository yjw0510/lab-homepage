/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/bead.js by integration/port-topics.mjs. Edit it there. */
// 비드 하나에 중심 하나만 둔다. 작은 다면체는 광선을 검사할 영역을 둘러싼다.
// 각 화소에서는 시선과 구가 만나는 두 점을 찾아 그 안에서의 산란과 금의 반사를 구한다.
export function beadMaterial(T,light,uniforms) {
  const common=`
    varying vec3 vRay;
    varying vec4 vLight;
    flat varying vec4 center;
    flat varying vec3 state;
    uniform vec2 uPair,uAlong;
    uniform float uCut;
    uniform highp sampler3D uGrain;
  `;
  return new T.ShaderMaterial({
    uniforms, transparent:true,depthTest:true,depthWrite:true,
    vertexShader:light.glsl+common+`
      attribute vec4 flags,paint;
      void main(){
        center=vec4(instanceMatrix[3].xyz,instanceMatrix[0].x);
        state=vec3(flags.zw,paint.w);
        vec3 P=center.xyz+position*(center.w*1.051);
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
        vRay=P-cameraPosition;
        vLight=studioLighting(int(flags.x),center.xyz+.94*center.w*normal,normal);
      }`,
    fragmentShader:light.glsl+common+`
      float sampleGrain(vec3 p){return texture(uGrain,p/48.).r-.5;}
      // 청록색 층을 지나온 금빛은 사슬 사이에 보이던 넓은 면에서 되비친다.
      vec3 gold(vec3 b,float r2,vec3 v,vec3 pos,float seed,float detail){
        vec3 n=normalize(b+v*sqrt(max(.0001,.1212-r2)));
        vec2 spin=vec2(cos(seed),sin(seed));
        vec3 a=vec3(spin.x,0.,spin.y);
        float tilt=.85+.32*sin(2.3*seed);
        vec3 h=vec3(-spin.y*cos(tilt),sin(tilt),spin.x*cos(tilt));
        vec3 face=vec3(dot(n,a),dot(n,h),dot(n,cross(a,h)));
        vec3 q=abs(face);
        vec3 k=face*(q*q*q*q);
        vec3 flatN=a*k.x+h*k.y+cross(a,h)*k.z;
        vec3 grain=vec3(sampleGrain(n*8.+seed),sampleGrain(n.yzx*11.+seed),sampleGrain(n.zxy*17.+seed));
        n=normalize(n+2.34*flatN+.085*grain*detail);
        vec3 d=sign(face);
        vec3 facet=normalize(a*d.x+h*d.y+cross(a,h)*d.z);
        n=normalize(mix(n,facet,.68*smoothstep(.932,.994,dot(facet,n))));
        vec3 R=normalize(reflect(-v,n)+.53*pos);
        vec3 env=studioEnv(R,.209+.065*grain.x);
        float key=smoothstep(.50,.98,dot(n,studioKey));
        float band=smoothstep(.87,.994,dot(R,normalize(vec3(.69,.71,.2)-pos*.4)));
        return vec3(1.,.493,.074)*(.077+1.01*env+key*.71+band*2.09)*(.9+.2*grain.y);
      }
      void main(){
        vec3 v=-normalize(vRay);
        // 광선의 수선과 중심 사이의 거리로 두께를 구하면 구를 확대해도 외곽이 각지지 않는다.
        vec3 dc=(cameraPosition-center.xyz)/center.w;
        vec3 b=dc-v*dot(v,dc);
        float r2=dot(b,b);
        float width=length(fwidth(b));
        float detail=1.-smoothstep(.017,.074,width);
        if(r2>=1.)discard;
        float z=sqrt(1.-r2);
        vec3 n=b+z*v;
        vec3 p=center.xyz+n*center.w;
        float cut=1.;
        if(state.x!=0.){
          float side=abs(state.x)<1.5?1.:-1.;
          vec2 xy=p.xy*(cameraPosition.z/(cameraPosition.z-p.z));
          float edge=-side*(dot(xy,uAlong)-(side>0.?uPair.x:uPair.y))+.082*xy.y;
          cut=smoothstep(-.059,.001,edge-uCut);
          if(cut<=0.)discard;
        }
        float seed=state.z;
        vec3 bias=vec3(seed,seed*.37,seed*2.1);
        vec3 radial=normalize(b+.21*z*v);
        float fiber=0.,fine=0.;
        if(detail>0.){
          // 3차원 농도를 방사 방향으로 늘린다. 화소보다 가늘어지면 평균 농도만 남긴다.
          fiber=sampleGrain(36.*radial+bias)+.44*sampleGrain(76.*radial+4.9*b+bias);
          fine=sampleGrain(115.*n+bias);
          fiber*=detail;
          fine*=detail;
        }
        float veil=smoothstep(0.,.61,z+.148*fiber);
        float tau=(1.48+.94*r2)*veil*z*(1.+.38*fiber+.19*fine);
        float alpha=1.-exp(-1.87*tau);
        // 멀리서 보면 반사판의 상이 단을 가로질러 연속적으로 움직인다.
        float farView=smoothstep(32.,118.,cameraPosition.z);
        vec3 pos=p*mix(1.,.118,farView);
        float a=vLight.a;
        vec3 lamp=normalize(vec3(-1.4,1.92,1.08)-.72*pos);
        float up=clamp(.5+.5*dot(n,lamp),0.,1.);
        float rim=max(0.,dot(n,normalize(vec3(.62,1.05,-.46)-.64*pos)));
        vec3 scattering=mix(vec3(.018,.042,.081),vec3(.111,.36,.436),up*up);
        scattering+=vec3(.21,.45,.43)*rim*rim+.14*vLight.rgb*vec3(.40,.86,1.);
        scattering+=(.15+.19*up)*r2*vec3(.14,.41,.53);
        scattering*=(.38+.62*a)*(.96+.36*fiber+.148*fine);
        // 같은 입자 쌍이 다시 다가와도 마주 보는 사슬의 안쪽에 같은 그늘이 진다.
        float close=1.-smoothstep(1.39,1.92,abs(uPair.y-uPair.x));
        float inward=-sign(center.x)*dot(n.xy,uAlong);
        scattering*=1.-.44*close*smoothstep(.48,.98,inward)*(1.-smoothstep(29.,38.,cameraPosition.z));
        float soft=.009+min(.067,.66*width);
        float core=1.-smoothstep(.348-soft,.348+soft,length(b)+.002*fiber+.012*detail*abs(sin(seed+8.*b.x-4.*b.y)));
        // 금빛 반사가 바로 바깥의 사슬에 약하게 번진다.
        scattering+=vec3(.047,.016,.001)*exp(-13.*abs(r2-.1212))*(.49+.51*up)*a;
        vec3 c=scattering;
        if(core>.0001){
          vec3 metal=gold(b,r2,v,pos,seed,detail);
          float transmission=exp(-(.51+.21*fiber+.12*fine+.21*r2+.31*farView));
          c=mix(c,mix(scattering,metal*(.45+.55*a),transmission),core);
          alpha=mix(alpha,1.,core);
        }
        float shine=1.-smoothstep(.21,1.75,length(pos.xy+vec2(.57,-.06)));
        float grazing=max(0.,dot(n,normalize(vec3(-.82,1.2,.13)-pos*.41)));
        c+=vec3(.18,.29,.34)*a*pow(grazing,8.)*(.83+fiber)*(.42+.58*shine);
        c*=mix(1.,.76+shine*1.12+.098*sin(3.41*seed),farView);
        c*=exp(-state.y*vec3(.53,.432,.378));
        gl_FragColor=vec4(studioNeutral(c),alpha*cut);
      }`
  });
}

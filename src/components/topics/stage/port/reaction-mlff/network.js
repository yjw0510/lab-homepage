/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/network.js by integration/port-topics.mjs. Edit it there. */
// 같은 탄소가 각 시각에 속하는 분자. HOCO와 CO₂에서는 탄소가 두 번째 원자다.
export const main=['CH3COOH','CH3','CH3OH','CH2O','HCO','CO','HOCO','CO2'];
export const formula={
  CH3COOH:'CH₃COOH',CH2COOH:'•CH₂COOH',CH3:'•CH₃',CH3OH:'CH₃OH',CH2O:'CH₂O',
  HCO:'HCO•',CO:'CO',HOCO:'HOCO•',CO2:'CO₂'
};
export const edges=[['CH3COOH','CH2COOH'],...main.slice(1).map((k,j)=>[main[j],k])];
export const carbon=name=>name==='HOCO'||name==='CO2'?1:0;
export const sightings=[19.08,22.52,26.08,29.73,33.3,37.56,42.01];

// 수소를 잃은 두 자리에서 궤적이 갈라진다. 각각의 점은 해당 탄소의 위치다.
export function positions(phone){
  return phone
    ? [[.084,.45],[.195,.241],[.215,.67],[.463,.735],[.603,.426],[.824,.682],[.889,.421],[.746,.173],[.455,.33]]
    : [[.084,.49],[.212,.229],[.242,.732],[.387,.497],[.505,.732],[.681,.65],[.83,.785],[.866,.333],[.61,.258]];
}

// 연속 노출에서 한 분자를 추적한 중심선이다. 구간이 바뀔 때마다 방위와 깊이가 다르다.
export function trajectory(a,b,i,u){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const sz=Math.min(250,Math.hypot(dx,dy));
  const wave=Math.sin(Math.PI*u);
  const dir=[-.19,.18,-.13,.09,.14,-.1,.155,.116][i];
  const excursion=wave*(dir+.037*Math.sin(7*u+2.4*i)+.009*Math.sin(14*u+1.5*i));
  return [a[0]+dx*u-dy*excursion,a[1]+dy*u+dx*excursion,sz*wave*(.29+.18*Math.sin(7*u+.72*i))];
}

// 순간마다 탄소가 실제로 지나간 부분까지만 노출한다. 옆으로 번지는 폭은 탄소 반지름과
// 초점 거리에 맞춘다. 오래된 흔적은 중심의 좁은 부분이 남고 가장자리부터 사라진다.
export function exposure(ctx,T,scene){
  const geometry=new T.BufferGeometry(),count=72,capacity=8*(count+1)*2;
  const position=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
  const time=new T.BufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('stamp',time);
  const index=[];
  for(let j=0;j<8;j++){
    for(let i=0;i<count;i++){
      const n=2*(j*(count+1)+i);
      index.push(n,n+1,n+2,n+2,n+1,n+3);
    }
  }
  geometry.setIndex(index);
  const material=new T.ShaderMaterial({
    glslVersion:T.GLSL3,side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{dark:{value:ctx.dark?1:0}},
    vertexShader:`
      in vec4 stamp;
      out vec4 tone;
      void main(){
        tone=stamp;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      in vec4 tone;
      uniform float dark;
      out vec4 frag;
      void main(){
        float dist=abs(tone.x), age=tone.y;
        float width=max(fwidth(dist),.021);
        float core=1.-smoothstep(.028,.028+width,dist);
        float penumbra=exp(-7.*dist*dist);
        float shutter=exp(-2.33*age)*tone.w;
        float exposure=exp(-dist*dist*3.7)*shutter;
        // 초점을 옮긴 직후에는 지나온 탄소의 폭까지 퍼진 빛이 남는다.
        float rim=exp(-78.*pow(abs(dist-.53),2.))*shutter;
        float intensity=.44*core+.58*exposure+.22*rim+.092*penumbra;
        vec3 copper=mix(vec3(.592,.261,.028),vec3(1.,.721,.346),dark);
        vec3 glow=mix(vec3(1.,.61,.094),vec3(1.,.88,.54),dark);
        frag=vec4(mix(copper,glow,shutter),min(1.,intensity*tone.z));
      }`});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=-1;mesh.visible=false;
  scene.add(mesh);
  return {
    draw(trails){
      mesh.visible=!!trails?.length;
      if(!mesh.visible)return;
      let n=0;
      for(const {from,to,index,progress,opacity,focus,r} of trails){
        let now=trajectory(from,to,index,0),last=now;
        for(let i=0;i<=count;i++){
          const p=progress*i/count;
          const next=trajectory(from,to,index,p+progress/count);
          const dx=next[0]-last[0],dy=next[1]-last[1];
          const age=progress-p;
          const width=r*(.53+1.42*focus*Math.exp(-age*2.46)+now[2]*.004);
          const ratio=width/(Math.hypot(dx,dy)||1);
          for(let dir=-1;dir<=1;dir+=2){
            position.setXYZ(n,now[0]-dy*dir*ratio,ctx.H-now[1]-dx*dir*ratio,-278+now[2]);
            time.setXYZW(n++,dir,age,opacity,focus);
          }
          last=now;now=next;
        }
      }
      geometry.setDrawRange(0,trails.length*6*count);
      position.needsUpdate=time.needsUpdate=true;
    },
    dispose(){scene.remove(mesh);material.dispose();geometry.dispose();}
  };
}

/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/filament.js by integration/port-topics.mjs. Edit it there. */
// 입체 곡선의 양끝 위치와 접선을 받아 원형 단면을 운반한다.
// 같은 자료형으로 원자 사이의 짧은 직선 결합도 그린다.
const vertex=`
in vec4 startR, endKind;
in vec3 startT,endT,ink;
in float opacity;
flat out float strength;
out vec3 local;
out vec3 point,normal0,albedo;
out vec4 illumination;
flat out float kind;
void main(){
  float t=position.z;local=position;
  vec3 d=endKind.xyz-startR.xyz;
  vec3 a=startT+endT-2.*d,b=3.*d-2.*startT-endT;
  vec3 center=startR.xyz+t*(startT+t*(b+t*a));
  vec3 tangent=normalize(startT+t*(2.*b+3.*t*a));
  // 기준 단면을 접선과 직교하게 돌린다. 사슬이 시선을 향해도 단면이 뒤집히지 않는다.
  vec3 forward=normalize(d);
  vec3 right=normalize(cross(forward,abs(forward.z)>.88?vec3(0.,1.,0.):vec3(0.,0.,1.)));
  vec3 radial=position.x*right+position.y*cross(forward,right);
  vec3 axis=cross(forward,tangent);
  normal0=radial+cross(axis,radial)+cross(axis,cross(axis,radial))/max(.001,1.+dot(forward,tangent));
  point=center+normal0*startR.w;
  kind=endKind.w;
  strength=opacity;
  albedo=ink;
  float shadow=.29+.71*smoothstep(.09,.48,min(t,1.-t));
  illumination=vec4(studioDiffuse(normal0)*shadow,shadow);
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

export function filaments(T,scene,materials,lights,fragmentShader,uniforms){
  const g=new T.InstancedBufferGeometry(),vertices=[],indices=[];
  const slices=5,around=12;
  for(let j=0;j<=slices;j++)for(let i=0;i<around;i++){
    const a=i*2*Math.PI/around;
    vertices.push(Math.cos(a),Math.sin(a),j/slices);
    if(j===slices)continue;
    const k=j*around+i,next=j*around+(i+1)%around;
    indices.push(k,next,k+around,next,next+around,k+around);
  }
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  const capacity=640,stride=18;
  const raw=new Float32Array(capacity*stride);
  const buffer=new T.InstancedInterleavedBuffer(raw,stride,1);
  buffer.setUsage(T.DynamicDrawUsage);
  for(const [key,n,k] of [["startR",4,0],["endKind",4,4],["startT",3,8],["endT",3,11],["ink",3,14],["opacity",1,17]])
    g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,n,k));
  const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms,
    vertexShader:lights.glsl+vertex,fragmentShader});
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;
  scene.add(mesh);
  materials.push(g,mat);
  let count=0;
  return {
    line(p,q,r,c,m,n,alpha=1){
      if(r<.002)return;
      const i=stride*count;
      if(count===capacity)throw Error("결합 수가 버퍼 크기를 넘었습니다.");
      const d0=q[0]-p[0],d1=q[1]-p[1],d2=q[2]-p[2];
      if(d0*d0+d1*d1+d2*d2<.000001)return;
      raw[i]=p[0];raw[i+1]=p[1];raw[i+2]=p[2];raw[i+3]=r;
      raw[i+4]=q[0];raw[i+5]=q[1];raw[i+6]=q[2];raw[i+7]=-1;
      if(m&&n){raw.set(m,i+8);raw.set(n,i+11);}
      else{
        raw[i+8]=raw[i+11]=d0;raw[i+9]=raw[i+12]=d1;raw[i+10]=raw[i+13]=d2;
      }
      raw.set(c,i+14);raw[i+17]=alpha;
      count++;
    },
    flush(){
      mesh.visible=count>0;
      g.instanceCount=count;
      buffer.clearUpdateRanges();
      if(count){buffer.addUpdateRange(0,count*stride);buffer.needsUpdate=true;}
      count=0;
    }
  };
}

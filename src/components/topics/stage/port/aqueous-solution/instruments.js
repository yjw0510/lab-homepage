/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/instruments.js by integration/port-topics.mjs. Edit it there. */
/* Blender에서 깎은 막대와 점을 카메라의 초점면에 맞춰 놓는다. */
const vertex = `precision highp float;
in vec3 position, normal;
in mat4 instanceMatrix;
in vec2 datum;
uniform mat4 viewMatrix,projectionMatrix;
uniform vec3 cameraPosition;
out vec3 P,N;
out vec4 vStudioIrradiance;
flat out vec2 row;
/* CYCLES */
void main(){
  vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
  N=normalize(a*(normal.x/dot(a,a))+b*(normal.y/dot(b,b))+c*(normal.z/dot(c,c)));
  P=(instanceMatrix*vec4(position,1.)).xyz;
  vStudioIrradiance=studioLighting(int(datum.x),P,N);
  row=datum;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const fragment = `precision highp float;
uniform vec3 cameraPosition;
in vec3 P,N;
in vec4 vStudioIrradiance;
flat in vec2 row;
out vec4 result;
#define STUDIO_INTERPOLATE
/* CYCLES */
void main(){
  int id=int(row.x);
  vec3 V=normalize(cameraPosition-P), n=normalize(N);
  vec3 c=studioShade(id,P,n,V,studioColor(id).rgb,.19,STUDIO_LACQUER);
  vec3 display=studioNeutral(c);
  display=mix(12.92*display,1.055*pow(max(display,vec3(0.)),vec3(.4166667))-.055,step(.0031308,display));
  result=vec4(display*row.y,row.y);
}`;

export function instruments(T, scene, lamp, blend, archive) {
  const parts = {}, records = [];
  // 배경의 반사광을 가로지르는 가는 선에도 한 화소 남짓의 테두리를 남긴다.
  // 같은 모형과 변환 행렬을 쓰므로 길이와 정지 시각은 변하지 않는다.
  const outline=new T.RawShaderMaterial({...blend,
    vertexShader:`precision highp float;
      in vec3 position,normal;
      in mat4 instanceMatrix;
      in vec2 datum;
      uniform mat4 viewMatrix,projectionMatrix;
      uniform float uPx;
      out float alpha;
      void main(){
        vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal);
        p.xy-=n.xy*p.z*uPx*1.85;
        gl_Position=projectionMatrix*p;
        alpha=datum.y*.75;
      }`,
    fragmentShader:`precision highp float;
      uniform float uDark;
      in float alpha;
      out vec4 color;
      void main(){color=vec4(mix(vec3(.981,.972,.935),vec3(.048,.092,.129),uDark)*alpha,alpha);}`,
  });
  const material = new T.RawShaderMaterial({...blend, depthTest:true, depthWrite:true,
    vertexShader:vertex.replace("/* CYCLES */",lamp.glsl),
    fragmentShader:fragment.replace("/* CYCLES */",lamp.glsl)});
  for (const [type,[pos,normals,faces]] of Object.entries(archive)) {
    if(type!=="rod" && type!=="pivot")continue;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(pos.flat(),3));
    geometry.setAttribute("normal",new T.Float32BufferAttribute(normals.flat(),3));
    geometry.setIndex(faces.flat());
    geometry.setAttribute("datum",new T.InstancedBufferAttribute(new Float32Array(256),2));
    const mesh=new T.InstancedMesh(geometry,material,128);
    mesh.renderOrder=4.1;
    mesh.frustumCulled=false;
    mesh.userData.instruments=records;
    const rim=new T.InstancedMesh(geometry,outline,128);
    rim.instanceMatrix=mesh.instanceMatrix;
    rim.renderOrder=4.05;
    rim.frustumCulled=false;
    rim.userData.instruments=records;
    scene.add(rim,mesh);
    parts[type]={mesh,rim};
  }
  const x=new T.Vector3(), y=x.clone(), z=x.clone(), p=x.clone(), ref=x.clone(), matrix=new T.Matrix4();
  function add(key,color,start,end,radius,alpha=1){
    if(alpha<.015 || radius<1e-5 || Math.hypot(...end.map((v,i)=>v-start[i]))<.0001)return;
    records.push([key,color,start,end,radius,Math.min(1,alpha)]);
  }
  const rod=(...v)=>add("rod",...v);
  const bead=(color,p,r,a)=>add("pivot",color,p,[p[0],p[1],p[2]+r],r,a);
  function update(id){
    for(const {mesh} of Object.values(parts))mesh.count=0;
    for(const [key,color,start,end,radius,alpha] of records){
      const m=parts[key].mesh, j=m.count++;
      p.fromArray(start);
      z.fromArray(end).sub(p);
      const l=z.length();
      z.normalize();
      ref.set(0,0,1);
      if(Math.abs(z.z)>.95)ref.set(0,1,0);
      x.crossVectors(ref,z).normalize();
      y.crossVectors(z,x);
      matrix.makeBasis(x.multiplyScalar(radius),y.multiplyScalar(radius),z.multiplyScalar(l));
      m.setMatrixAt(j,matrix.setPosition(p));
      m.geometry.attributes.datum.setXY(j,id,alpha);
      if(key==="pivot")lamp.sphere(id,...start,radius,color,"lacquer");
      else lamp.tube(id,start,end,radius,color,"lacquer");
      id++;
    }
    for(const {mesh:m,rim} of Object.values(parts)){
      rim.count=m.count;
      rim.visible=m.visible=m.count>0;
      if(m.visible)m.instanceMatrix.needsUpdate=m.geometry.attributes.datum.needsUpdate=true;
    }
    return id;
  }
  return {rod,bead,update,
    clear(){records.length=0;},
    dispose(){
      for(const {mesh,rim} of Object.values(parts)){
        mesh.removeFromParent(); rim.removeFromParent();
        mesh.geometry.dispose(); mesh.dispose(); rim.dispose();
      }
      material.dispose(); outline.dispose();
    }};
}

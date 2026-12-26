/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/facet.js by integration/port-topics.mjs. Edit it there. */
// common/polymer/build.py의 crystal()과 같은 둥근 결정면을 촘촘한 구의 각 방향에서 찾는다.
export function gold(T,template) {
  const mesh=template.clone(),p=mesh.attributes.position;
  const {abs,exp,log,sin,cos,sqrt,hypot}=Math;
  function height(x,y,z) {
    const u=abs(.8*x+.6*y),v=abs(-.57*x+.76*y+.31*z),w=abs(.19*x-.25*y+.95*z);
    const sum=exp((hypot(x,y,z)-1.6)/.056)+exp((u-1.49)/.056)+exp((v-1.48)/.056)+
      exp((w-1.49)/.056)+exp(((u+v+w)/sqrt(3)-1.465)/.056);
    return -.056*log(sum)+.024+.008*sin(8*x+3*z)*sin(12*y+5*x)+.0025*sin(16*x-7*y)*cos(20*z+13*y);
  }
  const v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).normalize();
    let r=1.55;
    for(let j=0;j<4;j++)r+=height(v.x*r,v.y*r,v.z*r);
    v.multiplyScalar(r/1.55);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  mesh.computeVertexNormals();
  return mesh;
}

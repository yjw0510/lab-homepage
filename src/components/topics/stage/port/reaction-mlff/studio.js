/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/studio.js by integration/port-topics.mjs. Edit it there. */
// Blender에서 만든 원자, 결합, 지형의 공통 원형. 한 정점에 위치와 매끈한 법선을 묶었다.
export function studio(T,model,buffer){
  if(buffer.byteLength!==model.size)throw Error('Blender에서 내보낸 메시 크기가 다릅니다.');
  function geometry(name) {
    const [start,count,indices]=model.mesh[name];
    const values=new Float32Array(buffer,start,6*count);
    const attr=new T.InterleavedBuffer(values,6);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.InterleavedBufferAttribute(attr,3,0));
    g.setAttribute('normal',new T.InterleavedBufferAttribute(attr,3,3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,start+values.byteLength,indices),1));
    return g;
  }
  return {geometry,materials:model.materials};
}

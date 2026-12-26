/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/sculpt.js by integration/port-topics.mjs. Edit it there. */
// stage_models.py가 Blender에서 삼각형으로 나눈 원형이다.
// 위치와 법선, 변형에 쓰는 두 수가 한 꼭짓점에 함께 저장돼 있다.
export function sculptures(T,bytes,small) {
  const records=new Map(), data=new DataView(bytes), decoder=new TextDecoder();
  for(let start=0;start<bytes.byteLength;) {
    const key=decoder.decode(new Uint8Array(bytes,start,16)).replace(/\0+$/,"");
    const count=data.getUint32(start+16,true), length=data.getUint32(start+20,true);
    const vertices=new Float32Array(bytes,start+24,count*8);
    const index=new Uint16Array(bytes,start+24+count*32,length);
    records.set(key,{count,vertices,index});
    start+=24+count*32+length*2;
  }
  return function sculpture(key,instanced=false) {
    const rec=records.get(small && records.has(key+"-m") ? key+"-m" : key);
    if (!rec) throw new Error("sculpt.bin / "+key);
    const g=instanced ? new T.InstancedBufferGeometry() : new T.BufferGeometry();
    const buffer=new T.InterleavedBuffer(rec.vertices,8);
    g.name=key;
    g.setIndex(new T.BufferAttribute(rec.index,1));
    g.setAttribute("position",new T.InterleavedBufferAttribute(buffer,3,0));
    g.setAttribute("normal",new T.InterleavedBufferAttribute(buffer,3,3));
    g.setAttribute("aProfile",new T.InterleavedBufferAttribute(buffer,2,6));
    return g;
  };
}

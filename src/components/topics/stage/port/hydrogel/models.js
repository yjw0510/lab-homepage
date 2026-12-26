/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/models.js by integration/port-topics.mjs. Edit it there. */
// models.py에서 내보낸 Blender 메시를 크기와 회전만 바꿔 쓴다.
// 정점, 사용자 법선, 삼각형 인덱스를 같은 ArrayBuffer에서 읽는다.
export async function loadModels({ctx,T,materials},file="specimens.bin") {
  const data=await ctx.bytes(file);
  const n=new DataView(data).getUint32(0,true);
  const groups=JSON.parse(new globalThis.TextDecoder().decode(new Uint8Array(data,4,n)));
  const meshes={};
  let start=4+n;
  for(const [name,[vertices,indices]] of Object.entries(groups)){
    const geometry=new T.BufferGeometry();
    for(const key of ["position","normal"]){
      geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(data,start,vertices*3),3));
      start+=vertices*12;
    }
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(data,start,indices),1));
    start+=2*(indices+(indices&1));
    materials.push(geometry);
    meshes[name]=geometry;
  }
  if(start!==data.byteLength)throw Error("하이드로겔 모델의 길이가 맞지 않습니다.");
  return meshes;
}

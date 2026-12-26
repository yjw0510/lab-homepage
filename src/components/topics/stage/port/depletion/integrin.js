/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/integrin.js by integration/port-topics.mjs. Edit it there. */
// 8T2V에서 머리와 다리는 각각 강체처럼 움직인다. 2KNC의 나선은 막 안에 남는다.
import { ease } from "./story.js";
import { BONES, joints } from "./joints.js";

function strands(T, sculpt, dark) {
  const palette = (dark ? ["#1F757C","#28888E","#50A8A7","#BA4533","#DF6241","#F1886A"]
    : ["#124852","#166770","#32898C","#A93838","#CB5034","#E26C4C"]).map(c => new T.Color(c));
  const g= sculpt("silk"), traits=g.attributes.aProfile;
  const colors=new Float32Array(3*traits.count);
  for(let i=0;i<traits.count;i++) palette[traits.getX(i)].toArray(colors,3*i);
  g.setAttribute("color",new T.BufferAttribute(colors,3));
  g.setAttribute("aPostId",new T.InstancedBufferAttribute(new Float32Array(9),1));
  return g;
}

export function integrins({ T, dress, scene, sculpt, hinge, dark, depth }) {
  const pose=joints(T,hinge);
  const palette=new T.DataTexture(new Float32Array(9*BONES*8),2*BONES,9,T.RGBAFormat,T.FloatType);
  const own={ uBones:{value:palette} };
  const head = `
    varying vec3 vLocal;
    flat varying int vIndex;
    attribute float aPostId;
    attribute vec2 aProfile;
    uniform highp sampler2D uBones;
    vec4 entry(int k){return texelFetch(uBones,ivec2(k,int(aPostId)),0);}
    vec3 rotateBone(vec4 q,vec3 p){ return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
    void joint(out vec4 q, out vec3 shift) {
      int k=2*int(aProfile.y);
      q=entry(k);
      shift=entry(k+1).xyz;
      // 단백질의 연결 고리에만 가중치가 있다. 행렬의 선형 보간으로 굵기를 줄이지 않는다.
      float u=fract(aProfile.y);
      if(u>0.){
        vec4 other=entry(k+2);
        q=normalize(mix(q,dot(q,other)<0.?-other:other,u));
        shift=mix(shift,entry(k+3).xyz,u);
      }
    }`;
  const motion = `vec4 rot; vec3 shift; joint(rot,shift);`;
  const place = `
    vec3 transformed=rotateBone(rot,position)+shift;
    vLocal=mat3(instanceMatrix)*transformed; vIndex=int(aPostId);`;
  const g = strands(T, sculpt, dark);
  const m = dress(new T.MeshStandardMaterial({
    transparent: true, forceSinglePass: true, vertexColors: true, roughness: .45, envMapIntensity: .6, side: T.FrontSide,
  }), {
    head, place, vertexLight:true, id:"1+vIndex", normal: motion+"vec3 objectNormal=rotateBone(rot,normal);", uniforms: own,
    world: "(instanceMatrix*vec4(transformed,1.)).xyz",
    frag:"varying vec3 vLocal; flat varying int vIndex;",
    contact:`
      response*=stain(vLocal,vIndex,.85);
      response*=transfer(studioPair(.22,2.5,2.5+max(0.,vW.z),-worldN.z),vec3(.77,.73,.72),.51);
      response*=1.12;
    `,
  });
  const silk = new T.InstancedMesh(g,m,9);
  silk.castShadow = silk.receiveShadow = true;
  silk.frustumCulled = false; silk.renderOrder=-5;
  silk.customDepthMaterial = depth(own, head, motion+place);
  scene.add(silk);
  const mat = new T.Matrix4();
  return {
    pose,
    update(s) {
      // 한 단계의 색 차이도 나지 않는 리본은 아직 그리지 않는다.
      silk.visible = s.open > .02;
      if (!silk.visible) return;
      m.opacity = ease(0,.65,s.open);
      let n = 0;
      for (const [index,p] of s.post.entries()) {
        if (p.show < .001) continue;
        mat.makeRotationZ(p.yaw).setPosition(p.x,p.y,p.z);
        silk.setMatrixAt(n,mat);
        g.attributes.aPostId.setX(n++,index);
        const data=palette.image.data;
        for(let j=0;j<BONES;j++) {
          const b=p.bones[j],k=8*(BONES*index+j);
          b.q.toArray(data,k); b.d.toArray(data,k+4);
        }
      }
      silk.count = n;
      palette.needsUpdate = silk.instanceMatrix.needsUpdate = g.attributes.aPostId.needsUpdate = true;
    },
    dispose() { palette.dispose(); silk.customDepthMaterial.dispose(); silk.dispose(); },
  };
}

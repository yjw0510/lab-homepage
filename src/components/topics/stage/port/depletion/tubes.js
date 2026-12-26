/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/tubes.js by integration/port-topics.mjs. Edit it there. */
// 목표 그림의 밀도면을 중심선에 감는다. 같은 단면에서 윤곽과 법선을 함께 읽는다.
export function cuticle(T,bytes) {
  const map=new T.DataTexture(new Uint8Array(bytes),48,1024,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

// 단면을 잇는 격자. 끝은 반구로 닫고 둘레의 첫 점과 끝 점은 같은 법선을 쓴다.
function envelope(T,steps,round,count,coarseShadow) {
  const g=new T.InstancedBufferGeometry();
  const n=(steps+7)*(round+1), pos=new Float32Array(3*n),uv=new Float32Array(2*n);
  const faces=[];
  for(let j=-3;j<=steps+3;j++) {
    const a=(Math.min(0,j)+Math.max(0,j-steps))*Math.PI/6;
    const r=Math.cos(a);
    for(let k=0;k<=round;k++) {
      const b=2*Math.PI*k/round, l=(j+3)*(round+1)+k;
      pos[3*l]=r*Math.cos(b); pos[3*l+1]=r*Math.sin(b); pos[3*l+2]=Math.sin(a);
      uv[2*l]=Math.max(0,Math.min(1,j/steps)); uv[2*l+1]=k/round;
      if(k<round && j<steps+3) faces.push(l,l+1,l+round+1,l+1,l+round+2,l+round+1);
    }
  }
  // 그림자 지도에는 한 가닥의 폭이 약 다섯 화소다. 같은 중심선 위에서
  // 단면을 하나씩 건너뛰어 연결한다. 본체는 모든 단면과 양끝의 반구를 쓴다.
  if(coarseShadow){
    const end=faces.length, width=round+1;
    const around=Math.min(round,5);
    const offset=k=>Math.round(k*round/around);
    const strip=(a,b)=>{
      for(let j=0;j<around;j++){
        const p=offset(j),q=offset(j+1);
        faces.push(a+p,a+q,b+p,a+q,b+q,b+p);
      }
    };
    let a=0;
    for(let j=0;j<steps;j+=2){
      const b=(j+3)*width;
      strip(a,b);
      a=b;
    }
    strip(a,(steps+3)*width);
    strip((steps+3)*width,(steps+6)*width);
    g.userData.shadowStart=end;
    g.setDrawRange(0,end);
  }
  g.name="brush";
  g.setIndex(faces);
  g.setAttribute("position",new T.BufferAttribute(pos,3));
  g.setAttribute("normal",g.attributes.position);
  g.setAttribute("aProfile",new T.BufferAttribute(uv,2));
  g.setAttribute("aRow",new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage));
  return g;
}

export function tubes({T,scene,dress,depth,small,cuticle,lighting,dense},nodes,count,cover=false) {
  const P=new Float32Array(nodes*count*4), N=new Float32Array(P.length);
  const tex=a=>new T.DataTexture(a,nodes,count,T.RGBAFormat,T.FloatType);
  const pos=tex(P),frame=tex(N);
  const neighbors=small?1:2;
  const step=nodes>35?8:6;
  const samples=1+(nodes-1)/step;
  const links=new T.DataTexture(new Float32Array(samples*count*4*neighbors),samples*neighbors,count,T.RGBAFormat,T.FloatType);
  const traits=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  const state=new T.DataTexture(new Float32Array(count*4),1,count,T.RGBAFormat,T.FloatType);
  const params={uLinks:{value:links},uPath:{value:pos},uFrame:{value:frame},uStrands:{value:state},uSkin:{value:cuticle}};
  // 고해상도에서는 단면을 덮는 화소가 많다. 이웃에 의한 가림과 넓은 확산광은
  // 단면의 꼭짓점에서 읽고, 가는 정반사와 마디의 요철은 각 화소에서 읽는다.
  const shade=dense ? "varying vec3 vAmbient,vDiffuse,vFill;" : "varying vec4 vFirst,vSecond;";
  const pairs=(n,p)=>`
    vec2 pair=chainPair(${n},.36,vFirst)+chainPair(${n},.36,vSecond);
    vec3 ambient=transfer(pair,vec3(.31,.17,.62),.9)*bodyTint(${p},${n},.36);`;
  const head=`
    uniform highp sampler2D uPath,uFrame,uStrands,uSkin;
    attribute vec2 aProfile;
    attribute float aRow;
    vec4 knot(int k){return texelFetch(uPath,ivec2(clamp(k,0,${nodes-1}),int(aRow)),0);}
    vec4 guide(int k){return texelFetch(uFrame,ivec2(k,int(aRow)),0);}
    #ifndef DEPTH_PASS
      uniform highp sampler2D uLinks;
      ${shade} varying vec4 vT;
      varying vec3 vFibre,vN;
      varying vec2 vSkin;
      vec4 linkAt(int k,int row){return texelFetch(uLinks,ivec2(k*${neighbors}+row,int(aRow)),0);}
    #endif
    void strand(out vec3 p,out vec3 norm) {
      vec3 info=texelFetch(uStrands,ivec2(0,int(aRow)),0).xyz;
      float s=min(${nodes-1}.-.0001,aProfile.x*info.x*${nodes-1}.);
      int i=int(s);
      float u=fract(s),v=1.-u;
      vec4 a=knot(i-1), b=knot(i), c=knot(i+1), d=knot(i+2);
      if(i==0) a=2.*b-c;
      if(i==${nodes-2}) d=2.*c-b;
      vec4 q=(a*v*v*v+b*(4.-6.*u*u+3.*u*u*u)+c*(1.+3.*u*(1.+u-u*u))+d*u*u*u)/6.;
      vec3 t=normalize(-a.xyz*v*v+b.xyz*u*(3.*u-4.)+c.xyz*(1.+2.*u-3.*u*u)+d.xyz*u*u+vec3(.0,.0,.00001));
      vec4 basis=mix(guide(i),guide(i+1),u);
      vec3 r=normalize(basis.xyz-dot(basis.xyz,t)*t);
      norm=r*position.x+cross(t,r)*position.y+t*position.z;
      vec2 uv=vec2(aProfile.y+info.y,.0168*basis.w+info.y*.736);
      float scale=textureLod(uSkin,uv,0.).x;
      float cap=abs(position.z);
      // 굵기의 변화는 완만하게 남긴다. 마지막 굽이부터 조금 가늘어지며 끝은 반구로 닫는다.
      float width=q.w*(1.+.17*(scale*1.81-1.)*(1.-cap))*smoothstep(.0,.104,info.x);
      width*=1.-.37*smoothstep(.84,1.,aProfile.x);
      p=q.xyz+norm*width;
      #ifndef DEPTH_PASS
        vSkin=uv;
        vT=vec4(t,cap);
        vN=norm;
        vFibre=vec3(info.yz,1.-smoothstep(.0,1.4,s));
        float f=s/${step}.; int j=int(f);
        ${dense?"vec4 vFirst,vSecond;":""}
        vFirst=mix(linkAt(j,0),linkAt(j+1,0),fract(f));
        vSecond=${small?"vec4(0.)":"mix(linkAt(j,1),linkAt(j+1,1),fract(f))"};
        ${dense?`
          ${pairs("norm","p")}
          vAmbient=ambient;
          vDiffuse=studioDiffuse(studioSpace(norm));
          vFill=studioDiffuse(-studioSpace(norm));`:""}
      #endif
    }`;
  const mat=dress(new T.MeshStandardMaterial({roughness:.22}),{
    head:(dense?lighting:"")+head, uniforms:params,
    normal:"vec3 tp,tn; strand(tp,tn); vec3 objectNormal=tn;",place:"vec3 transformed=tp;",
    frag:`varying vec3 vFibre,vN; varying vec2 vSkin;
      ${shade} varying vec4 vT; uniform highp sampler2D uSkin;
      uniform float uPx;
    `,
    surface:`
      vec4 skin=texture(uSkin,vSkin);
      vec3 T=normalize(vT.xyz), radial=normalize(vN);
      vec2 slope=(skin.yz*2.-1.)*(1.-vT.w)*vec2(.29,.166);
      float grain=.69*(skin.a-.5);
      vec3 n=normalize(radial*sqrt(max(.07,1.-dot(slope,slope)))+
                        .88*(cross(T,radial)*slope.x+T*slope.y));
      vec3 v=worldV;
      float front=clamp(dot(n,v),.01,1.);
      float back=smoothstep(6.,25.,vW.y-uCut);
      float dof=max(back*.62,1.-smoothstep(4.,18.,uPx));
      float hug=vFibre.y;
      float lightness=clamp(.54-.36*back+.34*vFibre.x-.58*hug+.48*grain,.0,1.);
      vec3 body=mix(vec3(.225,.145,.305),vec3(.578,.416,.676),lightness);
      body=mix(body,vec3(.89,.605,.86),.62*smoothstep(.3,.92,-hug));
      ${dense?"vec3 ambient=vAmbient;":pairs("n","vW")}
      float ao=1.-.29*vFibre.z;
      ao*=.945+.055*smoothstep(.31,.62,skin.x);
      float shadow=getShadowMask();
      vec3 S=studioSpace(n);
      vec3 R=reflect(-studioSpace(v),S);
      vec3 fill=${dense?"vFill":"studioDiffuse(-S)"};
      vec3 diff=${dense?"vDiffuse":"studioDiffuse(S)"}*(.41+.59*shadow);
      vec3 reflectance=studioEnv(R,.105+.173*dof+.043*grain);
      float fresnel=.046+.214*pow(1.-front,3.6);
      vec3 ray=refract(-studioSpace(v),S,1./1.49);
      vec3 through=${cover ? "studioLayer(studioUV(ray),4.)" : "fill"};
      vec3 filterColor=exp(-vec3(2.17,2.83,1.31)*front*(.46+.15*skin.x));
      vec3 volume=body*(.73*diff+.37*through*filterColor+.37*fill*filterColor);
      volume+=.04*body*(.65+grain);
      float broad=pow(max(0.,dot(R,normalize(vec3(.31,.8,-.44)))),17.);
      float edgeLight=pow(max(.0,dot(R,normalize(vec3(-.72,-.15,-.65)))),23.);
      reflectance+=vec3(.74,1.21,1.83)*broad+vec3(2.8,1.84,1.13)*edgeLight;
      vec3 wet=reflectance*fresnel*(.67+.52*shadow)*(1.-.59*dof);
      outgoingLight=studioNeutral((volume+wet)*ambient*ao*(1.-.16*back));
    `
  });
  const shadow=depth(params,"#define DEPTH_PASS\n"+head,"vec3 tp,tn; strand(tp,tn); vec3 transformed=tp;");
  const detail=cover ? [[50,5],[78,7],[152,9]] :
    nodes>35 ? [[38,5],[62,7],[98,8]] :
    dense ? [[20,5],[31,7],[60,8]] : [[23,5],[38,7],[60,8]];
  const levels=detail.map(([n,r],i)=>{
    const g=envelope(T,small?Math.round(.77*n):n,small && r>6?r-1:r,count,dense);
    const mesh=new T.Mesh(g,mat);
    mesh.customDepthMaterial=shadow;
    if(dense){
      const end=g.userData.shadowStart;
      mesh.onBeforeShadow=()=>g.setDrawRange(end,g.index.count-end);
      mesh.onAfterShadow=()=>g.setDrawRange(0,end);
    }
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.renderOrder=-3-i;
    mesh.userData.focus=i!==0;
    if(i===0) g.setAttribute("aStrand",traits);
    scene.add(mesh);
    return mesh;
  });
  let used=0;
  return {
    P,traits,nodes,links,step,
    get used(){return used;},
    begin(){used=0;for(const o of levels)o.geometry.instanceCount=0;},
    add(length,tint,touch=0,lod=1) {
      const g=levels[lod].geometry;
      g.attributes.aRow.setX(g.instanceCount++,used);
      traits.setXYZ(used,length,tint,touch);
      const meta=state.image.data;
      meta[used*4]=length; meta[used*4+1]=tint; meta[used*4+2]=touch;
      return 4*nodes*used++;
    },
    finish(){
      for(const o of levels){
        o.userData.used=used;
        o.visible=o.geometry.instanceCount>0 || (!o.userData.focus && used>0);
        o.geometry.attributes.aRow.needsUpdate=o.visible;
      }
      if(!used)return;
      for(let i=0;i<used;i++){
        const start=i*nodes*4,end=start+4*(nodes-1);
        let a=1,b=0,c=0,arc=0;
        for(let j=start;j<=end;j+=4) {
          const l=j===start?j:j-4,r=j===end?j:j+4;
          const x=P[r]-P[l],y=P[r+1]-P[l+1],z=P[r+2]-P[l+2];
          const f=(x*a+y*b+z*c)/(x*x+y*y+z*z+1e-12);
          a-=x*f;b-=y*f;c-=z*f;
          let m=a*a+b*b+c*c;
          if(m<.00001){a=y;b=-x;c=0;m=a*a+b*b||1;}
          const scale=1/Math.sqrt(m);
          N[j]=a*=scale; N[j+1]=b*=scale; N[j+2]=c*=scale;
          // 누적 호 길이로 표면의 간격을 맞춘다.
          arc+=Math.sqrt((P[j]-P[l])**2+(P[j+1]-P[l+1])**2+(P[j+2]-P[l+2])**2);
          N[j+3]=arc;
        }
      }
      pos.needsUpdate=frame.needsUpdate=state.needsUpdate=true;
    },
    dispose(){pos.dispose();frame.dispose();links.dispose();state.dispose();shadow.dispose();}
  };
}

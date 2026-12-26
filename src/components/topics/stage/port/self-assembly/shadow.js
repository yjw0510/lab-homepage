/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/shadow.js by integration/port-topics.mjs. Edit it there. */
// Sun-facing strip through the centres of the repeats. A strip is only
// rasterised into the distant lattice's depth map. Close-up shadows keep the
// full pendant profile. No extra mesh is downloaded for this pass.
export function shadowStrip(T){
  const position=[],links=[],triangles=[],ends=[0];
  for(let chain=0;chain<59;chain++){
    for(let j=0;j<=18;j+=2){
      const a=links.length/2;
      links.push(j,chain,j,chain);
      position.push(-1,0,0,1,0,0);
      if(j)triangles.push(a-2,a-1,a,a,a-1,a+1);
    }
    ends.push(triangles.length);
  }
  const geom=new T.InstancedBufferGeometry();
  geom.setAttribute("link",new T.Float32BufferAttribute(links,2));
  geom.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geom.setIndex(triangles);
  geom.userData.ends=ends;
  return geom;
}

export const drape=`
uniform float uTime;
float windowAngle(float index,float seat,float focus){
  return mix(.52,.48,focus)+.183*sin(1.953*index+3.219*seat);
}
vec3 drape(vec3 arm,vec3 graft,vec2 ix,float seat,float variant,vec3 room,float amount,inout vec3 normalWorld){
  float last=variant>1.5?8.:18.;
  float stepIndex=min(ix.x,last),u=stepIndex/last;
  float phase=1.395*ix.y+3.2*seat;
  float wave=phase+uTime*1.92+.48*stepIndex;
  vec3 swing=.112*vec3(sin(wave),cos(wave*1.21),sin(wave*.87));
  // Rotate the outer turn around its own graft direction, without moving
  // the anchor or stretching every other chain towards a common radius.
  float azimuth=.92*sin(phase)*smoothstep(.07,.85,u);
  float sn=sin(azimuth),cs=1.-cos(azimuth);
  arm+=sn*cross(graft,arm)+cs*(graft*dot(graft,arm)-arm);
  normalWorld+=sn*cross(graft,normalWorld)+cs*(graft*dot(graft,normalWorld)-normalWorld);
  float contact=clamp(-dot(graft,room),0.,1.);
  return arm+u*u*amount*(swing+contact*(.86*room-.18*arm));
}`;

export const mask=drape+`
uniform highp sampler2D uSpine;
attribute vec2 link;
attribute vec4 iSeat,iLook,iSpace,iQ,iHair;
void main(){
  int i=int(link.y+.5),j=int(link.x+.5);
  if(link.y>=iLook.y){gl_Position=vec4(2.,2.,2.,1.);return;}
  int row=(i+int(iHair.x+.5)*59)*3;
  vec3 root=texelFetch(uSpine,ivec2(0,row),0).xyz;
  vec3 graft=turn(iQ,root/1.51);
  float open=windowAngle(link.y,iLook.x,iHair.z);
  float visible=(1.-smoothstep(open-.075,open+.075,graft.z))*smoothstep(.0,1.,iLook.y-link.y);
  if(visible<.04){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=texelFetch(uSpine,ivec2(j,row),0).xyz;
  vec3 t=texelFetch(uSpine,ivec2(j,row+1),0).xyz;
  if(iHair.x<.5 && iLook.y<46. && i<21){
    float v=smoothstep(21.,46.,iLook.y);
    p=mix(texelFetch(uSpine,ivec2(j,row+177),0).xyz,p,v);
    t=mix(texelFetch(uSpine,ivec2(j,row+178),0).xyz,t,v);
  }
  vec3 arm=turn(iQ,mix(root,p,visible));
  t=turn(iQ,t);
  arm=drape(arm,graft,link,iLook.x,iHair.x,iSpace.xyz,visible,t);
  vec2 axis=(mat3(viewMatrix)*t).yx*vec2(-1.,1.);
  vec4 point=viewMatrix*vec4(iSeat.xyz+arm*iSeat.w,1.);
  // The short spine ends in a cap one sample past the eighth ring.
  float radius=(iHair.x>1.5&&j>8)?0.:.105;
  point.xy+=axis/max(.03,length(axis))*(radius*iSeat.w*iHair.y*visible*position.x);
  gl_Position=projectionMatrix*point;
}`;

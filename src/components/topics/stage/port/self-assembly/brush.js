/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/brush.js by integration/port-topics.mjs. Edit it there. */
import { TURN, SHADE, material, hardRadius } from "./metal.js";
import { SHAPE, pairGeometry, instance, writer, spineTexture } from "./geometry.js";
import { trace, prepare, spacing, smooth } from "./contact.js";

// The same deformed surface supplies the eye, the gold reflection and the key.
export const STRAND=TURN+SHAPE+`
uniform vec4 uOrigin,uSpin,uPolish;
varying vec3 vN,vP,vRest;
varying float vWidth;
#ifdef HERO
varying float vCavity;
#endif
varying vec4 vInfo;
void main(){
  int i=int(link.y+.5);
  // The pair uses one scale for all 19 sections of a graft. The bend
  // lookup already contains it, including on the two closing caps.
  Site s=shape(i);
  if(s.size<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  vN=turn(uSpin,s.n);
  vP=uOrigin.xyz+turn(uSpin,s.pos)*uOrigin.w;
  // Local thickness and the flank of a pendant affect the transmitted light.
  float radius=length(position.xy);
  vWidth=.69+2.03*radius;
#ifdef HERO
  vCavity=clamp(.23-dot(position.xy,normal.xy)/max(radius,.01),0.,1.);
#endif
  vRest=position+vec3(link.y*1.376,link.y*3.51,link.x*.254);
  vInfo=vec4(length(s.center),s.ao,link.x,link.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const fragment=SHADE+`
uniform vec4 uOrigin,uPolish;
uniform float uInspect,uSide;
uniform vec3 uInk;
#ifdef HERO
uniform highp sampler2D uRear;
#endif
varying vec3 vN,vP,vRest;
varying float vWidth;
#ifdef HERO
varying float vCavity;
#endif
varying vec4 vInfo;
void main(){
  vec3 n=normalize(vN),eye=normalize(cameraPosition-vP);
  vec3 arm=(vP-uOrigin.xyz)/uOrigin.w;
  float dist=length(arm);
  // The boundary follows the repeat centres, with no separate shell.
  float loose=smoothstep(uPolish.x-.29,uPolish.x+.32,vInfo.x);
  float gold=dot(n,-normalize(arm));
  vec2 core=studioPair(.115,1.55,dist,gold);
  float key=shade(vP);
  float ao=vInfo.y*(1.-.76*core.x);
  vec3 base=vec3(.088,.212,.182);
#ifdef REAR
  base*=mix(vec3(1.),vec3(.99,.92,.91),uInspect);
#endif
  vec3 tint=mix(base,uInk,.85*uPolish.y);
  tint*=mix(vec3(.66,.73,.75),vec3(1.14,1.08,.97),loose*uPolish.y);
  float selected=1.-step(.5,vInfo.w);
#ifdef HERO
  tint=mix(tint,vec3(.065,.181,.149),uInspect);
#endif
  float candle=smoothstep(-.34,.92,(1.-uSide*2.)*arm.x);
  float shine=1.+.14*candle*uPolish.y;
  float front=smoothstep(-1.92,3.3,arm.z);
  shine*=mix(.73,1.18,front)*(.77+.23*ao);
  shine*=mix(1.,.83+.23*loose,uPolish.y);
  float spot=exp(-.075*pow(abs(vInfo.z-uPolish.z),2.));
  shine*=1.+selected*uInspect*(.17+.125*spot);
  float flank=smoothstep(.89,1.055,vWidth);
  tint=mix(tint,sqrt(max(tint,vec3(.002))),.15*flank);
  vec3 c=psCoat(n,eye,vRest,tint,key,ao,dist,vWidth);
#ifdef HERO
  // Darken the socket where the side group turns back to the spine.
  c*=1.-.38*vCavity;
#endif
  c+=vec3(.77,.38,.098)*core.y;
  c+=vec3(.063,.054,.025)*(1.-smoothstep(1.56,3.05,dist))*(.25+.75*key)*ao;
#ifdef HERO
  // Thin, cloudy PS. Blur the light arriving through the rear wall,
  // coloured by what is actually behind this turn of the chain.
  float facing=clamp(dot(n,eye),0.,1.);
  float chord=facing*vWidth;
  vec2 uv=gl_FragCoord.xy/vec2(uBox.w*uScreen.y,uScreen.x);
  vec2 reach=uOrigin.w/vec2(uBox.w,uScreen.x/uScreen.y);
  vec2 shift=reach*n.xy*chord*.14;
  vec2 disk=reach*(.036+.066*chord);
  vec4 back=.40*texture2D(uRear,uv-shift)+.2*(
    texture2D(uRear,uv-shift+disk*vec2(0.,1.))+
    texture2D(uRear,uv-shift+disk*vec2(.866,-.5))+
    texture2D(uRear,uv-shift+disk*vec2(-.866,-.5)));
  vec3 incoming=back.rgb+vec3(.87,.86,.81)*(1.-back.a);
  vec3 filterLight=exp(-chord*vec3(2.66,.72,1.23));
  float transfer=.255*uInspect*(.38+.62*smoothstep(0.,.51,facing));
  c=mix(c,c*.48+incoming*incoming*filterLight,transfer);
  c*=.42+.58*smoothstep(1.52,1.78,dist);
#endif
  gl_FragColor=finish(c,shine,uPolish.w);
#ifdef HERO
  // In the macro view Au is in a separate focus plane. Sink the proximal
  // cap into that plane and keep the first exposed repeat in focus.
  gl_FragColor*=mix(1.,smoothstep(1.51,1.64,dist),uInspect);
#endif
}`;

export class Filaments{
  constructor(T,light,side,small){
    const {model}=light;
    this.side=side;this.light=light;
    this.noBlend=T.NoBlending;this.blend=T.NormalBlending;
    this.draw=writer(T);
    Object.assign(this,prepare(T,model.poses,side));
    const tex=this.texture=spineTexture(T,59);
    this.pixels=tex.image.data;
    const uniforms=this.uniforms={...light.common,
      uOrigin:{value:new T.Vector4()},uSpin:{value:new T.Vector4()},
      uSide:{value:side},uInspect:{value:0},uSpine:{value:tex},
      uInk:{value:new T.Color(side?"#a6626c":"#3b7c70")},uPolish:{value:new T.Vector4()}};
    const make=(base,mode)=>{
      const m=mode==="DEPTH_PASS"?new T.ShaderMaterial({uniforms,vertexShader:STRAND,fragmentShader:"void main(){gl_FragColor=vec4(1.);}"}):
        material(T,uniforms,STRAND,fragment,true);
      if(mode)m.defines[mode]=1;
      const obj=new T.Mesh(base?instance(T,base):pairGeometry(T,model,this.list),m);
      obj.frustumCulled=false;obj.renderOrder=3;
      obj.visible=false;
      return obj;
    };
    this.mesh=make(null);
    this.regular=this.mesh.geometry;
    this.rear=make(model.pair,"REAR");
    this.rear.material.defines.PS_SMALL=1;
    this.back=this.rear.geometry;
    this.hero=make(model.macro,"HERO");
    this.cast=make(model.far,"DEPTH_PASS");
    this.cast.material.defines.MINI=1;
    light.scene.add(this.cast);
    this.objects=[this.mesh,this.rear,this.cast,this.hero];
  }
  set({origin,spin,scale,f,time,open,inspect,pull,opacity,limit,pair=0,apart=0,macro=0,spot=0}){
    const {uniforms,list,side,pixels}=this;
    const num=Math.ceil(Math.min(59,f)),header=!side&&macro>.001;
    for(const object of this.objects)object.visible=opacity>.001&&num>0;
    this.hero.visible=this.mesh.visible&&header;
    if(!this.mesh.visible)return;
    const mix=(opacity===1&&!inspect)?this.noBlend:this.blend;
    this.mesh.material.blending=this.rear.material.blending=this.hero.material.blending=mix;
    this.rear.visible=header&&macro>.8&&pair<.002;
    this.mesh.visible=!this.rear.visible;
    this.count=num;
    for(const mesh of [this.mesh,this.rear,this.cast]){
      const g=mesh.geometry,{ends}=g.userData;
      const start=header&&mesh!==this.cast?ends[1]:0;
      g.setDrawRange(start,ends[num]-start);
    }
    uniforms.uOrigin.value.set(origin.x,origin.y,origin.z,scale);
    uniforms.uSpin.value.copy(spin);
    uniforms.uInspect.value=inspect;
    uniforms.uPolish.value.set(hardRadius(f),open,spot,opacity);
    const half=.5*(spacing(f)+apart);
    for(let i=0;i<num;i++){
      const c=list[i],{dir,steps}=c;
      const grow=trace(c,f,time,half,pair,macro,!side&&i===1?pull:0,limit);
      const z=steps[0].z/1.51;
      // Only the microscope needs a clear line of sight to the chosen graft.
      // The pair shows the full front hemisphere, including the reclining PS.
      const cut=.765+.075*Math.sin(1.73*i);
      const window=i&&macro?1-macro*Number(c.start.z/1.51>cut+.044):1;
      const ruler=!side&&i!==1?pull*smooth((-dir.x-.61)/.30)*(1-smooth(Math.abs(dir.y)/.36)):0;
      const reveal=window*(1-ruler);
      if(reveal<1)for(let j=1;j<steps.length;j++)steps[j].lerp(steps[0],1-reveal);
      const size=Math.sqrt(grow*reveal);
      const ao=(1-.16*smooth(-z))*(1-(i===0?0:.10*inspect));
      this.draw(pixels,i,steps,size,0,ao);
    }
    this.texture.needsUpdate=true;
  }
  dispose(){
    this.back.dispose();this.regular.dispose();
    for(const mesh of this.objects){if(mesh!==this.mesh&&mesh!==this.rear)mesh.geometry.dispose();mesh.material.dispose();}
    this.texture.dispose();
  }
}

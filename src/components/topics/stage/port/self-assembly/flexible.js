/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/flexible.js by integration/port-topics.mjs. Edit it there. */
// A kinematic drawing of a tethered polymer. Each step is a unit tangent.
// Local turns, their range and their time scales differ between strands.
// The final length is set by the caller, independently of bending.
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const {sin,cos}=Math;

export function bends(dir,seed){
  const a=dir.clone().set(.29,-.81,.42).cross(dir).normalize();
  const b=dir.clone().cross(a);
  const d=seed*2.274;
  return {
    dir,a,b,seed,
    start:4.7+1.87*sin(3.119*d),
    reach:10.4+1.94*cos(2.381*d),
    turn:1.87+.67*sin(1.412*d),
    twist:sin(d*4.9),
    outside:.72+.28*sin(seed*3.017),
    onset:1.71*cos(seed*2.63)+1.3,
    reset:2.84*sin(seed*4.72),
    flex:.56+.41*sin(2.28*seed),
    lean:.29+.25*cos(seed*1.79),
    returnAngle:.52+1.08*cos(seed*1.47),
    rate:1.88+.54*cos(d*2.1),
    joints:Array.from({length:19},(_,j)=>({
      f:4.72+1.29*sin(6.3*seed+j*1.17),p:4.6*sin(seed*1.93+j*2.63)
    }))
  };
}

export function beginBend(c,t){
  const a=c.rate*t+c.seed;
  c.roll=c.seed*1.93+.37*sin(a)+.19*sin(a*1.79+c.seed);
  c.wave=.49*sin(.78*a+c.seed)+.18*sin(a*1.42);
  c.time=t;c.angle=a;
}

export function bend(c,j,out,short=false,space=1,crowding=0){
  const {dir,a,b,angle,twist,seed}=c;
  const u=short?j*2.25:j;
  // Once the straight inner part has formed, free turns can lie across
  // neighbouring stems. Vary their starts independently of the graft count.
  const bow=crowding*smooth((j-5)/3)*c.outside;
  const freed=smooth((u-c.start+3.26*bow)/5.6);
  const end=smooth((u-c.reach+.91*c.wave+4.47*bow)/5.38);
  const k=c.joints[j];
  const twitch=sin(k.f*c.time+k.p);
  // Change direction at the neck, sometimes curving right back towards the
  // graft. The two flexures slide past one another at unrelated rates.
  const desired=.085+.153*sin(1.34*j+seed+.82*angle)+
    freed*(.94+.33*sin(.71*u+.67*angle+seed)+.32*c.wave+.62*bow)+
    end*(c.turn+.56*sin(1.72*angle-.54*u)+.45*c.wave)+(.054+.14*freed)*twitch;
  // Turn along the free face of the dense brush before the tangent
  // would point straight into the core. Preserve the lateral direction.
  const maxTurn=1.71+1.19*space-bow*(.08+.14*space);
  const theta=Math.min(desired,maxTurn);
  const phi=c.roll+.56*bow*cos(.43*u+angle)+.93*end*(desired-theta)+.197*twist*u+freed*(.76*cos(.432*u+seed-1.26*angle)
    +.32*sin(.95*u+1.82*angle))+.113*cos(k.f*c.time*.83+k.p);
  const r=sin(theta);
  return out.copy(dir).multiplyScalar(cos(theta)).addScaledVector(a,r*cos(phi)).addScaledVector(b,r*sin(phi));
}

// In the microscope, keep the free turn in view even as it rolls in depth.
export function portraitBend(t,j,out){
  const neck=smooth((j-3)/5),tip=smooth((j-10)/6);
  const phi=.37+.157*sin(.89*j+2.13*t)+.069*sin(1.83*j-4.27*t)
    +neck*(.81*sin(.521*j-2.54+.38*sin(1.81*t))+.22*cos(2.62*t-.8*j))
    +tip*(1.12+.65*sin(1.61*t+j*.24));
  const z=.17*cos(.8*j-1.35*t)+.32*neck*cos(.49*j+2.21*t);
  return out.set(cos(phi),sin(phi),z).normalize();
}

// In the lattice the graft and contour length are fixed. Vary the first
// free joint, the direction of a second bend and the extent of backfolding.
// The close pair still uses the pressure-dependent tangents above.
export function latticeBend(c,j,out,short,distance){
  const {dir,a,b,angle,seed,twist}=c;
  const u=short?j*2.25:j;
  const m=c.joints[j], step=sin(m.f*c.time+m.p);
  const neck=smooth((u-c.start+c.onset)/4.5);
  const tail=smooth((u-c.reach+c.reset+.76*c.wave)/4.65);
  const flex=c.flex;
  const lean=c.lean+.13*sin(.7*u+.7*angle);
  const target=lean+neck*(.59+.61*flex+.34*sin(.61*u+seed+.73*angle))+
    tail*(c.returnAngle+.71*cos(.45*u-1.26*angle))+
    (.07+.13*neck)*step;
  const theta=Math.min(target,1.48+1.44*smooth((distance-1.87)/1.22));
  const phi=c.roll+twist*.251*u+.26*cos(.73*u+.48*angle)+neck*(.65*sin(.45*u+seed-1.08*angle)
    +.91*tail*sin(.26*u-seed+.58*angle))+.07*step;
  const r=sin(theta);
  return out.copy(dir).multiplyScalar(cos(theta)).addScaledVector(a,r*cos(phi)).addScaledVector(b,r*sin(phi));
}

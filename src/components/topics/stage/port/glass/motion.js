/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/motion.js by integration/port-topics.mjs. Edit it there. */
/* 시각과 원자 번호만으로 같은 자리를 재현한다. 한 원자의 방향 전환이
   옆 원자나 저장한 기록의 경계에 맞지 않도록 축마다 독립된 시간축을 둔다. */
const mask=65535, noise=new Float32Array(mask+1);
for(let i=0;i<=mask;i++){
  let a=Math.imul(i^0x61c88647,0x7feb352d);
  a=Math.imul(a^(a>>>15),0x846ca68b);
  noise[i]=((a^(a>>>16))|0)/2147483648;
}
export function seed(id){return noise[(id*179+16067)&mask];}

// 균일 3차 B 스플라인은 매듭의 양쪽에서 속도와 가속도가 이어진다.
// 완만한 굴절 위에 다른 간격으로 짧은 방향 전환을 얹는다.
function curve(i,t){
  const k=Math.floor(t),u=t-k,n=i+k;
  const a=noise[(n-1)&mask],b=noise[n&mask],c=noise[(n+1)&mask],d=noise[(n+2)&mask];
  return (a+4*b+c+u*(3*(c-a)+u*(3*(a-2*b+c)+u*(d-a+3*(b-c)))))/6;
}
export function shake(id,t,axis=0){
  const p=(id*701+axis*23167)&mask, f=noise[p], g=noise[(p+1)&mask];
  return 1.32*curve(p+70,t*(6.6+2.3*f)+3*g)+.42*curve(p+1346,t*(15.7+4.3*g)+4*f);
}
export function drift(id,t){
  return curve(id*383,t*(.95+.26*seed(id))+3.8*seed(id+99));
}
// 각 원자가 저장된 좌표를 지나는 시각을 조금씩 앞뒤로 옮긴다.
// 시작과 끝은 고정한다. 변위의 시각 미분이 음수가 되지 않게 폭을 제한한다.
export function sampleTime(i,w,end) {
  const edge=Math.min(1,w/4,(end-w)/4);
  return w+edge*edge*(3-2*edge)*(.86*seed(i+137)+.48*drift(i+91,w*.087));
}

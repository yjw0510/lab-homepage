/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/paths.js by integration/port-topics.mjs. Edit it there. */
/* 같은 거리마다 표본을 두고 그 사이의 위치와 속도를 함께 잇는다. */
const { min, max, floor, hypot } = Math;
const mix = (a,b,x) => a+(b-a)*x;

export function arcLength(start, end, at, count = 200) {
  const distance = [0];
  let p = at(start);
  for (let i=1; i<=count; ++i) {
    const q = at(mix(start,end,i/count));
    distance.push(distance[i-1] + hypot(...q.map((x,j) => x-p[j])));
    p=q;
  }
  return u => {
    const target = min(1,max(0,u)) * distance[count];
    let a=0,b=count;
    while (b-a>1) {
      const i=(a+b)>>1;
      if (distance[i]<target) a=i;
      else b=i;
    }
    return mix(start,end,(a+(target-distance[a])/(distance[b]-distance[a] || 1))/count);
  };
}

/* 속도가 바뀌는 지점에서 양쪽 기울기를 조화평균으로 맞춘다. */
export function timing(keys) {
  const last=keys.length-1;
  const slope=keys.slice(1).map(([t,x],i)=>(x-keys[i][1])/(t-keys[i][0]));
  const v=keys.map((_,i)=>{
    const a=slope[i-1],b=slope[i];
    return a*b>0 ? 2*a*b/(a+b) : 0;
  });
  return t=>{
    if(t<=keys[0][0])return keys[0][1];
    if(t>=keys[last][0])return keys[last][1];
    let i=0;
    while(i<last-1 && keys[i+1][0]<=t)i++;
    const [a,b]=keys[i], [c,d]=keys[i+1], x=(t-a)/(c-a);
    return b+(d-b)*x*x*(3-2*x)+(c-a)*x*(1-x)*((1-x)*v[i]-x*v[i+1]);
  };
}

export function pathThrough(points) {
  const end = points.length-1;
  function at(u,out=[0,0,0]) {
    const i=min(end-1,floor(u)), x=u-i;
    const p=points[max(0,i-1)],q=points[i],r=points[i+1],s=points[min(end,i+2)];
    for(let j=0;j<q.length;j++){
      const a=p[j],b=q[j],c=r[j],d=s[j];
      out[j]=b+.5*x*(c-a+x*(2*a-5*b+4*c-d+x*(3*(b-c)+d-a)));
    }
    return out;
  }
  const param=arcLength(0,end,at,320);
  return (u,out)=>at(param(u),out);
}

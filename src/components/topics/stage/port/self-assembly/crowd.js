/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/crowd.js by integration/port-topics.mjs. Edit it there. */
// Estimate the solid angle screened by surrounding repeats. Deposit each
// sample in the 8 cells enclosing its centre and read through the same kernel.
// This also counts the other brush, even where its strands enter obliquely.
export function shelter(){
  const grid=new Float32Array(40*32*32);
  const samples=new Float32Array(118*19*4);
  let n=0;
  // Reuse the four in-plane weights across both layers of the grid.
  function deposit(o,x,y,z,amount){
    const a=(1-x)*(1-y),b=x*(1-y),c=(1-x)*y,d=x*y;
    const low=amount*(1-z),high=amount*z;
    grid[o]+=a*low;grid[o+1]+=b*low;grid[o+40]+=c*low;grid[o+41]+=d*low;
    o+=1280;
    grid[o]+=a*high;grid[o+1]+=b*high;grid[o+40]+=c*high;grid[o+41]+=d*high;
  }
  function densityAt(i){
    const o=samples[i]|0,x=samples[i+1],y=samples[i+2],z=samples[i+3];
    const a=(1-x)*(1-y),b=x*(1-y),c=(1-x)*y,d=x*y;
    const l=o+1280;
    return (1-z)*(a*grid[o]+b*grid[o+1]+c*grid[o+40]+d*grid[o+41])+
      z*(a*grid[l]+b*grid[l+1]+c*grid[l+40]+d*grid[l+41]);
  }
  return function update(cores){
    grid.fill(0);n=0;
    for(const {brush,origin} of cores){
      if(!brush.cast.visible)continue;
      const {pixels,uniforms,count}=brush;
      const k=1.37/uniforms.uOrigin.value.w;
      const ax=k*(origin.x-cores[0].origin.x)+10;
      // Both particles have the same tilt. The second turns through pi about Z.
      const b=brush.side?-1.37:1.37;
      for(let i=0;i<count;i++)for(let j=0;j<19;j++){
        const m=i*228+j*4;
        const x=ax+pixels[m]*b,y=16+pixels[m+1]*b,z=16+pixels[m+2]*1.37;
        samples[n]=Math.floor(x)+40*Math.floor(y)+1280*Math.floor(z);
        samples[n+1]=x-Math.floor(x);samples[n+2]=y-Math.floor(y);samples[n+3]=z-Math.floor(z);
        deposit(samples[n]|0,samples[n+1],samples[n+2],samples[n+3],pixels[m+3]);n+=4;
      }
    }
    n=0;
    for(const {brush} of cores)if(brush.cast.visible){
      const {pixels,count}=brush;
      for(let i=0;i<count;i++)for(let j=0;j<19;j++){
        const density=densityAt(n);n+=4;
        pixels[i*228+j*4+155]*=1/(1+.18*Math.max(0,density-1.25));
      }
    }
  };
}

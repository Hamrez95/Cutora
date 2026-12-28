// Import numeric motion only. Never resolve images, expressions or nested compositions.
export type MotionPoint = [number, number];
type Key = { t:number; s?:number[]; e?:number[]; h?:number; i?:Handle; o?:Handle; ti?:number[]; to?:number[] };
type Handle = { x:number|number[]; y:number|number[] };

function cubic(t:number, a:number, b:number) {
  return 3*(1-t)*t*((1-t)*a+t*b)+t*t*t;
}
function progress(k:Key, u:number, axis:number) {
  if (!k.o && !k.i) return u;
  const get=(v:number|number[]|undefined)=>{
    const x=Array.isArray(v)?v[axis]??v[0]:v;
    if(typeof x!=='number'|| !Number.isFinite(x)|| Math.abs(x)>8) throw Error();
    return x;
  };
  const x1=get(k.o?.x), x2=get(k.i?.x);
  if(Math.min(x1,x2)<0 || Math.max(x1,x2)>1) throw Error();
  let lo=0,hi=1;
  for(let i=0;i<18;i++){
    const t=(lo+hi)/2;
    if(cubic(t,x1,x2)<u)lo=t; else hi=t;
  }
  return cubic((lo+hi)/2,get(k.o?.y),get(k.i?.y));
}

export function referencePaths(text:string) {
  if(text.length>2_000_000) throw Error();
  const {w,h,layers}=JSON.parse(text);
  if(![w,h].every(n=>Number.isFinite(n)&&n>0)||!Array.isArray(layers)||layers.length>200) throw Error();
  const result:{name:string;path:MotionPoint[]}[]=[];
  for(const [index,layer] of layers.entries()){
    const p=layer?.ks?.p;
    if(layer?.parent!=null||layer?.ddd||layer?.hd||p?.a!==1||p.x||!Array.isArray(p.k)) continue;
    const keys:Key[]=p.k;
    if(keys.length<2||keys.length>256)continue;
    try {
      const points=keys.map((k,i)=>{
        const s=k.s??keys[i-1]?.e;
        if(!Array.isArray(s)||!s.slice(0,2).every(Number.isFinite)||s.length<2||
          !Number.isFinite(k.t)||(i && k.t<=keys[i-1].t)||k.h||
          [k.ti,k.to].some(v=>v?.some(n=>n!==0)))throw Error();
        return [s[0]/w,s[1]/h];
      });
      const path:MotionPoint[]=[];
      let i=0;
      for(let j=0;j<=16;j++){
        const t=keys[0].t+(keys[keys.length-1].t-keys[0].t)*j/16;
        while(i<keys.length-2 && t>keys[i+1].t)i++;
        const u=(t-keys[i].t)/(keys[i+1].t-keys[i].t);
        const sample=(axis:number)=>{
          const v=points[i][axis]+(points[i+1][axis]-points[i][axis])*progress(keys[i],u,axis);
          if(!Number.isFinite(v)||v<0||v>1)throw Error();
          return Number(v.toFixed(5));
        };
        path.push([sample(0),sample(1)]);
      }
      if(path.some(([x,y])=>x!==path[0][0]||y!==path[0][1]))
        result.push({name:(index+1)+' · '+String(layer.nm??'').slice(0,60),path});
    } catch { continue; }
  }
  return result;
}

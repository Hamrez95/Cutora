import directions from './motion-directions.json';
import {chooseAsset,validateOverlay,type Overlay} from './creative';
import {existingLayers} from './shot-gap';
import type {Story} from './reel-story';

export type SceneKind=keyof typeof directions;

// Reviewed art direction is static. No runtime model, file access or generated filter text.
export function composeConcept(kind:SceneKind):Overlay[]{
  const {actor,ease,tone}=directions[kind];
  const colors:Record<string,number>={neutral:0,warm:18,cool:-26};
  const travel=(from:number,to:number,y:number):[number,number][] =>
    Array.from({length:17},(_,i)=>{
      const t=i/16;
      const progress=ease==='smooth'?t*t*(3-2*t):1-(1-t)**3;
      return [from+(to-from)*progress,y];
    });
  const result:Overlay[]=[
    {...chooseAsset(actor),concept:true,size:.34,x:.04,y:.4,end:1.52,path:travel(0,.04,.4)},
    {...chooseAsset(kind==='data'?'arrow-pulse':kind==='guide'?'tiles-pulse':'star-pulse'),
      concept:true,start:.32,end:1.52,size:kind==='data'?.16:.26,
      hue:colors[tone],x:.5,y:.41,path:kind==='data'?travel(.39,.61,.41):travel(.58,.8,.41)},
  ];
  if(kind==='data')result.push({...chooseAsset('programmer-type'),concept:true,
    start:.16,end:1.52,size:.34,x:.96,y:.4});
  return result.map(validateOverlay);
}

export function withConcept(draft:Story,kind:SceneKind):Story {
  const prior=existingLayers(draft);
  const added=composeConcept(kind);
  if(prior.length+added.length>3 || prior.some(p=>p.concept&&added.some(a=>a.id===p.id)))
    throw Error('Layer conflict');
  return {...draft,overlay:undefined,layers:[...prior,...added]};
}

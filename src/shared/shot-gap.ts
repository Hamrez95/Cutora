import {chooseAsset, validateOverlay, type Overlay} from './creative';
import type {Story} from './reel-story';
import {normalizeAssetText} from './creative';

// Original, locally catalogued graphics. Never choose a checkmark or a
// photorealistic "after" as evidence of completion. The user picks a layer.
export function gapMotionSuggestions(request:string):string[] {
  const text=normalizeAssetText(request);
  const has=(...terms:string[])=>terms.some(term=>text.includes(normalizeAssetText(term)));
  const specific=has('کاشی','بازسازی','tile','renovation','installation','نصب')
    ? ['tiles-pulse','presenter-point']
    : has('آموزش','نرم‌افزار','api','database','دیتابیس','tutorial','demo')
      ? ['programmer-point','robot-rig-wave']
      : has('محصول','بسته','آشپزی','پخت','product','packing','cooking')
        ? ['presenter-point','idea-bounce']
        : ['presenter-point'];
  return [...new Set([...specific,'idea-pulse','arrow-pulse'])];
}

export function existingLayers(draft:Story):Overlay[] {
  return draft.layers ?? (draft.overlay ? [draft.overlay] : []);
}

// A new disclosure-bearing overlay is an explicit addition, not a cut,
// replacement, assertion or inferred timestamp. Start at the minimum valid shot.
export function appendGapIllustration(draft:Story,id:string):Story {
  const layers=existingLayers(draft);
  if(layers.length>=3) throw Error('Motion layer limit');
  if(layers.some(layer=>layer.id===id && layer.concept)) throw Error('Illustration already present');
  const op=validateOverlay({...chooseAsset(id),concept:true,end:1.52,size:.28,x:.85,y:.25});
  return {...draft,overlay:undefined,layers:[...layers,op]};
}

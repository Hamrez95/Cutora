import type { Story } from './reel-story';
import { preset, type Look } from './story-look';
import { withConcept, type SceneKind } from './motion-recipe';

// Offline fixture for CD06. No IPC, paths, account, model, or raw command surface.
export function suggestEdit(brief:string) {
  const text = brief.trim().toLowerCase();
  if (!text || text.length>600) throw Error('Invalid brief');
  const look: Look | undefined = /نور کم|تاریک|low light/.test(text) ? 'low-light-soft'
    : /سرد|خنک|cool/.test(text) ? 'cool-cinematic' : /گرم|warm/.test(text) ? 'warm-home'
    : /محصول|product/.test(text) ? 'clean-product' : /طبیعی|natural/.test(text) ? 'natural' : undefined;
  const patch: Partial<Story> = {};
  if (look) Object.assign(patch,{grade:preset(look),color:'natural'});
  if (/سریع|quick/.test(text)) patch.pace='quick';
  else if (/آرام|slow/.test(text)) patch.pace='slow';
  if (/محو|fade/.test(text)) patch.motion='fade';
  if (/زیرنویس|subtitle/.test(text)) {
    if (/بدون زیرنویس|no subtitles/.test(text)) Object.assign(patch,{speech:false,captions:false});
    else {
      Object.assign(patch,{speech:true,captions:false});
      patch.captionPosition=/بالا|top/.test(text)?'top':/وسط|middle/.test(text)?'middle':'bottom';
    }
  }
  const scene:SceneKind|undefined = /موشن|انیمیشن|motion|animation/.test(text)
    ? /داده|api|data/.test(text)?'data':/محصول|product/.test(text)?'product':'guide' : undefined;
  return {patch,scene};
}

export function applySuggestion(draft:Story, suggestion:ReturnType<typeof suggestEdit>):Story {
  const updated = {...draft,...suggestion.patch};
  return suggestion.scene ? withConcept(updated,suggestion.scene) : updated;
}

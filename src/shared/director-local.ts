import type { Story } from './reel-story';
import { preset, type Look } from './story-look';
import { withConcept, type SceneKind } from './motion-recipe';

export interface DirectorMessage {
  story: number;
  brief: string;
  summary: string;
}

export function localMessages(value: unknown, count: number): DirectorMessage[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 12 || !count) throw Error('تاریخچهٔ دستیار معتبر نیست.');
  return value.map(entry => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        Object.keys(entry).some(key => !['story','brief','summary'].includes(key)) ||
        !Number.isInteger(entry.story) || entry.story < 0 || entry.story >= count ||
        [entry.brief,entry.summary].some(text => typeof text !== 'string' || !text.trim() ||
          text.length > 600 || /[\x00-\x1f]/.test(text)))
      throw Error('پیام دستیار معتبر نیست.');
    return { story: entry.story, brief: entry.brief, summary: entry.summary };
  });
}

// Local suggestions use the existing presentation and motion contracts.
export function suggestEdit(brief:string) {
  const text = brief.trim().toLowerCase();
  if (!text || text.length>600) throw Error('Invalid brief');
  const motionOnly = /موشن|انیمیشن|motion|animation/.test(text) && !/رنگ|نور|grade|look|color/.test(text);
  const look: Look | undefined = /نور کم|تاریک|low light/.test(text) ? 'low-light-soft'
    : /سرد|خنک|cool/.test(text) ? 'cool-cinematic' : /گرم|warm/.test(text) ? 'warm-home'
    : !motionOnly && /محصول|product/.test(text) ? 'clean-product' : /طبیعی|natural/.test(text) ? 'natural' : undefined;
  const patch: Partial<Story> = {};
  if (look) Object.assign(patch,{grade:preset(look),color:'natural'});
  if (/سریع|quick/.test(text)) patch.pace='quick';
  else if (/آرام|slow/.test(text)) patch.pace='slow';
  if (/محو|fade/.test(text)) patch.motion='fade';
  if (/زیرنویس|subtitle/.test(text)) {
    if (/بدون زیرنویس|no subtitles/.test(text)) Object.assign(patch,{speech:false,captions:false,speechEngine:undefined,style:undefined});
    else {
      Object.assign(patch,{speech:true,captions:false});
      patch.captionPosition=/بالا|top/.test(text)?'top':/وسط|middle/.test(text)?'middle':'bottom';
    }
  }
  const scene:SceneKind|undefined = /موشن|انیمیشن|motion|animation/.test(text)
    ? /داده|api|data/.test(text)?'data':/محصول|product/.test(text)?'product':'guide' : undefined;
  const deflicker = /نوسان نور|پرش نور|deflicker|flicker/.test(text)
    ? !/بدون|خاموش|off|disable/.test(text) : undefined;
  return {patch,scene,deflicker};
}

export function applySuggestion(draft:Story, suggestion:ReturnType<typeof suggestEdit>):Story {
  const updated = {...draft,...suggestion.patch};
  if (suggestion.deflicker !== undefined) {
    if (!updated.grade) throw Error('Grade required');
    updated.grade = { ...updated.grade, deflicker: suggestion.deflicker };
  }
  return suggestion.scene ? withConcept(updated,suggestion.scene) : updated;
}

export function suggestMoment(text: string, frame: number, review: import('./studio').SpeechReview, cuts: number[] = []) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= review.frames) return;
  const cue = review.cues.findIndex(c=>c.startMs <= frame*40 && frame*40 < c.endMs);
  const command = text.trim().replace(/[.،!؟]+$/,'');
  if (review.fusion && /(?:^|\s)(?:تق|کلیک|click)(?=\s|$)/i.test(command)) {
    const clicks = review.clicks ?? [];
    const remove = /حذف|بردار|نذار|بدون|remove/i.test(command);
    if (/همه|تمام/.test(command)) {
      const next = remove ? [] : cuts.slice(1);
      return next.join(',') !== clicks.join(',') ? {clicks:next} : undefined;
    }
    if (remove) return clicks.some(f=>Math.abs(f-frame)<5) ? {clicks:clicks.filter(f=>Math.abs(f-frame)>=5)} : undefined;
    if (clicks.length < 64 && frame+5 <= review.frames && !clicks.some(f=>Math.abs(f-frame)<5))
      return {clicks:[...clicks,frame].sort((a,b)=>a-b)};
  }
  if (cue < 0) return;
  const phrase = review.cues[cue].text;
  const match = /^(?:کلمه\s+)?(.+?)\s+(?:را|رو)\s+به\s+(.+?)(?:\s+(?:تغییر بده|اصلاح کن|عوض کن|تبدیل کن))?$/.exec(command);
  const replacement = /^(?:زیرنویس|متن)\s*[:：]\s*(.+)$/.exec(command);
  const unquote = (word:string) => word.replace(/^[«"']|[»"']$/g,'').trim();
  let value = replacement?.[1];
  if (match) {
    const word = unquote(match[1]);
    if (!word || !unquote(match[2]) || phrase.split(word).length !== 2) return;
    value = phrase.replace(word,()=>unquote(match[2]));
  }
  if (value && value.length<=80 && value!==phrase && !/[{}<>\\\x00-\x1f]/.test(value))
    return {cue, value};
}

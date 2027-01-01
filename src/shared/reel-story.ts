import { checkedGrade, type Grade } from './story-look';
import { validateOverlay, type Overlay } from './creative';
import { storyStyles, type StoryStyle, type FolderMedia } from './studio';

export const maxFusionShots = 24;

export function parseFusionShots(raw: string, files: Pick<FolderMedia,'fileName'|'duration'>[]) {
  const invalid = () => { throw Error('فهرست برش‌ها را بررسی کن. هر نما باید از فایل انتخاب‌شده و در بازهٔ جدا باشد.'); };
  const lines = raw.trim().split(/\r?\n/);
  if (lines.length > maxFusionShots || raw.length > 8192) return invalid();
  const shots = lines.map(line => {
    const [name, start, length, position, text = '', ...extra] = line.split('\t');
    const source = files.findIndex(f => f.fileName === name);
    if (source < 0 || files.filter(f=>f.fileName === name).length !== 1 ||
        !start?.trim() || !length?.trim() || !position?.trim() || extra.length) return invalid();
    const shot = { source, part:'all' as const, offset:Number(start), seconds:Number(length), focus:Number(position)/100, text };
    if (shotWarning(shot, files[source].duration)) return invalid();
    return shot;
  });
  return validateStories([{title:'Amber', pace:'normal', color:'natural', motion:'push',
    fusion:true, captions:false, shots}], files.length)[0].shots;
}

export function parseStorySrt(raw: string, frames: number) {
  const invalid = () => { throw Error('زمان یا متن زیرنویس معتبر نیست. هر عبارت باید در مدت ویدیو و بدون هم‌پوشانی باشد.'); };
  if (typeof raw !== 'string' || raw.length > 65536) return invalid();
  const blocks = raw.trim().replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/);
  if (blocks.length > 240) return invalid();
  let last = 0;
  return blocks.map(block => {
    const lines = block.split('\n');
    if (/^\d+$/.test(lines[0])) lines.shift();
    const times = lines.shift()?.split(/\s+-->\s+/);
    if (times?.length !== 2) return invalid();
    const [startMs, endMs] = times.map(time => {
      const parts = /^(\d{2}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(time);
      if (!parts) return invalid();
      return (+parts[1]*3600 + +parts[2]*60 + +parts[3])*1000 + +parts[4];
    });
    const text = lines.join(' ').trim();
    if (!text || text.length > 80 || /[{}<>\\\x00-\x1f\u202a-\u202e]/.test(text) ||
        startMs < last || endMs > frames*40 || endMs-startMs < 160) return invalid();
    last = endMs;
    return {startMs, endMs, text};
  });
}

export interface Story {
  title: string;
  fusion?: boolean;
  clicks?: number[];
  chapters?: string[];
  covers?: string[];
  coverDesign?: number;
  aspect?: 'portrait' | 'landscape' | 'square';
  pace: 'quick' | 'normal' | 'slow';
  color: 'natural' | 'warm' | 'mono';
  motion: 'cut' | 'fade' | 'push';
  social?: {caption:string; hashtags:string; description:string; coverFrame:number};
  grade?: Grade;
  captionPosition?: 'top' | 'middle' | 'bottom';
  captions: boolean;
  speech?: boolean;
  speechEngine?: 'tinyasr-fa';
  style?: StoryStyle;
  smart?: boolean;
  overlay?: Overlay;
  layers?: Overlay[];
  audioSource?: number;
  shots: { source: number; part: 'all' | 'first' | 'last'; text: string; offset?: number; seconds?: number; focus?: number; avoidStart?: number }[];
}

// Metadata is advisory. The worker probes the source again before rendering.
export function shotWarning(shot: Story['shots'][number], duration?: number | null) {
  const { offset = 0, seconds } = shot;
  if (!Number.isFinite(offset) || offset < 0 || offset > 86400) return 'offset';
  if (seconds !== undefined && (!Number.isFinite(seconds) || seconds < 1.52 || seconds > 15)) return 'length';
  if (duration == null || !Number.isFinite(duration) || duration <= 0) return null;
  const frames = Math.floor(duration * 25 / (shot.part === 'all' ? 1 : 2));
  if (Math.round(offset * 25) + Math.round((seconds ?? 1.52) * 25) > frames) return 'short';
  return null;
}

// Use the worker's 25 fps limits and retain every explicit start.
export function storyDuration(story: Story, files: Pick<FolderMedia,'duration'>[]) {
  if (story.audioSource !== undefined) return;
  const caps = story.shots.map(shot => {
    const duration = files[shot.source]?.duration;
    if (!duration || !Number.isFinite(duration)) return 0;
    const frames = Math.floor(duration * 25);
    const available = shot.part === 'all' ? frames : Math.floor(frames / 2);
    const start = Math.round((shot.offset ?? 0) * 25);
    const next = story.fusion ? story.shots
      .filter(other => other !== shot && other.source === shot.source)
      .map(other => Math.round((other.offset ?? 0) * 25))
      .filter(frame => frame > start) : [];
    return Math.min(375, available - start, ...next.map(frame => frame - start));
  });
  if (!caps.length || caps.some(cap => cap < 38)) return;
  const pace = {quick:60, normal:100, slow:150}[story.pace];
  const current = story.shots.map((s,i) => s.seconds === undefined ? Math.min(pace,caps[i]) : Math.round(s.seconds*25));
  const min = 38 * caps.length;
  const max = Math.min(story.fusion ? 4500 : Infinity, caps.reduce((a,b) => a+b,0));
  const total = current.reduce((a,b) => a+b,0);
  function resize(seconds: number) {
    const frames = Math.round(seconds * 25);
    if (!Number.isFinite(frames) || frames < min || frames > max) return;
    const lengths = caps.map(() => 38);
    let remaining = frames - min;
    while (remaining > 0) {
      for (let i = 0; i < caps.length && remaining; i++) {
        if (lengths[i] < caps[i]) {
          lengths[i]++;
          remaining--;
        }
      }
    }
    return story.shots.map((s,i) => ({...s, seconds:lengths[i]/25}));
  }
  return {min:min/25, max:max/25, total:total/25, resize};
}

export function proposeStories(files: FolderMedia[], series: boolean, fa: boolean, tags: string[] = []): Story[] {
  if (files.length < (series ? 2 : 1) || files.length > 12) throw Error(fa ? (series ? 'بین ۲ تا ۱۲ ویدیو انتخاب کن.' : 'بین ۱ تا ۱۲ ویدیو انتخاب کن.') : (series ? 'Select 2–12 clips.' : 'Select 1–12 clips.'));
  const ids = files.map((_, i) => i);
  const draft = (title: string, sources: number[], part: Story['shots'][number]['part']): Story => ({
    title, aspect: 'portrait', color: 'natural', motion: 'cut', pace: 'normal', captions: false,
    shots: sources.map(source => ({ source, part, text: '' })),
  });
  if (!series) {
    const single = files.length === 1;
    const result = draft(single ? (fa ? 'تدوین ویدئو' : 'Video edit') : (fa ? 'روایت مشترک' : 'Shared story'), ids, 'all');
    // A single short clip should not silently be trimmed to the default four-second shot.
    const duration = files[0]?.duration;
    if (single) {
      const frames = duration != null && Number.isFinite(duration) ? Math.min(375, Math.floor(duration * 25)) : 0;
      if (frames >= 38) {
        result.shots[0].seconds = frames / 25;
        if (duration != null && duration <= 15) result.shots[0].offset = 0;
      }
    }
    return [result];
  }
  const [a, b] = tags;
  const has = (i: number, tag: string) => files[i].labels.some(l => l.name === tag);
  if (tags.length !== 2 || !a || !b) throw Error(fa ? 'برای سه روایت، از هر دو تگ فیلم لازم است.' : 'Select clips from both tags.');
  const first = ids.filter(i => has(i, a) && !has(i, b));
  const second = ids.filter(i => has(i, b) && !has(i, a));
  for (const i of ids.filter(i => has(i, a) && has(i, b))) (first.length <= second.length ? first : second).push(i);
  if (!first.length || !second.length || first.length + second.length !== files.length)
    throw Error(fa ? 'برای هر تگ یک منبع جدا لازم است.' : 'Each tag needs a distinct source.');
  return [draft(a, first, 'first'), draft(b, second, 'first'),
    draft(fa ? 'از انتخاب تا اجرا' : 'From choice to execution', [...first, ...second], 'last')];
}

export function validateStories(value: unknown, count: number): Story[] {
  const fail = (): never => { throw Error('طرح روایت معتبر نیست.'); };
  if (!Array.isArray(value) || ![1, 3].includes(value.length) || count < (value.length === 3 ? 2 : 1) || count > 12) return fail();
  const used = new Set<string>();
  const result = value.map((story: Story) => {
    if (!story || typeof story.title !== 'string' || !['portrait', 'landscape', 'square'].includes(story.aspect ?? 'portrait') || !story.title.trim() || story.title.length > 90 ||
        !['quick','normal','slow'].includes(story.pace) || !['natural','warm','mono'].includes(story.color)
        || !['cut','fade','push'].includes(story.motion) || typeof story.captions !== 'boolean'
        || (story.smart !== undefined && typeof story.smart !== 'boolean')
        || (story.speech !== undefined && typeof story.speech !== 'boolean') || (story.speech && story.captions)
        || (story.speechEngine !== undefined && (!story.speech || story.speechEngine !== 'tinyasr-fa'))
        || (story.style !== undefined && (!story.speech || !storyStyles.includes(story.style)))
        || !Array.isArray(story.shots) || !story.shots.length || story.shots.length > (story.fusion ? maxFusionShots : count)) return fail();
    const repeat = story.fusion === true && value.length === 1;
    const shots = story.shots.map(({ source, part, text, offset, seconds, focus, avoidStart }) => {
      const key = source + ':' + part;
      if (!Number.isInteger(source) || source < 0 || source >= count || (!repeat && used.has(key))
          || !(value.length === 1 ? part === 'all' : part === 'first' || part === 'last')
          || typeof text !== 'string' || text.length > 80) return fail();
      if ((offset !== undefined && (!Number.isFinite(offset) || offset < 0 || offset > 86400)) ||
          (seconds !== undefined && (!Number.isFinite(seconds) || seconds < 1.52 || seconds > 15))) return fail();
      used.add(key);
      if (focus !== undefined && (!Number.isFinite(focus) || focus < 0 || focus > 1)) return fail();
      if (avoidStart !== undefined && (!story.smart || part !== 'all' || offset !== undefined || seconds === undefined ||
          !Number.isFinite(avoidStart) || avoidStart < 0 || avoidStart > 86400)) return fail();
      return { source, part, text, offset, seconds, focus, avoidStart };
    });
    if (repeat) {
      if (shots.reduce((sum, shot) => sum + Math.round((shot.seconds ?? 6)*25), 0) > 4500) return fail();
      for (const shot of shots) {
        const siblings = shots.filter(s => s.source === shot.source && s !== shot);
        if (!siblings.length) continue;
        if (shot.offset === undefined || shot.seconds === undefined) return fail();
        const start = Math.round(shot.offset * 25);
        const end = start + Math.round(shot.seconds * 25);
        for (const other of siblings) {
          const first = Math.round((other.offset ?? 0) * 25);
          if (start < first + Math.round((other.seconds ?? 0) * 25) && first < end) return fail();
        }
      }
    } else if (new Set(shots.map(s => s.source)).size !== shots.length) return fail();
    const {title, pace, color, motion, captions} = story;
    if (story.layers !== undefined && (!Array.isArray(story.layers) || story.layers.length > 3 || story.overlay !== undefined)) return fail();
    const {audioSource}=story;
    if (audioSource!==undefined && (shots.length<2 || shots.length>3 || (story.aspect??'portrait')!=='portrait' ||
        !shots.some(s=>s.source===audioSource))) return fail();
    if (story.fusion !== undefined && (typeof story.fusion !== 'boolean' ||
        (story.fusion && (value.length !== 1 || audioSource !== undefined ||
          story.layers?.length || story.overlay || motion === 'fade' || story.style === 'clean')))) return fail();
    const { clicks } = story;
    if (clicks !== undefined && (!story.fusion || !Array.isArray(clicks) || clicks.length > 64 ||
        clicks.some((frame,i)=>!Number.isInteger(frame) || frame < 0 || frame > 4495 ||
          (i > 0 && frame < clicks[i-1]+5)))) return fail();
    const {social, grade, captionPosition} = presentation(story);
    const {chapters, covers} = story;
    for (const labels of [chapters,covers]) {
      if (labels !== undefined && (!Array.isArray(labels) || labels.length !== 3 ||
          labels.some(s=>typeof s !== 'string' || !s.trim() || s.length > 40 || /[{}<>\\\x00-\x1f\u202a-\u202e]/.test(s)))) return fail();
    }
    if (story.coverDesign !== undefined && (!covers || !Number.isInteger(story.coverDesign) || story.coverDesign < 0 || story.coverDesign > 2)) return fail();
    return {title, fusion:story.fusion, clicks, chapters, covers, coverDesign:story.coverDesign, pace, color, motion, captions, social, grade, captionPosition, audioSource, layers:story.layers?.map(validateOverlay), overlay:story.overlay === undefined ? undefined : validateOverlay(story.overlay), speech:story.speech, speechEngine:story.speechEngine, style:story.style, smart:story.smart, shots, aspect:story.aspect};
  });
  if (used.size !== count * (value.length === 1 ? 1 : 2)) return fail();
  return result;
}

// Each story segment is rendered at 25 fps. Fade transitions do not overlap.
export function storyCueFrames(cuts: ReadonlyArray<{ length: number }>) {
  let next = 0;
  return cuts.map(cut => {
    const start = next;
    next += Math.round(cut.length * 25);
    return start;
  });
}

export function storyShotAt(starts: number[], seconds: number) {
  const frame = Math.floor(seconds * 25 + 1e-6);
  const next = starts.findIndex(start => start > frame);
  return Math.max(0, (next < 0 ? starts.length : next) - 1);
}

export type Presentation = Pick<Story,'grade'|'social'|'captionPosition'>;
export function presentation(story:Presentation & Pick<Story,'color'>):Presentation {
    const fail = ():never => { throw Error('تنظیمات نمایش معتبر نیست.'); };
    const {social} = story;
    if (social !== undefined && (!social || typeof social !== 'object' ||
        Object.keys(social).some(k=>!['caption','hashtags','description','coverFrame'].includes(k)) ||
        !Number.isInteger(social.coverFrame) || social.coverFrame<0 || social.coverFrame>=4500 ||
        [social.caption,social.hashtags,social.description].some(s=>typeof s!=='string' || s.length>2000 || s.includes('\0'))))
      return fail();
    const grade = checkedGrade(story.grade);
    const {captionPosition} = story;
    if ((grade && story.color !== 'natural') || (captionPosition !== undefined &&
        !['top','middle','bottom'].includes(captionPosition))) return fail();
    return {social, grade, captionPosition};
}

/** Offer a different window without changing the timeline or overlapping a second cut. */
export function proposeRecut(story: Story, files: Pick<FolderMedia,'duration'>[],
  cuts: {source:number; start:number; length:number}[], target?: number) {
  if (story.audioSource !== undefined || story.shots.length !== cuts.length) return;
  const changes: {index:number; from:number}[] = [];
  const shots = story.shots.map((shot,index)=>{
    const cut = cuts[index];
    if (cut.source !== shot.source || shot.part !== 'all') return shot;
    // Freeze untouched shots, even if the previous render picked them automatically.
    const fixed = {...shot,offset:cut.start,seconds:cut.length,avoidStart:undefined};
    if ((target !== undefined && index !== target) ||
        cuts.some((other,i)=>i!==index && other.source===cut.source)) return fixed;
    const duration = files[cut.source]?.duration;
    if (!duration || !Number.isFinite(duration)) return fixed;
    const available = Math.floor(duration*25) - Math.round(cut.length*25);
    const current = Math.round(cut.start*25);
    if (current < 0 || current > available || Math.max(current,available-current)<12) return fixed;
    changes.push({index,from:cut.start});
    return {...fixed,offset:undefined,avoidStart:cut.start};
  });
  if (!changes.length) return;
  return {story:{...story,smart:true,shots},changes};
}

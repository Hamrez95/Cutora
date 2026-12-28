import library from './creative-index.json';
import pack from '../../scripts/reel-factory/motion01.json';

import models from '../../scripts/reel-factory/motion3d.json';

export const motionItems=[...pack.assets,...models.assets];

export type Overlay = {
  // Illustrative fallback, never documentary evidence. Burned-in disclosure.
  concept?: true;
  path?: import('./referenceMotion').MotionPoint[];
  id: string; version: string; sha256: string;
  start: number; end: number; speed: number; size: number; x: number; y: number; hue: number;
};
export const ranges = {
  start:[0,180,.04], end:[0,180,.04], speed:[.5,2,.1], size:[.1,.65,.01],
  x:[0,1,.01], y:[0,1,.01], hue:[-180,180,1],
};
export function chooseAsset(id:string, previous?:Overlay): Overlay {
  const match = motionItems.find(a => a.id === id);
  if (!match) throw Error('المان پیدا نشد');
  return {...(previous ?? {start:0,end:2,speed:1,size:.32,x:.85,y:.12,hue:0}),
    id,version:match.type==="3d"?models.version:pack.version,sha256:match.sha256};
}
export function validateOverlay(op: Overlay) {
  const {id,version,sha256,start,end,speed,size,x,y,hue} = op;
  const known = chooseAsset(id);
  if (version !== known.version || sha256 !== known.sha256 || end-start < .03999 ||
      (op.concept !== undefined && op.concept !== true) ||
      Object.entries(ranges).some(([key,[lo,hi]]) => {
        const v = op[key as keyof typeof ranges];
        return !Number.isFinite(v) || v < lo || v > hi;
      })) throw Error('زمان یا مشخصات المان معتبر نیست');
  if (op.path !== undefined && (!Array.isArray(op.path) || op.path.length !== 17 ||
    Array.from(op.path).some(p => !Array.isArray(p) || p.length !== 2 ||
      ![p[0],p[1]].every(v => Number.isFinite(v) && v >= 0 && v <= 1))))
    throw Error('مسیر حرکت معتبر نیست');
  return {id,version,sha256,start,end,speed,size,x,y,hue,...(op.path ? {path:op.path} : {}),...(op.concept ? {concept:true as const} : {})};
}
export function normalizeAssetText(input:string) {
  return input.normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[\u200c\s_-]+/g,'').replace(/درود/g,'سلام').replace(/پیکان/g,'فلش');
}
export function findAssets(query:string) {
  const tokens=query.trim().split(/\s+/).map(normalizeAssetText);
  return motionItems.filter(a => tokens.every(t => normalizeAssetText(a.tags.join(' ') + a.id).includes(t)));
}

export function suggestAssets(brief:string) {
  const intent = [
    {tokens:['api','دیتابیس','پایگاه داده','database','رابط برنامه'], picks:['programmer','laptop','api','server','database','arrow','packet','point','workstation','tech']},
    {tokens:['یلدا','yalda','مزه‌دونه','mazeduneh'],picks:['gift','pistachio','studio','present']},
    {tokens:['کاشی','بازسازی','renovation'],picks:['tile','tape','presenter','present']},
  ];
  const text = normalizeAssetText(brief);
  const picks = intent.filter(row => row.tokens.some(t=>text.includes(normalizeAssetText(t)))).flatMap(row=>row.picks);
  return library.map(row=>{
    const term = normalizeAssetText(row.title+' '+row.id);
    const pos = picks.indexOf(row.id);
    return {...row,rank:term.includes(text)?100:pos>=0?60-pos:0};
  }).filter(row=>row.rank).sort((a,b)=>b.rank-a.rank);
}

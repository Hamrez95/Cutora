import pack from '../../scripts/reel-factory/motion01.json';

export type Overlay = {
  id: string; version: string; sha256: string;
  start: number; end: number; speed: number; size: number; x: number; y: number; hue: number;
};
export const ranges = {
  start:[0,180,.04], end:[0,180,.04], speed:[.5,2,.1], size:[.1,.65,.01],
  x:[0,1,.01], y:[0,1,.01], hue:[-180,180,1],
};
export function chooseAsset(id:string, previous?:Overlay): Overlay {
  const match = pack.assets.find(a => a.id === id);
  if (!match) throw Error('المان پیدا نشد');
  return {...(previous ?? {start:0,end:2,speed:1,size:.32,x:.85,y:.12,hue:0}),
    id,version:pack.version,sha256:match.sha256};
}
export function validateOverlay(op: Overlay) {
  const {id,version,sha256,start,end,speed,size,x,y,hue} = op;
  const known = chooseAsset(id);
  if (version !== known.version || sha256 !== known.sha256 || end-start < .03999 ||
      Object.entries(ranges).some(([key,[lo,hi]]) => {
        const v = op[key as keyof typeof ranges];
        return !Number.isFinite(v) || v < lo || v > hi;
      })) throw Error('زمان یا مشخصات المان معتبر نیست');
  return {id,version,sha256,start,end,speed,size,x,y,hue};
}
export function normalizeAssetText(input:string) {
  return input.normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[\u200c\s_-]+/g,'').replace(/درود/g,'سلام').replace(/پیکان/g,'فلش');
}
export function findAssets(query:string) {
  const tokens=query.trim().split(/\s+/).map(normalizeAssetText);
  return pack.assets.filter(a => tokens.every(t => normalizeAssetText(a.tags.join(' ') + a.id).includes(t)));
}

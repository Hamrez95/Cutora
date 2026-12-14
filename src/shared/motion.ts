export const motionPresets=['calm','keyword','pop'] as const;
export type MotionPreset=typeof motionPresets[number];
export interface MotionTitle {title:string;preset:MotionPreset;ratio:'9:16'|'4:5'|'16:9';seconds:number}
export function validateMotionTitle(v:MotionTitle):MotionTitle{
  if(!v||typeof v.title!=='string'||!v.title.trim()||v.title.length>100||/[\u0000-\u001f\u007f]/.test(v.title)||!motionPresets.includes(v.preset)||!['9:16','4:5','16:9'].includes(v.ratio)||!Number.isFinite(v.seconds)||v.seconds<1||v.seconds>30)throw new Error('عنوان یا تنظیم موشن معتبر نیست.');
  return{...v,title:v.title.trim()};
}
function lua(v:string){return '"'+v.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';}
function html(v:string){return v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));}
export function motionDimensions(ratio:MotionTitle['ratio']){return ratio==='9:16'?[1080,1920]:ratio==='4:5'?[1080,1350]:[1920,1080];}
/** Native Fusion nodes on a transparent canvas; contains no footage or third-party assets. */
export function fusionTitle(value:MotionTitle):string{
  const v=validateMotionTitle(value);const[w,h]=motionDimensions(v.ratio);const end=Math.round(v.seconds*30)-1;
  const size=v.preset==='pop'?.07:.055;const initial=v.preset==='pop'?size*.82:size;
  return `{
 Tools = ordered() {
  CutoraTitle = TextPlus {
   Inputs = { UseFrameFormatSettings=Input{Value=0}, Width=Input{Value=${w}}, Height=Input{Value=${h}}, StyledText=Input{Value=${lua(v.title)}}, Font=Input{Value="Tahoma"}, Style=Input{Value="Bold"}, Size=Input{SourceOp="CutoraSize",Source="Value"}, Center=Input{Value={0.5,0.23}}, Red1=Input{Value=${v.preset==='keyword'?'0.83':'1'}}, Green1=Input{Value=${v.preset==='keyword'?'0.76':'1'}}, Blue1=Input{Value=1} },
  },
  CutoraSize=BezierSpline { KeyFrames={ [0]={${initial},Flags={Linear=true}}, [8]={${size},Flags={Linear=true}}, [${end}]={${size},Flags={Linear=true}} } },
  CutoraPlateMask=RectangleMask {Inputs={UseFrameFormatSettings=Input{Value=0},MaskWidth=Input{Value=${w}},MaskHeight=Input{Value=${h}},Center=Input{Value={0.5,0.23}},Width=Input{Value=0.84},Height=Input{Value=0.12},CornerRadius=Input{Value=0.1}}},
  CutoraPlate=Background {Inputs={UseFrameFormatSettings=Input{Value=0},Width=Input{Value=${w}},Height=Input{Value=${h}},TopLeftRed=Input{Value=0.06},TopLeftGreen=Input{Value=0.05},TopLeftBlue=Input{Value=0.09},TopLeftAlpha=Input{Value=0.84},EffectMask=Input{SourceOp="CutoraPlateMask",Source="Mask"}}},
  CutoraGraphic=Merge {Inputs={Background=Input{SourceOp="CutoraPlate",Source="Output"},Foreground=Input{SourceOp="CutoraTitle",Source="Output"},Blend=Input{SourceOp="CutoraFade",Source="Value"}}},
  CutoraFade=BezierSpline {KeyFrames={ [0]={0,Flags={Linear=true}},[8]={1,Flags={Linear=true}},[${end-8}]={1,Flags={Linear=true}},[${end}]={0,Flags={Linear=true}}}}
 },
 ActiveTool="CutoraGraphic"
}
`;
}
export function motionPreview(value:MotionTitle):string{
  const v=validateMotionTitle(value);const[w,h]=motionDimensions(v.ratio);
  return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src 'none'; img-src 'none'"><title>Cutora — عنوان متحرک</title><style>body{margin:0;background:#17171b;color:#fff;font-family:Tahoma,sans-serif;display:grid;place-items:center;min-height:100vh}.stage{position:relative;width:min(80vw,480px);aspect-ratio:${w}/${h};background:linear-gradient(135deg,#262330,#383341);border:1px solid #736d84;border-radius:20px;overflow:hidden}.title{position:absolute;bottom:17%;left:8%;right:8%;padding:18px 10px;text-align:center;border-radius:14px;background:#14111de0;color:${v.preset==='keyword'?'#d4c2ff':'#fff'};font-size:clamp(20px,4vw,34px);font-weight:bold;animation:enter .45s ease-out both,leave .3s ${v.seconds-.3}s ease-in forwards}.note{max-width:420px;text-align:center;font-size:13px;color:#c5bfd2;padding:16px}@keyframes enter{from{opacity:0;transform:${v.preset==='pop'?'scale(.82)':'translateY(12px)'}}to{opacity:1;transform:none}}@keyframes leave{to{opacity:0}}@media(prefers-reduced-motion:reduce){.title{animation:none}}</style><div><div class="stage"><div class="title" dir="auto">${html(v.title)}</div></div><p class="note">پیش‌نمایش طراحی · خروجی Fusion باید در داوینچی وارد و رندر شود. این صفحه ویدئوی نهایی نیست.</p></div></html>`;
}

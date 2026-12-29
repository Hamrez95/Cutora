import {chooseAsset} from './creative';

export type Rect = {x:number;y:number;width:number;height:number};
type Aspect = 'portrait'|'landscape'|'square';
type Layout = {id:string;role:'main'|'cutaway'|'split';rect:Rect};
type Caption = {mode:'off'|'phrase'|'word-color'|'word-fill';rect:Rect;scale:number;color:string;accent:string};
type MotionSlot = {id:string;assetId:string;assetVersion:string;assetSha256:string;rect:Rect;start:number;end:number;speed:number};
export type DirectorStyle={
  schema:1;id:string;brandId:string;revision:number;label:string;aspect:Aspect;
  pace:'quick'|'normal'|'slow';color:'natural'|'warm'|'mono';
  layout:Layout[];caption:Caption;motions:MotionSlot[];
  reference?:{localRefId:string;observations:string;reviewed:true};
};
type Dict=Record<string,unknown>;
function object(v:unknown,keys:readonly string[]):Dict {
  if(typeof v!=='object'||v===null||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))throw Error('Invalid style fields');
  return v as Dict;
}
function id(v:unknown):string{
  if(typeof v!=='string'||!/^[-_a-zA-Z0-9]{1,80}$/.test(v))throw Error('Invalid style ID');
  return v;
}
function label(v:unknown,max:number):string{
  if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f]/u.test(v))throw Error('Invalid style text');
  return v.trim();
}
function number(v:unknown,min:number,max:number):number{
  if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Invalid style number');
  return v;
}
function oneOf<T extends string>(v:unknown,options:readonly T[]):T{
  if(!options.includes(v as T))throw Error('Invalid style choice');
  return v as T;
}
function rect(v:unknown):Rect{
  const a=object(v,['x','y','width','height']);
  const x=number(a.x,0,1),y=number(a.y,0,1),width=number(a.width,.05,1),height=number(a.height,.05,1);
  if(x+width>1+1e-8||y+height>1+1e-8)throw Error('Style region outside frame');
  return {x,y,width,height};
}
function hex(v:unknown):string{
  if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Invalid style color');
  return v.toUpperCase();
}
function distinct(items:{id:string}[]){
  if(new Set(items.map(x=>x.id)).size!==items.length)throw Error('Duplicate style slot');
}
function list(v:unknown,min:number,max:number):unknown[]{
  if(!Array.isArray(v)||v.length<min||v.length>max)throw Error('Invalid style slot count');
  return Array.from(v);
}
// Pure contract only. Actual preview/render, safe-zone collision inspection and
// persistence require later CD09/CD10 implementation; no media or model IO.
export function validateDirectorStyle(value:unknown,brandId:string):DirectorStyle{
  const v=object(value,['schema','id','brandId','revision','label','aspect','pace','color','layout','caption','motions','reference']);
  if(v.schema!==1||id(v.brandId)!==id(brandId)||!Number.isSafeInteger(v.revision)||Number(v.revision)<1)throw Error('Invalid style owner or revision');
  const layout:Layout[]=list(v.layout,1,3).map(item=>{
    const a=object(item,['id','role','rect']);
    return {id:id(a.id),role:oneOf(a.role,['main','cutaway','split'] as const),rect:rect(a.rect)};
  });
  distinct(layout);
  if(layout.filter(l=>l.role==='main').length!==1)throw Error('One main image required');
  const cap=object(v.caption,['mode','rect','scale','color','accent']);
  const caption:Caption={mode:oneOf(cap.mode,['off','phrase','word-color','word-fill'] as const),
    rect:rect(cap.rect),scale:number(cap.scale,.5,2),color:hex(cap.color),accent:hex(cap.accent)};
  const motions:MotionSlot[]=list(v.motions,0,3).map(item=>{
    const a=object(item,['id','assetId','assetVersion','assetSha256','rect','start','end','speed']);
    const assetId=id(a.assetId),start=number(a.start,0,180),end=number(a.end,0,180);
    const asset=chooseAsset(assetId);
    if(a.assetVersion!==asset.version||a.assetSha256!==asset.sha256||end-start<.03999)throw Error('Invalid motion identity or interval');
    return {id:id(a.id),assetId,assetVersion:asset.version,assetSha256:asset.sha256,rect:rect(a.rect),start,end,speed:number(a.speed,.5,2)};
  });
  distinct(motions);
  let reference:DirectorStyle['reference'];
  if(v.reference!==undefined){
    const r=object(v.reference,['localRefId','observations','reviewed']);
    if(r.reviewed!==true)throw Error('Reference style not reviewed');
    reference={localRefId:id(r.localRefId),observations:label(r.observations,800),reviewed:true};
  }
  return {schema:1,id:id(v.id),brandId,revision:Number(v.revision),label:label(v.label,80),
    aspect:oneOf(v.aspect,['portrait','landscape','square'] as const),pace:oneOf(v.pace,['quick','normal','slow'] as const),
    color:oneOf(v.color,['natural','warm','mono'] as const),layout,caption,motions,...(reference?{reference}:{})};
}

export function reviseDirectorStyle(previous:DirectorStyle,patch:unknown,brandId:string,expectedRevision:number):DirectorStyle{
  const baseline=validateDirectorStyle(previous,brandId);
  if(baseline.revision!==expectedRevision || baseline.revision===Number.MAX_SAFE_INTEGER)throw Error('Stale style revision');
  const delta=object(patch,['label','aspect','pace','color','layout','caption','motions','reference']);
  if(!Object.keys(delta).length)throw Error('Empty style revision');
  // Replace only the explicitly selected top-level settings. Do not mutate
  // previous approved style or any unrelated brand/source/timeline fields.
  return validateDirectorStyle({...baseline,...delta,revision:baseline.revision+1},brandId);
}

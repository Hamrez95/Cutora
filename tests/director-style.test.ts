import {expect,it} from 'vitest';
import {validateDirectorStyle,reviseDirectorStyle,type DirectorStyle} from '../src/shared/director-style';
import {chooseAsset} from '../src/shared/creative';
const selected=chooseAsset('robot-rig-wave');
const preset:DirectorStyle={
  schema:1,id:'renovation-1',brandId:'home',revision:1,label:'بازسازی',aspect:'portrait',pace:'quick',color:'natural',
  layout:[{id:'main',role:'main',rect:{x:0,y:0,width:1,height:1}}],
  caption:{mode:'word-color',rect:{x:.08,y:.65,width:.84,height:.12},scale:1,color:'#FFFFFF',accent:'#FFE44D'},
  motions:[{id:'motion1',assetId:selected.id,assetVersion:selected.version,assetSha256:selected.sha256,rect:{x:.7,y:.2,width:.25,height:.25},start:0,end:2,speed:1}],
  reference:{localRefId:'reference-1',observations:'برش سریع، کلمهٔ مهم زرد، گرافیک کنار تصویر',reviewed:true},
};
it('validates reference observations, caption, image and animation placement independently',()=>{
  expect(validateDirectorStyle(preset,'home')).toEqual(preset);
  const old=JSON.stringify(preset);
  const revised=reviseDirectorStyle(preset,{caption:{...preset.caption,rect:{x:.1,y:.3,width:.8,height:.1}}},'home',1);
  expect(revised.revision).toBe(2);
  expect(revised.caption.rect.y).toBe(.3);
  expect(revised.layout).toEqual(preset.layout);
  expect(revised.motions).toEqual(preset.motions);
  expect(revised.reference).toEqual(preset.reference);
  expect(JSON.stringify(preset)).toBe(old);
});
it('rejects cross-brand, stale versions, unknown executable fields, unreviewed sources and invalid regions',()=>{
  expect(()=>validateDirectorStyle(preset,'another-brand')).toThrow();
  expect(()=>reviseDirectorStyle(preset,{pace:'slow'},'home',2)).toThrow();
  expect(()=>reviseDirectorStyle(preset,{brandId:'other'},'home',1)).toThrow();
  expect(()=>validateDirectorStyle({...preset,command:'arbitrary'},'home')).toThrow();
  expect(()=>validateDirectorStyle({...preset,reference:{...preset.reference,reviewed:false}},'home')).toThrow();
  expect(()=>validateDirectorStyle({...preset,caption:{...preset.caption,rect:{x:.9,y:.8,width:.5,height:.1}}},'home')).toThrow();
  expect(()=>validateDirectorStyle({...preset,motions:[{...preset.motions[0],assetId:'../raw'}]},'home')).toThrow();
  expect(()=>validateDirectorStyle({...preset,motions:[{...preset.motions[0],end:0}]},'home')).toThrow();
  expect(()=>validateDirectorStyle({...preset,motions:[{...preset.motions[0],assetSha256:'spoofed'}]},'home')).toThrow();
  expect(()=>validateDirectorStyle({...preset,layout:[...preset.layout,...preset.layout]},'home')).toThrow();
});

import {expect, it} from 'vitest';
import {chooseAsset, findAssets, validateOverlay} from '../src/shared/creative';

it('finds local motions in Persian and English and guards the approved identity',()=>{
  expect(findAssets('ميسو درود').map(a=>a.id)).toEqual(['Miso-wave']);
  expect(findAssets('پیکان').length).toBe(2);
  const op=chooseAsset('Miso-wave');
  expect(validateOverlay(op)).toEqual(op);
  expect(()=>validateOverlay({...op,sha256:'bad'})).toThrow();
  expect(()=>validateOverlay({...op,x:NaN})).toThrow();
  expect(()=>validateOverlay({...op,start:op.end})).toThrow();
  expect(()=>chooseAsset('../clip')).toThrow();
});

import {suggestAssets} from '../src/shared/creative';
import {resolveCreative} from '../src/main/creative';

it('ranks the brief in both scripts and keeps the full pack local',()=>{
  const results=suggestAssets('برنامه‌نويس از طریق API به دیتابیس وصل می‌شود').map(a=>a.id);
  for(const id of ['programmer','laptop','server','database','arrow','packet','api'])expect(results).toContain(id);
  expect(suggestAssets('يلدا').map(a=>a.id)).toContain('gift');
  expect(suggestAssets('')).toHaveLength(38);
});

it('rejects unknown asset paths before reading files',async()=>{
  await expect(resolveCreative('missing',{id:'../file',reveal:false})).rejects.toThrow('Invalid asset');
});

it.skipIf(!process.env.CAL_TEST_DIR)('checks every installed preview and GLB before returning it',async()=>{
  for(const {id} of suggestAssets('')){
    for(const reveal of [false,true]){
      const asset=await resolveCreative(process.env.CAL_TEST_DIR!,{id,reveal});
      expect(asset.bytes.length).toBeGreaterThan(100);
      if(reveal)expect(asset.bytes.toString('ascii',0,4)).toBe('glTF');
    }
  }
});
import {motionItems} from '../src/shared/creative';
import {motionThumbnail} from '../src/main/creative';
import {validateStories} from '../src/shared/reel-story';

it('accepts three ordered layers, rejects spoofed assets and ambiguous older plans',()=>{
  const layers=['robot-talk','programmer-point','presenter-wave'].map(id=>chooseAsset(id));
  const spec={title:'Demo',color:'natural',pace:'normal',captions:false,motion:'cut',layers,
    shots:[0,1].map(source=>({source,text:'',part:'all'}))};
  expect(validateStories([spec],2)[0].layers).toEqual(layers);
  expect(()=>validateStories([{...spec,layers:[...layers,layers[0]]}],2)).toThrow();
  expect(()=>validateStories([{...spec,overlay:layers[0]}],2)).toThrow();
  expect(()=>validateStories([{...spec,layers:[{...layers[1],sha256:layers[0].sha256}]}],2)).toThrow();
});

it.skipIf(!process.env.CAL_MOTION_TEST)('validates animated previews for all installed motions',async()=>{
  expect(new Set(motionItems.map(m=>m.id)).size).toBe(59);
  for(const item of motionItems){
    const data=await motionThumbnail(process.env.CAL_MOTION_TEST!,item.id);
    expect(data.toString('ascii',8,12)).toBe('WEBP');
  }
  await expect(motionThumbnail(process.env.CAL_MOTION_TEST!,'../test')).rejects.toThrow();
});
it('preserves independent crop and selected audio when rows are reordered',()=>{
  const shots=[1,0,2].map(source=>({source,text:'',part:'all',focus:.7,offset:.12}));
  const draft={title:'Rows',color:'natural',pace:'normal',captions:false,motion:'cut',shots,audioSource:0};
  expect(validateStories([draft],3)[0]).toMatchObject(draft);
  for(const patch of [{audioSource:3},{aspect:'square'},{shots:[{...shots[0],focus:2},...shots.slice(1)]}])
    expect(()=>validateStories([{...draft,...patch}],3)).toThrow();
});

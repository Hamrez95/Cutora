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

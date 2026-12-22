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

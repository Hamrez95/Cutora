import {expect,it} from 'vitest';
import {referencePaths} from '../src/shared/referenceMotion';
import {chooseAsset,validateOverlay} from '../src/shared/creative';

const read=(k:unknown[], extra={})=>referencePaths(JSON.stringify({
  w:200,h:100,layers:[{nm:'test',ks:{p:{a:1,k}},...extra}],
}));
const keys=[{t:4,s:[0,20]},{t:6,s:[100,80]},{t:12,s:[200,20]}];

it('fits uneven source timing to the layer and keeps only numbers on replacement',()=>{
  const [{path}]=read(keys);
  expect(path).toHaveLength(17);
  expect(path[4]).toEqual([.5,.8]);
  expect(path[16]).toEqual([1,.2]);
  const saved=validateOverlay({...chooseAsset('Miso-wave'),path});
  expect(chooseAsset('robot-rig-wave',saved).path).toEqual(path);
  expect(()=>validateOverlay({...saved,path:path.slice(1)})).toThrow();
  expect(()=>validateOverlay({...saved,path:[[NaN,0],...path.slice(1)]})).toThrow();
});

it('samples temporal easing without evaluating expressions',()=>{
  const [{path}]=read([{t:0,s:[0,0],o:{x:[.4],y:[0]},i:{x:[.8],y:[.3]}},{t:20,s:[200,100]}]);
  expect(path[8][0]).toBeLessThan(.4);
  expect(read(keys,{parent:1})).toEqual([]);
  expect(read([{...keys[0],to:[2,0]},keys[1]])).toEqual([]);
  expect(read([keys[0],keys[0]])).toEqual([]);
  expect(read([{...keys[0],h:1},keys[1]])).toEqual([]);
  expect(read([keys[0],{t:6,s:['1',40]}])).toEqual([]);
  expect(()=>referencePaths(' '.repeat(2_000_001))).toThrow();
});

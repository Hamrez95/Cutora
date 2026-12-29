import {it,expect} from 'vitest';
import {writeFileSync} from 'node:fs';
import {composeConcept,withConcept} from '../src/shared/motion-recipe';
import {chooseAsset} from '../src/shared/creative';
import type {Story} from '../src/shared/reel-story';

it('keeps edits local and rejects partial compositions',()=>{
  const draft:Story={shots:[],title:'x',pace:'normal',captions:false,color:'natural',motion:'cut',
    overlay:chooseAsset('Miso-wave')};
  expect(()=>withConcept(draft,'data')).toThrow();
  const next=withConcept(draft,'guide');
  expect(next.layers?.[0]).toBe(draft.overlay);
  expect(next.layers?.length).toBe(3);
  expect(next.shots).toBe(draft.shots);
  expect(draft.layers).toBeUndefined();
});

it('validates every staged motion including the disclosure flag',()=>{
  const scenes=(['guide','data','product'] as const).map(composeConcept);
  expect(scenes.map(s=>s.length)).toEqual([2,3,2]);
  for(const layer of scenes.flat()){
    expect(layer.concept).toBe(true);
    expect(layer.end).toBe(1.52);
  }
  if(process.env.CUTORA_RECIPE_FIXTURE)
    writeFileSync(process.env.CUTORA_RECIPE_FIXTURE,JSON.stringify(scenes),{flag:'wx'});
});

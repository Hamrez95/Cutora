import { expect, it } from 'vitest';
import { editStyles, matchingStyle, stylePatch, type EditStyle } from '../src/shared/edit-style';
import type { Story } from '../src/shared/reel-story';

const original:Story={title:'Clip',pace:'normal',motion:'cut',color:'natural',captions:false,
  shots:[{source:0,part:'all',text:'',offset:1,seconds:4}],audioSource:undefined};
it('applies each style without changing source ranges, captions or layers',()=>{
  for(const id of Object.keys(editStyles) as EditStyle[]){
    const next={...original,...stylePatch(id)};
    expect(matchingStyle(next)).toBe(id);
    expect(next.shots).toEqual(original.shots);
    expect(next.captions).toBe(false);
  }
  expect(stylePatch('cinematic')).toMatchObject({pace:'slow',motion:'fade',grade:{look:'cool-cinematic',assumeSDR:false}});
  expect(matchingStyle({...original,pace:'quick',motion:'fade'})).toBeUndefined();
});

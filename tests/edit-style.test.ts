import { expect, it } from 'vitest';
import { editStyles, matchingStyle, stylePatch, stylePresentation, suggestedLook, suggestedRhythm, type EditStyle } from '../src/shared/edit-style';
import { preset } from '../src/shared/story-look';
import type { Story } from '../src/shared/reel-story';

const original:Story={title:'Clip',pace:'normal',motion:'cut',color:'mono',grade:preset('warm-home'),captions:false,
  shots:[{source:0,part:'all',text:'',offset:1,seconds:8}],audioSource:undefined};
it('selects styles without overwriting manual ranges or independent color settings',()=>{
  for(const id of Object.keys(editStyles) as EditStyle[]){
    const next={...original,...stylePatch(id)};
    expect(matchingStyle(next)).toBe(id);
    expect(next.shots).toEqual(original.shots);
    expect(next.color).toBe('mono');
    expect(next.grade).toEqual(original.grade);
    expect(next.captions).toBe(false);
  }
  expect(suggestedLook('cinematic')).toMatchObject({look:'cool-cinematic',assumeSDR:false});
  expect(suggestedLook('dynamic')).toBeUndefined();
  expect(matchingStyle({...original,pace:'quick',motion:'fade'})).toBeUndefined();
});
it('shortens only on explicit application, preserving offsets and shorter cuts',()=>{
  const draft:Story={...original,pace:'quick',shots:[...original.shots,{source:1,part:'all',text:'',seconds:2}]};
  const patch=suggestedRhythm(draft)!;
  expect(patch.shots).toEqual([{...draft.shots[0],seconds:2.4},draft.shots[1]]);
  expect(draft.shots[0].seconds).toBe(8);
  expect(suggestedRhythm({...draft,...patch})).toBeUndefined();
  expect(suggestedRhythm({...draft,shots:[{source:0,part:'all',text:''}]})).toBeUndefined();
});

it('applies a caption look without changing existing grades, audio or manual trims',()=>{
  const story: Story = {...original, color:'natural', speech:true, speechEngine:'tinyasr-fa'};
  const patch = stylePresentation('cinematic',story);
  expect(patch).toEqual({style:'cinema'});
  expect({...story,...patch}).toMatchObject({grade:story.grade,shots:story.shots,speechEngine:'tinyasr-fa'});
  expect(stylePresentation('warm',{...story,grade:undefined})).toMatchObject({style:'box',grade:{look:'warm-home'}});
});

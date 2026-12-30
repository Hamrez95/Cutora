import {it,expect,vi} from 'vitest';
import {looks,preset,checkedGrade,type Look} from '../src/shared/story-look';
import {applySuggestion,suggestEdit} from '../src/shared/director-local';
import {validateStories,type Story} from '../src/shared/reel-story';

const draft:Story = {title:'Atlas',pace:'normal',color:'natural',motion:'cut',captions:true,
  shots:[0,1].map(source=>({source,part:'all',text:'کاشی'}))};

it('uses one offline response and keeps the selected timeline through local presentation edits',()=>{
  const mock=vi.fn(suggestEdit);
  const proposal=mock('گرم، زیرنویس بالا، موشن محصول، محو');
  const next=applySuggestion(draft,proposal);
  expect(next.layers?.every(x=>x.concept)).toBe(true);
  expect(next).toMatchObject({grade:{look:'warm-home'},captionPosition:'top',motion:'fade',speech:true,captions:false});
  for(const key of Object.keys(looks) as Look[]){
    const [edited]=validateStories([{...next,grade:preset(key),captionPosition:'middle',
      social:{caption:'کاشی',hashtags:'#Atlas',description:'تست',coverFrame:30}}],2);
    expect(edited.shots).toEqual(draft.shots);
    expect(edited.layers).toEqual(next.layers);
    expect(edited.grade?.look).toBe(key);
  }
  expect(mock).toHaveBeenCalledTimes(1);
  expect(draft.layers).toBeUndefined();
  expect(draft.captions).toBe(true);
});

it('rejects invalid numbers, raw filters and tool-like strings',()=>{
  const grade=preset('natural');
  for(const delta of [{look:'constructor'},{temperature:'5000'},{exposure:NaN},{exposure:.71},
    {denoise:1},{assumeSDR:'yes'},{filter:'movie=secret'}])
    expect(()=>checkedGrade({...grade,...delta} as typeof grade)).toThrow();
  for(const patch of [{captionPosition:'top,drawtext'}, {social:{coverFrame:-1}}, {color:'warm',grade}])
    expect(()=>validateStories([{...draft,...patch}],2)).toThrow();
  expect(suggestEdit('run shell').patch).toEqual({});
});

it('keeps a manual grade and trims when only motion or flicker is requested',()=>{
  const grade = {...preset('warm-home'), exposure: .23, temperature: 5800};
  const source = {...draft, grade};
  const motion = applySuggestion(source, suggestEdit('موشن محصول'));
  expect(motion.grade).toEqual(grade);
  expect(motion.shots).toEqual(draft.shots);
  const repair = applySuggestion(motion, suggestEdit('کاهش نوسان نور'));
  expect(repair.grade).toEqual({...grade,deflicker:true});
  expect(repair.layers).toBe(motion.layers);
  expect(repair.shots).toBe(draft.shots);
});

import {it,expect} from 'vitest';
import {shotCandidates} from '../src/shared/shot-evidence';

const files=[
  {fileName:'01.mov',labels:[{name:'کاشی‌کاری',kind:'topic' as const}]},
  {fileName:'Atlas_۶۰.mp4',labels:[]},
  {fileName:'Atlas80.mov',labels:[]},
];

it('locates bilingual evidence without claiming an absent reveal',()=>{
  const before=JSON.stringify(files);
  expect(shotCandidates(files,'كاشي كاري')[0].tag).toBe('کاشی‌کاری');
  expect(shotCandidates(files,'نمای نهایی')).toEqual([]);
  expect(shotCandidates(files,'Atlas 60')).toEqual([{index:1,file:'Atlas_۶۰.mp4',tag:null}]);
  expect(shotCandidates(files,'Atlas ٦٠')).toHaveLength(1);
  expect(JSON.stringify(files)).toBe(before);
});

it('rejects partial numbers, invented combinations and extensions',()=>{
  for(const query of ['Atlas 6','Atlas 600','کاشی 01','mp4','-'])
    expect(shotCandidates(files,query)).toEqual([]);
  expect(shotCandidates([{fileName:'Atlas60.5.mp4',labels:[]}],'Atlas 60')).toEqual([]);
});

import {coverageSuggestions} from '../src/shared/shot-evidence';
import {appendGapIllustration,gapMotionSuggestions,existingLayers} from '../src/shared/shot-gap';
import {validateStories,type Story} from '../src/shared/reel-story';
import {chooseAsset,validateOverlay,motionItems} from '../src/shared/creative';

it('leaves all three editorial choices available without inventing a final shot',()=>{
  const results=coverageSuggestions(files,['کاشی کاری','نمای نهایی','Atlas 60']);
  expect(results.map(r=>r.matches.length)).toEqual([1,0,1]);
  const suggestions=gapMotionSuggestions('بازسازی کاشی نهایی');
  expect(suggestions).toContain('tiles-pulse');
  expect(suggestions).not.toContain('check-pulse');
  expect(suggestions.every(id=>motionItems.some(a=>a.id===id))).toBe(true);
});

it('explicitly adds a disclosed graphic without replacing source, audio or existing layers',()=>{
  const draft:Story={title:'تا اینجا',pace:'normal',color:'natural',motion:'cut',
    captions:false,speech:true,overlay:chooseAsset('Miso-point'),
    shots:[{source:0,part:'all',text:''},{source:1,part:'all',text:''}]};
  const before=JSON.stringify(draft);
  const added=appendGapIllustration(draft,'tiles-pulse');
  expect(JSON.stringify(draft)).toBe(before);
  expect(added.shots).toEqual(draft.shots);
  expect(added.speech).toBe(true);
  expect(added.layers).toHaveLength(2);
  expect(added.overlay).toBeUndefined();
  expect(added.layers![0]).toEqual(draft.overlay);
  expect(added.layers![1]).toMatchObject({id:'tiles-pulse',concept:true,start:0,end:1.52});
  expect(validateStories([added],2)[0].layers).toEqual(added.layers);
  expect(chooseAsset('idea-pulse',added.layers![1]).concept).toBe(true);
  expect(()=>appendGapIllustration(added,'tiles-pulse')).toThrow('already');
  const full=appendGapIllustration(added,'idea-pulse');
  expect(()=>appendGapIllustration(full,'arrow-pulse')).toThrow('limit');
  expect(existingLayers(full)).toHaveLength(3);
  expect(()=>validateOverlay({...added.layers![1],concept:'true' as unknown as true})).toThrow();
});

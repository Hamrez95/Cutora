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

import { it, expect } from 'vitest';
import { checkedProposal } from '../src/shared/story-proposal';
import type { FolderMedia } from '../src/shared/studio';
import { proposeRecut, parseStorySrt, parseFusionShots, proposeStories, storyDuration, shotWarning, storyCueFrames, storyShotAt, validateStories } from '../src/shared/reel-story';

const tags = ['خرید کاشی','کاشی‌کاری'];
const files = [0,0,1,1].map(i => ({ labels:[{name:tags[i],kind:'topic'}] } as FolderMedia));

it('partitions two tags into distinct source ranges for three proposals', () => {
  const stories = validateStories(proposeStories(files,true,true,tags),4);
  expect(stories.map(s => s.shots.map(c => c.source))).toEqual([[0,1],[2,3],[0,1,2,3]]);
  expect(stories.flatMap(s=>s.shots.map(c=>c.part))).toEqual([...Array(4).fill('first'), ...Array(4).fill('last')]);
  expect(() => proposeStories(files.slice(0,2),true,true,tags)).toThrow();
  stories[2].shots[0].part = 'first';
  expect(() => validateStories(stories,4)).toThrow();
});

it('preserves shot order but rejects malformed or duplicate selections', () => {
  const drafts = proposeStories(files,false,true);
  drafts[0].shots.reverse();
  expect(validateStories(drafts,4)[0].shots[0].source).toBe(3);
  expect(() => validateStories([{...drafts[0],motion:'unexpected'}],4)).toThrow();
  drafts[0].shots[1].source = 3;
  expect(() => validateStories(drafts,4)).toThrow();
});

it('accepts explicit frame and range, rejects non-finite offsets and unbounded durations', () => {
  const d = proposeStories(files,false,true);
  d[0].aspect='landscape';
  Object.assign(d[0].shots[0],{offset:1.04,seconds:2.4});
  expect(validateStories(d,4)[0]).toMatchObject({aspect:'landscape'});
  d[0].shots[0].seconds=19;
  expect(()=>validateStories(d,4)).toThrow();
  d[0].shots[0].seconds=2;
  d[0].shots[0].offset=NaN;
  expect(()=>validateStories(d,4)).toThrow();
});

it('keeps visual selection optional and warns only for known short sections', () => {
  const draft = proposeStories(files, false, true)[0];
  expect(validateStories([draft], 4)[0].smart).toBeUndefined();
  expect(validateStories([{ ...draft, smart: true }], 4)[0].smart).toBe(true);
  expect(() => validateStories([{ ...draft, smart: 'yes' }], 4)).toThrow();
  const shot = { ...draft.shots[0], part: 'last' as const, seconds: 2, offset: 1 };
  expect(shotWarning(shot, 6)).toBeNull();
  expect(shotWarning(shot, 5)).toBe('short');
  expect(shotWarning(shot, null)).toBeNull();
  expect(shotWarning({ ...shot, offset: -1 })).toBe('offset');
  expect(shotWarning({ ...shot, seconds: 16 })).toBe('length');
});

it('seeks by accumulated cut frames, independent of source time and shot order', () => {
  const starts = storyCueFrames([{length: 1.52}, {length: 2.04}, {length: 12}]);
  expect(starts).toEqual([0, 38, 89]);
  expect([0, 1.519, 1.52, 3.55, 3.56, 15.56].map(s => storyShotAt(starts, s))).toEqual([0, 0, 1, 1, 2, 2]);
});

it('takes a single video directly into a local editable preview without a model', () => {
  const one = [{...files[0], duration: 7.24}];
  const drafts = proposeStories(one, false, true);
  expect(validateStories(drafts, 1)[0].shots).toEqual([{source:0, part:'all', text:'', offset:0, seconds:7.24, focus:undefined}]);
  expect(proposeStories([{...one[0], duration:35}], false, true)[0].shots[0]).toMatchObject({seconds:15,source:0});
  expect(proposeStories([{...one[0], duration:null}], false, true)[0].shots[0].seconds).toBeUndefined();
  expect(() => proposeStories(one, true, true, tags)).toThrow();
  expect(() => validateStories([drafts[0],drafts[0],drafts[0]], 1)).toThrow();
  expect(() => validateStories(drafts, 0)).toThrow();
  expect(shotWarning({...drafts[0].shots[0], seconds:8}, 7.24)).toBe('short');
});

it('accepts only the local TinyASR speech engine on a captioned story',()=>{
  const story = {...proposeStories(files,false,true)[0],speech:true,speechEngine:'tinyasr-fa',style:'box'};
  expect(validateStories([story],4)[0]).toMatchObject({speechEngine:'tinyasr-fa',style:'box'});
  for (const patch of [{speech:false},{speechEngine:'https://invalid'},{style:'arbitrary'}])
    expect(()=>validateStories([{...story,...patch}],4)).toThrow();
});

it('distributes the exact requested duration within each available cut', () => {
  const clips = files.map((file, i) => ({...file, duration: i ? 22 : 4}));
  const story = proposeStories(clips,false,true)[0];
  story.shots[0].offset = 1;
  const duration = storyDuration(story, clips)!;
  const shots = duration.resize(40)!;
  expect(shots[0]).toMatchObject({offset:1, seconds:3});
  expect(shots.reduce((n,s) => n + Math.round(s.seconds! * 25),0)).toBe(1000);
  expect(duration.resize(49)).toBeUndefined();
  expect(validateStories([{...story,shots,motion:'push',speech:true,style:'pulse'}],4)[0].style).toBe('pulse');
});

it('accepts only a full shot permutation and three safe cover designs', () => {
  const proposal = {title:'خرید',order:[2,0,1],chapters:['مسیر','انتخاب','خانه'],covers:['طرح اول','طرح دوم','طرح سوم']};
  expect(checkedProposal(proposal,3)).toEqual(proposal);
  expect(()=>checkedProposal({...proposal,order:[2,2,1]},3)).toThrow();
  expect(()=>checkedProposal({...proposal,covers:['طرح اول','طرح دوم','{\\pos(2,3)}']},3)).toThrow();
  expect(()=>checkedProposal({...proposal,order:[0,1,3]},3)).toThrow();
  const story = proposeStories(files,false,true)[0];
  expect(validateStories([{...story,chapters:proposal.chapters,covers:proposal.covers,coverDesign:2}],4)[0].coverDesign).toEqual(2);
  expect(()=>validateStories([{...story,covers:proposal.covers,coverDesign:3}],4)).toThrow();
});

it('supports Amber aspects while preserving explicit starts and grades', () => {
  const draft = proposeStories(files, false, true)[0];
  const story = {...draft, fusion:true, motion:'push' as const,
    shots:draft.shots.map(s=>({...s,offset:1})), color:'warm' as const};
  const shots = storyDuration(story, files.map(()=>({duration:20})))!.resize(60)!;
  expect(validateStories([{...story,shots}],4)[0]).toMatchObject({fusion:true,color:'warm',shots});
  expect(shots.map(s=>s.seconds)).toEqual([15,15,15,15]);
  for (const aspect of ['portrait','landscape','square'] as const)
    expect(validateStories([{...story,shots,aspect}],4)[0].aspect).toBe(aspect);
  for (const invalid of [{fusion:1},{aspect:'invalid'},{audioSource:0},{motion:'fade'}])
    expect(()=>validateStories([{...story,...invalid}],4)).toThrow();
});

it('accepts separated Amber cuts with horizontal crop and refuses overlap or unselected sources', () => {
  const files = [{fileName:'clip.mp4',duration:10}];
  const rows = 'clip.mp4\t5\t2\t20\tپایان\nclip.mp4\t0\t5\t80';
  const shots = parseFusionShots(rows,files);
  expect(shots.map(s=>[s.source,s.offset,s.seconds,s.focus])).toEqual([[0,5,2,.2],[0,0,5,.8]]);
  const story = {...proposeStories([{...files[0],labels:[]} as unknown as FolderMedia],false,true)[0],fusion:true,shots};
  const duration = storyDuration(story,files)!;
  expect(duration.max).toBe(10);
  expect(duration.resize(10)?.map(s=>s.seconds)).toEqual([5,5]);
  expect(()=>parseFusionShots(rows.replace('\t0\t5','\t0\t5.04'),files)).toThrow();
  expect(()=>parseFusionShots(rows.replace('clip.mp4','../clip.mp4'),files)).toThrow();
  expect(()=>parseFusionShots(rows.replace('\t20','\t101'),files)).toThrow();
});

it('validates pasted Persian SRT times and rejects overlapping and unsafe captions',()=>{
  const raw = '1\r\n00:00:00,320 --> 00:00:01,120\r\nما می‌خوایم\r\n\r\n2\r\n00:00:01,120 --> 00:00:02,000\r\nخرید کنیم';
  expect(parseStorySrt(raw,50)[0]).toEqual({startMs:320,endMs:1120,text:'ما می‌خوایم'});
  expect(()=>parseStorySrt(raw,49)).toThrow();
  expect(()=>parseStorySrt(raw.replace('01,120 -->','01,080 -->'),50)).toThrow();
  expect(()=>parseStorySrt(raw.replace('خرید','<b>'),50)).toThrow();
});

it('offers a different range only for the requested shot and retains total duration and grade',()=>{
  const story=proposeStories(files,false,true)[0];
  const cuts=files.map((_,source)=>({source,start:2,length:4}));
  const proposal=proposeRecut(story,files.map(()=>({duration:12})),cuts,2)!;
  expect(proposal.changes).toHaveLength(1);
  expect(proposal.story.shots[2]).toMatchObject({avoidStart:2,seconds:4});
  expect(proposal.story.shots[0]).toMatchObject({offset:2,seconds:4});
  expect(validateStories([proposal.story],4)[0].shots[2].avoidStart).toBe(2);
  expect(()=>validateStories([{...proposal.story,smart:false}],4)).toThrow();
  expect(story.shots[2].offset).toBeUndefined();
  expect(proposeRecut(story,files.map(()=>({duration:4})),cuts.map(c=>({...c,start:0})))).toBeUndefined();
});

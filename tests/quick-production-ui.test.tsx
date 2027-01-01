// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { StudioApp } from '../src/renderer/studio/StudioApp';
import { LanguageProvider } from '../src/renderer/i18n';
import type { FolderMedia, ReelBatch } from '../src/shared/studio';
import { emptyProductionInput, type Production } from '../src/shared/production';
import type { Story } from '../src/shared/reel-story';

// Real app entry and React events, disposable IPC fixtures. Rendering and actual
// native Windows playback are separate integration/acceptance gates.
const one = {folderId:'folder-a',folderName:'Fixture',assetId:'clip-a',fileName:'first.mp4',relativePath:'first.mp4',mediaKind:'video',availability:'online',labels:[],duration:3,captureMs:null,modifiedMs:0} as unknown as FolderMedia;
const two = {...one,assetId:'clip-b',fileName:'second.mp4',relativePath:'second.mp4'};
const ready: ReelBatch = {id:'batch',items:[{name:'Video edit',state:'preview-ready',engine:'local-story',modelRequests:0}]};
let root: ReturnType<typeof createRoot>;
let host: HTMLDivElement;
const button = (label:string, scope: ParentNode=document) => [...scope.querySelectorAll('button')].find(b => b.textContent?.trim() === label);
const wait = async (condition:()=>unknown) => {
  for(let i=0;i<80;i++) { if(condition()) return; await act(async()=>{ await new Promise(r=>setTimeout(r,20)); }); }
  throw Error('UI state not reached: '+document.body.textContent?.slice(0,1600));
};
const click = async (b: HTMLElement|undefined|null) => { expect(b).toBeTruthy(); await act(async()=>{b!.click();}); };
const send = vi.fn(async (_sources:unknown,_model:unknown,_style:unknown,_stories:Story[])=>ready);
const signIn = vi.fn(async()=>[]);
const approve = vi.fn(async()=>ready);
let snapshotChanged:()=>void = ()=>{};

beforeEach(async()=>{
  vi.clearAllMocks(); localStorage.clear(); localStorage.setItem('cutora-locale','en');
  (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  let saved:Production={id:"fixture-production",version:1,revision:1,packageVersion:1,
    createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),input:emptyProductionInput("reel"),
    storyApproved:null,outputApproved:null,packageApproved:null,outputs:[],cover:null,notes:[],schedule:null,handoff:null};
  Object.defineProperty(window,'cutora',{configurable:true,value:{
    createProduction:async()=>saved,
    saveProduction:async(_id:string,_version:number,input:Production['input'])=>(saved={...saved,version:2,input}),
    productionHistory:async()=>[], revealProduction:async()=>{},
    listFolders:async()=>[{id:'folder-a',name:'Fixture',root:'/fixture',assetCount:2,color:'mint',state:'ready'}],
    listLibraryLabels:async()=>[], listFolderMedia:async()=>({items:[one,two],total:2}),
    folderDays:async()=>[], getSnapshot:async()=>null, listStudioJobs:async()=>[], listProductions:async()=>[],
    onSnapshotChanged:(callback:()=>void)=>{snapshotChanged=callback;return ()=>{};},
    onStudioProgress:()=>()=>{}, onImportProgress:()=>()=>{}, onTransferProgress:()=>()=>{}, onBackupProgress:()=>()=>{},
    folderThumbnail:async()=>({state:'missing'}), folderPlayback:async()=>({url:'about:blank',token:'clip'}),
    releaseMediaPlayback:async()=>{}, getMediaAnalysis:async()=>null,
    tinyAsrInstalled:async()=>true,
    sendToReelFactory:send, connectChatGPT:signIn, reelFactoryStatus:async()=>ready,
    readStorySpeech:async()=>({ title:'Video edit', frames:75, cues:[], hash:'fixture' }),
    prepareReelFactoryPreview:async()=>({url:'about:blank',token:'preview'}), approveReelFactoryPreview:approve,
  }});
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
  await act(async()=>{root.render(<LanguageProvider><StudioApp/></LanguageProvider>);});
});
afterEach(async()=>{ await act(async()=>root.unmount());host.remove();localStorage.clear(); });

it('starts from the real content desk, chooses one video, previews and exports only on approval',async()=>{
  await wait(()=>button('Content desk'));
  await click(button('Content desk'));
  await wait(()=>button('Start creating content'));
  expect(document.querySelector('.p-manual-planning')).toBeNull();
  expect(document.querySelector('.s-desk')).toBeTruthy();
  expect(button('Start creating content')?.disabled).toBe(true);
  await wait(()=>document.querySelector('[aria-label="Select first.mp4"]'));
  await click(document.querySelector<HTMLInputElement>('[aria-label="Select first.mp4"]'));
  // Refreshes must not drop a valid selection (a common incidental job update).
  await act(async()=>snapshotChanged());
  await wait(()=>button('Start creating content') && !(button('Start creating content') as HTMLButtonElement).disabled);
  await click(button('Local quick preview'));
  await wait(()=>document.querySelector('dialog[open]'));
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.textContent).toContain('first.mp4');
  expect(dialog.textContent).not.toContain('second.mp4');
  expect(dialog.querySelector<HTMLDetailsElement>('.s-story-advanced')?.open).toBe(false);
  expect(dialog.querySelector('.s-story-content .s-style-cards')).toBeTruthy();
  expect(dialog.querySelector('.s-story-content .s-story-actions')).toBeNull();
  expect(dialog.querySelector('.s-story-actions .s-primary')).toBe(button('Build preview',dialog));
  expect(send).not.toHaveBeenCalled();
  await click(button('Build preview',dialog));
  await wait(()=>button('Review preview & approve'));
  expect(document.querySelector('.s-desk.s-show-results')).toBeTruthy();
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0].slice(0,3)).toEqual([[{folderId:'folder-a',assetId:'clip-a'}],undefined,'default']);
  expect(send.mock.calls[0][3][0].shots[0]).toMatchObject({source:0,offset:0,seconds:3});
  expect(signIn).not.toHaveBeenCalled();
  expect(approve).not.toHaveBeenCalled();
  await wait(()=>button('Approve and export this version'));
  await click(button('Cover, color and copy'));
  await wait(()=>document.querySelector('.cd-cover video'));
  const covers = document.querySelectorAll<HTMLVideoElement>('.cd-cover video');
  expect(covers).toHaveLength(3);
  await act(async()=>covers[1].dispatchEvent(new Event('seeked')));
  await click(covers[1].closest('button'));
  expect(document.querySelector<HTMLInputElement>('dialog input[type=number]')?.value).toBe('56');
  expect(approve).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledTimes(1);
  await act(async()=>document.querySelector('dialog')!.dispatchEvent(new Event('cancel')));
  await wait(()=>button('Approve and export this version'));
  await click(button('Approve and export this version'));
  expect(approve).toHaveBeenCalledTimes(1);
  expect(approve).toHaveBeenCalledWith('batch', 0, 'en', undefined, undefined, 'preview');
});

it('card editing uses only that clip even with another selected, and retry retains the draft',async()=>{
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Select first.mp4"]'));
  await click(document.querySelector<HTMLInputElement>('[aria-label="Select first.mp4"]'));
  await click(document.querySelector<HTMLButtonElement>('[aria-label="Edit second.mp4"]'));
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.textContent).toContain('second.mp4');
  expect(dialog.textContent).not.toContain('first.mp4');
  send.mockRejectedValueOnce(new Error('Fixture unavailable'));
  await click(button('Build preview',dialog));
  await wait(()=>dialog.textContent?.includes('Fixture unavailable'));
  expect(dialog.isConnected).toBe(true);
  await click(button('Build preview',dialog));
  await wait(()=>button('Review preview & approve'));
  expect(send.mock.calls.map(c=>c[0])).toEqual([[{folderId:'folder-a',assetId:'clip-b'}],[{folderId:'folder-a',assetId:'clip-b'}]]);
  expect(approve).not.toHaveBeenCalled();
});

it('selects two clips explicitly and queues a single combined local narrative',async()=>{
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Select first.mp4"]'));
  for(const name of ['first.mp4','second.mp4']) await click(document.querySelector<HTMLInputElement>(`[aria-label="Select ${name}"]`));
  await click(button('Local quick preview'));
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.textContent).toContain('first.mp4');
  expect(dialog.textContent).toContain('second.mp4');
  await click(button('Build preview',dialog));
  await wait(()=>button('Review preview & approve'));
  expect(send.mock.calls[0][0]).toEqual([{folderId:'folder-a',assetId:'clip-a'},{folderId:'folder-a',assetId:'clip-b'}]);
  expect(send.mock.calls[0][3]).toHaveLength(1);
  expect(send.mock.calls[0][3][0].shots.map(s=>s.source)).toEqual([0,1]);
  expect(signIn).not.toHaveBeenCalled();
  expect(approve).not.toHaveBeenCalled();
});

it('plays a bundled style sample and selects a style without generating a preview',async()=>{
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Edit first.mp4"]'));
  await click(document.querySelector<HTMLButtonElement>('[aria-label="Edit first.mp4"]'));
  const dialog=document.querySelector('dialog[open]')!;
  expect(dialog.querySelectorAll('.s-style-cards article')).toHaveLength(4);
  await click(dialog.querySelector<HTMLButtonElement>('[aria-label="Play sample Cinematic"]'));
  expect(dialog.querySelector('.s-style-cards video[controls]')).toBeTruthy();
  const card=[...dialog.querySelectorAll('article')].find(a=>a.textContent?.includes('Cinematic'))!;
  await click(button('Choose this style',card));
  expect(card.querySelector('[aria-pressed="true"]')).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
  await click(button('Build preview',dialog));
  await wait(()=>button('Review preview & approve'));
  expect(send.mock.calls[0][3][0]).toMatchObject({pace:'slow',motion:'fade',shots:[{offset:0,seconds:3}]});
  expect(send.mock.calls[0][3][0].grade).toBeUndefined();
  await click(button('Edit and build a new preview'));
  await click(button('Apply this style\u2019s suggested grade'));
  expect(send).toHaveBeenCalledTimes(1);
  expect(signIn).not.toHaveBeenCalled();
  await click(button('Build preview'));
  expect(send.mock.calls[1][3][0]).toMatchObject({grade:{look:'cool-cinematic'},shots:[{offset:0,seconds:3}]});
});

it('saves and restores a local conversation without queuing a preview or export',async()=>{
  const save = vi.fn(async (_sources:unknown, stories:Story[], messages:unknown[])=>{
    snapshot={files:[one], stories, messages};
    return 'snapshot';
  });
  let snapshot: unknown;
  Object.assign(window.cutora,{
    saveDirectorDraft:save,
    listDirectorDrafts:async()=>({drafts:[{id:'snapshot',title:'Saved story',count:1,createdAt:0}],unreadable:0}),
    loadDirectorDraft:async()=>snapshot,
  });
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Edit first.mp4"]'));
  await click(document.querySelector<HTMLButtonElement>('[aria-label="Edit first.mp4"]'));
  const input = document.querySelector<HTMLInputElement>('[aria-label="Editing brief"]')!;
  await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'گذار محو');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await click(button('Suggest'));
  await click(button('Apply to this story'));
  await click(button('Save draft and conversation'));
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.calls[0][1][0].motion).toBe('fade');
  expect(save.mock.calls[0][2]).toMatchObject([{brief:'گذار محو',story:0}]);
  await act(async()=>document.querySelector('dialog')!.dispatchEvent(new Event('cancel')));
  await click(button('Saved drafts'));
  await click([...document.querySelectorAll('button')].find(b=>b.textContent?.includes('Saved story')));
  expect(document.querySelector('[role=log]')?.textContent).toContain('گذار محو');
  expect(send).not.toHaveBeenCalled();
  expect(approve).not.toHaveBeenCalled();
  expect(signIn).not.toHaveBeenCalled();
});

it('offers Telegram captions only when installed and keeps rendering explicit',async()=>{
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Edit first.mp4"]'));
  await click(document.querySelector<HTMLButtonElement>('[aria-label="Edit first.mp4"]'));
  const option=document.querySelector<HTMLOptionElement>('option[value="tinyasr-fa"]')!;
  await wait(()=>!option.disabled);
  const select=option.closest('select')!;
  await act(async()=>{
    select.value='tinyasr-fa';
    select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  expect(send).not.toHaveBeenCalled();
  await click(button('Build preview'));
  expect(send.mock.calls[0][3][0]).toMatchObject({speech:true,speechEngine:'tinyasr-fa',captions:false});
  expect(signIn).not.toHaveBeenCalled();
  expect(approve).not.toHaveBeenCalled();
});

it('does not start a render while selecting an unavailable speech engine',async()=>{
  Object.assign(window.cutora,{tinyAsrInstalled:async()=>false});
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Edit first.mp4"]'));
  await click(document.querySelector<HTMLButtonElement>('[aria-label="Edit first.mp4"]'));
  const option=document.querySelector<HTMLOptionElement>('option[value="tinyasr-fa"]')!;
  await wait(()=>option.textContent?.includes('setup required'));
  expect(option.disabled).toBe(true);
  expect(send).not.toHaveBeenCalled();
  expect(approve).not.toHaveBeenCalled();
});

it('shows the exact delivery folder only when the selected preview has been delivered',async()=>{
  const openStoryDelivery=vi.fn(async()=>{});
  Object.assign(window.cutora,{openStoryDelivery});
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Edit first.mp4"]'));
  await click(document.querySelector<HTMLButtonElement>('[aria-label="Edit first.mp4"]'));
  await click(button('Build preview'));
  await wait(()=>button('Approve and export this version'));
  expect(button('Open export folder')).toBeUndefined();
  expect(approve).not.toHaveBeenCalled();
  Object.assign(window.cutora,{reelFactoryStatus:async()=>({...ready,items:[{...ready.items[0],state:'delivered'}]})});
  await click(button('Approve and export this version'));
  await vi.waitFor(()=>expect(button('Open export folder')).toBeTruthy(), {timeout:5000,interval:50});
  expect(button('Approve and export this version')).toBeUndefined();
  await click(button('Open export folder'));
  expect(openStoryDelivery).toHaveBeenCalledWith('batch',0);
  expect(approve).toHaveBeenCalledTimes(1);
},10000);

it('selects Amber without a render and keeps Resolve actions beside the preview', async()=>{
  const batch: ReelBatch = {id:'batch',items:[{...ready.items[0],fusion:true,state:'resolve-ready'}]};
  const resolveProject = vi.fn(async()=>{});
  Object.assign(window.cutora,{reelFactoryStatus:async()=>batch, resolveProject});
  send.mockResolvedValueOnce(batch);
  await wait(()=>button('Start creating content'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('[aria-label="Select first.mp4"]'));
  await click(document.querySelector<HTMLElement>('[aria-label="Edit first.mp4"]'));
  const dialog = document.querySelector('dialog[open]')!;
  const select = dialog.querySelector<HTMLOptionElement>('option[value=resolve]')!.closest('select')!;
  await act(async()=>{
    select.value='resolve';
    select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const frame=dialog.querySelector<HTMLOptionElement>('option[value=landscape]')!.closest('select')!;
  await act(async()=>{
    frame.value='square'; frame.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await act(async()=>{
    frame.value='landscape'; frame.dispatchEvent(new Event('change',{bubbles:true}));
  });
  expect(send).not.toHaveBeenCalled();
  await click(button('Build preview',dialog));
  await wait(()=>button('Copy Resolve command'));
  expect(send.mock.calls[0][3][0]).toMatchObject({fusion:true,motion:'push',aspect:'landscape'});
  await click(button('View preview'));
  await wait(()=>document.querySelector('.s-reel-inline-preview .s-resolve-actions'));
  await click(button('Copy Resolve command'));
  expect(resolveProject).toHaveBeenCalledWith('batch',0,'copy');
  expect(approve).not.toHaveBeenCalled();
});

it('recovers a last-frame request for all cuts and waits for explicit approval',async()=>{
  const cuts = [0,1].map(source=>({source,start:0,length:2,frames:50,name:'fixture.mp4'}));
  const batch = {...ready,canReopen:true,items:[{...ready.items[0],cuts}]};
  const story: Story = {title:'Story',pace:'normal',motion:'cut',color:'natural',captions:false,
    shots:cuts.map(({source})=>({source,part:'all',text:'',seconds:2}))};
  const note = {frame:99,text:'کل ویدئو کات هاش خوب نبود دوباه درست کن'};
  localStorage.setItem('cutora-reel-factory-batch',batch.id);
  Object.assign(window.cutora,{
    reelFactoryStatus:async()=>batch,
    reopenStory:async()=>({files:[one,two],stories:[story],messages:[]}),
    readStorySpeech:async()=>({title:'Story',frames:100,cues:[],hash:'fixture',notes:[note]})
  });
  await click(button('Content desk'));
  await wait(()=>document.querySelector('video'));
  await act(async()=>{document.querySelector('video')!.dispatchEvent(new Event('loadedmetadata'));});
  await click(button('Comment on this moment'));
  await wait(()=>document.querySelector('.s-timed-review'));
  expect(document.querySelector('.s-timed-review')?.textContent).toContain(note.text);
  await click(button('Suggest new cuts',document.querySelector('.s-timed-review')!));
  await wait(()=>button('Approve cuts and build preview'));
  expect(document.querySelectorAll('.s-recut-summary details > div')).toHaveLength(2);
  expect(document.querySelector('.s-story-grid')).toBeNull();
  await click(button('Adjust trims and style'));
  expect(document.querySelector('.s-story-grid')).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
  await click(button('Cancel'));
  expect(send).not.toHaveBeenCalled();
  await click(button('Suggest new cuts'));
  await wait(()=>button('Approve cuts and build preview'));
  await click(button('Approve cuts and build preview'));
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][3][0].shots).toEqual(story.shots.map(shot=>({...shot,avoidStart:0})));
  expect(approve).not.toHaveBeenCalled();
});

it('opens the persistent workspace from the main content creation action',async()=>{
  await wait(()=>button('Content desk'));
  await click(button('Content desk'));
  await wait(()=>document.querySelector('[aria-label="Select first.mp4"]'));
  await click(document.querySelector<HTMLElement>('[aria-label="Select first.mp4"]'));
  await click(button('Start creating content'));
  await wait(()=>document.querySelector('.p-workspace-bar'));
  expect(document.querySelector('.p-studio')?.textContent).toContain('first.mp4');
  expect(send).not.toHaveBeenCalled();
});

it('hands the selected clip to the content desk without starting a render from the library',async()=>{
  await wait(()=>button('Open library'));
  await click(button('Open library'));
  await wait(()=>document.querySelector('[aria-label="Select first.mp4"]'));
  await click(document.querySelector<HTMLElement>('[aria-label="Select first.mp4"]'));
  expect(document.querySelector('.s-reel-batch')).toBeNull();
  await click(button('Edit in content desk'));
  await wait(()=>document.querySelector('.p-workspace-bar'));
  expect(document.querySelector('.p-studio')?.textContent).toContain('first.mp4');
  expect(document.querySelector('.p-studio h1')?.textContent).toContain('first');
  expect(send).not.toHaveBeenCalled();
});

import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MediaAnalysisService, buildSampleTimes } from '../src/main/media-analysis';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { FolderStudio } from '../src/main/folder-studio';
import { prepareLibrary } from '../src/main/library';
import { validateSrt, type MediaAnalysis } from '../src/shared/analysis';
import type { StudioProgress } from '../src/shared/studio';

const run=promisify(execFile);const roots:string[]=[];const clients:CatalogWorkerClient[]=[];
const ff=process.env.CUTORA_FFMPEG_DIR;
afterEach(async()=>{for(const c of clients.splice(0))await c.close();for(const r of roots.splice(0)){if(!r.startsWith(path.join(tmpdir(),'cutora-analysis-test-')))throw new Error('Unsafe fixture');await rm(r,{recursive:true,force:true});}});
async function setup(){
  const root=await mkdtemp(path.join(tmpdir(),'cutora-analysis-test-'));roots.push(root);
  const store=path.join(root,'store');await mkdir(store);const lib=await prepareLibrary(store);
  const catalog=new CatalogWorkerClient(path.resolve('.vite/test-worker/catalog-worker.cjs'),path.join(store,'catalog','cutora.sqlite'),lib.marker.libraryId);clients.push(catalog);
  const source=path.join(root,'footage');await mkdir(source);const file=path.join(source,'fixture.mp4');
  await run(path.join(ff!,'ffmpeg.exe'),['-v','error','-f','lavfi','-i','color=c=red:s=160x120:r=20:d=2','-f','lavfi','-i','color=c=lime:s=160x120:r=20:d=2','-f','lavfi','-i','color=c=blue:s=160x120:r=20:d=2','-filter_complex','[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]','-map','[v]','-c:v','libx264','-preset','ultrafast',file],{windowsHide:true});
  const hash=createHash('sha256').update(await readFile(file)).digest('hex');
  const folder=await catalog.request<{id:string}>('studio',{action:'create-folder',name:'Fixture',root:source,color:'mint'});
  const item=await catalog.request<{assetId:string}>('studio',{action:'register-file',folderId:folder.id,relativePath:'fixture.mp4',sha256:hash,sizeBytes:(await readFile(file)).length,mediaKind:'video',modifiedMs:Date.now(),duration:6});
  const studio=new FolderStudio(catalog,()=>path.join(ff!,'ffprobe.exe'),()=>{});
  return {root,catalog,studio,file,hash,row:await studio.location(folder.id,item.assetId)};
}
describe('local analysis',()=>{
  it('rejects malformed/out-of-range captions and accepts Persian RTL text',()=>{
    expect(validateSrt('1\n00:00:00,200 --> 00:00:01,200\nروز دوم\n',2)).toContain('روز دوم');
    expect(()=>validateSrt('1\n00:00:00,000 --> 00:00:09,000\nبد\n',2)).toThrow();
    expect(()=>validateSrt('1\n00:00:99,000 --> 00:01:40,000\nبد\n',200)).toThrow();
    expect(()=>validateSrt('1\n00:00:00,000 --> 00:00:01,000\na\n\n2\n00:00:00,500 --> 00:00:02,000\nb',3)).toThrow();
    expect(buildSampleTimes(1,[])).toEqual([.5]);
  });
  it.runIf(Boolean(ff))('detects real fixture cuts, persists samples/search/captions, preserves original and manual labels',async()=>{
    const {catalog,row,file,hash}=await setup();const progress:StudioProgress[]=[];
    const service=new MediaAnalysisService(catalog,()=>path.join(ff!,'ffprobe.exe'),p=>progress.push(p));
    const result=await service.analyze(row,null);
    expect(result.model).toBeNull();expect(result.cuts.some(t=>Math.abs(t-2)<.6)).toBe(true);expect(result.cuts.some(t=>Math.abs(t-4)<.6)).toBe(true);
    expect(result.samples.every(s=>s.thumbnail.startsWith('data:image/jpeg;base64,')&&s.tags.length===0)).toBe(true);
    expect(createHash('sha256').update(await readFile(file)).digest('hex')).toBe(hash);
    expect(progress.at(-1)?.phase).toBe('completed');
    result.samples[0].description='نصب کاشی';result.samples[0].tags=['کاشی'];
    await catalog.request('studio',{action:'analysis-save',value:result});
    const matches=await catalog.request<{total:number}>('studio',{action:'files',query:{search:'نصب کاشی',limit:20,offset:0}});expect(matches.total).toBe(1);
    const labels=await catalog.request<unknown[]>('list-library-labels');expect(labels).toHaveLength(0);
    await catalog.request('studio',{action:'analysis-captions',assetId:row.assetId,srt:'1\n00:00:00,000 --> 00:00:01,000\nروز دوم\n'});
    const again=await service.analyze(row,null);expect(again.transcript).toContain('روز دوم');
    const persisted=await catalog.request<MediaAnalysis>('studio',{action:'analysis-get',assetId:row.assetId});expect(persisted.sourceHash).toBe(hash);
    await expect(catalog.request('studio',{action:'analysis-save',value:{...result,sourceHash:'0'.repeat(64)}})).rejects.toThrow();
  },90000);
  it.runIf(Boolean(ff))('cancels without replacing previous result and rejects changed originals',async()=>{
    const {catalog,row,file}=await setup();let cancel=false;
    const service=new MediaAnalysisService(catalog,()=>path.join(ff!,'ffprobe.exe'),p=>{if(cancel&&p.message?.includes('پیش‌نمایش'))service.cancel();});
    const first=await service.analyze(row,null);cancel=true;await expect(service.analyze(row,null)).rejects.toThrow();
    expect((await catalog.request<MediaAnalysis>('studio',{action:'analysis-get',assetId:row.assetId})).createdAt).toBe(first.createdAt);
    await writeFile(file,'changed disposable fixture');
    await expect(service.analyze(row,null)).rejects.toThrow('نسخهٔ ثبت‌شده');
    const jobs=await catalog.request<StudioProgress[]>('studio',{action:'analysis-operations'});expect(jobs.some(j=>j.phase==='cancelled')).toBe(true);expect(jobs.some(j=>j.phase==='failed')).toBe(true);
  },90000);
});

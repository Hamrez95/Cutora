import { afterEach, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { verifyResolveAssets } from '../src/main/resolve-assets';

const sha=(b:string)=>createHash('sha256').update(b).digest('hex');
let folder:string|undefined;
afterEach(async()=>{if(folder) await rm(folder,{recursive:true,force:true});folder=undefined;});
async function fixture() {
  folder=await mkdtemp(path.join(await realpath(tmpdir()),'cutora-assets-'));
  const files=[];
  for(const name of ['Build.lua','story.json','preview.mp4','Shot00.mov','Title000.mov']){
    const data='fixture '+name;
    await writeFile(path.join(folder,name),data);
    files.push({name,bytes:Buffer.byteLength(data),sha256:sha(data)});
  }
  const manifest={schema:1,aspect:'landscape',width:1920,height:1080,fps:25,frames:50,files};
  const save=async (value:unknown)=>{
    const data=JSON.stringify(value);
    await writeFile(path.join(folder!,'resolve-assets.json'),data);
    return sha(data);
  };
  return {manifest,save,hash:await save(manifest)};
}
it('pins aspect, file contents and paths before handing off to Resolve',async()=>{
  const {manifest,save,hash}=await fixture();
  await expect(verifyResolveAssets(folder!,hash,'landscape',50)).resolves.toBeUndefined();
  await expect(verifyResolveAssets(folder!,hash,'square',50)).rejects.toThrow();
  await writeFile(path.join(folder!,'Shot00.mov'),'changed');
  await expect(verifyResolveAssets(folder!,hash,'landscape',50)).rejects.toThrow();
  const unsafe=await save({...manifest,files:[...manifest.files,{name:'../outside',bytes:1,sha256:sha('x')}]});
  await expect(verifyResolveAssets(folder!,unsafe,'landscape',50)).rejects.toThrow();
});
it('rejects altered, duplicate or incomplete inventories',async()=>{
  const {manifest,save,hash}=await fixture();
  await save({...manifest,frames:51});
  await expect(verifyResolveAssets(folder!,hash,'landscape',50)).rejects.toThrow();
  const duplicate=await save({...manifest,files:[...manifest.files,manifest.files[0]]});
  await expect(verifyResolveAssets(folder!,duplicate,'landscape',50)).rejects.toThrow();
  const missing=await save({...manifest,files:manifest.files.slice(0,-1)});
  await expect(verifyResolveAssets(folder!,missing,'landscape',50)).rejects.toThrow();
});

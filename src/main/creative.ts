import {motionItems} from '../shared/creative';
import {createHash} from 'node:crypto';
import {open, realpath} from 'node:fs/promises';
import path from 'node:path';
import entries from '../shared/creative-index.json';

export async function resolveCreative(root:string, request:unknown) {
  const {id,reveal} = (request ?? {}) as {id?:unknown;reveal?:unknown};
  const item=entries.find(x=>x.id===id);
  if (!item || typeof reveal!=='boolean') throw Error('Invalid asset');
  const dir=await realpath(root);
  async function load(name:string,maxBytes:number){
    const file=path.join(dir,name);
    if(await realpath(file)!==file) throw Error('Unexpected asset location');
    const handle=await open(file,'r');
    try {
      const stat=await handle.stat();
      if(!stat.isFile() || stat.size>maxBytes) throw Error('Unexpected asset size');
      return await handle.readFile();
    } finally { await handle.close(); }
  }
  const inventory=JSON.parse((await load('inventory.json',128*1024)).toString('utf8'));
  if(inventory.version!==1 || !Array.isArray(inventory.rows)) throw Error('Unsupported asset pack');
  const rows=inventory.rows.filter((row:{id:string})=>row.id===id);
  if(rows.length!==1) throw Error('Missing or duplicate asset');
  const filename=item.file+(reveal?'.glb':item.animated?'.mp4':'.png');
  const bytes=await load(filename,8*1024*1024);
  if(createHash('sha256').update(bytes).digest('hex')!==(reveal?rows[0].sha256:rows[0].previewHash))
    throw Error('Asset checksum mismatch');
  return {path:path.join(dir,filename),reveal,bytes};
}

export async function motionThumbnail(library:string,id:unknown) {
  const match=motionItems.find(a=>a.id===id);
  if (!match) throw Error('Unknown motion');
  const root=await realpath(library);
  const file=path.join(root,match.type==='3d'?'motion3d':'motion01',match.id+'.webp');
  if(await realpath(file)!==file) throw Error('Unexpected motion location');
  const handle=await open(file,'r');
  try {
    const stat=await handle.stat();
    if(!stat.isFile() || stat.size>256*1024)throw Error('Invalid thumbnail');
    const data=await handle.readFile();
    const hash='animationHash' in match?match.animationHash:match.thumbnailHash;
    if(createHash('sha256').update(data).digest('hex')!==hash)throw Error('Changed thumbnail');
    return data;
  } finally {await handle.close()}
}

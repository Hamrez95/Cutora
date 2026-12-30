// Offline TinyASR, pinned WASM and model packs. The worker supplies bounded mono PCM.
import {readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const hashes={
  'tinyasr.wasm':'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'en-fa.tzf.gz':'026ec5da9f9eede7619f2c18e1fe2766a389dd6368f998572d2edc7cb9e36411',
  'fa.tzf.gz':'88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f',
  'silero_vad.onnx.gz':'4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
};
const sha=b=>createHash('sha256').update(b).digest('hex');

export function artifact(root,name){
  if (!Object.hasOwn(hashes,name)) throw Error('Unknown runtime artifact');
  const file=join(root,name);
  const stat=lstatSync(file);
  if(!stat.isFile() || stat.nlink!==1 || stat.size>60*1024*1024) throw Error('Invalid runtime file');
  const bytes=readFileSync(file);
  if(sha(bytes)!==hashes[name]) throw Error('Unverified runtime artifact: '+name);
  return name.endsWith('.gz') ? gunzipSync(bytes,{maxOutputLength:160*1024*1024}) : bytes;
}

export async function recognize(root,pack,pcm){
  if(!['fa','en-fa'].includes(pack)) throw Error('Invalid language pack');
  const load=name=>artifact(root,name);
  if(!pcm.length||pcm.length%4)throw Error('Invalid PCM');
  if(pcm.length>90*64000)throw Error('TinyASR accepts at most 90 seconds; select a bounded sample.');
  const runtime=await WebAssembly.instantiate(load('tinyasr.wasm'),{env:{now:()=>performance.now()/1000}});
  const x=runtime.instance.exports;
  const memory=()=>new Uint8Array(x.memory.buffer);
  function put(bytes){const p=x.tinyasr_alloc(bytes.length);if(!p)throw Error('Allocation failed');memory().set(bytes,p);return [p,bytes.length];}
  function free([p,n]){x.tinyasr_dealloc(p,n);}
  function str(p){if(!p)return ''; const m=memory();let end=p;while(end<m.length&&m[end])end++;return new TextDecoder().decode(m.subarray(p,end));}
  const a=put(load(pack+'.tzf.gz')),v=put(load('silero_vad.onnx.gz')),err=x.tinyasr_alloc(512);
  memory()[err]=0;
  const model=x.tinyasr_load(a[0],a[1],v[0],v[1],err,512);
  const error=str(err);free(a);free(v);
  if(!model)throw Error(error||'Model load failed');
  const l=put(new TextEncoder().encode('fa\0'));
  memory()[err]=0;
  const session=x.tinyasr_file_new(model,l[0],4,err,512);
  const sessionError=str(err);free(l);x.tinyasr_dealloc(err,512);
  if(!session)throw Error(sessionError||'Session failed');
  const start=performance.now(),words=[];
  function drain(){
    for(let p;(p=x.tinyasr_file_next(session));){
      const row=JSON.parse(str(p));
      if(!Array.isArray(row))throw Error('Unexpected TinyASR response');
      if (words.length + row.length > 1024) throw Error("Too many words");
      words.push(...row);
    }
  }
  try {
    for(let offset=0;offset<pcm.length;offset+=80000*4){
      const data=put(pcm.subarray(offset,Math.min(pcm.length,offset+80000*4)));
      try{x.tinyasr_file_push(session,data[0],data[1]/4);}finally{free(data);}
      drain();
    }
    x.tinyasr_file_finish(session);drain();
    const durationSeconds=pcm.length/64000;
    let previous=-1;
    for(const w of words){
      if(w.text?.length > 64 || typeof w.text!=='string'||!w.text.trim()||/[\u0000-\u001f]/u.test(w.text)||
        !Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.start<previous||
        w.end<=w.start||w.end>durationSeconds+.04)throw Error('Invalid or non-monotonic model word timing');
      previous=w.start;
    }
    return {pack,language:str(x.tinyasr_file_lang(session)),durationSeconds,
      decodeSeconds:(performance.now()-start)/1000,words};
  } finally {x.tinyasr_file_free(session);}
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length!==3) throw Error('Expected local runtime root');
  const chunks=[];
  let size=0;
  for await (const chunk of process.stdin) {
    size+=chunk.length;
    if (size>16*64000) throw Error('Shot exceeds the local audio limit');
    chunks.push(chunk);
  }
  const {words}=await recognize(resolve(process.argv[2]),'fa',Buffer.concat(chunks));
  process.stdout.write(JSON.stringify(words.map(w=>[Math.round(w.start*1000),Math.round(w.end*1000),w.text])));
}

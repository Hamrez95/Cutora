/**
 * Isolated local TinyASR WebAssembly feasibility probe (not an app dependency).
 * Supply externally downloaded and hash-verified official artifacts. No downloads,
 * network requests, bundled weights, remote model requests, account access or file writes.
 */
import {readFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const [rootArg,pack,inputArg,format]=process.argv.slice(2);
if(![5,6].includes(process.argv.length) || !['fa','en-fa'].includes(pack) || !rootArg || !inputArg || (format!==undefined && format!=='--srt'))
  throw Error('Usage: node scripts/dev/probe_tinyasr.mjs <external-runtime-dir> <fa|en-fa> <local-audio-file> [--srt]');
const root=resolve(rootArg),input=resolve(inputArg);
const hashes={
  'tinyasr.wasm':'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'en-fa.tzf.gz':'026ec5da9f9eede7619f2c18e1fe2766a389dd6368f998572d2edc7cb9e36411',
  'fa.tzf.gz':'88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f',
  'silero_vad.onnx.gz':'4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
};
const sha=b=>createHash('sha256').update(b).digest('hex');
function artifact(name){
  const file=join(root,name);
  if(!statSync(file).isFile()||statSync(file).size>60*1024*1024)throw Error('Invalid runtime file');
  const bytes=readFileSync(file);
  if(sha(bytes)!==hashes[name])throw Error('Unverified runtime artifact: '+name);
  return name.endsWith('.gz')?gunzipSync(bytes,{maxOutputLength:160*1024*1024}):bytes;
}
if(!statSync(input).isFile())throw Error('Local audio file required');
const pcm=execFileSync('ffmpeg',['-v','error','-nostdin','-i',input,'-t','90.04','-vn','-ac','1','-ar','16000','-f','f32le','-'],
  {maxBuffer:6*1024*1024,timeout:120_000});
if(!pcm.length||pcm.length%4)throw Error('Invalid PCM');
if(pcm.length>90*64000)throw Error('Probe accepts at most 90 seconds; select a bounded sample.');
const runtime=await WebAssembly.instantiate(artifact('tinyasr.wasm'),{env:{now:()=>performance.now()/1000}});
const x=runtime.instance.exports;
const memory=()=>new Uint8Array(x.memory.buffer);
function put(bytes){const p=x.tinyasr_alloc(bytes.length);if(!p)throw Error('Allocation failed');memory().set(bytes,p);return [p,bytes.length];}
function free([p,n]){x.tinyasr_dealloc(p,n);}
function str(p){if(!p)return ''; const m=memory();let end=p;while(end<m.length&&m[end])end++;return new TextDecoder().decode(m.subarray(p,end));}
const a=put(artifact(pack+'.tzf.gz')),v=put(artifact('silero_vad.onnx.gz')),err=x.tinyasr_alloc(512);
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
    if(typeof w.text!=='string'||!w.text.trim()||/[\u0000-\u001f]/u.test(w.text)||
      !Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.start<previous||
      w.end<=w.start||w.end>durationSeconds+.04)throw Error('Invalid or non-monotonic model word timing');
    previous=w.start;
  }
  if(format==='--srt'){
    // Derived cues only; raw JSON preserves individual model times separately.
    const cues=[];
    for(const w of words){
      const last=cues.at(-1),text=w.text.trim();
      if(last && w.start-last.end<=.35 && w.end-last.start<=2.4 && last.text.length+text.length<40){
        last.text+=' '+text;last.end=Math.max(last.end,w.end);
      }else cues.push({start:w.start,end:w.end,text});
    }
    const stamp=t=>{const ms=Math.round(t*1000);return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0');};
    const safe=cues.map((c,i)=>({...c,end:Math.min(c.end,cues[i+1]?.start??durationSeconds,durationSeconds)})).filter(c=>c.end>c.start);
    process.stdout.write(safe.map((c,i)=>`${i+1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n\n`).join(''));
  }else console.log(JSON.stringify({pack,language:str(x.tinyasr_file_lang(session)),durationSeconds,
    decodeSeconds:(performance.now()-start)/1000,words},null,2));
}finally{x.tinyasr_file_free(session);}

/**
 * Isolated local TinyASR WebAssembly feasibility probe (not an app dependency).
 * Supply externally downloaded and hash-verified official artifacts. No downloads,
 * network requests, bundled weights, remote model requests, account access or file writes.
 */
import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {recognize} from '../reel-factory/tinyasr.mjs';
import {execFileSync} from 'node:child_process';

const [rootArg,pack,inputArg,format]=process.argv.slice(2);
if(![5,6].includes(process.argv.length) || !['fa','en-fa'].includes(pack) || !rootArg || !inputArg || (format!==undefined && format!=='--srt'))
  throw Error('Usage: node scripts/dev/probe_tinyasr.mjs <external-runtime-dir> <fa|en-fa> <local-audio-file> [--srt]');
const root=resolve(rootArg),input=resolve(inputArg);
if(!statSync(input).isFile())throw Error('Local audio file required');
const pcm=execFileSync('ffmpeg',['-v','error','-nostdin','-i',input,'-t','90.04','-vn','-ac','1','-ar','16000','-f','f32le','-'],
  {maxBuffer:6*1024*1024,timeout:120_000});
const result=await recognize(root,pack,pcm);
const {words,durationSeconds}=result;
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
  }else console.log(JSON.stringify(result,null,2));

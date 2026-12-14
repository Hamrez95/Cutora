import { execFile, spawn } from 'node:child_process';
import { lstat } from 'node:fs/promises';
import { promisify } from 'node:util';
import path from 'node:path';
import { assertNoReparsePath } from './library';
import type { ResolveCapability } from '../shared/analysis';
const run=promisify(execFile);

export async function findResolveMcp(): Promise<string|null> {
  if(process.platform!=='win32')return null;
  const candidates:string[]=[];
  if(process.env.ProgramFiles)candidates.push(path.join(process.env.ProgramFiles,'Blackmagic Design','DaVinci Resolve','ResolveMCP.exe'));
  try {
    const r=await run('reg.exe',['query','HKCR\\ResolveDrpFile\\shell\\open\\command','/ve'],{windowsHide:true,timeout:3000,maxBuffer:16000});
    const match=/REG_SZ\s+"([^"]+)"/.exec(r.stdout);
    if(match&&path.basename(match[1]).toLowerCase()==='resolve.exe')candidates.push(path.join(path.dirname(match[1]),'ResolveMCP.exe'));
  }catch{/* Default install may still be available. */}
  for(const file of candidates){try{await assertNoReparsePath(file);if((await lstat(file)).isFile())return file;}catch{/* Not installed here. */}}
  return null;
}

/** Fixed read-only MCP exchange. No renderer-provided tool name or script can reach this process. */
export async function readResolveStatus(exe:string):Promise<string>{
  return new Promise((resolve,reject)=>{
    const child=spawn(exe,[],{windowsHide:true,env:{...process.env,BMD_IS_MCPB:'1'},stdio:['pipe','pipe','pipe']});
    let buffer='';let finished=false;
    const finish=(error:Error|null,value='')=>{if(finished)return;finished=true;clearTimeout(timeout);child.stdin.end();child.kill();if(error)reject(error);else resolve(value);};
    const timeout=setTimeout(()=>finish(new Error('ابزار رسمی پاسخ نداد. داوینچی را تا صفحهٔ پروژه باز نگه دار و دوباره وضعیت را بررسی کن.')),12000);
    child.once('error',e=>finish(e));child.once('close',()=>{if(!finished)finish(new Error('ابزار رسمی بسته شد؛ اتصال تأیید نشد.'));});
    child.stdin.on('error',()=>{});child.stderr.on('data',()=>{});
    const send=(value:unknown)=>child.stdin.write(JSON.stringify(value)+'\n');
    child.stdout.setEncoding('utf8').on('data',(chunk:string)=>{
      buffer+=chunk;if(buffer.length>1_000_000){finish(new Error('پاسخ ابزار بیش از حد بزرگ است.'));return;}
      let nl:number;while((nl=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,nl);buffer=buffer.slice(nl+1);if(!line.trim())continue;
        try{const value=JSON.parse(line);if(value.id===1){
          if(value.error||!['2024-11-05','2025-03-26','2025-06-18'].includes(value.result?.protocolVersion)){finish(new Error('نسخهٔ پروتکل رسمی پشتیبانی نمی‌شود.'));return;}
          send({jsonrpc:'2.0',method:'notifications/initialized'});
          send({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'get_resolve_status',arguments:{}}});
        }else if(value.id===2){
          if(value.error||value.result?.isError){finish(new Error('ابزار رسمی نتوانست وضعیت را بخواند.'));return;}
          const text=(value.result?.content||[]).filter((c:{type:string})=>c.type==='text').map((c:{text:string})=>c.text).join('\n');
          if(!text){finish(new Error('پاسخ وضعیت خالی است.'));return;}finish(null,text.slice(0,1500));
        }}catch{finish(new Error('پاسخ رسمی قابل خواندن نیست.'));return;}
      }
    });
    send({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'Cutora read-only capability probe',version:'1.0'}}});
  });
}
export async function probeResolveCapabilities():Promise<ResolveCapability>{
  const exe=await findResolveMcp();if(!exe)return{installed:false,serverResponded:false,tools:[],statusText:'ابزار رسمی داوینچی پیدا نشد؛ تدوین دستی و بستهٔ تحویل همچنان قابل استفاده است.'};
  try{
    const result=await run(exe,['--dump-tools'],{windowsHide:true,timeout:8000,maxBuffer:1_000_000,env:{...process.env,BMD_IS_MCPB:'1'}});
    const dump=JSON.parse(result.stdout);const tools=(Array.isArray(dump.tools)?dump.tools:[]).map((t:{name:string})=>t.name).filter((t:unknown)=>typeof t==='string').slice(0,100);
    if(!tools.includes('get_resolve_status'))return{installed:true,serverResponded:false,tools,statusText:'ابزار نصب است، اما خواندن وضعیت را ارائه نمی‌کند.'};
    try{return{installed:true,serverResponded:true,tools,statusText:await readResolveStatus(exe)};}
    catch(e){return{installed:true,serverResponded:false,tools,statusText:e instanceof Error?e.message:'وضعیت قابل خواندن نبود.'};}
  }catch{return{installed:true,serverResponded:false,tools:[],statusText:'فایل ابزار نصب است، اما اجرای بررسی رسمی ناموفق بود.'};}
}

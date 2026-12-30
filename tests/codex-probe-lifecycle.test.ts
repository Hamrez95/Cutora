import { expect, it } from 'vitest';
import { chmod, mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { offlineDirector } from '../src/main/codex-session';

// Linux-only synthetic executable. It never authenticates or performs a turn.
const fixture = '#!' + process.execPath + '\n' + String.raw`const fs=require('node:fs'),path=require('node:path'),readline=require('node:readline');
if(process.argv.includes('--version')) { console.log('codex-cli 0.180.0'); process.exit(0); }
const id='abc123', home=process.env.CODEX_HOME;
const bad=path.basename(process.argv[1])==='bad';
let cwd;
readline.createInterface({input:process.stdin}).on('line',line=>{
  const q=JSON.parse(line);
  if(!('id' in q)) return;
  let result;
  switch(q.method){
    case 'initialize': result={userAgent:'fixture'}; break;
    case 'account/read':
      if(bad){ fs.symlinkSync(process.argv[1],path.join(home,'escape')); result={account:{type:'chatgpt'}}; }
      else result={account:null,requiresOpenaiAuth:true};
      break;
    case 'thread/start': cwd=q.params.cwd; result={thread:{id,ephemeral:false},cwd,approvalPolicy:'never',sandbox:{type:'readOnly'}}; break;
    case 'thread/inject_items': {
      const dir=path.join(home,'sessions','2026','12','30'); fs.mkdirSync(dir,{recursive:true});
      const item=q.params.items[0];
      fs.writeFileSync(path.join(dir,'rollout-2026-12-30T00-00-00-'+id+'.jsonl'),
        JSON.stringify({type:'response_item',payload:item})+'\n'); result={}; break;
    }
    case 'thread/resume': cwd=q.params.cwd; result={thread:{id,ephemeral:false},cwd,approvalPolicy:'never',sandbox:{type:'readOnly'}}; break;
    case 'thread/read': result={thread:{id,ephemeral:false}}; break;
    case 'thread/loaded/list': result={data:[id]}; break;
    case 'thread/unsubscribe': result={status:'unsubscribed'}; break;
    default: process.stdout.write(JSON.stringify({id:q.id,error:{code:-32601,message:'blocked'}})+'\n'); return;
  }
  process.stdout.write(JSON.stringify({id:q.id,result})+'\n');
});`;

it.skipIf(process.platform === 'win32')('cleans only its own probe after a real synthetic child restart',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'cutora-probe-test-'));
  try {
    const binary=path.join(root,'fake');
    await writeFile(binary,fixture); await chmod(binary,0o700);
    const parent=path.join(root,'parent'); await mkdir(parent);
    await expect(offlineDirector(binary,parent,true)).resolves.toMatchObject({isolated:true,resumed:true,modelTurns:0});
    expect(await readdir(path.join(parent,'cutora-director-probes'))).toEqual([]);
  } finally { await rm(root,{recursive:true,force:true}); }
},30000);

it.skipIf(process.platform === 'win32')('refuses to delete a probe containing a link on failure',async()=>{
  const root=await mkdtemp(path.join(tmpdir(),'cutora-probe-test-'));
  try {
    const binary=path.join(root,'bad');
    await writeFile(binary,fixture); await chmod(binary,0o700);
    const parent=path.join(root,'parent'); await mkdir(parent);
    await expect(offlineDirector(binary,parent,true)).rejects.toThrow();
    expect(await readFile(binary,'utf8')).toBe(fixture);
    expect(await readdir(path.join(parent,'cutora-director-probes'))).toHaveLength(1);
  } finally { await rm(root,{recursive:true,force:true}); }
},30000);

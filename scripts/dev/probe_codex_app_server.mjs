/** CD02: real unauthenticated protocol handshake in a fresh Codex home.
 * This intentionally has no account/login, model/list, turn/start, approvals or
 * media access. Run from a development machine, not a customer's install.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, realpath, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CodexProtocol } from '../../src/main/codex-protocol.ts';

const [binaryArg,extra]=process.argv.slice(2);
if(!binaryArg||extra||!path.isAbsolute(binaryArg))throw Error('Usage: node scripts/dev/probe_codex_app_server.mjs <absolute official codex executable>');
const binary=await realpath(binaryArg);
if(!(await stat(binary)).isFile() || (process.platform==='win32'&&!binary.toLowerCase().endsWith('.exe')))
  throw Error('A real executable is required (Windows: codex.exe, not a shell wrapper)');
const root=await mkdtemp(path.join(tmpdir(),'cutora-codex-probe-'));
const home=path.join(root,'home'),work=path.join(root,'work'),temp=path.join(root,'temp'),runtime=path.join(root,'runtime');
await Promise.all([home,work,temp,runtime].map(p=>mkdir(p,{mode:0o700})));
// Deliberately do not inherit API keys, auth tokens, proxy or user's Codex home/config.
// Only essential system environment entries; no user workspace or profile paths.
const system=process.env.SystemRoot??process.env.SYSTEMROOT;
const env={
  PATH:process.platform==='win32'&&system?path.join(system,'System32')+';'+system:'/usr/bin:/bin',
  HOME:home,USERPROFILE:home,CODEX_HOME:home,XDG_CONFIG_HOME:home,XDG_DATA_HOME:home,XDG_CACHE_HOME:home,
  TEMP:temp,TMP:temp,TMPDIR:temp,XDG_RUNTIME_DIR:runtime,
  ...(system?{SystemRoot:system,WINDIR:system}:{}),
};
const version=execFileSync(binary,['--version'],{cwd:work,env,encoding:'utf8',timeout:15_000,stdio:['ignore','pipe','ignore']}).trim();
if(version!=='codex-cli 0.180.0')throw Error('Use reviewed Codex CLI 0.180.0 for this probe');
const child=spawn(binary,['app-server','--listen','stdio://','-c','analytics.enabled=false'],{
  cwd:work,env,stdio:['pipe','pipe','ignore'],shell:false,windowsHide:true,
});
const stopped=new Promise(resolve=>{
  child.once('error',()=>resolve(false));
  child.once('exit',()=>resolve(true));
});
let notifications=0;
const rpc=new CodexProtocol({
  sendLine:line=>{if(!child.stdin.writable)throw Error('stdin closed');child.stdin.write(line);},
  onEvent:()=>{notifications++;},onClosed:()=>{child.kill();},timeoutMs:20_000,
});
child.stdout.on('data',data=>rpc.receive(data));
child.once('error',()=>rpc.close('Codex process failed to start'));
child.once('exit',()=>rpc.close('Codex process exited'));
child.stdin.on('error',()=>rpc.close('Codex input closed'));
let initialized=false,unauthenticated=false,threadCreated=false,observedPolicy;
try{
  const result=await rpc.request('initialize',{clientInfo:{name:'cutora',title:'Cutora',version:'0.2.14'}});
  if(!result||typeof result!=='object')throw Error('Initialize response invalid');
  initialized=true;rpc.notify('initialized');
  const account=await rpc.request('account/read',{refreshToken:false});
  if(!account||typeof account!=='object'||account.account!==null)
    throw Error('Could not prove isolated unauthenticated account');
  unauthenticated=true;
  const response=await rpc.request('thread/start',{cwd:work,ephemeral:true,sandbox:'read-only',approvalPolicy:'never'});
  if(typeof response?.thread?.id!=='string' || !response.thread.id || response.thread.ephemeral!==true || response.approvalPolicy!=='never' || response.sandbox?.type!=='readOnly' && response.sandbox?.type!=='read-only')
    throw Error('Unexpected thread security policy');
  const threadId=response.thread.id;
  const read=await rpc.request('thread/read',{threadId,includeTurns:false});
  if(read?.thread?.id!==threadId || read.thread.ephemeral!==true)throw Error('Thread identity not confirmed');
  const listed=await rpc.request('thread/loaded/list',{limit:100});
  if(!Array.isArray(listed?.data)||!listed.data.includes(threadId))throw Error('Thread was not loaded');
  const removed=await rpc.request('thread/unsubscribe',{threadId});
  if(removed?.status!=='unsubscribed')throw Error('Thread unsubscribe not confirmed');
  threadCreated=true;observedPolicy={approvalPolicy:response.approvalPolicy,sandbox:response.sandbox.type};
}catch(error){
  console.log(JSON.stringify({version,initialized,unauthenticated,threadCreated,notifications,error:error.message,modelTurns:0},null,2));
  process.exitCode=1;
}finally{
  rpc.close();child.kill();
  const exited=await Promise.race([stopped,new Promise(resolve=>setTimeout(()=>resolve(false),2000).unref())]);
  if(!exited){console.error('Codex process exit unconfirmed');process.exitCode=1;}
}
if(!process.exitCode)console.log(JSON.stringify({version,initialized,unauthenticated,threadCreated,identityRead:true,loadedAndUnsubscribed:true,processExited:true,observedPolicy,notifications,modelTurns:0},null,2));

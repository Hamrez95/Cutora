import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DirectorBoundary, observeCodexAccount, trustedRenderer } from '../src/main/director-security';

const account = 'a'.repeat(64), hash = 'b'.repeat(64);
const context = {workspace:'workspace1', account, model:'model1'};
const item = {id:'clip1',sha256:hash,duration:12};
const scope = {sources:[item],operations:['catalog.describe'] as const};
function setup() {
  let now = 1000;
  const boundary = new DirectorBoundary(()=>now);
  const proof = {...context,expiresAt:100000,decision:'eligible' as const};
  return {boundary,proof,advance:(ms:number)=>{now+=ms;}};
}
describe('Director main-process security boundary',()=>{
  it('does not equate account observation or model catalog with entitlement',()=>{
    expect(observeCodexAccount({account:null})).toBe('signed-out');
    expect(observeCodexAccount({account:{type:'chatgpt'}})).toBe('chatgpt');
    expect(observeCodexAccount({account:{type:'apiKey'}})).toBe('unsupported');
    expect(observeCodexAccount({models:['model1']})).toBe('unknown');
    const {boundary,proof}=setup();
    expect(()=>boundary.grant(context,scope)).toThrow('not authorized');
    for(const decision of ['limited','denied'] as const){
      boundary.bindVerifiedProviderProof({...proof,decision});
      expect(()=>boundary.grant(context,scope)).toThrow('not authorized');
    }
    boundary.bindVerifiedProviderProof(proof);
    expect(()=>boundary.grant({...context,account:'c'.repeat(64)},scope)).toThrow();
    expect(()=>boundary.grant({...context,model:'other'},scope)).toThrow();
    expect(()=>boundary.grant({...context,workspace:'other'},scope)).toThrow();
  });
  it('allows only selected immutable metadata, never paths, commands or uploads',async()=>{
    const {boundary,proof}=setup();
    boundary.bindVerifiedProviderProof(proof);
    const selected={...item};
    const token=boundary.grant(context,{...scope,sources:[selected]});
    selected.sha256='c'.repeat(64);
    const request={operation:'catalog.describe',id:'clip1'};
    await expect(boundary.describe(token,context,request,async()=>item)).resolves.toEqual(item);
    for(const bad of [
      {...request,id:'../clip1'}, {...request,id:'clip2'}, {...request,path:'C:/private'},
      {...request,operation:'shell'}, {...request,operation:'upload'}, {...request,command:'echo hi'},
      {...request,operation:'export'}, null,
    ]){
      let called=false;
      await expect(boundary.describe(token,context,bad,async()=>{called=true;return item;})).rejects.toThrow();
      expect(called).toBe(false);
    }
    await expect(boundary.describe(token,context,request,async()=>({...item,sha256:'c'.repeat(64)}))).rejects.toThrow();
    await expect(boundary.describe(token,{...context,workspace:'other'},request,async()=>item)).rejects.toThrow();
    await expect(boundary.describe(token,context,request,async()=>({...item,path:'/private'}))).rejects.toThrow();
  });
  it('revokes on account change, expiry and while a resolver is in flight',async()=>{
    const {boundary,proof,advance}=setup();
    boundary.bindVerifiedProviderProof(proof);
    const token=boundary.grant(context,scope);
    const request={operation:'catalog.describe',id:'clip1'};
    await expect(boundary.describe(token,context,request,async()=>{boundary.revoke();return item;})).rejects.toThrow();
    boundary.bindVerifiedProviderProof(proof);
    await expect(boundary.describe(token,context,request,async()=>item)).rejects.toThrow();
    const next=boundary.grant(context,scope);
    advance(100000);
    await expect(boundary.describe(next,context,request,async()=>item)).rejects.toThrow();
    expect(()=>boundary.grant(context,scope)).toThrow();
  });
  it('rejects invalid or duplicate sources and clears old grants on invalid proof',()=>{
    const {boundary,proof}=setup();
    boundary.bindVerifiedProviderProof(proof);
    boundary.grant(context,scope);
    expect(()=>boundary.grant(context,{...scope,sources:[item,item]})).toThrow();
    expect(()=>boundary.grant(context,{...scope,sources:[{...item,id:'C:\\private'}]})).toThrow();
    expect(()=>boundary.bindVerifiedProviderProof({...proof,expiresAt:0})).toThrow();
    expect(()=>boundary.grant(context,scope)).toThrow();
  });
});

it('constructs an isolated Codex environment without inherited secrets or user homes',async()=>{
  const {codexEnvironment}=await import('../src/main/codex-session');
  const env=codexEnvironment('/fixture/probe','/system');
  expect(env.CODEX_HOME).toBe(path.join('/fixture/probe','home'));
  expect(env.HOME).toBe(env.CODEX_HOME);
  expect(Object.keys(env).sort()).toEqual(['CODEX_HOME','HOME','PATH','SystemRoot','TEMP','TMP','TMPDIR',
    'USERPROFILE','WINDIR','XDG_CACHE_HOME','XDG_CONFIG_HOME','XDG_DATA_HOME','XDG_RUNTIME_DIR'].sort());
  expect(JSON.stringify(env)).not.toContain('OPENAI_API_KEY');
});

it('routes main-service metadata through the same revocable boundary',async()=>{
  const {DirectorService}=await import('../src/main/director-service');
  const {boundary,proof}=setup();
  const service=new DirectorService(boundary);
  await expect(service.grantSelected(context,scope,async()=>true)).rejects.toThrow();
  service.bindVerifiedProviderProof(proof);
  await expect(service.grantSelected(context,scope,async()=>false)).rejects.toThrow();
  await expect(service.grantSelected(context,scope,async()=>{
    service.bindVerifiedProviderProof(proof);
    return true;
  })).rejects.toThrow();
  const grant=await service.grantSelected(context,scope,async()=>true);
  await expect(service.describeSelected(grant,context,{operation:'catalog.describe',id:item.id},async()=>item))
    .resolves.toEqual(item);
  service.revoke();
  await expect(service.describeSelected(grant,context,{operation:'catalog.describe',id:item.id},async()=>item)).rejects.toThrow();
});

it('rejects extra scope fields and malformed operations before issuing a grant',()=>{
  const {boundary,proof}=setup();
  boundary.bindVerifiedProviderProof(proof);
  const extra = {...scope, path:'private'};
  expect(()=>boundary.grant(context,extra)).toThrow();
  expect(()=>boundary.grant(context,{...scope,operations:'catalog.describe' as never})).toThrow();
  expect(()=>boundary.grant({...context, command:'unsafe'} as typeof context,scope)).toThrow();
});

it('accepts only the current Cutora top frame at the exact renderer URL',()=>{
  const sender = {};
  const url = 'file:///fixture/index.html';
  const senderFrame = {url, parent:null};
  const event = {sender, senderFrame};
  expect(trustedRenderer(sender,url,event)).toBe(true);
  expect(trustedRenderer(sender,url,{sender,senderFrame:{...senderFrame,url:url+'#history'}})).toBe(true);
  expect(trustedRenderer({},url,event)).toBe(false);
  expect(trustedRenderer(sender,'',event)).toBe(false);
  expect(trustedRenderer(sender,url,{sender,senderFrame:null})).toBe(false);
  expect(trustedRenderer(sender,url,{sender,senderFrame:{...senderFrame,parent:{}}})).toBe(false);
  expect(trustedRenderer(sender,url,{sender,senderFrame:{...senderFrame,url:url+'.other'}})).toBe(false);
});

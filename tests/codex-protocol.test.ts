import {describe,expect,it,vi} from 'vitest';
import {CodexProtocol} from '../src/main/codex-protocol';
const encode=(value:unknown)=>Buffer.from(JSON.stringify(value)+'\n');
function transport(opts:{maxBytes?:number;timeoutMs?:number}={}){
  const messages:unknown[]=[],events:unknown[]=[];
  const onClosed=vi.fn();
  const rpc=new CodexProtocol({sendLine:line=>messages.push(JSON.parse(line)),onEvent:(...event)=>events.push(event),onClosed,...opts});
  return {rpc,messages,events,onClosed};
}
describe('Codex stdio framing and bounded RPC',()=>{
  it('correlates out-of-order replies and preserves split multi-byte Persian deltas',async()=>{
    const {rpc,messages,events}=transport();
    const a=rpc.request('initialize'),b=rpc.request('thread/start');
    expect(messages).toEqual([{id:1,method:'initialize',params:{}},{id:2,method:'thread/start',params:{}}]);
    const bytes=Buffer.concat([encode({id:2,result:{thread:{id:'fixture'}}}),
      encode({method:'item/agentMessage/delta',params:{delta:'سلام'}}),encode({id:1,result:{ok:true}})]);
    for(let i=0;i<bytes.length;i+=3)rpc.receive(bytes.subarray(i,i+3));
    await expect(a).resolves.toEqual({ok:true});
    await expect(b).resolves.toEqual({thread:{id:'fixture'}});
    expect(events).toEqual([['item/agentMessage/delta',{delta:'سلام'}]]);
    rpc.close();
  });
  it('never auto-approves server requests and does not confuse them with replies',async()=>{
    const {rpc,messages,events}=transport();
    const promise=rpc.request('thread/start');
    rpc.receive(encode({id:1,method:'item/commandExecution/requestApproval',params:{command:'fixture'}}));
    expect(messages[1]).toEqual({id:1,error:{code:-32601,message:'Server requests are disabled in this probe'}});
    expect(events).toEqual([]);
    rpc.receive(encode({id:1,result:{thread:{id:'fixture'}}}));
    await expect(promise).resolves.toBeTruthy();
    rpc.close();
  });
  it('fails closed on oversized, unmatched or malformed replies',async()=>{
    for(const bytes of [Buffer.alloc(300,65),encode({id:99,result:{}}),Buffer.from('{broken\n'),
      encode({id:1,result:{},error:{code:1,message:'secret'}}),encode({id:1,error:{code:'bad'}})]){
      const {rpc,onClosed}=transport({maxBytes:256});
      const p=rpc.request('initialize');
      const rejection=expect(p).rejects.toThrow();
      rpc.receive(bytes);await rejection;
      expect(rpc.closed).toBe(true);
      expect(onClosed).toHaveBeenCalledTimes(1);
      await expect(rpc.request('thread/start')).rejects.toThrow();
    }
  });
  it('rejects remote errors without exposing raw message or data',async()=>{
    const {rpc}=transport();const p=rpc.request('initialize');
    rpc.receive(encode({id:1,error:{code:-32001,message:'SECRET raw path',data:'credential'}}));
    await expect(p).rejects.toThrow('RPC rejected (-32001)');
    expect(rpc.closed).toBe(false);rpc.close();
  });
  it('times out once, closes pending turns and does not retry',async()=>{
    vi.useFakeTimers();
    try{
      const {rpc,messages,onClosed}=transport({timeoutMs:100});
      const a=rpc.request('initialize'),b=rpc.request('thread/start');
      const ra=expect(a).rejects.toThrow('timed out'),rb=expect(b).rejects.toThrow('timed out');
      await vi.advanceTimersByTimeAsync(100);
      await ra;await rb;
      expect(messages).toHaveLength(2);expect(onClosed).toHaveBeenCalledTimes(1);
      expect(rpc.closed).toBe(true);
    }finally{vi.useRealTimers();}
  });
  it('bounds pending requests and rejects on child exit',async()=>{
    const {rpc,messages}=transport();
    const pending=Array.from({length:16},()=>rpc.request('fixture').catch(e=>e.message));
    await expect(rpc.request('fixture')).rejects.toThrow('Too many');
    rpc.close('Child exited');
    expect(await Promise.all(pending)).toEqual(Array(16).fill('Child exited'));
    expect(messages).toHaveLength(16);
  });
  it('handles fragmented frames at the byte limit and rejects an overrun across chunks',async()=>{
    const result={delta:'کاشی'.repeat(1000)};
    const line=encode({id:1,result});
    const {rpc}=transport({maxBytes:line.length-1});
    const reply=rpc.request('thread/read',{threadId:'fixture'});
    for(const byte of line)rpc.receive(Uint8Array.of(byte));
    await expect(reply).resolves.toEqual(result);
    rpc.receive(line.subarray(0,-1));
    expect(rpc.closed).toBe(false);
    rpc.receive(Buffer.from(' '));
    expect(rpc.closed).toBe(true);
  });

  it('correlates an interrupt and a fresh resume fixture without replaying a turn',async()=>{
    const {rpc,messages,events}=transport();
    const ids={threadId:'fixture',turnId:'one'};
    const interrupted=rpc.request('turn/interrupt',ids);
    rpc.receive(encode({id:1,result:{}}));
    await expect(interrupted).resolves.toEqual({});
    rpc.receive(encode({method:'turn/completed',params:{threadId:ids.threadId,turn:{id:ids.turnId,status:'interrupted'}}}));
    expect(events).toHaveLength(1);
    rpc.close();
    const fresh=transport();
    const params={threadId:ids.threadId,approvalPolicy:'never',sandbox:'read-only'};
    const resumed=fresh.rpc.request('thread/resume',params);
    fresh.rpc.receive(encode({id:1,result:{thread:{id:ids.threadId},sandbox:{type:'readOnly'}}}));
    await expect(resumed).resolves.toMatchObject({thread:{id:ids.threadId}});
    expect([...messages,...fresh.messages]).toEqual([
      {id:1,method:'turn/interrupt',params:ids},{id:1,method:'thread/resume',params},
    ]);
    fresh.rpc.close();
  });
});

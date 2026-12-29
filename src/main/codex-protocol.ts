/** Bounded, fail-closed JSON-RPC/NDJSON transport for a local Codex child.
 * Not an agent API, not an authentication mechanism. Never expose raw transport
 * or unrestricted methods to the renderer. The host chooses allowed operations.
 */
type RecordValue = Record<string, unknown>;
type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };

function object(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function owns(value: RecordValue,key:string) { return Object.hasOwn(value,key); }
function rpcId(value:unknown): value is string|number {
  return typeof value==='string' && value.length<=128 || typeof value==='number' && Number.isSafeInteger(value);
}

export class CodexProtocol {
  private nextId=1;
  private pending=new Map<number,Pending>();
  private buffer:Buffer;
  private buffered=0;
  private failure: Error|undefined;
  private sendLine:(line:string)=>void;
  private onEvent:(method:string,params:unknown)=>void;
  private onClosed:(error:Error)=>void;
  private maxBytes:number;
  private timeoutMs:number;

  constructor(options:{
    sendLine:(line:string)=>void;
    onEvent?:(method:string,params:unknown)=>void;
    onClosed?:(error:Error)=>void;
    maxBytes?:number;
    timeoutMs?:number;
  }){
    this.sendLine=options.sendLine;
    this.onEvent=options.onEvent??(()=>{});
    this.onClosed=options.onClosed??(()=>{});
    this.maxBytes=options.maxBytes??1024*1024;
    this.timeoutMs=options.timeoutMs??15_000;
    if(!Number.isSafeInteger(this.maxBytes)||this.maxBytes<64||this.maxBytes>8*1024*1024 ||
       !Number.isSafeInteger(this.timeoutMs)||this.timeoutMs<1||this.timeoutMs>120_000) throw Error('Invalid RPC bounds');
    this.buffer=Buffer.alloc(this.maxBytes);
  }
  get closed(){return !!this.failure;}
  private transmit(value:RecordValue){
    if(this.failure)throw this.failure;
    const line=JSON.stringify(value)+'\n';
    if(Buffer.byteLength(line)>this.maxBytes)throw Error('Outgoing RPC exceeds limit');
    this.sendLine(line);
  }
  request(method:string,params:RecordValue={}):Promise<unknown>{
    if(this.failure)return Promise.reject(this.failure);
    if(this.pending.size>=16)return Promise.reject(Error('Too many pending RPC requests'));
    if(!method||method.length>128)return Promise.reject(Error('Invalid RPC method'));
    const id=this.nextId++;
    return new Promise((resolve,reject)=>{
      // An uncertain request must not be replayed automatically. Close the
      // transport and invalidate every pending operation if its response is lost.
      const timer=setTimeout(()=>this.close('RPC response timed out'),this.timeoutMs);
      this.pending.set(id,{resolve,reject,timer});
      try{this.transmit({id,method,params});}
      catch{this.close('RPC send failed');}
    });
  }
  notify(method:string,params?:RecordValue){
    if(!method||method.length>128)throw Error('Invalid RPC method');
    try{this.transmit(params===undefined?{method}:{method,params});}
    catch{this.close('RPC notification failed');throw this.failure;}
  }
  receive(chunk:Uint8Array){
    if(this.failure)return;
    const bytes=Buffer.from(chunk.buffer,chunk.byteOffset,chunk.byteLength);
    let offset=0;
    while(offset<bytes.length && !this.failure){
      const newline=bytes.indexOf(10,offset);
      const end=newline===-1?bytes.length:newline;
      const segment=bytes.subarray(offset,end);
      if(this.buffered+segment.length>this.maxBytes){this.close('Incoming RPC exceeds limit');return;}
      // Each incoming byte is copied once, even for one-byte fragments.
      segment.copy(this.buffer,this.buffered);
      this.buffered+=segment.length;
      if(newline===-1)return;
      const line=this.buffer.subarray(0,this.buffered);this.buffered=0;
      offset=end+1;
      if(!line.length)continue;
      try{
        const data:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(line));
        this.message(data);
      }catch{this.close('Invalid RPC frame');}
    }
  }
  private message(value:unknown){
    if(!object(value))throw Error('Invalid frame');
    if(owns(value,'jsonrpc')&&value.jsonrpc!=='2.0')throw Error('Invalid RPC version');
    if(owns(value,'method')){
      if(typeof value.method!=='string'||!value.method||value.method.length>128||
         owns(value,'result')||owns(value,'error'))throw Error('Invalid server method');
      if(owns(value,'id')){
        if(!rpcId(value.id))throw Error('Invalid server ID');
        // CD02 does not grant tool/command/approval access. Unknown server
        // requests get a structured rejection; never execute or auto-approve.
        this.transmit({id:value.id,error:{code:-32601,message:'Server requests are disabled in this probe'}});
      }else this.onEvent(value.method,value.params);
      return;
    }
    if(typeof value.id!=='number'||!Number.isSafeInteger(value.id)||
       owns(value,'result')===owns(value,'error'))throw Error('Invalid RPC response');
    const pending=this.pending.get(value.id);
    if(!pending)throw Error('Unmatched RPC response');
    if(owns(value,'error')){
      if(!object(value.error)||!Number.isSafeInteger(value.error.code)||typeof value.error.message!=='string')
        throw Error('Invalid error response');
    }
    this.pending.delete(value.id);clearTimeout(pending.timer);
    // Do not surface arbitrary remote error content, which may contain secrets.
    if(owns(value,'error'))pending.reject(Error('RPC rejected ('+(value.error as RecordValue).code+')'));
    else pending.resolve(value.result);
  }
  close(reason='RPC transport closed'){
    if(this.failure)return;
    this.failure=Error(reason);
    this.buffer.fill(0);this.buffered=0;this.buffer=Buffer.alloc(0);
    for(const pending of this.pending.values()){
      clearTimeout(pending.timer);pending.reject(this.failure);
    }
    this.pending.clear();
    this.onClosed(this.failure);
  }
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertLocalVisionModel, describeLocalFrames, localVisionStatus } from '../src/main/local-vision';
import { fusionTitle, motionDimensions, motionPreview } from '../src/shared/motion';

afterEach(()=>vi.unstubAllGlobals());
const local={name:'vision:local',size:500_000_000,details:{format:'gguf'}};
function server(entry:unknown=local, detail:unknown={capabilities:['vision']}, response='{"description":"کاشی روی دیوار","tags":["کاشی","کاشی"]}'){
  const fetch=vi.fn(async(url:string, init:RequestInit)=>{
    expect(url.startsWith('http://127.0.0.1:11434/api/')).toBe(true);
    expect(init.redirect).toBe('error');
    return new Response(JSON.stringify(url.endsWith('/tags')?{models:[entry]}:url.endsWith('/show')?detail:{response}));
  });vi.stubGlobal('fetch',fetch);return fetch;
}
describe('free local tools boundaries',()=>{
  it('rejects cloud names before network access and rejects remote or incomplete weight metadata',async()=>{
    const fetch=server();await expect(assertLocalVisionModel('qwen:cloud')).rejects.toThrow();expect(fetch).not.toHaveBeenCalled();
    server({...local,remote_host:'example.com'});await expect(assertLocalVisionModel(local.name)).rejects.toThrow();
    server({...local,size:undefined});await expect(assertLocalVisionModel(local.name)).rejects.toThrow();
    server(local,{capabilities:['vision'],remote_model:'remote'});await expect(assertLocalVisionModel(local.name)).rejects.toThrow();
    server(local,{capabilities:['completion']});await expect(assertLocalVisionModel(local.name)).rejects.toThrow();
  });
  it('keeps local model suggestions separate and sanitizes malformed output',async()=>{
    server();expect(await describeLocalFrames(local.name,['fixture'])).toEqual({description:'کاشی روی دیوار',tags:['کاشی']});
    server(local,{capabilities:['vision']},'not json');await expect(describeLocalFrames(local.name,['fixture'])).rejects.toThrow();
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));expect((await localVisionStatus()).available).toBe(false);
  });
  it('escapes untrusted titles in standalone previews and native Fusion exports',()=>{
    const v={title:'عنوان "جدید" \\ </style><script>alert(1)</script>',preset:'pop' as const,ratio:'9:16' as const,seconds:3};
    const html=motionPreview(v);expect(html).not.toContain('<script>');expect(html).toContain('&lt;script&gt;');expect(html).not.toMatch(/https?:\/\//);expect(html).toContain("default-src 'none'");
    const fusion=fusionTitle(v);expect(fusion).toContain('Width=Input{Value=1080}');expect(fusion).toContain('\\"جدید\\"');expect(motionDimensions('4:5')).toEqual([1080,1350]);
    expect(()=>fusionTitle({...v,title:'bad\ntext'})).toThrow();expect(()=>fusionTitle({...v,seconds:0})).toThrow();
  });
});

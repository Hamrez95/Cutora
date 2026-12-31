"""Optional synthetic ASR diagnostic fixture, not a human speech benchmark.
Requires espeakng-loader==0.2.4. eSpeak event times are NOT manual annotations.
Writes only to an explicitly chosen new output directory.
"""
import argparse
import ctypes as c, espeakng_loader as e, wave, json, pathlib
lib=e.load_library()
class Event(c.Structure):
    _fields_=[('type',c.c_int),('uid',c.c_uint),('pos',c.c_int),('length',c.c_int),('ms',c.c_int),('sample',c.c_int),('user',c.c_void_p),('id',c.c_void_p)]
CB=c.CFUNCTYPE(c.c_int,c.POINTER(c.c_short),c.c_int,c.POINTER(Event))
chunks=[]; events=[]
@CB
def cb(wav,n,ev):
    if wav and n: chunks.append(c.string_at(wav,n*2))
    if ev:
        i=0
        while ev[i].type:
            x=ev[i]
            if x.type==1: events.append((x.pos,x.length,x.ms))
            i+=1
    return 0
lib.espeak_Initialize.argtypes=[c.c_int,c.c_int,c.c_char_p,c.c_int]
rate=lib.espeak_Initialize(2,0,str(pathlib.Path(e.get_data_path()).parent).encode(),0)
if rate <= 0 or lib.espeak_SetVoiceByName(b'fa') != 0: raise RuntimeError('Persian voice unavailable')
lib.espeak_SetSynthCallback(cb)
lib.espeak_Synth.argtypes=[c.c_void_p,c.c_size_t,c.c_uint,c.c_int,c.c_uint,c.c_uint,c.c_void_p,c.c_void_p]
lines=[
'کاشی Atlas 60 رو انتخاب کردیم بعد نوبت نصب رسید',
'قبل از نصب دو ردیف کاشی خشک چیدیم تا خط بندها صاف دربیاد',
'برای این دیوار سرامیک مات گرفتیم ولی نور گرم رنگش رو عوض کرد',
'آخر کار فاصله دور شیر آب رو اندازه گرفتیم و نتیجه رو فیلم گرفتیم']
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('output')
args=parser.parse_args()
out=pathlib.Path(args.output).resolve()
out.mkdir(parents=True,exist_ok=False)
reference=[]
for i,line in enumerate(lines):
    chunks.clear();events.clear()
    text=line.encode()+b'\0'
    buf=c.create_string_buffer(text)
    lib.espeak_Synth(buf,len(text),0,1,0,1|0x1000,None,None)
    lib.espeak_Synchronize()
    with wave.open(str(out/f'{i}.wav'),'wb') as w:
        w.setparams((1,2,rate,0,'NONE','not compressed')); w.writeframes(b''.join(chunks))
    (out/f'{i}.json').write_text(json.dumps({'text':line,'events':events},ensure_ascii=False))
    import re
    timed=[]
    for token in re.finditer(r'\S+',line):
        starts=[ms for pos,_,ms in events if pos-1==token.start()]
        if starts: timed.append(dict(text=token.group(),start=min(starts)/1000))
    reference.append(dict(id=str(i),text=line,words=timed))
with wave.open(str(out/'silence.wav'),'wb') as w:
    w.setparams((1,2,16000,0,'NONE','not compressed')); w.writeframes(bytes(16000*2*3))
reference.append(dict(id='silence',text='',words=[]))
(out/'reference.json').write_text(json.dumps(reference,ensure_ascii=False,indent=2),encoding='utf8')
lib.espeak_Terminate()

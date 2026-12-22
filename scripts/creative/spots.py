"""Original 96 BPM plucked tones and impact sounds. No sample library."""
import sys,wave
from pathlib import Path
import numpy as np
root=Path(sys.argv[1])
rate=48000
for name,length,captions,events in [
    ('yalda',20,[(0,3,'یلدا، دانه به دانه'),(9,12,'یک جعبه برای طولانی‌ترین شب'),(15,20,'مزه‌دونه\nطرح مفهومی بسته‌بندی')],[.52,1.3,2.1,3,9.7,10.6]+[12.4+.259*i for i in range(9)]),
    ('renovation',15,[(0,3,'انتخاب کاشی'),(3,4,'پیش از نصب'),(4,10,'چیدمان و نصب'),(11,15,'پس از نصب')],[4.58+.389*i for i in range(15)])]:
    audio=np.zeros(length*rate)
    for i in range(int(length*96/60)):
        t=np.arange(rate)/rate
        j=int(i*rate*60/96)
        freq=[261.63,392,329.63,493.88,220,329.63,440,392][i%8]*(.75 if length==15 else 1)
        tone=(np.sin(2*np.pi*freq*t)+.25*np.sin(4*np.pi*freq*t))*np.exp(-5*t)*np.minimum(1,240*t)
        audio[j:j+rate]+=.11*tone[:len(audio)-j]
    for event in events:
        j=int(event*rate)
        t=np.arange(9600)/rate
        audio[j:j+len(t)]+=.18*np.exp(-30*t)*np.sin(2*np.pi*(176*t-260*t*t))
    audio[-rate:]*=np.linspace(1,0,rate)
    with wave.open(str(root/(name+'.wav')),'wb') as f:
        f.setparams((1,2,rate,0,'NONE',''))
        f.writeframes((audio*32767).astype('<i2').tobytes())
    note=' · بازسازی شبیه‌سازی‌شده' if length==15 else ''
    (root/(name+'.srt')).write_text(''.join(f'{i+1}\n00:00:{a:02},000 --> 00:00:{b:02},000\n{txt}{note}\n\n' for i,(a,b,txt) in enumerate(captions)),encoding='utf8')

from motion import *
files=json.loads(Path('index.json').read_text())['assets']
assert len(set(files))==27
for stem in files:
    data=sp.check_output(['ffmpeg','-v','error','-xerror','-i',stem+'.mov','-vf','alphaextract,scale=64:64','-pix_fmt','gray','-f','rawvideo','-'])
    assert len(data)==50*4096,stem
    for i in range(0,len(data),4096):
        a=data[i:i+4096]
        assert min(a)==0 and max(a)==255 and max(a[:64]+a[-64:]+a[::64]+a[63::64])<12,stem
    assert len(set(data[i:i+4096] for i in range(0,len(data),4096)))>8,stem
    print(stem,'PASS')

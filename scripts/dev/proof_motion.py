"""Render real catalog layers on synthetic video. Use a fresh output directory."""
import sys,json,subprocess
from pathlib import Path
sys.path.insert(0,str((Path(__file__).resolve().parents[1]/'reel-factory')))
import worker as w
fixture, root = [Path(arg).resolve() for arg in sys.argv[1:]]
root.mkdir()
def ff(*a):
 return subprocess.check_output(['ffmpeg','-v','error','-xerror',*map(str,a)])
src=root/'source.mp4'
ff('-f','lavfi','-i','color=c=0x304058:s=360x640:r=25:d=3','-f','lavfi','-i','sine=duration=3','-c:a','aac',src)
h=w.digest_file(src)
inputs=[dict(file=str(src),sha256=h,bytes=src.stat().st_size)]
recipes=json.loads(fixture.read_text(encoding='utf8'))
assert [len(r) for r in recipes]==[2,3,2]
assert all(op.get('concept') is True for r in recipes for op in r)
for name,layers in zip(['plain','guide','data','product'],[[]]+recipes):
 plan=dict(cuts=[dict(source=0,start=0,length=3,frames=75,text="",audio=True)],spec=dict(color='natural',motion='cut',captions=False,style='clean',layers=layers))
 for height in [640,1280]:
  out=root/f'{name}{height}.mp4'
  w.render_story(inputs,plan,out,height)
  ff('-i',out,'-f','null','-')
  pcm=ff('-i',out,'-vn','-f','s16le','-')
  if name=='plain' and height==640:ref=pcm
  assert ref==pcm and w.digest_file(src)==h
  ff('-ss','1','-i',out,'-vf','scale=360:640,crop=360:340:0:0','-frames:v','1',out.with_suffix('.png'))
 print(name,'PASS',flush=True)

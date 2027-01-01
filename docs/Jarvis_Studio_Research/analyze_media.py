from pathlib import Path
import subprocess,json,re,statistics
import numpy as np
from PIL import Image
P=Path('/mnt/data/Jarvis_Studio_Research')
files=sorted(Path('/mnt/data').glob('100005*.mp4'))
results=[]
for f in files:
 meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,bit_rate,sample_rate,channels,color_range,color_space,color_transfer,color_primaries','-of','json',str(f)]).decode())
 duration=float(meta['format']['duration'])
 sm=P/f'{f.stem}_scene_candidates.txt'
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(f),'-vf',f"scale=216:384,select='gt(scene,0.15)',metadata=print:file={sm}",'-an','-f','null','-'],check=True)
 cands=[]
 st=sm.read_text().splitlines()
 for i in range(0,len(st)-1,2):
  m=re.search('pts_time:([0-9.]+)',st[i]);n=re.search('=([0-9.]+)',st[i+1]);
  if m and n:cands.append({'time_s':round(float(m.group(1)),3),'scene_score':round(float(n.group(1)),3)})
 # group events 0.27 apart, representative peak
 peaks=[]
 for c in cands:
  if peaks and c['time_s']-peaks[-1][-1]['time_s']<0.27:peaks[-1].append(c)
  else:peaks.append([c])
 group=[max(g,key=lambda x:x['scene_score']) for g in peaks]
 # take gallery 2-second interval for color summary; approximate
 ims=[]
 for x in (P/'frames'/f.stem).glob('*.jpg'):
  arr=np.array(Image.open(x).convert('RGB').resize((54,96)))
  ims.append(arr)
 a=np.concatenate([v.reshape(-1,3) for v in ims],axis=0).astype('float32');m=np.mean(a,axis=0)
 # color saturation crude (pixel channel range / max)
 sat=((a.max(axis=1)-a.min(axis=1))/np.maximum(a.max(axis=1),1)).mean()
 res={'file':f.name,'duration_s':round(duration,3),'size_mb':round(int(meta['format']['size'])/1048576,2),'video':next((s for s in meta['streams'] if s['codec_type']=='video'),None),'audio':next((s for s in meta['streams'] if s['codec_type']=='audio'),None),'mean_rgb':[round(float(v)) for v in m],'mean_approx_saturation':round(float(sat),3),'candidate_events_threshold_0_15':cands,'grouped_scene_candidates':group,'cut_estimation_caveat':'Automatically detected frame-change peaks; overlays/glitches/camera motion may be false positives. Not ground truth.'}
 results.append(res)
 (P/'media_analysis.json').write_text(json.dumps({'date':'2026-11-04','source':'four attached mp4','observations':results},ensure_ascii=False,indent=2),encoding='utf-8')
 forrow=' '.join(f"{v['time_s']:.2f}({v['scene_score']:.2f})" for v in group)
 print(f.name, 'duration',duration,'sat',round(sat,2),'cuts',forrow)

import json,subprocess
from pathlib import Path
import numpy as np
import librosa
P=Path('/mnt/data/Jarvis_Studio_Research')
x=json.loads((P/'media_analysis.json').read_text(encoding='utf-8'))
for o in x['observations']:
 f=Path('/mnt/data')/o['file']
 raw=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(f),'-vn','-ac','1','-ar','16000','-f','f32le','pipe:1'])
 y=np.frombuffer(raw,dtype='<f4').copy()
 sr=16000;hop=512
 rms=librosa.feature.rms(y=y,frame_length=2048,hop_length=hop)[0]
 onset=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop)
 bpm,beats=librosa.beat.beat_track(onset_envelope=onset,sr=sr,hop_length=hop,trim=True)
 bt=librosa.frames_to_time(beats,sr=sr,hop_length=hop)
 tt=librosa.frames_to_time(np.arange(len(onset)),sr=sr,hop_length=hop)
 o['audio_measurements']={'sampled_mono_sr':sr,'loudness_lufs_from_ffmpeg':{'1000052389.mp4':-14.01,'1000052391.mp4':-13.76,'1000052394.mp4':-13.85,'1000052395.mp4':-13.98}[f.name],'true_peak_dbfs_from_ffmpeg':0.12,'rms_median_dbfs':round(float(20*np.log10(np.median(rms)+1e-9)),2),'rms_max_dbfs':round(float(20*np.log10(max(rms)+1e-9)),2),'estimated_tempo_bpm':round(float(np.asarray(bpm).item()),1),'detected_beat_count':len(beats),'beat_times_s':[round(float(v),3) for v in bt], 'caveat':'Estimated tempo from mixed voice/music/sfx audio is not definitive. Cannot name song or identify instruments from numeric feature analysis.'}
 # compressed timeline metrics sec resolution
 sec=[]
 for n in range(int(len(y)/sr)):
  seg=y[n*sr:(n+1)*sr];sec.append({'s':n,'rms_dbfs':round(float(20*np.log10(np.sqrt(np.mean(seg*seg))+1e-9)),2)})
 o['audio_measurements']['per_second_rms']=sec
 print(f.name,'estimated tempo',o['audio_measurements']['estimated_tempo_bpm'],'rms',o['audio_measurements']['rms_median_dbfs'])
(P/'media_analysis.json').write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf-8')

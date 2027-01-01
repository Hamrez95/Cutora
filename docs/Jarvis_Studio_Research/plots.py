import json
from pathlib import Path
import matplotlib.pyplot as plt
P=Path('/mnt/data/Jarvis_Studio_Research')
a=json.loads((P/'media_analysis.json').read_text(encoding='utf-8'))
for o in a['observations']:
 d=o['duration_s'];events=o['grouped_scene_candidates'];aud=o['audio_measurements']['per_second_rms']
 fig,axs=plt.subplots(2,1,figsize=(13,4.5),sharex=True,gridspec_kw={'height_ratios':[1,1.4]})
 axs[0].stem([e['time_s'] for e in events],[e['scene_score'] for e in events],basefmt=' ')
 axs[0].set_ylim(0,1.08);axs[0].set_ylabel('Frame-change score')
 axs[0].set_title(o['file']+': candidate transitions + audio RMS (NOT verified cuts)')
 axs[1].plot([z['s'] for z in aud],[z['rms_dbfs'] for z in aud],marker='.',linewidth=1)
 axs[1].set_ylabel('RMS dBFS');axs[1].set_xlabel('Time (seconds)')
 axs[1].set_xlim(0,d);axs[1].grid(axis='x',alpha=.3)
 fig.tight_layout();fig.savefig(P/(Path(o['file']).stem+'_analysis_chart.png'),dpi=130)
 plt.close(fig)

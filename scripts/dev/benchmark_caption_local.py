"""Offline diagnostic runner. Requires faster-whisper and psutil in this Python.
Models must already exist locally. No downloads or account access.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]


def whisper_worker(model_dir, audio):
    import numpy as np
    from faster_whisper import WhisperModel
    start = time.perf_counter()
    model = WhisperModel(str(model_dir), device='cpu', compute_type='int8',
                         cpu_threads=4, local_files_only=True)
    loaded = time.perf_counter() - start
    pcm = subprocess.check_output(['ffmpeg','-v','error','-nostdin','-i',str(audio),
        '-t','90.04','-vn','-ac','1','-ar','16000','-f','f32le','-'])
    samples = np.frombuffer(pcm, dtype='<f4')
    segments, _ = model.transcribe(samples, language='fa', word_timestamps=True, beam_size=3, vad_filter=True)
    words = [dict(text=w.word.strip(), start=w.start, end=w.end) for s in segments for w in (s.words or [])]
    print(json.dumps(dict(words=words, loadSeconds=loaded), ensure_ascii=False), flush=True)


def measured(command):
    import psutil
    start = time.perf_counter()
    allowed = {'PATH','SYSTEMROOT','WINDIR','TEMP','TMP','HOME','USERPROFILE','LD_LIBRARY_PATH'}
    env = {k:v for k,v in os.environ.items() if k.upper() in allowed}
    env.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1', PYTHONUTF8='1')
    proc = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
    peak = 0
    while True:
        try:
            parent = psutil.Process(proc.pid)
            processes = [parent, *parent.children(recursive=True)]
            rss = 0
            for p in processes:
                try: rss += p.memory_info().rss
                except (psutil.NoSuchProcess, psutil.AccessDenied): pass
            peak = max(peak, rss)
        except (psutil.NoSuchProcess, psutil.AccessDenied): pass
        try:
            stdout, stderr = proc.communicate(timeout=.05)
            break
        except subprocess.TimeoutExpired:
            if time.perf_counter() - start > 240:
                try:
                    for child in psutil.Process(proc.pid).children(recursive=True):
                        try: child.kill()
                        except (psutil.NoSuchProcess, psutil.AccessDenied): pass
                except (psutil.NoSuchProcess, psutil.AccessDenied): pass
                proc.kill(); proc.communicate()
                raise RuntimeError('Local worker timeout')
    if proc.returncode:
        raise RuntimeError('Local worker failed; exit ' + str(proc.returncode))
    output = stdout.decode('utf8')
    data = json.loads(output[output.index('{'):])
    return data, dict(wallSeconds=time.perf_counter()-start, sampledPeakTreeBytes=peak)


def main():
    if len(sys.argv) == 4 and sys.argv[1] == '--whisper-worker':
        return whisper_worker(Path(sys.argv[2]), Path(sys.argv[3]))
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fixtures',type=Path,required=True,help='directory with reference.json and ID.wav files')
    p.add_argument('--tiny-root',type=Path,required=True,help='verified external TinyASR pack')
    p.add_argument('--whisper-root',type=Path,required=True,help='local faster-whisper model directory')
    p.add_argument('--out',type=Path,required=True,help='new output directory')
    a=p.parse_args()
    fixtures=a.fixtures.resolve(strict=True)
    refs=json.loads((fixtures/'reference.json').read_text(encoding='utf8'))
    ids=[r['id'] for r in refs]
    if len(set(ids))!=len(ids) or not all(isinstance(i,str) and re.fullmatch(r'[A-Za-z0-9_-]{1,64}',i) for i in ids):
        raise ValueError('Invalid fixture IDs')
    digest=hashlib.sha256()
    with (a.whisper_root.resolve(strict=True)/'model.bin').open('rb') as model:
        for chunk in iter(lambda:model.read(1024*1024),b''): digest.update(chunk)
    if digest.hexdigest() != '3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671':
        raise ValueError('Whisper model hash does not match the pinned small model')
    a.out.mkdir(parents=True,exist_ok=False)
    for engine in ('fa','en-fa','whisper'):
        rows=[]; usage={}
        for ident in ids:
            audio=(fixtures/(ident+'.wav')).resolve(strict=True)
            if audio.parent != fixtures: raise ValueError('Invalid fixture path')
            if engine=='whisper':
                command=[sys.executable,str(Path(__file__).resolve()),'--whisper-worker',str(a.whisper_root.resolve(strict=True)),str(audio)]
            else:
                command=['node',str(ROOT/'scripts/dev/probe_tinyasr.mjs'),str(a.tiny_root.resolve(strict=True)),engine,str(audio)]
            result, usage[ident]=measured(command)
            words=result['words']
            rows.append(dict(id=ident,words=words,text=' '.join(w['text'].strip() for w in words)))
            if 'loadSeconds' in result: usage[ident]['loadSeconds']=result['loadSeconds']
        (a.out/(engine+'-hyp.json')).write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
        (a.out/(engine+'-usage.json')).write_text(json.dumps(usage,indent=2),encoding='utf8')

if __name__ == '__main__': main()

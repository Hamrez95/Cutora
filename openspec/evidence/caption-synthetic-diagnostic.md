# Local caption diagnostic · Linux · 2026-12-31

Base a863e908 (#100). This is a **synthetic diagnostic**, not RF10-C acceptance or a recommendation to change the default. No user footage, account, model API or paid service was used. Audio and model weights are not committed.

## Method and limitations
- Four eSpeak NG synthetic Persian sentences (50 whitespace words, including Atlas 60), plus three seconds of silence. The fixture generator uses espeakng-loader 0.2.4. The voice is robotic; pronunciation of the Latin brand and numbers was not independently verified. These scores are not representative of a human Persian speaker.
- Word times are eSpeak events, **not 50 manually annotated speech boundaries**. Start error is computed only for sequence-matched single-token words and is biased toward recognized words. It cannot establish timing quality for missing words. No human correction time or visual review was measured.
- Same local WAV and 16 kHz mono float extraction for each engine. TinyASR pinned revision from [runbook](../runbooks/tinyasr-local.md), verified SHA-256. Whisper: pinned faster-whisper-small revision 536b0662742c02347bc0e980a01041f333bce120, model.bin SHA-256 3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671, CPU int8, 4 threads, beam 3, VAD and word timestamps. No remote inference.
- Normalized scores fold Arabic/Persian yeh and kaf, digits and case, replace punctuation with spaces; CER excludes spaces. Literal scores preserve spelling/case/punctuation. Timing includes cold worker startup, FFmpeg and model load for each clip. Memory is sampled summed process-tree RSS at ~50 ms, not an exact peak; shared pages may be counted twice.

| Engine | Normalized WER / CER | Literal WER / CER | Mean cold speech time | Max sampled RSS | Matched timing words / 50 |
|---|---|---|---:|---:|---:|
| TinyASR fa | 80.0% / 51.9% | 80.0% / 51.9% | 2.46 s | 190 MiB | 12 |
| TinyASR en-fa | 74.0% / 53.6% | 80.0% / 55.8% | 1.55 s | 173 MiB | 13 |
| Whisper small | 60.0% / 22.1% | 62.0% / 24.9% | 4.41 s | 604 MiB | 21 |

All three produced zero words for silence and missed the exact literal Atlas and 60 in the first clip. Matched-word mean absolute start error was 226 / 111 / 26 ms respectively; with so few matches this is not a comparable full-word timing score. The diagnostic favors retaining manual review, not replacing the default.

Environment: Linux, Node 24.24.0, Python 3.12.16, FFmpeg 7.1.6, faster-whisper 1.2.1, ctranslate2 4.9.5, psutil 7.2.2, numpy 2.6.0. No GPU. Two scorer unit tests passed.

## Reproduce locally
Use an external empty workspace, pre-provision the pinned model files as described in the runbook and setup.ps1, and install the optional development dependencies in a separate venv. No model is downloaded by the runner. Replace the paths below with local paths. The fixture output and benchmark output directories must not exist.

```powershell
python -m pip install espeakng-loader==0.2.4 faster-whisper==1.2.1 psutil==7.2.2
python scripts/dev/generate_caption_fixture.py C:/Temp/cutora-fixtures-new
python scripts/dev/benchmark_caption_local.py --fixtures C:/Temp/cutora-fixtures-new --tiny-root C:/Models/tinyasr --whisper-root C:/Models/faster-whisper-small --out C:/Temp/cutora-benchmark-new
python scripts/dev/score_caption_benchmark.py C:/Temp/cutora-fixtures-new/reference.json C:/Temp/cutora-benchmark-new/fa-hyp.json --term Atlas --term 60
python -m unittest discover -s tests -p test_caption_benchmark.py
```

Repeat scoring for en-fa-hyp.json and whisper-hyp.json. Windows runner not yet verified. RF10-C remains open: use consented, independently timed human speech, measure correction effort and review actual subtitles at 360 px on Windows. Do not infer native acceptance from this Linux run.

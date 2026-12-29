"""Local footage assessment/short SDR repair preview. No AI, network, overwrites,
or arbitrary filters. This is a supervised sample helper, not a production grade.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import statistics
import subprocess
import tempfile

MAX_DURATION = 30.0
FFMPEG = "ffmpeg"
FFPROBE = "ffprobe"
PRESETS = json.loads(Path(__file__).with_name("footage_quality_presets.json").read_text(encoding="utf-8"))

def run(args, timeout=120):
    return subprocess.check_output(args, stderr=subprocess.PIPE, timeout=timeout)

def digest(path):
    h = hashlib.sha256()
    with open(path, "rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def probe(path, count=False):
    if path.suffix.lower() not in (".mp4",".mov",".m4v",".mkv"):
        raise ValueError("Select an explicit local MP4, MOV, M4V or MKV clip")
    data = json.loads(run([FFPROBE, "-v", "error", "-protocol_whitelist", "file,pipe", "-format_whitelist","mov,matroska,webm", *(["-count_frames"] if count else []),
        "-show_format", "-show_streams", "-of", "json", str(path)]))
    videos = [s for s in data["streams"] if s["codec_type"] == "video"]
    audios = [s for s in data["streams"] if s["codec_type"] == "audio"]
    if len(videos) != 1 or videos[0].get("disposition",{}).get("attached_pic") or len(audios) > 1:
        raise ValueError("Select one video stream and at most one audio stream")
    v = videos[0]
    duration = float(data["format"].get("duration", 0))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("Invalid media duration")
    return v, audios[0] if audios else None, duration

def assess(path, limit=10):
    v, a, duration = probe(path)
    # Downscaled average luminance is a diagnostic signal, NOT flicker detection:
    # movement, edits and deliberate lighting also change it.
    raw = run([FFMPEG, "-hide_banner", "-v", "error", "-nostdin", "-threads", "1",
        "-protocol_whitelist","file,pipe","-format_whitelist","mov,matroska,webm","-i", str(path), "-t", str(min(duration, limit)), "-map", "0:v:0", "-an",
        "-vf", "scale=160:-2:flags=area,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
        "-f", "null", "-"]).decode("utf-8", "replace")
    y = [float(x) for x in re.findall(r"lavfi\.signalstats\.YAVG=([0-9.]+)", raw)]
    if not y:
        raise ValueError("No decoded luminance samples")
    return {"duration":duration,"sampled_seconds":min(duration,limit),"width":v["width"],"height":v["height"],
        "pix_fmt":v.get("pix_fmt"),"color_transfer":v.get("color_transfer","unknown"),
        "color_primaries":v.get("color_primaries","unknown"),"color_space":v.get("color_space","unknown"),
        "color_range":v.get("color_range","unknown"),"fps":v.get("avg_frame_rate"),"audio":bool(a),
        "sample_frames":len(y),"luma_mean":statistics.mean(y),"luma_stddev":statistics.pstdev(y),
        "luma_adjacent_mean_delta":statistics.mean(abs(a-b) for a,b in zip(y,y[1:])) if len(y)>1 else 0,
        "warning":"Luminance variation is not proof of flicker; inspect actual single shot and color metadata."}

def check_sdr(v, assume_sdr):
    if v.get("pix_fmt") != "yuv420p":
        raise ValueError("This preview supports 8-bit yuv420p SDR only. Preserve HDR/HLG/10-bit and use a reviewed color-managed path.")
    transfer=v.get("color_transfer","unknown")
    if transfer not in ("bt709","smpte170m","bt470bg","iec61966-2-1","unknown","unspecified"):
        raise ValueError("Unsupported transfer; use explicit HDR/color-managed workflow")
    if any(v.get(k) in ("bt2020","bt2020nc","bt2020c") for k in ("color_primaries","color_space")):
        raise ValueError("Wide gamut not supported by this SDR preview")
    if any(v.get(k,"unknown") in ("unknown","unspecified") for k in ("color_transfer","color_primaries","color_space","color_range")) and not assume_sdr:
        raise ValueError("Unknown color metadata; inspect first and explicitly choose --assume-sdr only if confirmed")
    if v.get("color_range","unknown") not in ("tv","mpeg","unknown","unspecified"):
        raise ValueError("Full-range or unsupported range; use reviewed color-managed workflow")
    if v.get("field_order","progressive") not in ("progressive","unknown"):
        raise ValueError("Interlaced source not supported")
    if int(v.get("tags",{}).get("rotate",0)) or any(s.get("rotation",0) for s in v.get("side_data_list",[])):
        raise ValueError("Rotated source not supported by this preview")
    if v.get("sample_aspect_ratio","1:1") not in ("1:1","0:1","N/A"):
        raise ValueError("Non-square pixels require a reviewed workflow")

def bounded(v, low, high, name):
    if not math.isfinite(v) or not low <= v <= high:
        raise ValueError(f"{name} outside safe preview range")
    return v

def filter_chain(args):
    filters=[]
    if args.deflicker:
        if args.deflicker not in (3,5,7,9,15):
            raise ValueError("Use odd deflicker window 3, 5, 7, 9 or 15")
        filters.append(f"deflicker=size={args.deflicker}:mode=am")
    if args.exposure:
        filters.append(f"exposure=exposure={bounded(args.exposure,-.7,.7,'exposure')}")
    if args.temperature is not None:
        filters.append(f"colortemperature=temperature={bounded(args.temperature,4500,8500,'temperature')}")
    if args.contrast!=1 or args.saturation!=1 or args.gamma!=1:
        filters.append(f"eq=contrast={bounded(args.contrast,.85,1.15,'contrast')}:saturation={bounded(args.saturation,.8,1.2,'saturation')}:gamma={bounded(args.gamma,.85,1.2,'gamma')}")
    if args.denoise:
        filters.append("hqdn3d=1.5:1.0:2.0:1.5")
    if args.sharpen:
        filters.append("unsharp=5:5:0.35:5:5:0")
    if args.upscale:
        filters.append("scale=iw*2:ih*2:flags=lanczos")
    if not filters:raise ValueError("Select an explicit correction; do not re-encode unchanged footage")
    return ",".join(filters)

def frames(path):
    data=json.loads(run([FFPROBE,"-v","error","-protocol_whitelist","file,pipe","-format_whitelist","mov,matroska,webm","-select_streams","v:0","-show_frames",
        "-show_entries","frame=best_effort_timestamp_time","-of","json",str(path)]))
    pts=[float(f["best_effort_timestamp_time"]) for f in data["frames"]]
    if not pts or any(not math.isfinite(t) for t in pts) or any(b<=a for a,b in zip(pts,pts[1:])):
        raise ValueError("Unverifiable frame timeline")
    return [t-pts[0] for t in pts]

def pcm_hash(path):
    return run([FFMPEG,"-v","error","-nostdin","-protocol_whitelist","file,pipe","-format_whitelist","mov,matroska,webm","-i",str(path),"-map","0:a:0",
        "-vn","-c:a","pcm_s16le","-f","hash","-hash","sha256","-"]).decode().strip()

def suggest(path, seconds, assume_sdr=False):
    report=assess(path,seconds)
    v,_,_=probe(path)
    try:check_sdr(v,assume_sdr)
    except ValueError as error:
        return {"assessment":report,"preview_supported":False,"reason":str(error),"options":[]}
    # Coarse triage on an average only, never decide a color grade or infer
    # underexposure from a dark subject. Creator inspection remains mandatory.
    first="low-light-soft" if report["luma_mean"]<95 else "natural"
    order=[first,*[key for key in PRESETS if key!=first]]
    return {"assessment":report,"preview_supported":True,"recommended_preview":first,
        "reason":"Dark sample: compare gentle lift first" if first=="low-light-soft" else "Compare natural baseline first",
        "options":[{"id":"original","fa":"بدون اصلاح","en":"Original","use":"Review untouched source"},
                   *[{"id":key,**PRESETS[key]} for key in order]],
        "warning":"Suggestions are not approval or a diagnosis. Evaluate a single shot, actual skin/materials and waveform; apply deflicker separately only if verified."}

def apply_preset(args):
    if args.preset is None:return
    # A preset is an explicit choice; do not silently override custom parameters.
    for field,neutral in (("exposure",0),("temperature",None),("contrast",1),("saturation",1),("gamma",1)):
        if getattr(args,field)!=neutral:raise ValueError("Choose a preset or explicit grade controls, not both")
    preset=PRESETS[args.preset]
    for field in ("exposure","temperature","contrast","saturation","gamma"):
        if field in preset:setattr(args,field,preset[field])
    args.denoise=args.denoise or preset.get("denoise",False)
    args.sharpen=args.sharpen or preset.get("sharpen",False)

def preview(args):
    source=Path(args.source).resolve(strict=True)
    target=Path(args.output).absolute()
    if not source.is_file() or target.exists() or target.is_symlink() or target.suffix.lower() not in (".mp4",".mkv"):
        raise ValueError("Use an existing input and a fresh MP4/MKV output")
    if not target.parent.is_dir():
        raise ValueError("Output directory must already exist")
    target=target.parent.resolve(strict=True)/target.name
    if target.exists() or target.is_symlink():
        raise ValueError("Output already exists")
    before_hash=digest(source)
    v,a,duration=probe(source)
    if duration>MAX_DURATION:raise ValueError("Preview helper accepts at most 30 seconds; extract an explicitly selected short shot first")
    check_sdr(v,args.assume_sdr)
    if args.upscale and max(v["width"],v["height"])>1920:
        raise ValueError("2x preview upscale limited to inputs <=1920 pixels per side")
    apply_preset(args)
    chain=filter_chain(args)
    base_frames=frames(source)
    audio_hash=pcm_hash(source) if a else None
    with tempfile.TemporaryDirectory(prefix=".cutora-quality-",dir=target.parent) as temp:
        draft=Path(temp)/("preview"+target.suffix)
        cmd=[FFMPEG,"-n","-hide_banner","-v","error","-nostdin","-threads","1",
             "-protocol_whitelist","file,pipe","-format_whitelist","mov,matroska,webm","-noautorotate","-i",str(source),"-map","0:v:0","-map","0:a:0?","-map_metadata","-1","-map_chapters","-1",
             "-filter_threads","1","-vf",chain,"-c:v","libx264","-pix_fmt","yuv420p","-crf","18",
             "-preset","veryfast","-threads","2","-fps_mode","passthrough","-c:a","copy"]
        for key,flag in (("color_primaries","-color_primaries"),("color_transfer","-color_trc"),("color_space","-colorspace"),("color_range","-color_range")):
            if v.get(key) not in (None,"unknown","unspecified"):cmd.extend([flag,v[key]])
        if draft.suffix==".mp4":cmd.extend(["-movflags","+faststart"])
        run(cmd+[str(draft)],timeout=240)
        run([FFMPEG,"-v","error","-xerror","-nostdin","-protocol_whitelist","file,pipe","-format_whitelist","mov,matroska,webm","-i",str(draft),"-f","null","-"],timeout=120)
        out_v,out_a,out_duration=probe(draft)
        out_pts=frames(draft)
        if len(base_frames)!=len(out_pts) or max(abs(x-y) for x,y in zip(base_frames,out_pts))>.006:
            raise ValueError("Frame timeline changed or could not be verified")
        if abs(duration-out_duration)>.10 or bool(a)!=bool(out_a):raise ValueError("Media duration or audio track changed")
        if a and (pcm_hash(draft)!=audio_hash or a.get("channels")!=out_a.get("channels") or a.get("sample_rate")!=out_a.get("sample_rate")):
            raise ValueError("Decoded audio changed")
        if a:
            before=float(a.get("start_time",0))-float(v.get("start_time",0))
            after=float(out_a.get("start_time",0))-float(out_v.get("start_time",0))
            if abs(before-after)>.05:raise ValueError("Audio/video start alignment changed")
        expected=(v["width"]*(2 if args.upscale else 1),v["height"]*(2 if args.upscale else 1))
        if (out_v["width"],out_v["height"])!=expected:raise ValueError("Unexpected output dimensions")
        for key in ("color_primaries","color_transfer","color_space","color_range"):
            if v.get(key) not in (None,"unknown","unspecified") and out_v.get(key)!=v[key]:
                raise ValueError("Known color metadata changed: "+key)
        if digest(source)!=before_hash:raise ValueError("Source changed during render")
        original=assess(source); corrected=assess(draft); out_hash=digest(draft)
        # Exclusive publication, never overwrite, same-volume atomic hard link when
        # available. On filesystems denying links, exclusive copy and hash; incomplete
        # files are never reported as accepted previews.
        try:
            os.link(draft,target)
        except FileExistsError:raise
        except OSError:
            with open(draft,"rb") as src, open(target,"xb") as dst:
                shutil.copyfileobj(src,dst);dst.flush();os.fsync(dst.fileno())
        if digest(target)!=out_hash:raise ValueError("Published preview checksum mismatch; do not use")
        return {"source_sha256":before_hash,"preview_sha256":out_hash,"preset":args.preset,"filters":chain,"frame_count":len(out_pts),
                "pcm_sha256":audio_hash,"source":original,"preview":corrected,
                "claim":"Supervised SDR preview only. Review actual motion, skin, materials and artifacts before approval."}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_subparsers(dest="action",required=True)
    p=modes.add_parser("inspect");p.add_argument("source");p.add_argument("--seconds",type=float,default=10)
    p=modes.add_parser("suggest");p.add_argument("source");p.add_argument("--seconds",type=float,default=10);p.add_argument("--assume-sdr",action="store_true")
    modes.add_parser("presets")
    p=modes.add_parser("preview");p.add_argument("source");p.add_argument("output");p.add_argument("--preset",choices=list(PRESETS))
    p.add_argument("--assume-sdr",action="store_true");p.add_argument("--deflicker",type=int,default=0)
    p.add_argument("--exposure",type=float,default=0);p.add_argument("--temperature",type=int)
    p.add_argument("--contrast",type=float,default=1);p.add_argument("--saturation",type=float,default=1);p.add_argument("--gamma",type=float,default=1)
    p.add_argument("--denoise",action="store_true");p.add_argument("--sharpen",action="store_true");p.add_argument("--upscale",action="store_true")
    args=parser.parse_args()
    try:
        if args.action=="presets":
            result=PRESETS
        elif args.action in ("inspect","suggest"):
            path=Path(args.source).resolve(strict=True)
            if not path.is_file():raise ValueError("Local file required")
            seconds=bounded(args.seconds,1,30,"sample seconds")
            result=assess(path,seconds) if args.action=="inspect" else suggest(path,seconds,args.assume_sdr)
        else:result=preview(args)
        print(json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False))
    except (ValueError,OSError,subprocess.SubprocessError) as error:
        # Never include arbitrary FFmpeg stderr (may contain private paths) in agent-facing output.
        parser.exit(1,f"Quality preview unavailable: {error if isinstance(error,ValueError) else type(error).__name__}\n")

if __name__=="__main__":main()

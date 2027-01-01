"""Cutora's local, versioned Resolve handoff. Only reviewed cuts and generated assets."""
import base64
import math
import random
import struct
import wave
import html
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
import uuid


def dimensions(spec):
    try:
        return {"portrait": (1080, 1920), "landscape": (1920, 1080), "square": (1080, 1080)}[spec.get("aspect", "portrait")]
    except KeyError:
        raise ValueError("Unsupported Resolve aspect") from None


ASSET_NAME = re.compile(r"(?:Shot\d{2}\.mov|Title\d{3}\.(?:mov|png|html)|Build\.lua|story\.json|preview\.mp4|"
                        r"Tap\.wav|OFL\.txt|cover(?:-[123])?\.png|social\.json|captions\.(?:srt|vtt))")


def write_asset_manifest(directory, spec, frames):
    """Portable relative inventory; Resolve still needs the linked media beside the DRP."""
    width, height = dimensions(spec)
    files = []
    for file in sorted(directory.iterdir()):
        if not ASSET_NAME.fullmatch(file.name) or not file.is_file() or file.is_symlink():
            raise ValueError("Unexpected package entry")
        digest = hashlib.sha256()
        with file.open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        files.append(dict(name=file.name, bytes=file.stat().st_size, sha256=digest.hexdigest()))
    if not 1 <= len(files) <= 512:
        raise ValueError("Invalid package size")
    (directory/"resolve-assets.json").write_text(json.dumps(dict(schema=1, aspect=spec.get("aspect","portrait"),
        width=width,height=height,fps=25,frames=frames,files=files),indent=2),encoding="utf8")


def cards(plan):
    spec = plan["spec"]
    items = []
    cursor = 0
    cuts = plan["cuts"]
    chapters = spec.get("chapters", [])
    for n, cut in enumerate(cuts):
        frames = cut["frames"]
        if n == 0 or (chapters and n in (len(cuts)//3, 2*len(cuts)//3)):
            heading = chapters[min(2, n*3//len(cuts))] if chapters else spec["title"]
            items.append((cursor, min(50, frames), heading, 0.16, 2))
        if cut["text"].strip():
            items.append((cursor, min(60, frames), cut["text"], .34, 3))
        for start, end, text in plan.get("speech", {}).get(str(n), []):
            first = max(0, round(start/40))
            last = min(frames, round(end/40))
            if last > first:
                y = {"top": .2, "middle": .5, "bottom": .76}[spec.get("captionPosition", "bottom")]
                items.append((cursor+first, last-first, text, y, 4))
        cursor += frames
    if len(items) > 240:
        raise ValueError("Too many Fusion layers")
    ends = {}
    for start, length, text, y, track in items:
        if start < ends.get(track, 0) or length < 1 or not text.strip():
            raise ValueError("Invalid title timing")
        ends[track] = start + length
    return items


def design(text, font, width=1080, height=1920):
    # Keep RTL shaping in the browser. Highlight a whole word, including its ZWNJ.
    words = text.split()
    key = max(range(len(words)), key=lambda i: len(words[i]))
    body = " ".join(f"<b>{html.escape(w)}</b>" if i == key else html.escape(w)
                    for i, w in enumerate(words))
    size = 76 if len(text) < 24 else 62
    return f"""<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">
<style>@font-face{{font-family:Vazir;src:url(data:font/woff2;base64,{font})}}
html,body{{margin:0;width:{width}px;height:{height}px}}body{{display:grid;place-items:center}}
section{{width:86%;text-align:center;font:{size}px/1.55 Vazir,sans-serif;color:#fffbf1;
-webkit-text-stroke:3px #1a1715;paint-order:stroke fill;
text-shadow:0 4px 14px #161419c0,0 1px 4px #141315;overflow-wrap:anywhere}}
b{{font-weight:inherit;display:inline-block;color:#241814;background:#ffc46c;border-radius:18px;
padding:0 18px;text-shadow:none;-webkit-text-stroke:0}}</style><body><section>{body}</section></body></html>"""


def artwork(plan, directory, package):
    from playwright.sync_api import sync_playwright
    font_file = Path(__file__).with_name("Vazir-Bold.woff2")
    if not font_file.exists():
        font_file = Path(__file__).resolve().parents[2] / "src/renderer/assets/fonts/Vazir-Bold.woff2"
    font = base64.b64encode(font_file.read_bytes()).decode("ascii")
    chrome = Path(os.environ["ProgramFiles"]) / "Google/Chrome/Application/chrome.exe"
    width, height = dimensions(plan["spec"])
    preview_scale = 640 / max(width, height)
    layers = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=str(chrome), headless=True,
                                     args=["--disable-background-networking", "--disable-extensions"])
        try:
            page = browser.new_page(viewport={"width": width, "height": height}, offline=True,
                                    device_scale_factor=1 if package else preview_scale)
            page.set_default_timeout(10000)
            for i, (start, length, text, y, track) in enumerate(cards(plan)):
                name = f"Title{i:03d}"
                doc = design(text, font, width, height)
                if package:
                    (directory / (name+".html")).write_text(doc, encoding="utf8")
                page.set_content(doc, wait_until="load")
                page.evaluate("document.fonts.ready")
                page.screenshot(path=str(directory/(name+".png")), omit_background=True)
                layers.append((name, start, length, y, track))
        finally:
            browser.close()
    return layers


def tap():
    # A short, dry mechanical transient. The remainder of the five frames is silent.
    noise = random.Random(4)
    result = bytearray()
    for sample in range(9600):
        t = sample / 48000
        impact = .55 * noise.uniform(-1, 1) * math.exp(-t*210)
        body = .45 * math.sin(2*math.pi*370*t) * math.exp(-t*85)
        result.extend(struct.pack("<h", round(6553 * (impact + body))))
    return bytes(result)


def write_clicks(path, frames, positions):
    effect = tap()
    with wave.open(str(path), "wb") as stream:
        stream.setparams((1, 2, 48000, 0, "NONE", ""))
        at = 0
        for frame in positions:
            stream.writeframes(b"\0" * ((frame-at)*3840))
            stream.writeframes(effect)
            at = frame+5
        stream.writeframes(b"\0" * ((frames-at)*3840))


def compose_preview(plan, video):
    # Same assets and frame clocks as the native Fusion edit, at review resolution.
    with tempfile.TemporaryDirectory(prefix=".amber-", dir=video.parent) as tmp:
        work = Path(tmp)
        layers = artwork(plan, work, False)
        probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=width,height", "-of", "json", str(video)], timeout=15,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)))
        width, height = (probe["streams"][0][k] for k in ("width", "height"))
        full_w, full_h = dimensions(plan["spec"])
        expected = (round(640 * full_w / max(full_w, full_h)), round(640 * full_h / max(full_w, full_h)))
        if (width, height) != expected:
            raise ValueError("Unexpected preview dimensions")
        args = ["ffmpeg", "-v", "error", "-nostdin", "-filter_complex_threads", "1", "-i", str(video)]
        filters = []
        current = "[0:v]"
        for i, (name, start, length, y, _) in enumerate(layers, 1):
            args += ["-i", str(work/(name+".png"))]
            filters.append(f"[{i}:v]scale={width}:{height},format=rgba[art{i}]")
            # A short entrance at the intended anchor. Fusion adds the scale and rotation keys.
            offset = round((y-.5)*height)
            slide = f"+max(0,6-(n-{start}))*3" if length >= 15 else ""
            filters.append(f"{current}[art{i}]overlay=0:'{offset}{slide}':"
                           f"enable='between(n,{start},{start+length-1})'[v{i}]")
            current = f"[v{i}]"
        audio = ["-map", "0:a", "-c:a", "copy"]
        clicks = plan["spec"].get("clicks", [])
        if clicks:
            track = work/"Clicks.wav"
            write_clicks(track, sum(c["frames"] for c in plan["cuts"]), clicks)
            args += ["-i", str(track)]
            filters.append(f"[0:a]volume=0.8[voice];[voice][{len(layers)+1}:a]amix=inputs=2:"
                           "duration=first:normalize=0[mix]")
            audio = ["-map", "[mix]", "-c:a", "aac", "-b:a", "192k"]
        output = work/"review.mp4"
        subprocess.run(args + ["-filter_complex", ";".join(filters), "-map", current, *audio, "-c:v", "libx264", "-preset", "veryfast",
                                "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(output)],
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), timeout=300, check=True)
        os.replace(output, video)


def build_package(plan, inputs, directory, render):
    # Only fixed, generated names are passed to Lua. Titles stay in HTML and pixels.
    width, height = dimensions(plan["spec"])
    # render_story accepts the long edge for portrait/landscape, or the side for square.
    render_size = max(width, height)
    shots = []
    for i, cut in enumerate(plan["cuts"]):
        name = f"Shot{i:02d}"
        spec = dict(plan["spec"], speech=False, captions=False, motion="cut")
        for key in ("fusion", "speechEngine", "style", "chapters", "covers", "social", "coverDesign"):
            spec.pop(key, None)
        spec["shots"] = [spec["shots"][i]]
        render(inputs, dict(spec=spec, cuts=[cut]), directory/(name+".mov"), render_size, editable=True)
        shots.append((name, cut["frames"]))
    layers = artwork(plan, directory, True)
    for name, start, length, y, track in layers:
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-n", "-loop", "1", "-framerate", "25",
                        "-i", str(directory/(name+".png")), "-frames:v", str(length), "-c:v", "qtrle",
                        "-pix_fmt", "argb", str(directory/(name+".mov"))], check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), timeout=60)
    license_file = Path(__file__).with_name("OFL.txt")
    if not license_file.exists():
        license_file = Path(__file__).resolve().parents[2] / "src/renderer/assets/fonts/OFL.txt"
    shutil.copyfile(license_file, directory/"OFL.txt")
    template = Path(__file__).with_name("resolve_story.lua").read_text(encoding="utf8")
    def table(rows):
        return "{" + ",".join("{" + ",".join(json.dumps(v) for v in row) + "}" for row in rows) + "}"
    script = template.replace("@SHOTS@", table(shots)).replace("@LAYERS@", table(layers))
    clicks = plan["spec"].get("clicks", [])
    if clicks:
        write_clicks(directory/"Tap.wav", 5, [0])
    script = script.replace("@CLICKS@", json.dumps(clicks).replace("[", "{").replace("]", "}"))
    script = (script.replace("@ID@", uuid.uuid4().hex[:12]).replace("@MOTION@", plan["spec"]["motion"])
              .replace("@WIDTH@", str(width)).replace("@HEIGHT@", str(height)))
    (directory/"Build.lua").write_text(script, encoding="utf8")
    return shots

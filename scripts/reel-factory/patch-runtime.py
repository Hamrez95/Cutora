"""Apply the Windows adapter to the pinned Reel Factory and Ghost Editor files."""

import json
from pathlib import Path
import sys

root = Path(sys.argv[1]).resolve(strict=True)
rf = root / "rf-win"
ghost = root / "ghost-native"


def edit(file, old, new):
    contents = file.read_text(encoding="utf-8")
    if new and new in contents:
        return
    if old not in contents:
        raise ValueError(f"Unexpected upstream source: {file}")
    file.write_text(contents.replace(old, new, 1), encoding="utf-8")


for file, relative in [(rf / "rf/common.py", "."), (rf / "rf/core/state.py", "..")]:
    edit(file, "import fcntl", f"import sys as _platform\nif _platform.platform == 'win32':\n    from {relative} import winlock as fcntl\nelse:\n    import fcntl")
edit(rf / "rf/common.py", 'env["PATH"] = ":".join', 'env["PATH"] = os.pathsep.join')
edit(rf / "rf/common.py", 'f"{name}.{i}.lock"), "w")', 'f"{name}.{i}.lock"), "a+b")')
state = rf / "rf/core/state.py"
edit(state, '    f = open(P.path(".state.lock"), "w")\n'
     '    try:\n        fcntl.flock(f, fcntl.LOCK_EX)\n        yield\n'
     '    finally:\n        fcntl.flock(f, fcntl.LOCK_UN)\n        f.close()',
     '    with open(P.path(".state.lock"), "a+b") as f:\n'
     '        fcntl.flock(f, fcntl.LOCK_EX)\n        try:\n            yield\n'
     '        finally:\n            fcntl.flock(f, fcntl.LOCK_UN)')
edit(state, '    try:\n        os.kill(pid, 0)',
     '    if os.name == "nt":\n        return fcntl.process_running(pid)\n    try:\n        os.kill(pid, 0)')
edit(rf / "rf/deliver.py", '    for p in ["/Applications',
     '    if os.environ.get("RF_BROWSER") and os.path.isfile(os.environ["RF_BROWSER"]):\n'
     '        return os.environ["RF_BROWSER"]\n    for p in ["/Applications')
edit(rf / "rf/builder.py",
     'lint = subprocess.run([os.path.join(G, "scripts", "hf.sh"), "lint"],',
     'lint = subprocess.run(["node", os.environ["CUTORA_HYPERFRAMES_JS"], "lint"],')
edit(rf / "rf/builder.py", '    m = r.build(P.reel_dir(rid))',
     '    shutil.copyfile(os.environ["CUTORA_GSAP"], os.path.join(R, "assets", "gsap.min.js"))\n'
     '    m = r.build(P.reel_dir(rid))')
edit(ghost / "scripts/finals.py", "import fcntl",
     "import sys as _platform\nif _platform.platform == 'win32':\n"
     "    from rf import winlock as fcntl\nelse:\n    import fcntl")
edit(ghost / "scripts/finals.py", 'vf = "fps=30,format=yuv420p', 'vf = "format=yuv420p')
edit(ghost / "scripts/hf_version.py",
     'return [tool("npx"), "-y", f"hyperframes@{VERSION}", *args]',
     'return ["node", os.environ["CUTORA_HYPERFRAMES_JS"], *args]')
edit(ghost / "scripts/lib/facereel.py", 'GSAP = "https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"',
     'GSAP = "assets/gsap.min.js"')
edit(ghost / "scripts/lib/facereel.py", "        def pick(vals, hi):",
     "        if not ss:\n            return [0, 0, 0, 0]\n\n        def pick(vals, hi):")

(rf / "rf/winlock.py").write_text(Path(__file__).with_name("winlock.py").read_text(encoding="utf-8"), encoding="utf-8")
config_file = rf / "config/local.json"
config_file.write_text(json.dumps({"projects_dir": str(root / "projects"), "render": {"hf_workers": 1}}), encoding="utf-8")
brand_file = rf / "brand/brand.json"
brand = json.loads(brand_file.read_text(encoding="utf-8"))
brand["sound"] = dict.fromkeys(brand["sound"])
brand_file.write_text(json.dumps(brand, ensure_ascii=False), encoding="utf-8")
sfx = ghost / "library/sfx"
sfx.mkdir(exist_ok=True, parents=True)
if not (sfx / "manifest.json").exists():
    (sfx / "manifest.json").write_text("{}", encoding="utf-8")

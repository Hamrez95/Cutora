"""Index only tracked Cutora source. No semantic providers or global hooks."""
import os
from pathlib import Path
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parents[2]
ENV = ROOT / ".tools/graphify"
BIN = ENV / ("Scripts" if os.name == "nt" else "bin")
PY = BIN / ("python.exe" if os.name == "nt" else "python")
VERSION = "0.9.131"


def main():
    os.chdir(ROOT)
    if Path(sys.prefix).resolve() != ENV.resolve():
        if not PY.exists():
            venv.create(ENV, with_pip=True)
        check = "import importlib.metadata as m; print(m.version('graphifyy'))"
        installed = subprocess.run([PY, "-c", check], capture_output=True, text=True)
        if installed.stdout.strip() != VERSION:
            subprocess.run([PY, "-m", "pip", "install", "graphifyy==" + VERSION], check=True)
        return subprocess.call([PY, __file__, *sys.argv[1:]])
    if len(sys.argv) > 1:
        if sys.argv[1] not in ("path", "explain"):
            raise SystemExit("Use no arguments to index, or explain SYMBOL / path A B")
        return subprocess.call([BIN / ("graphify.exe" if os.name == "nt" else "graphify"), *sys.argv[1:]])
    from graphify.extract import extract
    from graphify.build import build_from_json
    from graphify.export import to_json

    tracked = subprocess.check_output(["git", "ls-files", "-z", "--", "src", "scripts", "tests"])
    files = []
    for name in tracked.decode("utf-8").split("\0"):
        p = ROOT / name
        if p.suffix.lower() not in {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py"}:
            continue
        if p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(ROOT):
            files.append(p)
    if not files:
        raise SystemExit("No tracked source files found")
    data = extract(files, root=ROOT, cache_root=ROOT, parallel=False)
    graph = build_from_json(data, root=ROOT, directed=True)
    out = ROOT / "graphify-out"
    out.mkdir(exist_ok=True)
    if not graph or not to_json(graph, {}, str(out / "graph.json"), force=True):
        raise SystemExit("Graph was not written")
    print(f"{len(files)} files, {len(graph)} nodes, {graph.number_of_edges()} edges")


if __name__ == "__main__":
    sys.exit(main())

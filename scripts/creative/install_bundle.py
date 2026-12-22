"""Install the private Creative Library bundle in a dedicated subfolder."""
import argparse
import hashlib
import json
import re
import shutil
import stat
import tempfile
from pathlib import Path

NAME = "Cutora-Assets-03"
GROUPS = ("Cutora-CAL-01", "motion01", "motion3d")
INDEX = "bundle-sha256.json"


def sha(file):
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def checked(root, relative):
    bits = relative.split("/")
    if (len(bits) != 2 or bits[0] not in GROUPS or
            not re.fullmatch(r"[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+", bits[1])):
        raise ValueError("Invalid bundle path")
    path = root.joinpath(*bits)
    if path.resolve(strict=True) != path or not stat.S_ISREG(path.lstat().st_mode):
        raise ValueError("Unexpected file type")
    for item in (path.parent, path):
        if getattr(item.lstat(), "st_file_attributes", 0) & 1024:
            raise ValueError("Reparse point")
    return path


def verify(root, expected):
    for name, digest in expected.items():
        if sha(checked(root, name)) != digest:
            raise ValueError("File changed: " + name)


def apply(source, parent, remove=False):
    source, parent = source.resolve(strict=True), parent.resolve(strict=True)
    target = parent / NAME
    if target.resolve() != target or target == source or target in source.parents:
        raise ValueError("Invalid destination")
    expected = json.loads((source / INDEX).read_text(encoding="utf8"))
    verify(source, expected)
    if target.exists():
        receipt = target / INDEX
        if receipt.resolve() != receipt or sha(receipt) != sha(source / INDEX):
            raise ValueError("Not this bundle")
        verify(target, expected)
        if remove:
            for name in expected:
                checked(target, name).unlink()
            receipt.unlink()
            for group in GROUPS:
                directory = target / group
                if not any(directory.iterdir()):
                    directory.rmdir()
            if not any(target.iterdir()):
                target.rmdir()
    elif remove:
        raise FileNotFoundError(target)
    else:
        with tempfile.TemporaryDirectory(dir=parent) as tmp:
            stage = Path(tmp) / NAME
            stage.mkdir()
            for group in GROUPS:
                (stage / group).mkdir()
            for name in expected:
                shutil.copyfile(checked(source, name), stage / name)
            shutil.copyfile(source / INDEX, stage / INDEX)
            verify(stage, expected)
            stage.rename(target)
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("parent", type=Path)
    parser.add_argument("--remove", action="store_true")
    args = parser.parse_args()
    print(apply(Path(__file__).parent, args.parent, args.remove))

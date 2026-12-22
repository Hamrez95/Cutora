"""Install a verified local copy or remove only its unchanged, pack-owned files."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import shutil
import stat
import tempfile

PACK = 'Cutora-CAL-01'
INDEX = 'checksums.json'


def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def regular(path):
    entry = path.lstat()
    return stat.S_ISREG(entry.st_mode) and not getattr(entry,'st_file_attributes',0) & 1024


def verify(source, expected):
    if not expected or any(Path(name).name != name or name in ('.','..',INDEX)
                           or ':' in name or '/' in name or chr(92) in name for name in expected):
        raise ValueError('Unsafe inventory')
    for name,digest in expected.items():
        path=source/name
        if not regular(path) or sha(path)!=digest:
            raise ValueError('Unverified file: '+name)


def install(source, parent, remove=False):
    source, parent = source.resolve(strict=True), parent.resolve(strict=True)
    target=parent/PACK
    expected=json.loads((source/INDEX).read_text(encoding='utf8'))
    verify(source,expected)
    if target.resolve()==source or target.resolve().parent!=parent or target.resolve()!=target:
        raise ValueError('Invalid destination')
    if remove:
        if not regular(target/INDEX) or sha(target/INDEX)!=sha(source/INDEX):
            raise ValueError('Not this package')
        verify(target,expected)
        for name in expected:
            (target/name).unlink()
        (target/INDEX).unlink()
        if not any(target.iterdir()): target.rmdir()
    elif target.exists():
        verify(target,expected)
        if not regular(target/INDEX) or sha(target/INDEX)!=sha(source/INDEX):
            raise ValueError('Existing inventory does not match')
    else:
        with tempfile.TemporaryDirectory(dir=parent) as tmp:
            stage=Path(tmp)/PACK
            stage.mkdir()
            for name in [*expected,INDEX]:
                shutil.copyfile(source/name,stage/name)
            verify(stage,expected)
            stage.rename(target)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('parent',type=Path)
    parser.add_argument('--remove',action='store_true')
    args=parser.parse_args()
    install(Path(__file__).parent,args.parent,args.remove)

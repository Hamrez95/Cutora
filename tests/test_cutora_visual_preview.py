"""Real FFmpeg clips under a temporary directory, no personal media or cloud calls."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

WORKER = Path(__file__).resolve().parents[1] / "scripts/reel-factory/worker.py"


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg and FFprobe required")
class VisualPreviewTest(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location("cutora_worker", WORKER)
        self.w = importlib.util.module_from_spec(spec)
        with patch.dict(os.environ, {"ProgramFiles": "."}), patch.object(sys, "path", sys.path.copy()), \
                patch.dict(sys.modules, {"rf": Mock(), "rf.common": Mock()}):
            spec.loader.exec_module(self.w)
        self.w.save_json = lambda path, data: Path(path).write_text(json.dumps(data), encoding="utf-8")
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.batch = self.root / "batch"
        self.batch.mkdir()

    def fixture(self, pattern, audio=False):
        file = self.root / "synthetic.mp4"
        cmd = ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", pattern]
        if audio:
            cmd += ["-f", "lavfi", "-i", "sine=frequency=250:duration=4", "-c:a", "aac"]
        subprocess.run(cmd + ["-c:v", "libx264", "-threads", "1", str(file)], check=True)
        return file, {"file": str(file), "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
                      "bytes": file.stat().st_size}

    def streams(self, file):
        return json.loads(subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(file)]))["streams"]

    def test_preview_then_final_for_real_video_without_audio(self):
        file, source = self.fixture("testsrc2=size=320x240:rate=25:duration=4")
        self.w.prepare_visual(source, self.batch, 1)
        preview = self.batch / "preview-01.mp4"
        package = self.batch / "deliverable-01"
        self.assertFalse(package.exists())
        self.assertEqual([(s["width"], s["height"]) for s in self.streams(preview)], [(360, 640)])
        meta = json.loads((self.batch / "project-01.json").read_text())
        self.w.finalize_visual(source, self.batch, 1, meta)
        self.assertEqual([(s["width"], s["height"]) for s in self.streams(package / "reel.mp4")], [(1080, 1920)])
        self.assertTrue((package / "cover.png").is_file())
        self.assertEqual(self.w.digest_file(file), source["sha256"])

    def test_rejects_a_changed_preview_and_preserves_ambient_audio(self):
        _, source = self.fixture("testsrc2=size=320x240:rate=25:duration=4", audio=True)
        self.w.prepare_visual(source, self.batch, 1)
        preview = self.batch / "preview-01.mp4"
        self.assertEqual({s["codec_type"] for s in self.streams(preview)}, {"video", "audio"})
        meta = json.loads((self.batch / "project-01.json").read_text())
        with preview.open("ab") as stream:
            stream.write(b"changed")
        with self.assertRaisesRegex(self.w.NeedsReview, "plan-changed"):
            self.w.finalize_visual(source, self.batch, 1, meta)
        self.assertFalse((self.batch / "deliverable-01").exists())

    def test_black_clip_does_not_produce_a_fake_preview(self):
        _, source = self.fixture("color=black:size=320x240:rate=25:duration=4")
        with self.assertRaisesRegex(self.w.NeedsReview, "visual-unavailable"):
            self.w.prepare_visual(source, self.batch, 1)
        self.assertFalse((self.batch / "preview-01.mp4").exists())

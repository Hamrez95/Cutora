"""Exercise the isolated caption-render pipeline without the Windows renderer."""
import hashlib
import importlib.util
import json
import os
from contextlib import nullcontext
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

WORKER = Path(__file__).resolve().parents[1] / "scripts/reel-factory/worker.py"


class CaptionComparisonTests(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location("cutora_worker", WORKER)
        self.w = importlib.util.module_from_spec(spec)
        import sys
        with patch.dict(os.environ, {"ProgramFiles": "."}), patch.object(sys, "path", sys.path.copy()), \
                patch.dict(sys.modules, {"rf": Mock(), "rf.common": Mock()}):
            spec.loader.exec_module(self.w)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.batch = self.root / "batch"
        self.batch.mkdir()
        original = self.root / "source.mp4"
        original.write_bytes(b"synthetic-original")
        sha = hashlib.sha256(original.read_bytes()).hexdigest()
        self.write(self.batch / "input.json", {"inputs": [{"file": str(original), "sha256": sha, "bytes": original.stat().st_size}]})
        self.write(self.batch / "status.json", {"items": [{"state": "preview-ready", "modelRequests": 1}]})
        self.base = self.root / "cutora-test-01"
        self.w.Project = lambda path: self.Project(self.root / path)
        self.w.load_json = lambda path: json.loads(Path(path).read_text(encoding="utf-8"))
        self.w.save_json = self.write
        self.w.slot = lambda *_: nullcontext()
        self.plan = {"segments": [[1, 7]], "captions": {"karaoke": True}}
        rel = self.base / "reels/r01"
        self.write(self.base / "project.json", {"fps": 25})
        self.write(rel / "plan.json", self.plan)
        self.write(rel / "project/build/edl_map.json", {"shots": [11, 12]})
        assets = rel / "project/assets"
        assets.mkdir()
        (assets / "voice.wav").write_bytes(b"unchanged-voice")
        (rel / "project/index.html").write_bytes(b"original-build")
        (self.batch / "preview-01.mp4").write_bytes(b"original-preview")
        self.write(self.batch / "project-01.json", {
            "previewHash": self.w.digest_file(self.batch / "preview-01.mp4"),
            "buildHash": self.w.digest_file(rel / "project/index.html"),
            "planHash": self.w.digest_file(rel / "plan.json"),
        })
        self.decode_video = self.w.decode_video
        self.w.decode_video = Mock()
        self.w.builder.build = Mock(side_effect=self.assert_variant)
        self.w.render.preview = Mock(side_effect=self.render_variant)
        self.w.make_plan = Mock(side_effect=AssertionError("Model calls are forbidden"))
        self.w.transcribe_local = Mock(side_effect=AssertionError("ASR is forbidden"))
        self.w.cut.cut = Mock(side_effect=AssertionError("Do not cut again"))

    @staticmethod
    def write(path, data):
        file = Path(path)
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(json.dumps(data), encoding="utf-8")

    class Project:
        def __init__(self, path): self.dir = path
        def path(self, *rest): return str(self.dir.joinpath(*rest))
        def reel_dir(self, rid, *rest): return self.path("reels", rid, *rest)
        @property
        def meta(self): return json.loads(Path(self.path("project.json")).read_text())

    def assert_variant(self, project, rid):
        plan = self.w.load_json(project.reel_dir(rid, "plan.json"))
        self.assertEqual(plan["segments"], self.plan["segments"])
        self.assertNotEqual(plan, self.plan)
        self.assertEqual(Path(project.reel_dir(rid, "project/assets/voice.wav")).read_bytes(), b"unchanged-voice")
        self.assertEqual(self.w.load_json(project.reel_dir(rid, "project/build/edl_map.json")), {"shots": [11, 12]})
        Path(project.reel_dir(rid, "project/index.html")).write_bytes(b"variant-build")

    def render_variant(self, project, _rid):
        dst = Path(project.path("preview.mp4"))
        dst.write_bytes(b"variant-preview")
        return dst

    def status(self):
        return self.w.load_json(self.batch / "status.json")["items"][0]

    def test_existing_edit_reused_without_model_or_original_mutation(self):
        for style in ["plain", "color", "plain"]:
            self.w.caption_comparison("test", self.batch, 1, style)
        self.assertEqual(self.w.builder.build.call_count, 2)
        self.assertEqual(self.status()["modelRequests"], 1)
        self.assertEqual(self.status()["captionComparisons"]["plain"]["state"], "ready")
        self.assertEqual((self.batch / "preview-01.mp4").read_bytes(), b"original-preview")
        self.assertEqual((self.base / "reels/r01/project/index.html").read_bytes(), b"original-build")
        self.assertEqual(self.w.load_json(self.base / "reels/r01/plan.json"), self.plan)
        self.w.make_plan.assert_not_called()
        self.w.transcribe_local.assert_not_called()
        self.w.cut.cut.assert_not_called()

    def test_bad_baseline_and_failed_render_keep_original_state(self):
        original = self.batch / "preview-01.mp4"
        original.write_bytes(b"wrong")
        self.w.caption_comparison("test", self.batch, 1, "plain")
        self.assertEqual(self.status()["captionComparisons"]["plain"]["reason"], "plan-changed")
        self.w.builder.build.assert_not_called()
        original.write_bytes(b"original-preview")
        self.w.render.preview.side_effect = RuntimeError("Renderer failed")
        self.w.caption_comparison("test", self.batch, 1, "color")
        self.assertEqual(self.status()["captionComparisons"]["color"]["state"], "failed")
        self.assertEqual(self.status()["state"], "preview-ready")
        self.assertFalse((self.batch / "preview-01-caption-color.mp4").exists())

    def test_selected_snapshot_only_and_duplicate_approval(self):
        self.w.caption_comparison("test", self.batch, 1, "color")
        entry = self.status()["captionComparisons"]["color"]
        self.w.deliver.master.side_effect = lambda p, rid: p.path("master.mp4")

        def final(p, rid):
            self.assertEqual(self.w.load_json(p.reel_dir(rid, "plan.json"))["captions"]["mode"], "color")
            Path(p.path("master.mp4")).write_bytes(b"selected-master")

        self.w.render.final.side_effect = final
        self.w.export_comparison("test", self.batch, 1, "color", "a" * 64)
        self.w.render.final.assert_not_called()
        for _ in range(2):
            self.w.export_comparison("test", self.batch, 1, "color", entry["renderHash"])
        self.assertEqual((self.batch / "deliverable-01-caption-color/reel.mp4").read_bytes(), b"selected-master")
        self.w.render.final.assert_called_once()
        self.assertEqual(self.status()["state"], "preview-ready")
        self.assertEqual(self.status()["modelRequests"], 1)
        self.w.make_plan.assert_not_called()

    def test_snapshot_tampering_blocks_final(self):
        self.w.caption_comparison("test", self.batch, 1, "fill")
        entry = self.status()["captionComparisons"]["fill"]
        next(self.batch.glob("snapshot-*/reels/r01/project/assets/voice.wav")).write_bytes(b"changed")
        self.w.export_comparison("test", self.batch, 1, "fill", entry["renderHash"])
        self.assertEqual(self.status()["captionComparisons"]["fill"]["reason"], "plan-changed")
        self.w.render.approve.assert_not_called()

    @unittest.skipUnless(__import__("shutil").which("ffmpeg"), "needs FFmpeg")
    def test_real_clean_video_with_audio(self):
        import subprocess
        assets = self.base / "reels/r01/project/assets"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=360x640:r=25:d=5",
                        "-c:v", "libx264", "-threads", "2", str(assets / "plate.mp4")], check=True)
        if os.environ.get("CUTORA_SYNTHETIC_WAV"):
            (assets / "voice.wav").write_bytes(Path(os.environ["CUTORA_SYNTHETIC_WAV"]).read_bytes())
        else:
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=d=5",
                            str(assets / "voice.wav")], check=True)
        self.w.decode_video = self.decode_video
        self.w.caption_comparison("test", self.batch, 1, "clean")
        entry = self.status()["captionComparisons"]["clean"]
        self.assertEqual(entry["state"], "ready")
        self.w.export_comparison("test", self.batch, 1, "clean", entry["renderHash"])
        output = self.batch / "deliverable-01-caption-clean/reel.mp4"
        self.decode_video(output)
        pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(output), "-map", "0:a:0",
                                       "-f", "s16le", "-"])
        self.assertTrue(any(pcm))
        self.w.make_plan.assert_not_called()
        self.w.transcribe_local.assert_not_called()
        self.w.builder.build.assert_not_called()
        self.assertEqual(self.status()["modelRequests"], 1)

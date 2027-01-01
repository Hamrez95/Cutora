"""Synthetic only. Run with the Reel Factory venv and CUTORA_REEL_ROOT set."""
import json
import unittest
from unittest.mock import patch

import worker

ACCESS = {"model": "fixture", "token": "synthetic-only"}
ROWS = [{"text": "نمونه", "s": 0, "e": 5}, {"text": "پایان", "s": 6, "e": 10}]


class StorySelectionTests(unittest.TestCase):
    def test_mixed_fps_respects_every_cut_boundary(self):
        import subprocess
        from tempfile import TemporaryDirectory
        from pathlib import Path
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve(strict=True)
            inputs = []
            for fps, color in [(12, "black"), (30, "white")]:
                file = root / f"{fps}.mp4"
                subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                    f"color={color}:s=90x160:r={fps}:d=3", str(file)], check=True, timeout=15)
                inputs.append(dict(file=str(file), sha256=worker.digest_file(file), bytes=file.stat().st_size))
            spec = dict(color="natural", motion="cut", captions=False)
            cuts = [dict(source=i, start=0, frames=51, length=2.04, audio=False, text="")
                    for i in [0, 1, 0, 1]]
            target = root / "story.mp4"
            worker.render_story(inputs, dict(spec=spec, cuts=cuts), target, 160)
            frames = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(target),
                "-vf", "scale=1:1", "-fps_mode", "passthrough", "-pix_fmt", "gray",
                "-f", "rawvideo", "-"], timeout=15)
            self.assertEqual([i for i, value in enumerate(frames)
                              if (value > 128) != bool((i // 51) % 2)], [])
            self.assertEqual(len(frames), 204)


    def test_sustained_motion_in_each_half_and_locked_approval(self):
        import subprocess
        from tempfile import TemporaryDirectory
        from pathlib import Path
        with TemporaryDirectory() as tmp:
            root = Path(tmp).resolve(strict=True)
            file = root / "motion.mp4"
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                "testsrc2=s=180x320:r=30:d=16", "-vf",
                "drawbox=color=black:t=fill:enable='between(t,3,13)'", str(file)], check=True, timeout=20)
            inputs = [dict(file=str(file), sha256=worker.digest_file(file), bytes=file.stat().st_size)]
            shot = dict(source=0, part="first", seconds=2, text="")
            spec = dict(pace="normal", color="natural", motion="cut", captions=False, shots=[shot])
            self.assertEqual(worker.story_plan(inputs, spec)["cuts"][0]["start"], 3)
            spec["smart"] = True
            first = worker.story_plan(inputs, spec)["cuts"][0]
            self.assertLessEqual(first["start"], 1)
            self.assertEqual(first["pick"], "visual")
            shot["part"] = "last"
            plan = worker.story_plan(inputs, spec)
            cut = plan["cuts"][0]
            self.assertGreaterEqual(cut["start"], 13)
            self.assertLessEqual(cut["start"] + cut["length"], 16)
            with patch.object(worker, "visual_scores", side_effect=AssertionError("reranked")):
                self.assertEqual(worker.story_plan(inputs, spec, [cut]), plan)
                with self.assertRaisesRegex(worker.NeedsReview, "plan-changed"):
                    worker.story_plan(inputs, spec, [dict(cut, start=7)])
                shot["offset"] = 0
                manual = worker.story_plan(inputs, spec)["cuts"][0]
                self.assertEqual((manual["start"], manual["pick"]), (8, "manual"))
            self.assertTrue(worker.visual_window(file)["samples"] > 0)
            spec["shots"] = [dict(source=0, part="all", seconds=2, text="", avoidStart=0)]
            recut = worker.story_plan(inputs, spec)
            self.assertGreaterEqual(recut["cuts"][0]["start"], 13)
            self.assertEqual(recut["cuts"][0]["length"], 2)
            with patch.object(worker, "visual_scores", side_effect=AssertionError("reranked")):
                self.assertEqual(worker.story_plan(inputs, spec, recut["cuts"]), recut)
                with self.assertRaisesRegex(worker.NeedsReview, "plan-changed"):
                    worker.story_plan(inputs, spec, [dict(recut["cuts"][0], start=0)])

    def test_recut_skips_the_old_window_and_uses_visual_scores(self):
        with patch.object(worker, "visual_scores", return_value=(2, [40] * 4 + [0] * 4 + [20] * 4 + [0] * 4)):
            self.assertEqual(worker.choose_story_start(None, 0, 200, 50, avoid=0), (100, "visual"))
        with patch.object(worker, "visual_scores", side_effect=OSError):
            self.assertEqual(worker.choose_story_start(None, 0, 200, 50, avoid=100), (0, "unavailable"))
        with self.assertRaises(worker.NeedsReview):
            worker.choose_story_start(None, 0, 55, 50, avoid=0)

    def test_fallback_is_explicit_and_bounded(self):
        with patch.object(worker, "visual_scores", return_value=(2, [0] * 16)) as score:
            self.assertEqual(worker.choose_story_start(None, 0, 200, 50), (75, "similar"))
            self.assertEqual(worker.choose_story_start(None, 0, 50, 50), (0, "whole"))
            self.assertEqual(worker.choose_story_start(None, 0, 4000, 50), (1975, "sparse"))
            score.assert_called_once()
        with patch.object(worker, "visual_scores", return_value=(2, [40] + [0] * 15)):
            self.assertEqual(worker.choose_story_start(None, 0, 200, 50), (75, "similar"))
        with patch.object(worker, "visual_scores", side_effect=OSError):
            self.assertEqual(worker.choose_story_start(None, 0, 200, 50), (75, "unavailable"))


class ShotLabelTests(unittest.TestCase):
    def test_end_exclusive_at_planned_frame(self):
        for frames, end in [(38, "01,520"), (300, "12,000"), (374, "14,960"), (375, "15,000")]:
            self.assertEqual(worker.shot_cue(frames, "Atlas"), f"1\n00:00:00,000 --> 00:00:{end}\nAtlas\n")


class StorySpeechTests(unittest.TestCase):
    @patch.object(worker, "verify_source")
    def test_style_only_reuses_verified_project_words_across_runs(self, verify):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        import sqlite3
        with TemporaryDirectory() as tmp, patch.object(worker, "ROOT", Path(tmp)):
            key = ("hash", 1.0, 50)
            worker.cached_words("a", key, [(1000, 1520, "کاشی")])
            shot = dict(audio=True, source=0, start=1.0, frames=50, sha256="hash")
            for color in ("natural", "warm"):
                plan = dict(cuts=[shot], spec=dict(color=color))
                self.assertEqual(worker.story_speech([{}], plan, {}, None, "a"), {"0": [[0, 520, "کاشی"]]})
            self.assertEqual(verify.call_count, 2)
            self.assertIsNone(worker.cached_words("b", key))
            for changed in [("other", 1.0, 50), ("hash", 1.04, 50), ("hash", 1.0, 49)]:
                self.assertIsNone(worker.cached_words("a", changed))
            db = sqlite3.connect(Path(tmp, "story-words.sqlite3"))
            with db:
                db.execute("UPDATE clips SET words='bad json'")
            db.close()
            self.assertIsNone(worker.cached_words("a", key))

    def test_story_headings_use_fixed_designs_and_reject_ass_commands(self):
        text = "انتخاب کاشی"
        designs = [worker.title_art(text, 1080, 1920, i, 2) for i in range(3)]
        self.assertEqual(len(set(designs)), 3)
        for art in designs:
            self.assertIn(text, art)
            self.assertEqual(art.count("Dialogue:"), 1)
        with self.assertRaisesRegex(worker.NeedsReview, "story-cover"):
            worker.title_art(r"{\pos(0,0)}", 1080, 1920, 0, 2)

    def test_short_prefix_joins_without_crossing_pause_or_cut(self):
        shot = dict(start=0, frames=75)
        cues = worker.speech_phrases([(600, 640, "اول"), (1080, 2240, "شروع می‌کنیم"),
                                      (2960, 3040, "پایان")], shot)
        self.assertEqual(cues, [[600, 2240, "اول شروع می‌کنیم"], [2600, 3000, "پایان"]])
        separate = worker.speech_phrases([(0, 40, "سلام"), (700, 1200, "دوباره")], shot)
        self.assertEqual(separate, [[0, 400, "سلام"], [700, 1200, "دوباره"]])

    def test_partial_words_pause_and_exclusive_boundary(self):
        shot = dict(start=2, frames=50)
        cues = worker.speech_phrases([(1000, 2000, "قبل"), (1800, 2150, "کاشی"),
            (2200, 2500, "Atlas 60"), (3700, 4250, "نصب"), (4000, 4500, "بعد")], shot)
        self.assertEqual(cues, [[0, 500, "کاشی Atlas 60"], [1700, 2000, "نصب"]])
        self.assertIn("00:00:01,700 --> 00:00:02,000", worker.speech_srt(cues))

    @patch.object(worker, "verify_source")
    def test_reorder_with_silence_reuses_timing(self, verify):
        shot = dict(audio=True, source=1, start=1, frames=50, sha256="test")
        silent = dict(audio=False)
        cache = {("test", 1, 50): [(1000, 1600, "کاشی")]}
        for cuts, key in [([silent, shot], "1"), ([shot, silent], "0")]:
            self.assertEqual(worker.story_speech([{}, {}], dict(cuts=cuts), cache, None),
                             {key: [[0, 600, "کاشی"]]})
        with self.assertRaisesRegex(worker.NeedsReview, "no-speech"):
            worker.story_speech([], dict(cuts=[silent]), cache, None)


class ProjectReservations(unittest.TestCase):
    def test_competing_jobs_and_ownership(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        from tempfile import TemporaryDirectory
        from pathlib import Path

        with TemporaryDirectory() as tmp:
            db = Path(tmp, "budget.db")
            barrier = Barrier(2)
            policy = dict(id="tiles", cap=1)

            def race(job):
                barrier.wait(timeout=5)
                try:
                    worker.reserve_project(db, policy, job, 0, 0, 2)
                    return job
                except worker.NeedsReview as error:
                    return str(error)

            with ThreadPoolExecutor(2) as pool:
                results = list(pool.map(race, ["a", "b"]))
            self.assertEqual(results.count("project-budget"), 1)
            winner = next(job for job in results if job in ("a", "b"))
            with self.assertRaisesRegex(worker.NeedsReview, "project-budget"):
                worker.reserve_project(db, dict(id="other", cap=5), winner, 0, 0, 2)
            with self.assertRaisesRegex(worker.NeedsReview, "project-budget"):
                worker.reserve_project(db, dict(id="tiles", cap=None), "fresh", 0, 0, 2)
            other = dict(id="other", cap=5)
            worker.reserve_project(db, other, "fresh", 0, 0, 1)
            with self.assertRaisesRegex(worker.NeedsReview, "plan-budget"):
                worker.reserve_project(db, other, "fresh", 0, 0, 1)

    def test_legacy_unknown_is_not_zero(self):
        row = {}
        with self.assertRaisesRegex(worker.NeedsReview, "plan-budget"):
            worker.reserve_request(None, {"items": [row]}, 0, None)
        self.assertNotIn("modelRequests", row)


class ApprovedVariantTests(unittest.TestCase):
    def test_preview_is_copied_and_rechecked_without_overwrite(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            preview = root / "comparison.mp4"
            preview.write_bytes(b"approved")
            approved = worker.digest_file(preview)
            master = root / "R01 - title.mp4"
            worker.restore_approved_preview(preview, master, approved)
            self.assertEqual((root / "R01 - title (preview).mp4").read_bytes(), b"approved")
            self.assertFalse(master.exists())
            with self.assertRaises(FileExistsError):
                worker.restore_approved_preview(preview, master, approved)
            preview.write_bytes(b"changed")
            with self.assertRaisesRegex(worker.NeedsReview, "plan-changed"):
                worker.restore_approved_preview(preview, root / "other.mp4", approved)


class CleanTimingTests(unittest.TestCase):
    def test_held_plate_and_short_voice_follow_preview(self):
        import subprocess
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import Mock

        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            project = Mock()
            project.reel_dir.return_value = tmp
            for name, source in [("plate.mp4", "testsrc2=s=90x160:r=30:d=1.6"),
                                 ("voice.wav", "sine=d=1"), ("reference.mp4", "color=s=90x160:r=30:d=1.4")]:
                subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", source, str(root / name)],
                               check=True, timeout=15)
            for preview in (True, False):
                output = root / f"{preview}.mp4"
                worker.clean_reel(project, output, root / "reference.mp4", preview)
                durations = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                    "stream=duration", "-of", "csv=p=0", str(output)], timeout=15).splitlines()
                self.assertEqual(len(durations), 2)
                for duration in durations:
                    self.assertAlmostEqual(float(duration), 1.4, delta=0.034)


def completed(ranges):
    draft = {"ranges": ranges, "title": "عنوان", "caption": "متن"}
    part = {"type": "output_text", "text": json.dumps(draft)}
    event = {"type": "response.completed", "response": {
        "status": "completed", "output": [{"type": "message", "content": [part]}]}}
    return b"data: " + json.dumps(event).encode() + b"\n"


class Stream(list):
    status = 200


@patch.object(worker, "ollama_json", side_effect=AssertionError("local fallback"))
@patch.object(worker.http.client, "HTTPSConnection")
class PlanTest(unittest.TestCase):
    def test_edit(self, https, _):
        conn = https.return_value
        conn.getresponse.return_value = Stream([b"event: response.completed", completed([[1, 1], [0, 0]])])
        with patch.object(worker.transcribe, "load_sentences", return_value=ROWS), \
                patch.object(worker.transcribe, "load_tokens", return_value=ROWS):
            plan = worker.make_plan("private-name.mp4", ACCESS)
        self.assertEqual(plan["segments"], [[1, 1], [0, 0]])
        self.assertEqual(conn.request.call_count, 1)
        body = json.loads(conn.request.call_args.args[2])
        self.assertFalse(body["store"])
        self.assertTrue(body["stream"])
        self.assertNotIn("private-name", str(body))
        self.assertNotIn(ACCESS["token"], str(body))
        self.assertEqual(body["model"], ACCESS["model"])

    def test_reject_invalid_or_interrupted(self, https, _):
        for line in (completed([[3, 5]]), completed([[0, 1], [1, 1]]),
                     b'data: {"type":"response.incomplete"}', b'data: {"type":"response.output_text.delta"}'):
            https.return_value.getresponse.return_value = Stream([line])
            with self.assertRaisesRegex(worker.NeedsReview, 'chatgpt-unavailable'):
                worker.chatgpt_plan(ACCESS, ROWS, ROWS)

    def test_limits(self, https, _):
        for status, reason in [(401, "auth"), (403, "auth"), (429, "limit"), (500, "unavailable")]:
            https.return_value.getresponse.return_value.status = status
            with self.assertRaisesRegex(worker.NeedsReview, "chatgpt-" + reason):
                worker.chatgpt_plan(ACCESS, ROWS, ROWS)
        https.return_value.getresponse.return_value = Stream([
            b'data: {"type":"response.failed","code":"subscription_sharing_usage_limit_exceeded"}'])
        with self.assertRaisesRegex(worker.NeedsReview, "chatgpt-limit"):
            worker.chatgpt_plan(ACCESS, ROWS, ROWS)

    def test_silence_no_network(self, https, _):
        with patch.object(worker.transcribe, "load_sentences", return_value=[]), \
                patch.object(worker.transcribe, "load_tokens", return_value=[]), \
                self.assertRaisesRegex(worker.NeedsReview, "no-speech"):
            worker.make_plan(None, ACCESS)
        https.assert_not_called()


if __name__ == "__main__":
    unittest.main()

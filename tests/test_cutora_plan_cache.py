"""Synthetic tests without the Windows runtime, private footage or network."""
import importlib.util
import json
from contextlib import nullcontext
from tempfile import TemporaryDirectory
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

WORKER = Path(__file__).resolve().parents[1] / "scripts/reel-factory/worker.py"


class PlanCacheTest(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location("cutora_worker", WORKER)
        self.w = importlib.util.module_from_spec(spec)
        with patch.dict(os.environ, {"ProgramFiles": "."}), patch.object(sys, "path", sys.path.copy()), \
                patch.dict(sys.modules, {"rf": Mock(), "rf.common": Mock()}):
            spec.loader.exec_module(self.w)
        self.rows = [{"s": 0, "e": 4, "text": "آزمون"}]
        self.words = [{"s": 0, "e": 4}]
        self.w.transcribe.load_sentences.return_value = self.rows
        self.w.transcribe.load_tokens.return_value = self.words
        self.w_original_chatgpt_plan = self.w.chatgpt_plan
        self.w.chatgpt_plan = Mock(return_value=("عنوان", "متن", [[0, 0]]))
        self.cache = {}

    def plan(self, model="a"):
        return self.w.make_plan(None, {"model": model}, self.cache)

    def test_local_queue_pause_resume_cancel_and_replay(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.w.load_json = lambda path: json.loads(Path(path).read_text())
            self.w.slot = lambda *_: nullcontext()
            manifest = root / "input.json"
            manifest.write_text(json.dumps({"id": "test", "schema": 1}))
            file = root / "status.json"
            file.write_text(json.dumps({"items": [{"state": s} for s in
                ("delivered", "preview-ready", "planning", "queued", "queued")]}))

            def states():
                return [r["state"] for r in json.loads(file.read_text())["items"]]

            prefix = ["delivered", "preview-ready", "needs-review"]
            with patch.object(self.w, "dispatch") as launch:
                for _ in range(2):
                    self.w.control_queue("test", root, "pause")
                self.assertEqual(states(), prefix + ["paused", "paused"])
                for _ in range(2):
                    self.w.control_queue("test", root, "resume")
                self.assertEqual(states(), prefix + ["queued", "queued"])
                launch.assert_called_once()
                self.w.control_queue("test", root, "pause")
                self.w.control_queue("test", root, "cancel")
                self.w.control_queue("test", root, "resume")
                launch.assert_called_once()
                self.assertEqual(states(), prefix + ["cancelled", "cancelled"])
                manifest.write_text(json.dumps({"id":"test","schema":1,"chatgptModel":"synthetic"}))
                with self.assertRaises(ValueError):
                    self.w.control_queue("test", root, "resume")

    def test_repeat_is_independent_and_batch_scoped(self):
        self.plan()["segments"].clear()
        self.assertEqual(self.plan()["segments"], [[0, 0]])
        self.assertEqual(self.w.chatgpt_plan.call_count, 1)
        self.cache = {}
        self.plan()
        self.assertEqual(self.w.chatgpt_plan.call_count, 2)

    def test_model_text_and_timing_invalidate(self):
        self.plan()
        self.plan("b")
        self.rows[0]["text"] = "جدید"
        self.plan()
        self.words[0]["e"] = 3.9
        self.plan()
        self.assertEqual(self.w.chatgpt_plan.call_count, 4)

    def test_errors_not_cached(self):
        self.w.chatgpt_plan.side_effect = self.w.NeedsReview("chatgpt-limit")
        with self.assertRaises(self.w.NeedsReview):
            self.plan()
        self.assertFalse(self.cache)

    def test_local_does_not_reuse_remote(self):
        self.plan()
        with patch.object(self.w, "select_plan", return_value={"local": True}) as local:
            for _ in range(2):
                self.assertTrue(self.w.make_plan(None, None, self.cache)["local"])
            local.assert_called_once()

    def test_usage_is_durable_and_bounded_by_provider(self):
        for model, cap in [("test-model", 1), (None, 2)]:
            with self.subTest(model=model), TemporaryDirectory() as tmp:
                file = Path(tmp) / "status.json"
                batch = {"chatgptModel": model, "items": [{"modelRequests": 0}, {"modelRequests": 0}]}
                for request in range(1, cap + 1):
                    self.w.reserve_request(file, batch, 0)
                    self.assertEqual(json.loads(file.read_text())["items"][0]["modelRequests"], request)
                with self.assertRaisesRegex(self.w.NeedsReview, "plan-budget"):
                    self.w.reserve_request(file, batch, 0)
                self.assertEqual(json.loads(file.read_text())["items"][0]["modelRequests"], cap)
                self.w.reserve_request(file, batch, 1)
                self.assertEqual(batch["items"][1]["modelRequests"], 1)

    def test_cache_hit_does_not_reserve_and_error_does(self):
        reserve = Mock()
        def fake_model(_access, _sentences, _words, reserve):
            reserve()
            return ("عنوان", "متن", [[0, 0]])
        self.w.chatgpt_plan.side_effect = fake_model
        for _ in range(2):
            self.w.make_plan(None, {"model": "a"}, self.cache, reserve)
        reserve.assert_called_once()
        def broken_model(_access, _sentences, _words, reserve):
            reserve()
            raise self.w.NeedsReview("chatgpt-limit")
        self.w.chatgpt_plan.side_effect = broken_model
        with self.assertRaisesRegex(self.w.NeedsReview, "chatgpt-limit"):
            self.w.make_plan(None, {"model": "b"}, self.cache, reserve)
        self.assertEqual(reserve.call_count, 2)
        self.assertEqual(len(self.cache), 1)

    def test_cloud_replay_without_consent_preserves_completed_work(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            status = root / "status.json"
            status.write_text(json.dumps({"items": [
                {"state": "delivered", "modelRequests": 1},
                {"state": "preview-ready"},
                {"state": "planning", "modelRequests": 1},
                {"state": "queued"},
            ]}))
            (root / "input.json").write_text(json.dumps({"schema": 1, "id": "test", "chatgptModel": "test"}))
            with patch.object(self.w, "load_json", side_effect=lambda path: json.loads(Path(path).read_text())), \
                    patch.object(self.w, "slot", return_value=nullcontext()), patch.object(sys, "stdin", Mock(**{"readline.return_value": ""})), \
                    patch.object(self.w, "prepare") as prepare, patch.object(self.w, "chatgpt_plan") as cloud:
                self.w.dispatch("test", root)
                prepare.assert_not_called()
                cloud.assert_not_called()
            self.assertEqual(json.loads(status.read_text())["items"], [
                {"state": "delivered", "modelRequests": 1},
                {"state": "preview-ready"},
                {"state": "needs-review", "reason": "interrupted", "modelRequests": 1},
                {"state": "needs-review", "reason": "chatgpt-auth"},
            ])

    def test_caption_style_is_applied_after_cache_without_new_requests_or_cut_changes(self):
        plan = self.plan()
        variants = [self.w.configure_captions(plan, style) for style in ("plain", "color", "fill")]
        self.assertEqual([v["captions"].get("mode") for v in variants], [None, "color", "fill"])
        self.assertEqual([v["captions"]["karaoke"] for v in variants], [False, True, True])
        self.assertEqual([v["segments"] for v in variants], [plan["segments"]] * 3)
        variants[0]["segments"].clear()
        self.assertEqual(self.plan(), plan)
        self.w.chatgpt_plan.assert_called_once()
        with self.assertRaises(ValueError):
            self.w.configure_captions(plan, "arbitrary")

    def test_reservation_failure_blocks_cloud_http(self):
        real = self.w_original_chatgpt_plan
        with patch.object(self.w.http.client, "HTTPSConnection") as http:
            reserve = Mock(side_effect=self.w.NeedsReview("plan-budget"))
            with self.assertRaisesRegex(self.w.NeedsReview, "plan-budget"):
                real({"model": "test", "token": "synthetic"}, self.rows, self.words, reserve)
            http.assert_not_called()


if __name__ == "__main__":
    unittest.main()

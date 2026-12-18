"""Synthetic tests without the Windows runtime, private footage or network."""
import importlib.util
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
        self.w.chatgpt_plan = Mock(return_value=("عنوان", "متن", [[0, 0]]))
        self.cache = {}

    def plan(self, model="a"):
        return self.w.make_plan(None, {"model": model}, self.cache)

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


if __name__ == "__main__":
    unittest.main()

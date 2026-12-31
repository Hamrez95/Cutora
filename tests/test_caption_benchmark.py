import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('score', Path(__file__).resolve().parents[1] / 'scripts/dev/score_caption_benchmark.py')
score = importlib.util.module_from_spec(spec)
spec.loader.exec_module(score)

class CaptionScoreTest(unittest.TestCase):
    def test_normalization_and_literal_brand(self):
        r = score.score(dict(text='كاشی Atlas ۶۰'), dict(text='کاشی atlas 60'), ['Atlas','60'])
        self.assertEqual(r['wer'], 0)
        self.assertEqual(r['literalTerms']['Atlas'], dict(reference=1,hypothesis=0))
        self.assertEqual(r['literalTerms']['60'], dict(reference=0,hypothesis=1))
    def test_timing_and_silence(self):
        r = score.score(dict(text='سلام', words=[dict(text='سلام',start=1)]),
                        dict(text='سلام', words=[dict(text='سلام',start=1.2)]), [])
        self.assertAlmostEqual(r['meanStartErrorMs'], 200)
        self.assertEqual(score.score(dict(text=''),dict(text='سلام'),[])['silenceInsertions'], 1)

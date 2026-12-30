"""Check actual worker timing for fixed vs explicitly shortened style ranges."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import worker as w
from test_single_story import ffmpeg, probe

class StyleRhythmTest(unittest.TestCase):
    def test_explicit_ranges_are_preserved_until_user_shortens(self):
        with tempfile.TemporaryDirectory(prefix='cutora-style-') as tmp:
            source = Path(tmp) / 'source.mp4'
            ffmpeg('-f','lavfi','-i','testsrc2=size=160x120:rate=25:duration=8',
                   '-c:v','libx264','-pix_fmt','yuv420p',source)
            sha = w.digest_file(source)
            inputs = [dict(file=str(source),sha256=sha,bytes=source.stat().st_size)]
            base = dict(title='Style',aspect='portrait',color='natural',motion='cut',captions=False,
                        shots=[dict(source=0,part='all',text='',offset=0,seconds=8)])
            with patch.object(w, 'run_model', create=True, side_effect=AssertionError('unexpected model call')):
                normal = w.story_plan(inputs,dict(base,pace='normal'))
                quick = w.story_plan(inputs,dict(base,pace='quick'))
                shortened = w.story_plan(inputs,dict(base,pace='quick',
                    shots=[dict(base['shots'][0],seconds=2.4)]))
            self.assertEqual(normal['cuts'][0]['frames'],200)
            self.assertEqual(quick['cuts'][0]['frames'],200)
            self.assertEqual(shortened['cuts'][0]['frames'],60)
            self.assertEqual(shortened['cuts'][0]['start'],0)
            for name, plan, frames in [('normal',normal,200),('quick',quick,200),('short',shortened,60)]:
                target = Path(tmp) / (name + '.mp4')
                w.render_story(inputs, plan, target, 160)
                self.assertEqual(probe(target)['nb_read_frames'],str(frames))
            self.assertEqual(w.digest_file(source),sha)

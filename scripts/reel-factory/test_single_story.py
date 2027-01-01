"""Real single-clip Reel Factory preview/final, without ASR or model calls.
Run in the existing worker environment (FFmpeg and the pinned RF modules).
"""
import json
from pathlib import Path
import subprocess as sp
import tempfile
import unittest
import worker as w


def ffmpeg(*args):
    return sp.check_output(['ffmpeg', '-v', 'error', '-nostdin', *map(str, args)], timeout=90)


def probe(file):
    return json.loads(sp.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
        '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames', '-of', 'json', str(file)]))['streams'][0]


class SingleStoryTest(unittest.TestCase):
    def test_click_track_is_frame_aligned_and_bounded(self):
        import wave
        from resolve_edit import write_clicks
        with tempfile.TemporaryDirectory() as tmp:
            track = Path(tmp)/'tap.wav'
            write_clicks(track, 100, [25, 80])
            with wave.open(str(track), 'rb') as stream:
                self.assertEqual(stream.getnframes(), 192000)
                self.assertEqual(stream.getframerate(), 48000)
                self.assertFalse(any(stream.readframes(25*1920)))
                self.assertTrue(any(stream.readframes(1920)))
                self.assertFalse(any(stream.readframes(54*1920)[4*3840:]))
                self.assertTrue(any(stream.readframes(1920)))

    def test_resolve_story_requires_approval_and_keeps_sources_unchanged(self):
        with tempfile.TemporaryDirectory(prefix='cutora-amber-') as tmp:
            batch = Path(tmp).resolve()
            source = batch / 'original.mp4'
            ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25:duration=3',
                   '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv',
                   '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', source)
            sha = w.digest_file(source)
            spec = dict(title='داستان', aspect='portrait', pace='normal', color='natural', motion='push',
                        captions=True, fusion=True, shots=[dict(source=0, part='all', text='کاشی',
                                                               offset=0, seconds=2)])
            spec['clicks'] = [20]
            spec['social'] = dict(coverFrame=42, caption='', hashtags='', description='')
            manifest = dict(inputs=[dict(file=str(source), sha256=sha, bytes=source.stat().st_size)], stories=[spec])
            status = dict(items=[dict(state='queued')])
            w.prepare_story(batch, manifest, status, batch / 'status.json')
            row = status['items'][0]
            self.assertEqual(row['state'], 'preview-ready', row)
            self.assertEqual(probe(batch / 'preview-01.mp4')['nb_read_frames'], '50')
            dest = batch / 'deliverable-01'
            self.assertFalse(dest.exists())
            w.finalize_story(batch, manifest, 0, row)
            self.assertEqual(row['resolveFrames'], 50)
            inventory = json.loads((dest / 'resolve-assets.json').read_text(encoding='utf8'))
            self.assertIn('Tap.wav', [f['name'] for f in inventory['files']])
            self.assertIn('local clicks={20}', (dest / 'Build.lua').read_text(encoding='utf8'))
            self.assertEqual(row['resolveScriptHash'], w.digest_file(dest / 'Build.lua'))
            self.assertEqual(probe(dest / 'Shot00.mov')['nb_read_frames'], '50')
            self.assertEqual(probe(dest / 'Title001.mov')['nb_read_frames'], '50')
            self.assertIn('کاشی', (dest / 'Title001.html').read_text(encoding='utf8'))
            self.assertNotIn('کاشی', (dest / 'Build.lua').read_text(encoding='utf8'))
            self.assertEqual(w.digest_file(source), sha)
            self.assertFalse((dest / 'Project.drp').exists())
            self.assertEqual(probe(dest / 'cover.png')['width'], 1080)
            self.assertEqual(json.loads((dest / 'social.json').read_text(encoding='utf8'))['coverFrame'], 42)

    def test_amber_repeated_source_uses_disjoint_frames_and_distinct_framing(self):
        with tempfile.TemporaryDirectory(prefix='cutora-amber-cuts-') as tmp:
            batch = Path(tmp).resolve()
            source = batch / 'wide.mp4'
            ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25:duration=4',
                   '-c:v', 'libx264', '-pix_fmt', 'yuv420p', source)
            inputs = [dict(file=str(source), sha256=w.digest_file(source), bytes=source.stat().st_size)]
            shots = [dict(source=0, part='all', text='', offset=n*2, seconds=2, focus=n) for n in (1, 0)]
            spec = dict(title='داستان', aspect='portrait', pace='normal', color='natural', motion='push',
                        captions=False, fusion=True, shots=shots)
            plan = w.story_plan(inputs, spec)
            self.assertEqual([(s['start'],s['focus']) for s in plan['cuts']], [(2,1),(0,0)])
            target = batch / 'preview.mp4'
            w.render_story(inputs, plan, target, 640)
            self.assertEqual(probe(target)['nb_read_frames'], '100')
            shots[1]['offset'] = .04
            with self.assertRaises(w.NeedsReview):
                w.story_plan(inputs, spec)

    def test_preview_then_explicit_final_for_audio_and_silent_sources(self):
        with tempfile.TemporaryDirectory(prefix='cutora-single-story-') as tmp:
            for sound, graded in ((True, False), (False, False), (True, True)):
                batch = Path(tmp).resolve() / f"{sound}-{graded}"
                batch.mkdir()
                source = batch / 'original.mp4'
                audio = ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=3'] if sound else []
                ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25:duration=3', *audio,
                       '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', source)
                sha = w.digest_file(source)
                spec = dict(title='Video edit', aspect='portrait', pace='normal', color='natural', motion='cut',
                            captions=False, shots=[dict(source=0, part='all', text='', offset=0, seconds=3)])
                if graded:
                    spec['grade'] = dict(look='natural',exposure=.05,temperature=None,denoise=False,sharpen=False,deflicker=False,assumeSDR=True)
                manifest = dict(inputs=[dict(file=str(source), sha256=sha, bytes=source.stat().st_size)], stories=[spec])
                status = dict(items=[dict(state='queued')])
                w.prepare_story(batch, manifest, status, batch / 'status.json')
                row = status['items'][0]
                self.assertEqual(row['state'], 'preview-ready', row)
                self.assertEqual(row['modelRequests'], 0)
                if graded:
                    self.assertTrue(row.get('gradeComparison'))
                self.assertEqual(row['cuts'][0]['frames'], 75)
                self.assertEqual(row['cuts'][0]['audio'], sound)
                final = batch / 'deliverable-01' / 'reel.mp4'
                self.assertFalse(final.exists())
                preview = batch / 'preview-01.mp4'
                w.finalize_story(batch, manifest, 0, row)  # worker's explicit approved-final entry point
                for path, height in ((preview, 640), (final, 1920)):
                    w.decode_video(path)
                    self.assertEqual(probe(path), dict(width=height*9//16, height=height, nb_read_frames='75'))
                self.assertEqual(ffmpeg('-i', preview, '-vn', '-f', 's16le', '-'),
                                 ffmpeg('-i', final, '-vn', '-f', 's16le', '-'))
                self.assertTrue((final.parent / 'cover.png').is_file())
                self.assertEqual(w.digest_file(source), sha)


if __name__ == '__main__':
    unittest.main()

"""Synthetic FFmpeg and package contract checks. Does not launch Resolve or Chrome."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import resolve_edit as resolve
import worker as w
from test_single_story import ffmpeg, probe


class ResolveAspects(unittest.TestCase):
    def test_preview_and_package_dimensions(self):
        with tempfile.TemporaryDirectory(prefix='cutora-aspects-') as tmp:
            root=Path(tmp).resolve()
            source=root/'source.mp4'
            ffmpeg('-f','lavfi','-i','testsrc2=size=320x240:rate=25:duration=2',
                   '-c:v','libx264','-pix_fmt','yuv420p',source)
            sha=w.digest_file(source)
            inputs=[dict(file=str(source),sha256=sha,bytes=source.stat().st_size)]
            def art(plan, directory, package):
                ffmpeg('-f','lavfi','-i','color=red:size=32x32','-frames:v','1','-threads','1',directory/'Title000.png')
                return [('Title000',0,50,.16,2)]
            for aspect, full, preview in [('landscape',(1920,1080),(640,360)),('square',(1080,1080),(640,640))]:
                dest=root/aspect; dest.mkdir()
                spec=dict(title='آزمایش',aspect=aspect,pace='normal',color='natural',motion='push',
                          fusion=True,captions=False,shots=[dict(source=0,part='all',text='',offset=0,seconds=2)])
                plan=w.story_plan(inputs,spec)
                with patch.object(resolve,'artwork',art):
                    target=dest/'preview.mp4'
                    w.render_story(inputs,plan,target,640)
                    media=probe(target)
                    self.assertEqual((media['width'],media['height']),preview)
                    self.assertEqual(media['nb_read_frames'],'50')
                    calls=[]
                    def render(_inputs,_plan,path,size,editable=False):
                        calls.append((size,editable))
                        path.write_bytes(b'fixture')
                    resolve.build_package(plan,inputs,dest,render)
                self.assertEqual(calls,[(max(full),True)])
                lua=(dest/'Build.lua').read_text()
                self.assertIn('timelineResolutionWidth="'+str(full[0])+'"',lua)
                self.assertIn('FormatHeight='+str(full[1]),lua)
                self.assertNotIn('@WIDTH@',lua)
                self.assertIn('width:'+str(full[0])+'px;height:'+str(full[1])+'px',resolve.design('تیتر','font',*full))
                self.assertEqual(w.digest_file(source),sha)

    def test_five_clip_plan_keeps_sources_and_titles(self):
        with tempfile.TemporaryDirectory(prefix='cutora-five-aspects-') as tmp:
            root=Path(tmp).resolve()
            inputs=[]
            for n in range(5):
                source=root/f'clip{n}.mp4'
                ffmpeg('-f','lavfi','-i','testsrc2=size=160x120:rate=25:duration=2',
                       '-vf',f'hue=h={n*40}','-c:v','libx264','-pix_fmt','yuv420p',source)
                inputs.append(dict(file=str(source),sha256=w.digest_file(source),bytes=source.stat().st_size))
            for aspect in ('portrait','landscape','square'):
                spec=dict(title='آزمایش',aspect=aspect,pace='normal',color='natural',motion='cut',
                          fusion=True,captions=True,shots=[dict(source=n,part='all',text=f'نما {n}',
                          offset=0,seconds=2) for n in range(5)])
                plan=w.story_plan(inputs,spec)
                self.assertEqual([c['source'] for c in plan['cuts']],list(range(5)))
                self.assertEqual(sum(c['frames'] for c in plan['cuts']),250)
                self.assertEqual([x[0] for x in resolve.cards(plan) if x[4]==3],[0,50,100,150,200])
                self.assertTrue(all(w.digest_file(Path(x['file']))==x['sha256'] for x in inputs))

    def test_relative_asset_inventory(self):
        with tempfile.TemporaryDirectory(prefix='cutora-inventory-') as tmp:
            root=Path(tmp).resolve()
            for name in ('Build.lua','story.json','preview.mp4','Shot00.mov','Title000.mov'):
                (root/name).write_bytes(name.encode())
            resolve.write_asset_manifest(root,dict(aspect='square'),50)
            manifest=json.loads((root/'resolve-assets.json').read_text())
            self.assertEqual((manifest['width'],manifest['height'],manifest['frames']),(1080,1080,50))
            for entry in manifest['files']:
                self.assertEqual(entry['sha256'],w.digest_file(root/entry['name']))
            (root/'unexpected.txt').write_text('not a package asset')
            with self.assertRaises(ValueError): resolve.write_asset_manifest(root,dict(aspect='square'),50)

    def test_invalid_aspect_rejected(self):
        with self.assertRaises(ValueError): resolve.dimensions(dict(aspect='other'))

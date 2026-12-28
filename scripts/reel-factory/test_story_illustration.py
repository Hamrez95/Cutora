"""Synthetic disclosure rendering. Uses real FFmpeg/libass; asset lookup is
isolated to a disposable alpha fixture, not a proof of installed pack hashes."""
import copy
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import worker

def run(*args):
    return subprocess.check_output(["ffmpeg","-v","error","-nostdin",*map(str,args)], timeout=45)

class IllustrationTests(unittest.TestCase):
    def test_intervals_merge_clip_and_align_to_frames(self):
        cues=worker.concept_cues([
            dict(start=.30,end=.9,concept=True),
            dict(start=.88,end=1.5,concept=True),
            dict(start=1.6,end=1.9),
            dict(start=2,end=4,concept=True),
        ], 2400)
        self.assertEqual([x[:2] for x in cues],[[320,1520],[2000,2400]])
        self.assertIn("00:01:01,000 --> 00:01:02,000",
            worker.speech_srt(worker.concept_cues([dict(start=61,end=62,concept=True)],70000)))

    def test_disclosure_visible_even_clean_and_audio_unchanged(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            source=root/"source.mp4"
            run("-f","lavfi","-i","color=c=gray:s=360x640:r=25:d=3",
                "-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=3",
                "-c:v","libx264","-c:a","aac","-shortest",source)
            asset=root/"fixture.mov"
            run("-f","lavfi","-i","color=c=red@0.8:s=64x64:r=25:d=2,format=argb",
                "-c:v","qtrle","-pix_fmt","argb",asset)
            source_hash=worker.digest_file(source)
            inputs=[dict(file=str(source),sha256=source_hash,bytes=source.stat().st_size)]
            layer=dict(id="fixture",sha256=worker.digest_file(asset),start=.4,end=1.6,speed=1,size=.25,x=.8,y=.55,hue=0)
            plan=dict(cuts=[dict(source=0,start=0,length=3,frames=75,text="",audio=True)],
                spec=dict(color="natural",motion="cut",captions=False,style="clean",layers=[layer]))
            annotated=copy.deepcopy(plan)
            annotated["spec"]["layers"][0]["concept"]=True
            for name,height in [("plain",640),("preview",640),("final",1280)]:
                with patch.object(worker,"motion_asset",return_value=asset):
                    worker.render_story(inputs,plan if name=="plain" else annotated,root/(name+".mp4"),height)
            def pcm(name):
                return run("-i",root/(name+".mp4"),"-vn","-f","s16le","-acodec","pcm_s16le","-")
            self.assertEqual(pcm("plain"),pcm("preview"))
            self.assertEqual(pcm("plain"),pcm("final"))
            self.assertEqual(worker.digest_file(source),source_hash)
            def top(name,t):
                return run("-ss",t,"-i",root/(name+".mp4"),"-frames:v","1","-vf",
                           "scale=360:640,crop=360:150:0:0,format=gray","-f","rawvideo","-")
            for name in ("preview","final"):
                before=top(name,.16);during=top(name,.88);after=top(name,2.0)
                # Independent of the lower overlay; text adds visible contrast only in interval.
                self.assertGreater(sum(abs(a-b)>25 for a,b in zip(before,during)),100)
                self.assertLess(sum(abs(a-b)>25 for a,b in zip(before,after)),10)
            self.assertLess(sum(abs(a-b)>25 for a,b in zip(top("plain",.16),top("plain",.88))),10)

if __name__=="__main__":
    unittest.main()

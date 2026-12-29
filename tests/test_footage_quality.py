"""Real, local FFmpeg tests with artificial video and test tones only."""
import hashlib
import os
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT=Path(__file__).resolve().parents[1]/"scripts/dev/footage_quality.py"
spec=importlib.util.spec_from_file_location("footage_quality",SCRIPT)
quality=importlib.util.module_from_spec(spec);spec.loader.exec_module(quality)

def fixture(path,graph,duration):
    subprocess.run(["ffmpeg","-v","error","-nostdin","-f","lavfi","-i",graph,
        "-f","lavfi","-i",f"sine=frequency=440:sample_rate=48000:duration={duration}",
        "-c:v","libx264","-pix_fmt","yuv420p","-color_primaries","bt709","-color_trc","bt709",
        "-colorspace","bt709","-color_range","tv","-c:a","aac","-shortest",str(path)],
        check=True,timeout=40)

def command(*args):
    return subprocess.run([sys.executable,str(SCRIPT),*map(str,args)],capture_output=True,text=True,timeout=90)

class QualityTests(unittest.TestCase):
    def test_persian_catalog_on_legacy_console(self):
        result = subprocess.run([sys.executable, str(SCRIPT), "presets"], capture_output=True,
                                env={**os.environ, "PYTHONIOENCODING":"ascii"}, check=True)
        self.assertEqual(json.loads(result.stdout)["natural"]["fa"], quality.PRESETS["natural"]["fa"])

    def test_reject_actual_10bit_hdr_and_rotated_media(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, hdr, rotated = (root/name for name in ("source.mp4","hdr.mp4","rotated.mp4"))
            fixture(source, "color=gray:s=320x240:r=25:d=1", 1)
            for path, opts, error in [
                (hdr, ["-pix_fmt","yuv420p10le","-c:v","libx264","-color_trc","smpte2084"], "8-bit"),
                (rotated, ["-c","copy"], "Rotated"),
            ]:
                subprocess.run(["ffmpeg","-v","error","-nostdin",*(["-display_rotation","90"] if path == rotated else []),"-i",str(source),*opts,str(path)],check=True)
                with self.assertRaisesRegex(ValueError,error):
                    quality.check_sdr(quality.probe(path)[0], True)

    def test_deflicker_fixture_preserves_frames_and_pcm(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/"flicker.mp4";out=root/"preview.mp4"
            fixture(source,"color=gray:s=320x240:r=25:d=4,geq=lum='70+70*mod(N,2)':cb=128:cr=128",4)
            before=quality.digest(source)
            result=command("preview",source,out,"--assume-sdr","--deflicker",5)
            self.assertEqual(result.returncode,0,result.stderr)
            proof=json.loads(result.stdout)
            self.assertEqual(proof["frame_count"],100)
            self.assertLess(proof["preview"]["luma_stddev"],proof["source"]["luma_stddev"]*.5)
            self.assertLess(proof["preview"]["luma_adjacent_mean_delta"],proof["source"]["luma_adjacent_mean_delta"]*.5)
            self.assertEqual(quality.digest(source),before)
            self.assertEqual(quality.pcm_hash(source),quality.pcm_hash(out))
            target_hash=quality.digest(out)
            refused=command("preview",source,out,"--assume-sdr","--deflicker",5)
            self.assertNotEqual(refused.returncode,0)
            self.assertEqual(quality.digest(out),target_hash)
    def test_combined_sdr_chain(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/"dark.mp4";out=root/"preview.mp4"
            fixture(source,"testsrc2=s=320x240:r=25:d=3,eq=brightness=-0.16,noise=alls=8:allf=t",3)
            before=quality.digest(source)
            result=command("preview",source,out,"--assume-sdr","--exposure",.35,"--temperature",6200,
                "--contrast",1.03,"--gamma",1.1,"--saturation",1.06,"--denoise","--sharpen","--upscale")
            self.assertEqual(result.returncode,0,result.stderr)
            proof=json.loads(result.stdout)
            self.assertEqual(proof["frame_count"],75)
            self.assertGreater(proof["preview"]["luma_mean"],proof["source"]["luma_mean"]+10)
            self.assertEqual((proof["preview"]["width"],proof["preview"]["height"]),(640,480))
            self.assertEqual(quality.digest(source),before)
            self.assertEqual(quality.pcm_hash(source),quality.pcm_hash(out))
            refused=command("preview",source,root/"bad.mp4","--assume-sdr","--exposure",99)
            self.assertNotEqual(refused.returncode,0)
            self.assertFalse((root/"bad.mp4").exists())
    def test_suggest_and_render_five_selectable_styles(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/"dark.mp4"
            fixture(source,"color=gray:s=320x240:r=25:d=2,geq=lum=60:cb=128:cr=128",2)
            result=command("suggest",source,"--assume-sdr","--seconds",2)
            self.assertEqual(result.returncode,0,result.stderr)
            suggested=json.loads(result.stdout)
            self.assertEqual(suggested["recommended_preview"],"low-light-soft")
            self.assertEqual({x["id"] for x in suggested["options"]},{"original",*quality.PRESETS})
            before=quality.digest(source)
            audio=quality.pcm_hash(source)
            hashes=[]
            for key in quality.PRESETS:
                out=root/(key+".mp4")
                result=command("preview",source,out,"--assume-sdr","--preset",key)
                self.assertEqual(result.returncode,0,result.stderr)
                proof=json.loads(result.stdout)
                self.assertEqual(proof["preset"],key)
                self.assertEqual(proof["frame_count"],50)
                self.assertEqual(quality.pcm_hash(out),audio)
                hashes.append(proof["preview_sha256"])
            self.assertGreater(len(set(hashes)),1)
            self.assertEqual(quality.digest(source),before)
            result=command("preview",source,root/"bad.mp4","--assume-sdr","--preset","natural","--exposure",.2)
            self.assertNotEqual(result.returncode,0)
            self.assertFalse((root/"bad.mp4").exists())
    def test_unknown_hdr_and_wide_gamut_refused(self):
        for args in [
            (dict(pix_fmt="yuv420p10le"),True),
            (dict(pix_fmt="yuv420p",color_transfer="arib-std-b67"),True),
            (dict(pix_fmt="yuv420p",color_transfer="smpte2084"),True),
            (dict(pix_fmt="yuv420p",color_primaries="bt2020"),True),
            (dict(pix_fmt="yuv420p"),False),
        ]:
            with self.assertRaises(ValueError):quality.check_sdr(*args)

if __name__=="__main__":unittest.main()

import os,subprocess,sys
from pathlib import Path
out=Path(sys.argv[1])
for i,line in enumerate(["برنامه چطور به پایگاه داده وصل می‌شه؟","مستقیم؟","نه، درخواست رو به اِی پی آی می‌دیم.","سِرور داده رو برمی‌گردونه.","دقیقاً، همین قدر ساده!"]):
    subprocess.run([os.environ["PIPER"],"-m",os.environ["VOICE"],"-f",str(out/f"voice{i}.wav")],input=line.encode(),check=True)

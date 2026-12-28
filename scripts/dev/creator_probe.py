"""Offline RF04/RF06/RF11 feasibility probe. Synthetic fixtures only, no library access."""
import argparse
import base64
import hashlib
from pathlib import Path
import http.client
import json
import math
import re
import time

EMBED = "qwen3-embedding:0.6b"
CHAT = "qwen3.5:4b"
SHOTS = {
    "A": "استادکار چسب را با ماله روی کف پخش می‌کند",
    "B": "نمای نزدیک از شکستن کوکی و بافت داخل آن",
    "C": "جعبه هدیه را با روبان می‌بندیم",
    "D": "در فروشگاه رنگ دو نمونه سرامیک را مقایسه کردیم",
    "E": "مخلوط کردن تخم مرغ و آرد در کاسه",
    "F": "گذاشتن پسته و بادام داخل بسته یلدا",
    "G": "چیدن کاشی و تراز کردن آن روی چسب",
    "H": "خمیر شیرینی را روی سینی داخل فر گذاشتیم",
    "I": "شستن ظرف‌های آشپزی",
    "J": "باز کردن در جعبه خالی قبل از بسته بندی",
    "K": "برچسب روی کارتن کاشی Atlas 60",
    "L": "برچسب روی کارتن کاشی Atlas 80",
}
QUERIES = [
    ("انتخاب کاشی در مغازه", "D"), ("آماده سازی کف پیش از نصب", "A"),
    ("تراز کردن کاشی", "G"), ("Atlas 60", "K"), ("اطلس شصت", "K"),
    ("درست کردن مایه شیرینی", "E"), ("مرحله پخت", "H"),
    ("نمای مغز کوکی", "B"), ("بعد از آشپزی ظرف شستن", "I"),
    ("جعبه خالی", "J"), ("پر کردن با آجیل", "F"), ("روبان هدیه", "C"),
]
# Labels are held out of the model input. Absent footage is deliberate.
BRIEFS = [
    ("مقایسه در مغازه، آماده کردن کف، نصب کاشی، و نمای نهایی اتاق مبله", ["D","A","G","?"]),
    ("آماده کردن مواد کوکی، پخت، نشان دادن بافت، واکنش مهمان", ["E","H","B","?"]),
    ("جعبه خالی، پر کردن با آجیل، بستن هدیه، تحویل به مشتری", ["J","F","C","?"]),
]


def api(endpoint, payload=None):
    # No proxy, redirects, model pulls, credentials, private paths or external endpoint.
    conn = http.client.HTTPConnection("127.0.0.1", 11434, timeout=120)
    try:
        conn.request("GET" if payload is None else "POST", "/api/"+endpoint,
                     None if payload is None else json.dumps(payload),
                     {"Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status != 200:
            raise RuntimeError(f"Local {endpoint}: HTTP {response.status}")
        return json.load(response)
    finally:
        conn.close()


def tokens(text):
    return set(re.findall(r"\w+", text.lower().replace("ي","ی").replace("ك","ک")))


def cosine(a, b):
    return sum(x*y for x,y in zip(a,b,strict=True))/(math.hypot(*a)*math.hypot(*b))


CONTROLS = [
    ("نمای جعبه خالی، تست طعم پسته، چیدن آجیل، گره روبان", ["J","?","F","C"]),
    ("لیبل Atlas 60، پهن کردن چسب، نصب، لیبل Atlas 80", ["K","A","G","L"]),
    ("دماسنج فر، هم زدن مواد، تزئین با شکلات، بافت کوکی", ["?","E","?","B"]),
]


# Separate observations and briefs written after the first comparison.
EXTRA = {
    "R": "نمای کلوزآپ بریدن کیک هویج بدون روکش",
    "T": "ریحانه روی ترازو ۱۵۰ گرم جو دوسر وزن می‌کند",
    "W": "نمای اول از دیوار قدیمی آشپزخانه پیش از تخریب",
    "P": "ظرف پسته خام روی میز چوبی",
    "Z": "پرده جدید را کنار پنجره نگه داشتیم تا اندازه بزنیم",
    "V": "قیمت روی برچسب بسته بادام پانصد گرمی",
    "S": "نقاش لبه دیوار آشپزخانه را با قلم مو رنگ می‌کند",
    "Q": "نمای نزدیک از نمایشگر ترازو با عدد ۱۲۰ گرم آرد",
    "N": "پسته برشته را داخل پاکت می‌ریزیم",
    "U": "نصب میل پرده با دریل کنار پنجره",
}
HOLDOUT = [
    ("دیوار قبل از کار، کندن دیوار، رنگ زدن، نمای خانه تکمیل شده", ["W","?","S","?"]),
    ("وزن کردن ۱۲۰ گرم جو، وزن کردن ۱۵۰ گرم جو، وزن کردن ۱۲۰ گرم آرد، برش کیک", ["?","T","Q","R"]),
    ("پسته خام، لحظه برشته کردن، ریختن پسته بوداده داخل پاکت، بسته شدن پاکت", ["P","?","N","?"]),
    ("اندازه گرفتن پرده، نصب میل پرده، پرده آویخته، قیمت پرده", ["Z","U","?","?"]),
    ("آرد روی ترازو، کیک هویج، قیمت نیم کیلو بادام، پسته خام", ["Q","R","V","P"]),
    ("هزینه کل بازسازی، رضایت مشتری، کالری کیک، فروش محصول", ["?","?","?","?"]),
]


def review_steps(briefs, shots):
    # Different prompt AND schema. Do not interpret this as an isolated model effect.
    labels = ["step1", "step2", "step3", "step4"]
    choice = {"type":"string", "enum":["MISSING", *shots]}
    schema = {"type":"object", "properties":dict.fromkeys(labels,choice),
              "required":labels, "additionalProperties":False}
    for i,(brief,gold) in enumerate(briefs):
        steps = dict(zip(labels,brief.split("، "),strict=True))
        prompt = ("Match each requested step independently to an explicit visual observation. "
                  "If the action, object or exact number is absent, return MISSING for that step. "
                  "Never fill a gap with an unrelated shot. No inference from plausible sequence. "
                  "Example: a parked car does not establish driving.\n"+
                  json.dumps({"observations":shots,"requests":steps},ensure_ascii=False))
        start = time.perf_counter()
        reply = api("chat",dict(model=CHAT, stream=False, think=False, format=schema,
                    messages=[{"role":"user","content":prompt}], keep_alive=0 if i==len(briefs)-1 else "1m",
                    options=dict(temperature=0,seed=42,num_ctx=2048,num_predict=96)))
        data = json.loads(reply["message"]["content"])
        if set(data)!=set(labels) or any(v not in choice["enum"] for v in data.values()):
            raise ValueError("Invalid local reply")
        ids = ["?" if data[k]=="MISSING" else data[k] for k in labels]
        print("review",i+1,ids,"exact",ids==gold,"seconds",round(time.perf_counter()-start,2),flush=True)


def visual(root, negatives=False, explicit=False):
    # Existing Cutora pack fixtures only. No path, labels or filenames in the prompt.
    files = ["gift","laptop","tile","pistachio","phone","mic","server","headphones"]
    if negatives:
        files = ["monitor", "mouse", "bulb", "keyboard"]
    hashes = json.loads((root/"checksums.json").read_text(encoding="utf8"))
    options = ["phone","headphones","gift","tile","pistachio","server","mic","laptop","unknown"]
    schema = {"type":"object","properties":{"object":{"type":"string","enum":options}},
              "required":["object"],"additionalProperties":False}
    prompt = "Identify the main object. If unclear choose unknown."
    if explicit:
        prompt = ("Which exact object is visible? Valid classes: "+", ".join(options[:-1])+
                  ". If it is none of these or unclear, return unknown. Never select a similar class.")
    for i,stem in enumerate(files):
        name = stem+".png"
        data = (root/name).read_bytes()
        if hashlib.sha256(data).hexdigest()!=hashes[name]:
            raise ValueError("Unexpected image")
        start = time.perf_counter()
        reply = api("chat",dict(model=CHAT, stream=False, think=False, format=schema,
                    messages=[{"role":"user","content":prompt,
                               "images":[base64.b64encode(data).decode("ascii")]}],
                    keep_alive=0 if i==len(files)-1 else "1m",
                    options=dict(temperature=0,seed=42,num_ctx=2048,num_predict=48)))
        result = json.loads(reply["message"]["content"])["object"]
        print("image",stem,result,round(time.perf_counter()-start,2),flush=True)


def speech(media, model_path):
    import subprocess
    from faster_whisper import WhisperModel
    import numpy as np

    model = WhisperModel(str(model_path), device="cpu", compute_type="int8", local_files_only=True)
    for name in ("voice1", "voice3", "silence"):
        if name == "silence":
            x = np.zeros(96000, np.float32)
        else:
            pcm = subprocess.check_output(["ffmpeg","-v","error","-nostdin","-i",str(media/(name+".mp4")),
                                           "-ac","1","-ar","16000","-f","s16le","-"], timeout=30)
            x = np.frombuffer(pcm,dtype="<i2").astype("float32")/32768
        for hints in (None, "Atlas, Mazeduneh, Cutora"):
            segments,_ = model.transcribe(x, language="fa", word_timestamps=True, beam_size=3,
                                          vad_filter=True, hotwords=hints)
            print(name, hints, [(round(float(s.start),2), round(float(s.end),2), s.text) for s in segments])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--instruct", action="store_true", help="Compare an English retrieval instruction")
    parser.add_argument("--controls", action="store_true", help="Include mixed missing/present requests")
    parser.add_argument("--review", action="store_true", help="Only run explicit per-step comparison")
    parser.add_argument("--holdout", action="store_true", help="Run the second, independent fixture")
    parser.add_argument("--visual", type=Path, help="Local Cutora-CAL-01 synthetic pack only")
    parser.add_argument("--negatives", action="store_true", help="Only test out-of-list images with --visual")
    parser.add_argument("--explicit", action="store_true", help="State allowed classes and abstention in prompt")
    parser.add_argument("--speech", nargs=2, type=Path, metavar=("SYNTHETIC_DIR", "LOCAL_MODEL"),
                        help="Use synthetic voice1.mp4 and voice3.mp4 only. No Ollama required.")
    args = parser.parse_args()
    if args.speech:
        return speech(*args.speech)
    if (args.negatives or args.explicit) and not args.visual:
        parser.error("--negatives and --explicit need --visual")
    models = {m["name"]:m for m in api("tags")["models"]}
    required = (CHAT,) if args.review or args.holdout or args.visual else (EMBED, CHAT)
    for name in required:
        m = models.get(name, {})
        if m.get("details",{}).get("format") != "gguf" or m.get("remote_host"):
            raise RuntimeError("Missing local GGUF: "+name)
    print("Ollama", api("version")["version"], {n:models[n]["digest"] for n in required})
    if args.visual:
        return visual(args.visual, args.negatives, args.explicit)
    if args.holdout:
        return review_steps(HOLDOUT, EXTRA)
    if args.review:
        return review_steps(BRIEFS + (CONTROLS if args.controls else []), SHOTS)
    start = time.perf_counter()
    prefix = "Instruct: Retrieve a video shot matching the requested action or object.\nQuery: " if args.instruct else ""
    vectors = api("embed", dict(model=EMBED, input=[*SHOTS.values(),*(prefix+q for q,_ in QUERIES)],
                                keep_alive=0, truncate=False))["embeddings"]
    if len(vectors) != len(SHOTS)+len(QUERIES):
        raise ValueError("Incomplete embedding batch")
    print("embedding seconds", round(time.perf_counter()-start,2))
    hits = {m:[0,0] for m in ("lexical","vector","hybrid")}
    for (q, gold), v in zip(QUERIES,vectors[len(SHOTS):],strict=True):
        scores = {}
        for (key, text), other in zip(SHOTS.items(),vectors[:len(SHOTS)],strict=True):
            overlap = len(tokens(q)&tokens(text))/len(tokens(q)|tokens(text))
            sim = cosine(v,other)
            scores[key] = (overlap, sim, sim+overlap)
        result = []
        for j, method in enumerate(hits):
            ranked = sorted(SHOTS, key=lambda k:-scores[k][j])
            # No lexical evidence means abstain. Break positive ties by fixture order.
            if j == 0:
                ranked = [k for k in ranked if scores[k][0]>0]
            result.append("".join(ranked[:3]) or "-")
            for pos, k in enumerate((1,3)):
                hits[method][pos] += gold in ranked[:k]
        print(q, gold, *result)
    print("top1/top3", hits, flush=True)
    schema = {"type":"object","properties":{"shots":{"type":"array","minItems":4,"maxItems":4,
              "items":{"type":"string","enum":[*SHOTS,"?"]}}},"required":["shots"],"additionalProperties":False}
    briefs = BRIEFS + (CONTROLS if args.controls else [])
    for i,(brief,gold) in enumerate(briefs):
        prompt = ("برای هر یک از چهار بخش به ترتیب فقط شناسه نمای مستند را انتخاب کن. "
                  "اگر شاهد نداریم ? بگذار. نما را تکرار نکن.\n"+
                  json.dumps(SHOTS,ensure_ascii=False)+"\n"+brief)
        start = time.perf_counter()
        reply = api("chat",dict(model=CHAT, stream=False, think=False, format=schema,
                    messages=[{"role":"user","content":prompt}], keep_alive=0 if i==len(briefs)-1 else "1m",
                    options=dict(temperature=0,seed=42,num_ctx=2048,num_predict=96)))
        ids = json.loads(reply["message"]["content"])["shots"]
        if not isinstance(ids,list) or len(ids)!=4 or any(v not in [*SHOTS,"?"] for v in ids):
            raise ValueError("Invalid local reply")
        print("brief",i+1,ids,"exact",ids==gold,"seconds",round(time.perf_counter()-start,2),flush=True)


if __name__ == "__main__":
    main()

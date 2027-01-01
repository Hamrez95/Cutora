# Seven-shot 70-second recut preview

Date: 2027-01-02. Built with the original Cutora Electron app on Windows using the existing Cutora profile and local Reel Factory runtime. Reopened the local-story preview matching the saved Persian comment at frame 1749 (69.96 seconds), “کل ویدئو کات هاش خوب نبود دوباه درست کن”. The content-desk review loaded that exact saved note. Its whole-video request proposed 7 of 7 shots for recutting and retained the 70-second story duration. Confirmed “تأیید برش‌ها و ساخت پیش‌نمایش” in the app.

The new local Reel Factory batch is `9cfee427-6d11-403b-aa8c-77ff43e954ac`. Preview artifact, outside the repository:

`A:\workspace\rc85\demo-local\Cutora-ReelFactory\batches\9cfee427-6d11-403b-aa8c-77ff43e954ac\preview-01.mp4`

Every source SHA-256 matched its earlier cut. All seven starts differ, each segment remains 10 seconds, and the order stays the same. Old to new starts in source order are 59.20 → 118.44, 6.24 → 12.52, 2.44 → 4.92, 97.48 → 195.00, 75.76 → 151.56, 2.04 → 4.08, and 10.56 → 0.48 seconds. Picker classifications were sparse for three shots, similar for three, and visual for one. The preview does not claim that every alternate shot scored better visually.

The new preview is H.264 and AAC, 640 × 360, 1,750 video frames at 25 fps, and 70.000 seconds. Full audio and video decode passed. TinyASR produced 18 cues across the seven shots with per-shot counts of 1, 2, 2, 0, 5, 1, and 7. Speech text accuracy and caption timing were not manually checked in this pass.

PASS observed in the original app: historical batch opened, saved comment appeared at 69.96 seconds, all seven shot names were present in the recut review, duration read 70 seconds, and the generated preview player loaded. Preview remains `preview-ready`. No Resolve package or final delivery was approved. No input footage or export was committed to the repository.

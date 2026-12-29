# Native Windows review • 2026-12-30

Base 1dcc2e1a2cfc068bd223d0d739e2f153c0f39c73 (#88). Restricted Windows 10.0.26300 Low Mandatory Level, .NET Framework WPF Framework64/v4.0.30319, Python 3.12.10, bundled FFmpeg 9.0.2. Stock Electron 45.1.0 --version still exits 0x80000003 with fresh profile and no verbose stderr. Application event access denied. Cause unconfirmed. Tk and WPF windows both initialized. No security switches changed.

From A:\workspace\cutora77 with existing isolated [RC87](../status.md) trial including extracted worker, demo-local test runtime, models and four synthetic clips. No installer or modifications to the working library. The worker must match this checkout exactly. No Codex or paid connection.

~~~powershell
$r='A:\workspace\rc87'
& ./scripts/windows-review/build.ps1 -Trial $r -SyntheticTest
$p=Start-Process "$r\Cutora-Test.exe" -ArgumentList '--smoke' -WindowStyle Hidden -PassThru
$p.WaitForExit(30000)
$p.ExitCode
Get-Content "$r\smoke.txt"
& ./scripts/windows-review/build.ps1 -Trial $r
$p=Start-Process "$r\Cutora-Native.exe" -ArgumentList '--smoke' -WindowStyle Hidden -PassThru
$p.WaitForExit(30000)
$p.ExitCode
Get-Content "$r\smoke.txt"
~~~

PASS both exit 0. Hidden WPF window rendered to native-ui.png. MediaElement opened 360x640 and reported position 1.5 s after slider change. Approval disabled after invalidation. Test-only compile flag invokes delivery on synthetic demo instead of clicking a confirmation. Batch demo-local/Cutora-ReelFactory/batches/5a4e85c6-b4f8-4a63-bdc4-51edfefd845d under RC87. Both preview-01.mp4 and deliverable-01/reel.mp4 passed ffmpeg -v error -xerror -i $v -f null -. Matched ffmpeg -v error -i $v -map 0:a -c:a pcm_s16le -f hash -hash sha256 - (33cd32c5155c8ea412e75f5a8525649fed937d594d0a172c1e6a24c5f2b9bf04), all four Get-FileHash results match input.json. Normal build --smoke produced preview only. Normal interactive export checks hashes and requires confirmation.

Next open A:\workspace\rc87\Cutora-Native.exe on desktop, try نمونهٔ چهار کلیپی then ساخت پیش‌نمایش. Visible manual clicks, listening, arbitrary user footage, native speech mode, full Electron UI and clean installation NOT RUN. This trial handles one ordered portrait story at a time. Default duration is up to four seconds per clip from the specified start. No integrated account, catalog tags, chat, motion editor or revision browser. Retain the RC87 directory structure.

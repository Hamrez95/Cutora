param()
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$runtime = Join-Path $env:LOCALAPPDATA 'Cutora-ReelFactory'
$reelCommit = 'e66e50bd9a831aea70f5d3bf5b7714dfd03b323b'
$ghostCommit = 'a87f4005fea4e53a360192d25ff0ce22a512bc2f'
$ghost = Join-Path $runtime 'ghost-native'
$rf = Join-Path $runtime 'rf-win'
$python = Join-Path $runtime 'win-venv/Scripts/python.exe'
$render = Join-Path $runtime 'render-tools'
$browser = Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe'
if (!(Test-Path -LiteralPath $browser -PathType Leaf)) { throw 'Google Chrome is required.' }
Get-Command git,py,node,npm,ffmpeg,ffprobe | Out-Null
New-Item -ItemType Directory -Force $runtime | Out-Null

if (!(Test-Path -LiteralPath (Join-Path $rf '.git'))) {
    git init --quiet $rf
    git -C $rf fetch --quiet --depth 1 https://github.com/ashkanRmk/reel-factory.git $reelCommit
    git -C $rf checkout --quiet --detach FETCH_HEAD
}
if ((git -C $rf rev-parse HEAD).Trim() -ne $reelCommit) {
    throw 'The Reel Factory checkout points to a different commit.'
}
$ghostFiles = @(
    'LICENSE', 'scripts/HF_VERSION', 'scripts/X264_THREADS',
    'scripts/x264.py', 'scripts/hf_version.py', 'scripts/finals.py',
    'scripts/face_track.py', 'scripts/grade_lib.py', 'scripts/render_report.py',
    'scripts/broll_qa.py', 'scripts/lib/facereel.py', 'scripts/lib/plat.py',
    'templates/fonts/jetbrains-mono-latin.woff2', 'templates/fonts/LICENSE-JetBrainsMono.txt'
)
foreach ($file in $ghostFiles) {
    $target = Join-Path $ghost $file
    if (!(Test-Path -LiteralPath $target -PathType Leaf)) {
        New-Item -ItemType Directory -Force (Split-Path -Parent $target) | Out-Null
        curl.exe -fsSL --retry 2 "https://raw.githubusercontent.com/kurbaitaev/ghost-editor/$ghostCommit/$file" -o "$target.download"
        Move-Item -LiteralPath "$target.download" -Destination $target
    }
}
$yunet = Join-Path $ghost 'library/models/face_detection_yunet_2023mar.onnx'
if (!(Test-Path -LiteralPath $yunet -PathType Leaf)) {
    New-Item -ItemType Directory -Force (Split-Path -Parent $yunet) | Out-Null
    curl.exe -fsSL --retry 2 'https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx' -o "$yunet.download"
    Move-Item -LiteralPath "$yunet.download" -Destination $yunet
}
if ((Get-FileHash -LiteralPath $yunet).Hash.ToLowerInvariant() -ne '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4') {
    throw 'The YuNet model SHA-256 did not match the reviewed model.'
}
if (!(Test-Path -LiteralPath $python -PathType Leaf)) { py -3.12 -m venv (Join-Path $runtime 'win-venv') }
& $python -m pip --disable-pip-version-check install faster-whisper==1.2.1 ctranslate2==4.9.3 numpy==2.5.5 opencv-python-headless==5.1.0.95 pillow==13.0.0 playwright==1.66.0
if ((Get-Content (Join-Path $ghost 'scripts/HF_VERSION') -Raw).Trim() -ne '0.8.159') {
    throw 'Unexpected HyperFrames version in Ghost Editor.'
}
npm install --prefix $render --save-exact hyperframes@0.8.159 gsap@3.14.2
$hf = Join-Path $render 'node_modules/hyperframes/bin/hyperframes.mjs'
node $hf telemetry disable
$env:HF_HOME = Join-Path $runtime 'models'
$env:HF_HUB_DISABLE_TELEMETRY = '1'
& $python -c "from huggingface_hub import snapshot_download; snapshot_download('Systran/faster-whisper-small', revision='536b0662742c02347bc0e980a01041f333bce120', allow_patterns=['model.bin','config.json','tokenizer.json','vocabulary.txt'])"
$whisper = Join-Path $env:HF_HOME 'hub/models--Systran--faster-whisper-small/snapshots/536b0662742c02347bc0e980a01041f333bce120/model.bin'
if ((Get-FileHash -LiteralPath $whisper).Hash.ToLowerInvariant() -ne '3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671') {
    throw 'The Whisper model SHA-256 did not match the reviewed model.'
}
& $python -X utf8 (Join-Path $PSScriptRoot 'patch-runtime.py') $runtime
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'worker.py') -Destination (Join-Path $runtime 'cutora-worker.py') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'tinyasr.mjs') -Destination (Join-Path $runtime 'tinyasr.mjs') -Force
Write-Output 'Reel Factory local runtime installed.'

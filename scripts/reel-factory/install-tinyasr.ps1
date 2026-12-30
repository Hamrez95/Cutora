# Install only the optional Persian model into the local Reel Factory runtime.
param([string]$SourceDirectory)
$ErrorActionPreference = 'Stop'
$runtime = Join-Path $env:LOCALAPPDATA 'Cutora-ReelFactory'
$target = Join-Path $runtime 'tinyasr'
if (!(Test-Path -LiteralPath $runtime -PathType Container)) { throw 'Install Reel Factory first.' }
if ((Get-Item -LiteralPath $runtime).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Invalid runtime directory.' }
if (Test-Path -LiteralPath $target) { throw 'TinyASR directory already exists. Verify its files before changing it.' }
Get-Command node.exe | Out-Null
$code = 'https://raw.githubusercontent.com/dkaraush/tinyasr/8bdecc4d2bdd3eb53f3c7961372f8b102ea86dd0/web'
$models = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/fd84d0d9d53869464859e521b7e783ddae89f056/models'
$files = @{
  'tinyasr.wasm' = @($code, 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7')
  'fa.tzf.gz' = @($models, '88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f')
  'silero_vad.onnx.gz' = @($models, '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13')
}
$stage = Join-Path $runtime ('tinyasr-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $stage | Out-Null
foreach ($file in $files.Keys) {
  $destination = Join-Path $stage $file
  if ($SourceDirectory) {
    Copy-Item -LiteralPath (Join-Path $SourceDirectory $file) -Destination $destination
  } else {
    curl.exe --fail --silent --show-error --location --max-time 120 --max-filesize 62914560 -o $destination "$($files[$file][0])/$file"
    if ($LASTEXITCODE) { throw 'TinyASR download failed.' }
  }
  if ((Get-FileHash -LiteralPath $destination).Hash.ToLowerInvariant() -ne $files[$file][1]) {
    throw "TinyASR hash mismatch: $file"
  }
}
[IO.Directory]::Move($stage, $target)
Write-Output 'TinyASR Persian offline model installed.'

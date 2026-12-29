param([Parameter(Mandatory=$true)][string]$Trial,[switch]$SyntheticTest)
$ErrorActionPreference='Stop'
$fx="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$worker=Join-Path $Trial 'expanded\lib\net45\resources\worker.py'
$sha=(Get-FileHash $worker).Hash.ToLowerInvariant()
if ($sha -ne (Get-FileHash "$PSScriptRoot\..\reel-factory\worker.py").Hash.ToLowerInvariant()){throw 'Worker mismatch'}
$identity=Join-Path $Trial 'WorkerIdentity.cs'
[IO.File]::WriteAllText($identity,'class WorkerIdentity {public const string Value="'+$sha+'";}')
$target='Cutora-Native.exe'
$flags=@()
if($SyntheticTest){$target='Cutora-Test.exe';$flags=@('/define:SYNTHETIC_TEST')}
& "$fx\csc.exe" @flags /nologo /target:winexe /platform:x64 /codepage:65001 "/out:$Trial\$target" "/win32icon:$PSScriptRoot\..\..\assets\cutora.ico" "/resource:$PSScriptRoot\Review.xaml,Review.xaml" "/resource:$PSScriptRoot\..\dev\footage_quality_presets.json,looks.json" "/r:$fx\WPF\PresentationCore.dll" "/r:$fx\WPF\WindowsBase.dll" "/r:$fx\WPF\PresentationFramework.dll" /r:System.Xaml.dll /r:System.Web.Extensions.dll "$PSScriptRoot\Review.cs" $identity
if($LASTEXITCODE){throw 'Build failed'}

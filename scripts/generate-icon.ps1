Add-Type -AssemblyName System.Drawing
$assetRoot = Join-Path $PSScriptRoot '../assets'
[IO.Directory]::CreateDirectory($assetRoot) | Out-Null
$images = @()
foreach ($size in @(256, 64, 48, 32, 16)) {
  $bitmap = [Drawing.Bitmap]::new($size, $size)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([Drawing.Color]::Transparent)
  $graphics.ScaleTransform($size / 256.0, $size / 256.0)
  $background = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#19352c'))
  $mint = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#91dec0'), 28)
  $mint.StartCap = [Drawing.Drawing2D.LineCap]::Round
  $mint.EndCap = [Drawing.Drawing2D.LineCap]::Round
  $graphics.FillEllipse($background, 4, 4, 248, 248)
  $graphics.DrawArc($mint, 57, 57, 142, 142, 46, 268)
  $accent = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#f4ca82'))
  $points = [Drawing.PointF[]]@([Drawing.PointF]::new(115,94), [Drawing.PointF]::new(157,128), [Drawing.PointF]::new(115,162))
  $graphics.FillPolygon($accent, $points)
  $stream = [IO.MemoryStream]::new()
  $bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
  $images += ,@{ Size=$size; Bytes=$stream.ToArray() }
  $stream.Dispose(); $accent.Dispose(); $mint.Dispose(); $background.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
$output = [IO.File]::Create((Join-Path $assetRoot 'cutora.ico'))
$writer = [IO.BinaryWriter]::new($output)
$writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$images.Count)
$offset = 6 + 16 * $images.Count
foreach ($entry in $images) {
  $dimension = if ($entry.Size -eq 256) { 0 } else { $entry.Size }
  $writer.Write([byte]$dimension); $writer.Write([byte]$dimension); $writer.Write([byte]0); $writer.Write([byte]0)
  $writer.Write([uint16]1); $writer.Write([uint16]32); $writer.Write([uint32]$entry.Bytes.Length); $writer.Write([uint32]$offset)
  $offset += $entry.Bytes.Length
}
foreach ($entry in $images) { $writer.Write([byte[]]$entry.Bytes) }
$writer.Dispose()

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
  $graphics.ScaleTransform(2.38, 2.38)
  $graphics.TranslateTransform(3, 0)
  $filmPen = [Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#805fd3'), 7)
  $filmPen.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
  $points = [Drawing.PointF[]]@([Drawing.PointF]::new(79,15), [Drawing.PointF]::new(33,33), [Drawing.PointF]::new(33,77), [Drawing.PointF]::new(79,89), [Drawing.PointF]::new(79,73), [Drawing.PointF]::new(49,65), [Drawing.PointF]::new(49,47), [Drawing.PointF]::new(79,36), [Drawing.PointF]::new(79,15))
  $graphics.DrawLines($filmPen, $points)
  $side = [Drawing.PointF[]]@([Drawing.PointF]::new(33,33), [Drawing.PointF]::new(22,39), [Drawing.PointF]::new(22,82), [Drawing.PointF]::new(67,97), [Drawing.PointF]::new(79,89))
  $graphics.DrawLines($filmPen, $side)
  $filmPen.Width = 4
  foreach ($line in @(@(40,27,41,40),@(58,21,58,34),@(71,15,71,29),@(40,78,40,90),@(57,83,57,95),@(72,86,72,94),@(49,47,33,43),@(49,65,33,69))) { $graphics.DrawLine($filmPen, [single]$line[0], [single]$line[1], [single]$line[2], [single]$line[3]) }
  $stream = [IO.MemoryStream]::new()
  $bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
  $images += ,@{ Size=$size; Bytes=$stream.ToArray() }
  $stream.Dispose(); $filmPen.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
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

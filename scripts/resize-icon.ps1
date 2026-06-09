Add-Type -AssemblyName System.Drawing

$source = Join-Path $PSScriptRoot "..\images\icon.png"
$temp = Join-Path $PSScriptRoot "..\images\icon.tmp.png"

$sourceImage = [System.Drawing.Image]::FromFile($source)
$targetImage = New-Object System.Drawing.Bitmap 128, 128
$graphics = [System.Drawing.Graphics]::FromImage($targetImage)

$graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$graphics.DrawImage($sourceImage, 0, 0, 128, 128)

$targetImage.Save($temp, [System.Drawing.Imaging.ImageFormat]::Png)

$graphics.Dispose()
$targetImage.Dispose()
$sourceImage.Dispose()

Move-Item -LiteralPath $temp -Destination $source -Force

param(
    [Parameter(Mandatory=$true)][string]$InPath,
    [Parameter(Mandatory=$true)][string]$OutPath,
    [int]$TargetW = 1280,
    [int]$TargetH = 720,
    [double]$BiasY = 0.25,
    [int]$MinW = 240,
    [int]$MinH = 160
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$img = $null
$bmp = $null
$g = $null
try {
    $bytes = [System.IO.File]::ReadAllBytes($InPath)
    $ms = New-Object System.IO.MemoryStream(,$bytes)
    $img = [System.Drawing.Image]::FromStream($ms)
    if ($img.Width -lt $MinW -or $img.Height -lt $MinH) {
        Write-Output "TOO_SMALL:$($img.Width)x$($img.Height)"
        exit 2
    }
    $srcW = $img.Width
    $srcH = $img.Height
    $targetRatio = [double]$TargetW / [double]$TargetH
    $srcRatio = [double]$srcW / [double]$srcH

    if ($srcRatio -gt $targetRatio) {
        $cropH = $srcH
        $cropW = [int][Math]::Round($cropH * $targetRatio)
        $cropX = [int][Math]::Max(0, [Math]::Floor(($srcW - $cropW) / 2.0))
        $cropY = 0
    } else {
        $cropW = $srcW
        $cropH = [int][Math]::Round($cropW / $targetRatio)
        $cropX = 0
        $maxY = [Math]::Max(0, $srcH - $cropH)
        $cropY = [int][Math]::Round($maxY * $BiasY)
    }

    $bmp = New-Object System.Drawing.Bitmap($TargetW, $TargetH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::FromArgb(18, 12, 16))
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $srcRect = New-Object System.Drawing.Rectangle($cropX, $cropY, $cropW, $cropH)
    $dstRect = New-Object System.Drawing.Rectangle(0, 0, $TargetW, $TargetH)
    $g.DrawImage($img, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

    $outDir = Split-Path -Parent $OutPath
    if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }
    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Output "OK:${srcW}x${srcH}"
    exit 0
} catch {
    Write-Output "ERR:$($_.Exception.Message)"
    exit 1
} finally {
    if ($g) { $g.Dispose() }
    if ($bmp) { $bmp.Dispose() }
    if ($img) { $img.Dispose() }
    if ($ms) { $ms.Dispose() }
}

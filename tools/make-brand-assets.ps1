param()
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$out  = Join-Path $root 'assets'
New-Item -ItemType Directory -Force -Path $out | Out-Null

$C_BLUE = [System.Drawing.Color]::FromArgb(255, 11, 61, 145)
$C_TEAL = [System.Drawing.Color]::FromArgb(255, 14, 116, 144)
$C_CYAN = [System.Drawing.Color]::FromArgb(255, 103, 232, 249)
$C_WHITE = [System.Drawing.Color]::White
$C_SOFT = [System.Drawing.Color]::FromArgb(230, 226, 244, 255)

function New-RoundedPath([int]$x, [int]$y, [int]$w, [int]$h, [int]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 2 * $r
    $p.AddArc($x, $y, $d, $d, 180, 90)
    $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure()
    return $p
}

function Draw-Globe($g, [float]$cx, [float]$cy, [float]$r, [System.Drawing.Color]$col, [float]$w) {
    $pen = New-Object System.Drawing.Pen($col, $w)
    $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
    $g.DrawEllipse($pen, $cx - $r, $cy - $r, 2 * $r, 2 * $r)
    $mw = $r * 0.86
    $g.DrawEllipse($pen, $cx - $mw / 2, $cy - $r, $mw, 2 * $r)
    $mh = $r * 0.86
    $g.DrawEllipse($pen, $cx - $r, $cy - $mh / 2, 2 * $r, $mh)
    $pen.Dispose()
}

function Draw-Bridge($g, [float]$cx, [float]$cy, [float]$span, [System.Drawing.Color]$col, [float]$w) {
    $pen = New-Object System.Drawing.Pen($col, $w)
    $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
    $rect = New-Object System.Drawing.RectangleF(($cx - $span / 2), ($cy - $span * 0.42), $span, $span * 0.84)
    $g.DrawArc($pen, $rect, 200, 140)
    $dot = $w * 1.7
    $b = New-Object System.Drawing.SolidBrush($col)
    $g.FillEllipse($b, ($cx - $span / 2 - $dot / 2), ($cy - $dot / 2), $dot, $dot)
    $g.FillEllipse($b, ($cx + $span / 2 - $dot / 2), ($cy - $dot / 2), $dot, $dot)
    $b.Dispose(); $pen.Dispose()
}

function New-Icon([int]$size, [string]$path) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'ClearTypeGridFit'; $g.InterpolationMode = 'HighQualityBicubic'
    $g.Clear([System.Drawing.Color]::Transparent)
    $pad = [int]($size * 0.06); $rad = [int]($size * 0.22)
    $rp = New-RoundedPath $pad $pad ($size - 2 * $pad) ($size - 2 * $pad) $rad
    $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $C_BLUE, $C_TEAL, 45.0)
    $g.FillPath($brush, $rp)
    $brush.Dispose()
    $cx = $size / 2.0; $cy = $size * 0.47; $r = $size * 0.255
    Draw-Globe $g $cx $cy $r $C_WHITE ([float]($size * 0.034))
    Draw-Bridge $g $cx ($cy + $r * 0.18) ($r * 2.05) $C_CYAN ([float]($size * 0.042))
    $g.Dispose()
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host ("icon -> {0}" -f $path)
}

function New-Cover([int]$W, [int]$H, [string]$path) {
    $lines = Get-Content (Join-Path $PSScriptRoot 'cover-text.txt') -Encoding UTF8
    $tagline = $lines[0]; $feature = $lines[1]; $foot = $lines[2]

    $bmp = New-Object System.Drawing.Bitmap($W, $H)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'ClearTypeGridFit'; $g.InterpolationMode = 'HighQualityBicubic'

    $rect = New-Object System.Drawing.Rectangle(0, 0, $W, $H)
    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $C_BLUE, $C_TEAL, 30.0)
    $g.FillRectangle($bg, $rect); $bg.Dispose()

    # decorative globe + bridge on right, faint
    $gcCol = [System.Drawing.Color]::FromArgb(60, 255, 255, 255)
    Draw-Globe $g ($W * 0.80) ($H * 0.44) ([float]($H * 0.30)) $gcCol ([float]($H * 0.012))
    $bcCol = [System.Drawing.Color]::FromArgb(110, 103, 232, 249)
    Draw-Bridge $g ($W * 0.80) ($H * 0.50) ([float]($H * 0.62)) $bcCol ([float]($H * 0.010))

    # left brand block
    $x = [int]($W * 0.075)
    # mini icon
    $ic = New-Object System.Drawing.Bitmap(160, 160)
    $ig = [System.Drawing.Graphics]::FromImage($ic)
    $ig.SmoothingMode = 'AntiAlias'; $ig.Clear([System.Drawing.Color]::Transparent)
    $rp = New-RoundedPath 8 8 144 144 34
    $b2 = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Rectangle(0,0,160,160)), $C_BLUE, $C_TEAL, 45.0)
    $ig.FillPath($b2, $rp); $b2.Dispose()
    Draw-Globe $ig 80 75 40 $C_WHITE 6
    Draw-Bridge $ig 80 82 84 $C_CYAN 7
    $ig.Dispose()
    $g.DrawImage($ic, $x, [int]($H * 0.14), 96, 96)
    $ic.Dispose()

    $brandFont = New-Object System.Drawing.Font('Segoe UI', [float]($H * 0.105), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $tagFont   = New-Object System.Drawing.Font('Microsoft YaHei', [float]($H * 0.055), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $featFont  = New-Object System.Drawing.Font('Microsoft YaHei', [float]($H * 0.034), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
    $footFont  = New-Object System.Drawing.Font('Microsoft YaHei', [float]($H * 0.026), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
    $wb = New-Object System.Drawing.SolidBrush($C_WHITE)
    $cb = New-Object System.Drawing.SolidBrush($C_CYAN)
    $sb = New-Object System.Drawing.SolidBrush($C_SOFT)

    $g.DrawString('GlobalBridge AI', $brandFont, $wb, [float]$x, [float]($H * 0.30))
    $g.DrawString($tagline, $tagFont, $cb, [float]$x, [float]($H * 0.45))
    $g.DrawString($feature, $featFont, $sb, [float]$x, [float]($H * 0.57))
    # divider
    $dp = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(120,255,255,255), 2)
    $g.DrawLine($dp, [float]$x, [float]($H * 0.86), [float]($W * 0.5), [float]($H * 0.86))
    $dp.Dispose()
    $g.DrawString($foot, $footFont, $sb, [float]$x, [float]($H * 0.90))

    $brandFont.Dispose(); $tagFont.Dispose(); $featFont.Dispose(); $footFont.Dispose()
    $wb.Dispose(); $cb.Dispose(); $sb.Dispose()
    $g.Dispose()
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host ("cover -> {0}" -f $path)
}

function Write-Ico([string]$png256, [string]$icoPath) {
    $png = [System.IO.File]::ReadAllBytes($png256)
    $fs = [System.IO.File]::Create($icoPath)
    $bw = New-Object System.IO.BinaryWriter($fs)
    $bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]1)
    $bw.Write([Byte]0); $bw.Write([Byte]0); $bw.Write([Byte]0); $bw.Write([Byte]0)
    $bw.Write([UInt16]1); $bw.Write([UInt16]32)
    $bw.Write([UInt32]$png.Length); $bw.Write([UInt32]22)
    $bw.Write($png)
    $bw.Close()
    Write-Host ("ico -> {0}" -f $icoPath)
}

New-Icon 1024 (Join-Path $out 'icon-1024.png')
New-Icon 512  (Join-Path $out 'icon-512.png')
New-Icon 256  (Join-Path $out 'icon-256.png')
New-Icon 192  (Join-Path $out 'icon-192.png')
New-Icon 48   (Join-Path $out 'icon-48.png')
New-Icon 32   (Join-Path $out 'favicon-32.png')
New-Cover 1200 630 (Join-Path $out 'cover-1200x630.png')
Write-Ico (Join-Path $out 'icon-256.png') (Join-Path $out 'appicon.ico')
Write-Host 'DONE'

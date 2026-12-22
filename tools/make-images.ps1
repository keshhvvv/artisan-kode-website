<#
    Artisan Kode - generates the raster images the site needs.

        .\tools\make-images.ps1

    Produces:
      assets/img/apple-touch-icon.png   180x180  home-screen icon
      assets/img/og.png                1200x630  link preview card

    Drawn with System.Drawing so there is no image toolchain to install. The
    vector favicon (assets/img/favicon.svg) is hand-written and is what most
    browsers actually use; these two exist because iOS and the social/link
    preview crawlers require raster files.

    Note on type: Unbounded is not installed system-wide, so the OG card is set
    in the closest available grotesque. If you later want the card to match the
    site's display face exactly, export a 1200x630 PNG from a design tool and
    overwrite assets/img/og.png - nothing else needs to change.
#>

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root   = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'assets\img'
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

# Palette
$obsidian = [System.Drawing.Color]::FromArgb(255, 10,   8,  16)
$night    = [System.Drawing.Color]::FromArgb(255, 18,  13,  31)
$violet   = [System.Drawing.Color]::FromArgb(255,109,  74, 255)
$lavender = [System.Drawing.Color]::FromArgb(255,185, 168, 255)
$pearl    = [System.Drawing.Color]::FromArgb(255,237, 232, 247)

function New-Surface {
    param([int]$W, [int]$H)
    $bmp = [System.Drawing.Bitmap]::new($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode     = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    return @{ Bitmap = $bmp; Graphics = $g }
}

function Get-DiamondPath {
    <# The brand mark: a rotated square, drawn as a path so it can be scaled. #>
    param([single]$Cx, [single]$Cy, [single]$R)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $pts = @(
        ([System.Drawing.PointF]::new($Cx, ($Cy - $R))),
        ([System.Drawing.PointF]::new(($Cx + $R), $Cy)),
        ([System.Drawing.PointF]::new($Cx, ($Cy + $R))),
        ([System.Drawing.PointF]::new(($Cx - $R), $Cy))
    )
    $path.AddPolygon($pts)
    return $path
}

function Add-Glow {
    <# A soft radial halo, built from concentric translucent ellipses because
       PathGradientBrush alone bands badly on large areas. #>
    param($G, [single]$Cx, [single]$Cy, [single]$R, $Colour, [int]$Steps = 46, [single]$Peak = 0.26)
    for ($i = $Steps; $i -ge 1; $i--) {
        $t = $i / $Steps
        $rr = $R * $t
        $a = [int]([Math]::Max(0, (1 - $t) * (1 - $t) * 255 * $Peak))
        if ($a -le 0) { continue }
        $c = [System.Drawing.Color]::FromArgb($a, $Colour.R, $Colour.G, $Colour.B)
        $b = [System.Drawing.SolidBrush]::new($c)
        $G.FillEllipse($b, ($Cx - $rr), ($Cy - $rr), ($rr * 2), ($rr * 2))
        $b.Dispose()
    }
}

# ---------------------------------------------------------------------------
# apple-touch-icon.png
# ---------------------------------------------------------------------------

$iconSize = 180
$surface = New-Surface -W $iconSize -H $iconSize
$g = $surface.Graphics

$bgRect = [System.Drawing.Rectangle]::new(0, 0, $iconSize, $iconSize)
$bg = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $bgRect, $night, $obsidian, [single]60.0)
$g.FillRectangle($bg, $bgRect)
$bg.Dispose()

Add-Glow -G $g -Cx 90 -Cy 78 -R 86 -Colour $violet -Peak 0.55

$outer = Get-DiamondPath -Cx 90 -Cy 90 -R 56
$penOuter = [System.Drawing.Pen]::new($lavender, 7.0)
$penOuter.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($penOuter, $outer)

$inner = Get-DiamondPath -Cx 90 -Cy 90 -R 28
$penInner = [System.Drawing.Pen]::new(
    [System.Drawing.Color]::FromArgb(165, $violet.R, $violet.G, $violet.B), 5.5)
$penInner.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($penInner, $inner)

$penOuter.Dispose(); $penInner.Dispose(); $outer.Dispose(); $inner.Dispose()

$iconPath = Join-Path $outDir 'apple-touch-icon.png'
$surface.Bitmap.Save($iconPath, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $surface.Bitmap.Dispose()
Write-Host "  wrote  assets/img/apple-touch-icon.png  (${iconSize}x${iconSize})"

# ---------------------------------------------------------------------------
# og.png
# ---------------------------------------------------------------------------

$ogW = 1200
$ogH = 630
$surface = New-Surface -W $ogW -H $ogH
$g = $surface.Graphics

$ogRect = [System.Drawing.Rectangle]::new(0, 0, $ogW, $ogH)
$bg = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $ogRect, $night, $obsidian, [single]25.0)
$g.FillRectangle($bg, $ogRect)
$bg.Dispose()

# Light source behind the mark, on the right third
Add-Glow -G $g -Cx 950 -Cy 300 -R 420 -Colour $violet -Peak 0.50
Add-Glow -G $g -Cx 1010 -Cy 250 -R 190 -Colour $lavender -Peak 0.26

# Stacked glass slabs, echoing the hero structure
for ($i = 0; $i -lt 7; $i++) {
    $slabY = 150 + ($i * 48)
    $slabW = 300 - ([Math]::Abs($i - 3) * 34)
    $slabX = 950 - ($slabW / 2) + (([Math]::Sin($i * 0.9)) * 26)
    $a = 54 - ([Math]::Abs($i - 3) * 6)

    $rect = [System.Drawing.RectangleF]::new([single]$slabX, [single]$slabY, [single]$slabW, [single]30)
    $fill = [System.Drawing.SolidBrush]::new(
        [System.Drawing.Color]::FromArgb($a, $lavender.R, $lavender.G, $lavender.B))
    $g.FillRectangle($fill, $rect)
    $fill.Dispose()

    $edge = [System.Drawing.Pen]::new(
        [System.Drawing.Color]::FromArgb(($a + 85), $pearl.R, $pearl.G, $pearl.B), 1.4)
    $g.DrawRectangle($edge, [single]$rect.X, [single]$rect.Y, [single]$rect.Width, [single]$rect.Height)
    $edge.Dispose()
}

# Brand mark, left
$outer = Get-DiamondPath -Cx 104 -Cy 96 -R 27
$pen = [System.Drawing.Pen]::new($lavender, 3.4)
$pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($pen, $outer)
$pen.Dispose(); $outer.Dispose()

function Get-Font {
    param([string[]]$Names, [single]$Size, [System.Drawing.FontStyle]$Style)
    foreach ($n in $Names) {
        try {
            $f = [System.Drawing.Font]::new($n, $Size, $Style, [System.Drawing.GraphicsUnit]::Pixel)
            if ($f.Name -eq $n) { return $f }
            $f.Dispose()
        } catch { }
    }
    return [System.Drawing.Font]::new('Arial', $Size, $Style, [System.Drawing.GraphicsUnit]::Pixel)
}

$display = @('Unbounded', 'Segoe UI Semibold', 'Segoe UI', 'Arial')
$body    = @('Geist', 'Segoe UI', 'Arial')

$fWord = Get-Font -Names $display -Size 30 -Style ([System.Drawing.FontStyle]::Bold)
$bWord = [System.Drawing.SolidBrush]::new($pearl)
$g.DrawString('Artisan Kode', $fWord, $bWord, 146, 78)
$bViolet = [System.Drawing.SolidBrush]::new($violet)
$wordW = $g.MeasureString('Artisan Kode', $fWord).Width
$g.DrawString('.', $fWord, $bViolet, (146 + $wordW - 12), 78)

# Headline
$fH1 = Get-Font -Names $display -Size 76 -Style ([System.Drawing.FontStyle]::Bold)
$g.DrawString('Built by hand.', $fH1, $bWord, 96, 228)
$bLav = [System.Drawing.SolidBrush]::new($lavender)
$g.DrawString('Found by machines.', $fH1, $bLav, 96, 316)

# Supporting line
$fSub = Get-Font -Names $body -Size 26 -Style ([System.Drawing.FontStyle]::Regular)
$bSoft = [System.Drawing.SolidBrush]::new(
    [System.Drawing.Color]::FromArgb(190, $pearl.R, $pearl.G, $pearl.B))
$g.DrawString('Web development, AI presence and automation', $fSub, $bSoft, 98, 430)
$g.DrawString('for businesses in Gurgaon and Noida.', $fSub, $bSoft, 98, 466)

# Rule and footer
$rulePen = [System.Drawing.Pen]::new(
    [System.Drawing.Color]::FromArgb(70, $lavender.R, $lavender.G, $lavender.B), 1.0)
$g.DrawLine($rulePen, 98, 528, 640, 528)
$rulePen.Dispose()

$fFoot = Get-Font -Names $body -Size 21 -Style ([System.Drawing.FontStyle]::Regular)
$bFaint = [System.Drawing.SolidBrush]::new(
    [System.Drawing.Color]::FromArgb(140, $pearl.R, $pearl.G, $pearl.B))
$g.DrawString('Sector 54, Golf Course Road, Gurugram', $fFoot, $bFaint, 98, 552)

foreach ($o in @($fWord, $fH1, $fSub, $fFoot, $bWord, $bViolet, $bLav, $bSoft, $bFaint)) {
    $o.Dispose()
}

$ogPath = Join-Path $outDir 'og.png'
$surface.Bitmap.Save($ogPath, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $surface.Bitmap.Dispose()
Write-Host "  wrote  assets/img/og.png                (${ogW}x${ogH})"
Write-Host ''





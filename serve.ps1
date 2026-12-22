<#
    Artisan Kode - local preview server

        .\serve.ps1            # http://localhost:8080
        .\serve.ps1 -Port 3000

    A static file server built on .NET's HttpListener, so it needs nothing
    installed. A real server is required rather than opening the files
    directly: the site uses ES modules, which browsers refuse to load over
    file:// for security reasons.

    Press Ctrl+C to stop.
#>

[CmdletBinding()]
param(
    [int]$Port = 8080,
    [switch]$NoBuild,
    [switch]$Quiet
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

# ---------------------------------------------------------------------------
# Disable the console's QuickEdit mode.
#
# On Windows, clicking anywhere inside a console window puts it into "Select"
# mode, which SUSPENDS the process until you press Enter or Escape. For a
# server that means every request hangs with no error and no clue why. Turning
# QuickEdit off makes a stray click harmless.
#
# If this fails for any reason (no console attached, redirected output), it is
# not worth stopping the server over - hence the try/catch.
# ---------------------------------------------------------------------------
try {
    if (-not ('AkConsole' -as [type])) {
        Add-Type -Namespace '' -Name 'AkConsole' -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)]
public static extern IntPtr GetStdHandle(int nStdHandle);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool GetConsoleMode(IntPtr hConsoleHandle, out uint lpMode);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool SetConsoleMode(IntPtr hConsoleHandle, uint dwMode);
'@
    }
    $stdIn = [AkConsole]::GetStdHandle(-10)
    $mode = 0
    if ([AkConsole]::GetConsoleMode($stdIn, [ref]$mode)) {
        $QUICK_EDIT     = 0x0040
        $EXTENDED_FLAGS = 0x0080
        [void][AkConsole]::SetConsoleMode($stdIn, ($mode -band (-bnot $QUICK_EDIT)) -bor $EXTENDED_FLAGS)
    }
} catch {
    # Not fatal - the server still works, a stray click can still freeze it.
}

if (-not $NoBuild) {
    & (Join-Path $root 'build.ps1')
}

$mime = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'text/javascript; charset=utf-8'
    '.mjs'  = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.xml'  = 'application/xml; charset=utf-8'
    '.txt'  = 'text/plain; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.webp' = 'image/webp'
    '.avif' = 'image/avif'
    '.ico'  = 'image/x-icon'
    '.woff' = 'font/woff'
    '.woff2'= 'font/woff2'
    '.webmanifest' = 'application/manifest+json'
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
}
catch {
    Write-Host ''
    Write-Host "  Could not open $prefix" -ForegroundColor Red
    Write-Host "  $($_.Exception.Message)" -ForegroundColor DarkGray
    Write-Host ''
    Write-Host '  Most likely something else is already using that port.' -ForegroundColor Yellow
    Write-Host "  Try a different one:  .\serve.ps1 -Port 3000" -ForegroundColor Yellow
    Write-Host ''
    exit 1
}

Write-Host ''
Write-Host '  Artisan Kode' -ForegroundColor White
Write-Host "  Serving $root" -ForegroundColor DarkGray
Write-Host ''
Write-Host "  ->  $prefix" -ForegroundColor Cyan
Write-Host ''
Write-Host '  Ctrl+C to stop.' -ForegroundColor DarkGray
Write-Host ''

# Ctrl+C inside a blocking GetContext() will not unwind cleanly on its own,
# so the listener is closed from an exit handler as well.
$null = Register-EngineEvent -SourceIdentifier PowerShell.Exiting -Action {
    if ($listener -and $listener.IsListening) { $listener.Stop() }
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $req = $context.Request
        $res = $context.Response

        try {
            $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($rel)) { $rel = 'index.html' }

            # Serve /about the same as /about.html, for tidy local URLs.
            if (-not [System.IO.Path]::HasExtension($rel)) {
                if (Test-Path (Join-Path $root "$rel.html")) {
                    $rel = "$rel.html"
                }
                elseif (Test-Path (Join-Path $root "$rel\index.html")) {
                    $rel = "$rel\index.html"
                }
            }

            $path = Join-Path $root ($rel -replace '/', '\')

            # Keep requests inside the project directory.
            $fullRoot = [System.IO.Path]::GetFullPath($root)
            $fullPath = [System.IO.Path]::GetFullPath($path)
            $inside = $fullPath.StartsWith($fullRoot, [StringComparison]::OrdinalIgnoreCase)

            if ($inside -and (Test-Path $path -PathType Leaf)) {
                $bytes = [System.IO.File]::ReadAllBytes($path)
                $ext = [System.IO.Path]::GetExtension($path).ToLowerInvariant()

                $type = 'application/octet-stream'
                if ($mime.ContainsKey($ext)) { $type = $mime[$ext] }

                $res.StatusCode = 200
                $res.ContentType = $type
                # No caching, so a rebuild always shows up on refresh.
                $res.Headers.Add('Cache-Control', 'no-store, must-revalidate')
                $res.ContentLength64 = $bytes.Length
                $res.OutputStream.Write($bytes, 0, $bytes.Length)

                if (-not $Quiet) {
                    Write-Host ("  200  {0}" -f $req.Url.AbsolutePath) -ForegroundColor DarkGray
                }
            }
            else {
                $res.StatusCode = 404
                $res.ContentType = 'text/html; charset=utf-8'

                $notFound = Join-Path $root '404.html'
                if (Test-Path $notFound) {
                    $bytes = [System.IO.File]::ReadAllBytes($notFound)
                }
                else {
                    $bytes = [System.Text.Encoding]::UTF8.GetBytes('<h1>404</h1>')
                }

                $res.ContentLength64 = $bytes.Length
                $res.OutputStream.Write($bytes, 0, $bytes.Length)

                Write-Host ("  404  {0}" -f $req.Url.AbsolutePath) -ForegroundColor DarkYellow
            }
        }
        catch {
            Write-Host ("  500  {0}  {1}" -f $req.Url.AbsolutePath, $_.Exception.Message) -ForegroundColor Red
            try { $res.StatusCode = 500 } catch { }
        }
        finally {
            try { $res.OutputStream.Close() } catch { }
        }
    }
}
finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
    Write-Host ''
    Write-Host '  Stopped.' -ForegroundColor DarkGray
    Write-Host ''
}

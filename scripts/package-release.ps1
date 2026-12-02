param(
  [string]$SourceArchivePath = "",
  [switch]$SourceOnly
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $dist "dependency-manifest.json") | ConvertFrom-Json
$dependencies = @($manifest.dependencies | Where-Object { $_.id -eq "ffmpeg-wasm-builder" })
if ($dependencies.Count -ne 1) { throw "Expected one FFmpeg WASM dependency." }
$ffmpeg = $dependencies[0]
$sourceUrl = [uri]$ffmpeg.correspondingSourceUrl
if ($ffmpeg.source -ne "github-release" -or
    $sourceUrl.Scheme -ne "https" -or $sourceUrl.Host -ne "github.com" -or
    $ffmpeg.sourceAsset -notmatch '^ffmpeg-wasm-sources-[A-Za-z0-9.+-]+\.tar\.gz$' -or
    [System.IO.Path]::GetFileName($sourceUrl.AbsolutePath) -ne $ffmpeg.sourceAsset -or
    $ffmpeg.sourceSha256 -notmatch '^[0-9a-f]{64}$') {
  throw "The verified FFmpeg release metadata is required."
}

$destination = if ($SourceOnly) { $dist } else { Join-Path $dist "release" }
New-Item -ItemType Directory -Path $destination -Force | Out-Null
$sourceOutput = Join-Path $destination $ffmpeg.sourceAsset
$tempSource = Join-Path $destination ("source-" + [guid]::NewGuid().ToString("N") + ".tmp")
try {
  if ($SourceArchivePath) {
    Copy-Item -LiteralPath $SourceArchivePath -Destination $tempSource
  } else {
    $ProgressPreference = "SilentlyContinue"
    Invoke-WebRequest -Uri $sourceUrl -OutFile $tempSource -TimeoutSec 300
  }
  if ((Get-FileHash -LiteralPath $tempSource -Algorithm SHA256).Hash -ne $ffmpeg.sourceSha256) {
    throw "The FFmpeg corresponding-source archive failed SHA-256 verification."
  }
  Move-Item -LiteralPath $tempSource -Destination $sourceOutput -Force
} finally {
  if (Test-Path -LiteralPath $tempSource) { Remove-Item -LiteralPath $tempSource -Force }
}
if ($SourceOnly) { return }

$app = Get-Content -Raw -Encoding UTF8 (Join-Path $root "app.config.json") | ConvertFrom-Json
if ($app.version -notmatch '^\d+\.\d+\.\d+$' -or $manifest.app.version -ne $app.version) {
  throw "The built app version must match app.config.json."
}
$name = "htmlapps-video-contact-sheet-v$($app.version)"
$html = Join-Path $destination "$name.html"
$wrapper = Join-Path $destination "$name.self-extract.html"
$archive = Join-Path $destination "$name.zip"
Copy-Item -LiteralPath (Join-Path $dist "index.html") -Destination $html
Copy-Item -LiteralPath (Join-Path $dist "index.self-extract.html") -Destination $wrapper
$bundle = @(
  $html
  $wrapper
  (Join-Path $dist "dependency-manifest.json")
  (Join-Path $dist "self-extract-manifest.json")
  (Join-Path $root "LICENSE")
  (Join-Path $root "THIRD_PARTY_NOTICES.md")
  (Join-Path $root "docs/FFMPEG-REBUILD.md")
)
Compress-Archive -LiteralPath $bundle -DestinationPath $archive -Force
$checksums = foreach ($file in @($html, $wrapper, $archive, $sourceOutput)) {
  $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
  "$hash  $([System.IO.Path]::GetFileName($file))"
}
$checksums | Set-Content -LiteralPath (Join-Path $destination "SHA256SUMS.txt") -Encoding ascii

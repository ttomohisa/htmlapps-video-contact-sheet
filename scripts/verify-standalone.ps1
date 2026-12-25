param(
  [Parameter(Mandatory = $true)]
  [string]$Path,
  [bool]$RequireNetworkBlock = $true
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$fullPath = [System.IO.Path]::GetFullPath($Path)
if (-not (Test-Path $fullPath)) { throw "Standalone HTML not found: $fullPath" }

$content = [System.IO.File]::ReadAllText($fullPath, [System.Text.Encoding]::UTF8)
$errors = New-Object System.Collections.Generic.List[string]

foreach ($placeholder in @("__FFMPEG_NOTICES_HTML__", "__FFMPEG_SOURCE_URL__", "__REPOSITORY_URL__", "__APP_CONFIG_JSON__", "__BUILD_MANIFEST_JSON__", "__EMBEDDED_ASSET_BUNDLE_JSON__")) {
  if ($content.Contains($placeholder)) { $errors.Add("Unresolved placeholder: $placeholder") }
}
if ($content -match '<script[^>]+src\s*=') { $errors.Add("External script reference found.") }
if ($content -match '<link[^>]+href\s*=\s*["'']\s*https?://') { $errors.Add("External link reference found.") }
if ($content -match '@import\s+(url\()?\s*["'']?https?://') { $errors.Add("External CSS import found.") }
if ($content -match '<iframe\b') { $errors.Add("iframe is not allowed in the standalone output.") }
if ($RequireNetworkBlock -and $content -notmatch "connect-src\s+'none'") { $errors.Add("CSP must include connect-src 'none'.") }
if ($content -notmatch "script-src[^;]*'wasm-unsafe-eval'") { $errors.Add("CSP must include script-src 'wasm-unsafe-eval' for ffmpeg.wasm.") }
if ($content -match "(?<!wasm-)'unsafe-eval'") { $errors.Add("CSP must not include the broader JavaScript 'unsafe-eval'.") }
if ($content -notmatch 'ffmpeg-wasm-builder') { $errors.Add("Embedded Builder dependency metadata was not found.") }
if ($content -notmatch '__FFMPEG_WASM_PROGRESS__') { $errors.Add("Contact-sheet progress marker was not found.") }
if ($content -notmatch 'WORKERFS') { $errors.Add("WORKERFS support was not found in the standalone runtime.") }
if ($content -notmatch 'workerfs/input') { $errors.Add("WORKERFS input path contract was not found.") }
if ($content -notmatch 'DecompressionStream') { $errors.Add("Compact gzip asset decompressor was not found.") }
if ($content -notmatch '"compression":"gzip"') { $errors.Add("FFmpeg assets are not stored as gzip in the standalone bundle.") }
if ($content -notmatch 'videoContactSheetArgs') { $errors.Add("Video Contact Sheet runtime helper was not found.") }
if ($content -notmatch 'decodePpmOutput') { $errors.Add("PPM output decoder was not found.") }
$runtimeContent = $content -replace '(?s)<pre class="license-text" id="ffmpegNoticeText">.*?</pre>', ''
# The upstream licensing guide lists optional codecs that are not compiled here.
# Exclude only its exact, HTML-escaped text. Continue checking every other occurrence.
$guidePath = Join-Path (Split-Path -Parent $PSScriptRoot) 'licenses/bundled/ffmpeg-video-contact-sheet-FFmpeg-LICENSE.md'
$guide = [IO.File]::ReadAllText($guidePath, [Text.Encoding]::UTF8).Trim().Replace("`r`n", "`n")
$guideBlock = '<pre>' + [Net.WebUtility]::HtmlEncode($guide) + '</pre>'
if (!$content.Contains($guideBlock)) { $errors.Add("Missing FFmpeg license guide.") }
if ($runtimeContent.Replace($guideBlock, '') -match '@ffmpeg/core|ffmpeg-core\.js|libx264|libx265') { $errors.Add("Unexpected legacy/transcoding FFmpeg references remain in the standalone output.") }
if ($content -match 'state\.file\.arrayBuffer\s*\(') { $errors.Add("The full input file must not be copied with file.arrayBuffer(); use WORKERFS.") }

if ($content -notmatch 'GNU LESSER GENERAL PUBLIC LICENSE' -or $content -notmatch 'LICENSES/Emscripten-musl-COPYRIGHT') {
  $errors.Add("FFmpeg license text and third-party notices are required.")
}
if ($content -notmatch '<a href="https://github\.com/[^"]+/releases/download/[^"]+/[^"]+\.tar\.gz"[^>]+data-i18n="ffmpegSource"') {
  $errors.Add("A visible link to the corresponding FFmpeg source is required.")
}
if ($errors.Count -gt 0) {
  $errors | ForEach-Object { Write-Error $_ }
  throw "Standalone verification failed with $($errors.Count) error(s)."
}
Write-Host "[OK] Standalone verification passed: $fullPath" -ForegroundColor Green

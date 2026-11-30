# 将 src 打包到 bin/extension，并在 bin 下生成同版本 zip。
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $root 'src'
$bin = Join-Path $root 'bin'
$extensionDir = Join-Path $bin 'extension'
$manifestPath = Join-Path $src 'manifest.json'

if (-not (Test-Path -LiteralPath $manifestPath)) {
    throw "未找到源码清单：$manifestPath"
}

$manifest = [System.IO.File]::ReadAllText($manifestPath) | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace([string]$manifest.name) -or [string]::IsNullOrWhiteSpace([string]$manifest.version)) {
    throw 'manifest.json 缺少 name 或 version。'
}

if (Test-Path -LiteralPath $bin) {
    Remove-Item -LiteralPath $bin -Recurse -Force
}
New-Item -ItemType Directory -Path $extensionDir | Out-Null
Copy-Item -Path (Join-Path $src '*') -Destination $extensionDir -Recurse -Force

$relativePaths = New-Object System.Collections.Generic.List[string]
function Add-ManifestPath {
    param($Value)
    foreach ($item in @($Value)) {
        if (-not [string]::IsNullOrWhiteSpace([string]$item)) {
            $relativePaths.Add([string]$item)
        }
    }
}

Add-ManifestPath $manifest.background.service_worker
foreach ($entry in @($manifest.content_scripts)) {
    Add-ManifestPath $entry.js
}
foreach ($icon in $manifest.icons.PSObject.Properties) {
    Add-ManifestPath $icon.Value
}

$missing = @($relativePaths | Where-Object {
    -not (Test-Path -LiteralPath (Join-Path $extensionDir ($_ -replace '/', '\')))
})
if ($missing.Count -gt 0) {
    throw ("产物缺少清单引用的文件：`n" + ($missing -join "`n"))
}

$safeName = ($manifest.name -replace '[<>:"/\\|?*]', '_').Trim()
$zipPath = Join-Path $bin "$safeName-$($manifest.version).zip"
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory(
    $extensionDir,
    $zipPath,
    [System.IO.Compression.CompressionLevel]::Optimal,
    $false
)

Write-Host "已生成可加载目录：$extensionDir"
Write-Host "已生成安装包：$zipPath"

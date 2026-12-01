<#
.SYNOPSIS
  E 的桌面壳构建脚本：检查 .NET 10 SDK → 自检导航规则 → 发布并打包 Windows x64 产物。

.DESCRIPTION
  构建需要 .NET 10 SDK。目标机器需要 .NET 10 Desktop Runtime 和 WebView2 Evergreen Runtime；
  两者均不随 ZIP 分发。

.PARAMETER OutputDir
  发布产物目录，默认 desktop/artifacts/publish。

.PARAMETER SkipSelfCheck
  跳过导航规则自检（不建议，仅排障时使用）。
#>
[CmdletBinding()]
param(
    [string]$OutputDir,
    [switch]$SkipSelfCheck
)

$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $OutputDir = Join-Path $PSScriptRoot '..\artifacts\publish'
}
$src = Join-Path $PSScriptRoot '..\src\GlobalBridge.Desktop\GlobalBridge.Desktop.csproj'
$check = Join-Path $PSScriptRoot '..\tests\NavPolicyCheck\NavPolicyCheck.csproj'

Write-Host '== 1/5 检查 .NET SDK ==' -ForegroundColor Cyan
$sdks = & dotnet --list-sdks 2>$null
if (-not $sdks) {
    throw '未找到 .NET SDK。请安装 .NET 10 SDK（Windows x64），安装后重试。'
}
if (-not ($sdks | Select-String -SimpleMatch '10.')) {
    Write-Warning "当前 SDK 不含 10.x：`n$($sdks -join "`n")`n请安装 .NET 10 SDK，否则 TargetFramework net10.0-windows 无法编译。"
}
Write-Host $sdks

if (-not $SkipSelfCheck) {
    Write-Host '== 2/5 导航规则自检 ==' -ForegroundColor Cyan
    & dotnet run --project $check --configuration Release
    if ($LASTEXITCODE -ne 0) { throw "导航规则自检未通过（exit $LASTEXITCODE）。" }
}
else {
    Write-Host '== 2/5 已跳过自检 ==' -ForegroundColor Yellow
}

Write-Host '== 3/5 发布 ==' -ForegroundColor Cyan
$OutputDir = [IO.Path]::GetFullPath($OutputDir)
& dotnet publish $src `
    --configuration Release `
    --runtime win-x64 `
    --self-contained false `
    --output $OutputDir
if ($LASTEXITCODE -ne 0) { throw "发布失败（exit $LASTEXITCODE）。" }

Write-Host '== 4/5 打包 ZIP 与 SHA-256 ==' -ForegroundColor Cyan
$exePath = Join-Path $OutputDir 'GlobalBridgeAI.exe'
if (-not (Test-Path -LiteralPath $exePath -PathType Leaf)) {
    throw "发布目录中未找到预期的可执行文件：$exePath"
}
$artifactDir = Split-Path -Parent $OutputDir
$packagePath = Join-Path $artifactDir 'GlobalBridgeAI-win-x64.zip'
$checksumPath = "$packagePath.sha256"
$packageContents = Get-ChildItem -LiteralPath $OutputDir -Force | Where-Object {
    $_.FullName -ne $packagePath -and $_.FullName -ne $checksumPath
}
if (-not $packageContents) {
    throw "发布目录为空，无法打包：$OutputDir"
}
Compress-Archive -Path $packageContents.FullName -DestinationPath $packagePath -CompressionLevel Optimal -Force
$packageHash = (Get-FileHash -LiteralPath $packagePath -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath $checksumPath -Value "$packageHash  $(Split-Path -Leaf $packagePath)" -Encoding ascii

Write-Host '== 5/5 结果 ==' -ForegroundColor Cyan
Write-Host ("可执行文件: {0}  ({1:N1} KB)" -f $exePath, ((Get-Item -LiteralPath $exePath).Length / 1KB))
Write-Host ("分发包: {0}" -f $packagePath)
Write-Host ("SHA-256: {0}" -f $packageHash)

Write-Host ''
Write-Host '注意：' -ForegroundColor Yellow
Write-Host '  · 目标机器需安装 .NET 10 Desktop Runtime (x64) 与 WebView2 Evergreen Runtime。'
Write-Host '  · 首次试装前先改 appsettings.json 的 baseUrl / allowedHosts 为 A 提供的 HTTPS 地址，'
Write-Host '    或用 --url= 与 --allowed-hosts= 参数临时覆盖。'

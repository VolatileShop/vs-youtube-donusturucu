# VS Youtube Video Donusturucu kurulumu
# - Yerel yardimci uygulamayi kurar (host + yt-dlp + ffmpeg)
# - Chrome native messaging kaydini yapar
# - Eklentiyi Chrome'a otomatik kurar (guncelleme kaynagi GitHub Pages)
# Kullanim: powershell -ExecutionPolicy Bypass -File kurulum.ps1
$ErrorActionPreference = "Stop"

# ---------- 0) Yonetici izni (Chrome politikasi HKLM'e yazilir, admin sart) ----------
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "Yonetici izni isteniyor (UAC penceresinde Evet deyin)..."
    Start-Process powershell -Verb RunAs -Wait -ArgumentList @(
        "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`""
    )
    exit
}

$ExtId = "bomifdmlfmgpddmhhdngdagidodoaccp"
$HostName = "com.volatileshop.vs_yt"
$UpdateUrl = "https://volatileshop.github.io/vs-youtube-donusturucu/updates.xml"
$RepoZipUrl = "https://github.com/VolatileShop/vs-youtube-donusturucu/releases/latest/download/VS-Youtube-Donusturucu.zip"

$dir = Join-Path $env:LOCALAPPDATA "VS Youtube Donusturucu"
New-Item -ItemType Directory -Force $dir | Out-Null

# ---------- 1) Dosyalari yerlestir ----------
# Sirayyla dene: yerel derleme ciktisi (dist\vs-yt-host), paket zip'inin acilmis hali
$stagedHost = $null
foreach ($c in @(
    (Join-Path $PSScriptRoot "..\dist\vs-yt-host"),
    (Join-Path $PSScriptRoot "..\host"),
    (Join-Path $PSScriptRoot "host")
)) {
    if (Test-Path (Join-Path $c "vs-yt-host.exe")) { $stagedHost = $c; break }
}

if ($stagedHost) {
    Copy-Item (Join-Path $stagedHost "*") $dir -Recurse -Force
    Write-Host "Yardimci uygulama kuruldu: $dir"
} else {
    Write-Host "Yerel derleme yok, GitHub'dan indiriliyor..."
    $zip = Join-Path $env:TEMP "vs-yt-kurulum.zip"
    $zipDir = Join-Path $env:TEMP "vs-yt-kurulum"
    Invoke-WebRequest -Uri $RepoZipUrl -OutFile $zip -UseBasicParsing
    if (Test-Path $zipDir) { Remove-Item $zipDir -Recurse -Force }
    Expand-Archive -Path $zip -DestinationPath $zipDir -Force
    $src = Get-ChildItem $zipDir -Recurse -Filter "host" -Directory | Select-Object -First 1
    if (-not $src) { throw "Indirilen pakette 'host' klasoru bulunamadi." }
    Copy-Item (Join-Path $src.FullName "*") $dir -Recurse -Force
    Write-Host "Yardimci uygulama kuruldu: $dir"
}

foreach ($f in @("vs-yt-host.exe", "yt-dlp.exe", "ffmpeg.exe")) {
    $p = Join-Path $dir $f
    if (-not (Test-Path $p)) { throw "Eksik dosya: $p" }
}

# ---------- 2) Native messaging kaydi ----------
$manifestPath = Join-Path $dir "vs-yt-host.json"
$hostExe = Join-Path $dir "vs-yt-host.exe"
$manifest = @{
    name            = $HostName
    description     = "VS Youtube Video Donusturucu yerel yardimcisi"
    path            = $hostExe
    type            = "stdio"
    allowed_origins = @("chrome-extension://$ExtId/")
} | ConvertTo-Json
$manifest | Out-File -FilePath $manifestPath -Encoding ascii -Force

$nmKey = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
New-Item -Path $nmKey -Force | Out-Null
Set-ItemProperty -Path $nmKey -Name "(default)" -Value $manifestPath
Write-Host "Chrome native messaging kaydi yapildi."

# ---------- 3) Eklenti politikasi (otomatik kurulum + otomatik guncelleme) ----------
# Not: Yeni Chrome surumleri HKCU politikalarini yok sayar; HKLM sarttir.
$policyKey = "HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist"
New-Item -Path $policyKey -Force | Out-Null
Set-ItemProperty -Path $policyKey -Name "1" -Value "$ExtId;$UpdateUrl" -Type String
Write-Host "Eklenti Chrome'a otomatik kurulmak uzere ayarlandi (HKLM)."

# ---------- Bitti ----------
Write-Host ""
Write-Host "======================================"
Write-Host " Kurulum tamamlandi!"
Write-Host "======================================"
Write-Host ""
Write-Host "Bir sonraki adim: Chrome'u tamamen kapatip yeniden acin."
Write-Host "Eklenti otomatik yuklenecek (sag ustte 'Yonetilen' olarak gorunebilir)."
Write-Host ""
Write-Host "Kullanim: YouTube'da bir video acin, sag alttaki 'VS Indir'"
Write-Host "düğmesine tiklayip MP4 (kalite secimi) veya MP3 secin."
Write-Host "Dosyalar Indirilenler klasorune kaydedilir."

# VS Youtube Video Donusturucu kurulumu
# - Yerel yardimci uygulamayi kurar (host + yt-dlp + ffmpeg)
# - Eklenti dosyalarini kurar (Chrome'a "paketlenmemis" olarak yuklenir)
# - Chrome native messaging kaydini yapar
# - Eski denemelerden kalan Chrome politikasini temizlemeyi dener
# Yonetici izni GEREKMEZ.
# Kullanim: KURULUM.bat'a cift tikla (veya powershell -ExecutionPolicy Bypass -File kurulum.ps1)
$ErrorActionPreference = "Stop"

$ExtId = "bomifdmlfmgpddmhhdngdagidodoaccp"
$HostName = "com.volatileshop.vs_yt"
$RepoZipUrl = "https://github.com/VolatileShop/vs-youtube-donusturucu/releases/latest/download/VS-Youtube-Donusturucu.zip"

$dir = Join-Path $env:LOCALAPPDATA "VS Youtube Donusturucu"
$extDir = Join-Path $dir "extension"
New-Item -ItemType Directory -Force $dir | Out-Null

# ---------- 0) Eski Chrome politikasini temizlemeyi dene (eski kurulum denemelerinden) ----------
try {
    $pol = "HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist"
    if (Test-Path $pol) {
        Remove-ItemProperty -Path $pol -Name "1" -ErrorAction Stop
        $k = Get-Item $pol -ErrorAction SilentlyContinue
        if ($k -and $k.Property.Count -eq 0) { Remove-Item $pol -Force -ErrorAction SilentlyContinue }
        Write-Host "Eski Chrome politikasi temizlendi."
    }
} catch {
    Write-Host "Not: Eski Chrome politikasi temizlenemedi (yonetici izni gerekir). Kaldirma betigi temizler."
}

# ---------- 1) Dosyalari yerlestir ----------
$stagedRoot = $null
foreach ($c in @(
    (Join-Path $PSScriptRoot "..\dist\vs-yt-host"),
    (Join-Path $PSScriptRoot ".."),
    (Join-Path $PSScriptRoot "..\.."),
    $PSScriptRoot
)) {
    if (Test-Path (Join-Path $c "vs-yt-host.exe")) { $stagedRoot = $c; break }
    if (Test-Path (Join-Path $c "host\vs-yt-host.exe")) { $stagedRoot = $c; break }
}

$stagedExt = $null
if ($stagedRoot) {
    $cand = @((Join-Path $stagedRoot "extension"), (Join-Path $stagedRoot "..\..\extension"))
    foreach ($e in $cand) {
        if (Test-Path (Join-Path $e "manifest.json")) { $stagedExt = $e; break }
    }
}

if (-not ($stagedRoot -and $stagedExt)) {
    Write-Host "Yerel derleme yok, GitHub'dan indiriliyor..."
    $zip = Join-Path $env:TEMP "vs-yt-kurulum.zip"
    $zipDir = Join-Path $env:TEMP "vs-yt-kurulum"
    Invoke-WebRequest -Uri $RepoZipUrl -OutFile $zip -UseBasicParsing
    if (Test-Path $zipDir) { Remove-Item $zipDir -Recurse -Force }
    Expand-Archive -Path $zip -DestinationPath $zipDir -Force
    $stagedRoot = $zipDir
    $stagedExt = Join-Path $zipDir "extension"
}
if (-not (Test-Path (Join-Path $stagedExt "manifest.json"))) {
    throw "Eklenti dosyalari bulunamadi. Lutfen en yeni kurulum paketini (Release) indirip tekrar deneyin."
}

# host dosyalari
$hostSrc = $stagedRoot
if (-not (Test-Path (Join-Path $hostSrc "vs-yt-host.exe"))) { $hostSrc = Join-Path $stagedRoot "host" }
Copy-Item (Join-Path $hostSrc "*") $dir -Recurse -Force
Write-Host "Yardimci uygulama kuruldu: $dir"

# eklenti dosyalari
if (Test-Path $extDir) { Remove-Item $extDir -Recurse -Force }
Copy-Item $stagedExt $extDir -Recurse -Force
Write-Host "Eklenti dosyalari kuruldu: $extDir"

foreach ($f in @("vs-yt-host.exe", "yt-dlp.exe", "ffmpeg.exe")) {
    $p = Join-Path $dir $f
    if (-not (Test-Path $p)) { throw "Eksik dosya: $p" }
}
if (-not (Test-Path (Join-Path $extDir "manifest.json"))) { throw "Eklenti dosyalari eksik: manifest.json yok" }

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

# ---------- 3) Klasoru panoya kopyala, Explorer'da ac ve chrome://extensions'i ac ----------
try { Set-Clipboard -Value $extDir } catch { }
try { Start-Process explorer.exe -ArgumentList "`"$extDir`"" } catch { }
try {
    $chrome = @("C:\Program Files\Google\Chrome\Application\chrome.exe", "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe") |
        Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($chrome) { Start-Process $chrome -ArgumentList "chrome://extensions" }
} catch { }

# ---------- Bitti ----------
Write-Host ""
Write-Host "======================================"
Write-Host " Kurulum tamamlandi!"
Write-Host "======================================"
Write-Host ""
Write-Host "Son adim (tek seferlik, ~30 saniye): acilan Chrome sekmesinde:"
Write-Host "  1. Sag ustteki 'Gelistirici modu' anahtarini ACIN"
Write-Host "  2. 'Paketlenmemis oge yukle' dugmesine tiklayin"
Write-Host "  3. Acilan secme penceresinde ustteki yol cubuguna tiklayip"
Write-Host "     (Ctrl+V ile) ASAGIDAKI klasor yolunu yapistirin ve Enter'a"
Write-Host "     basip 'Klasor Sec' deyin:"
Write-Host ""
Write-Host "     >>> $extDir <<<"
Write-Host ""
Write-Host "     (Yol panoya kopyalandi; klasor Explorer penceresinde de acildi.)"
Write-Host ""
Write-Host "  DIKKAT: Indirdiginiz ZIP'in icindeki klasoru DEGIL, yukaridaki"
Write-Host "  kurulu klasoru secin. Otomatik guncellemeler o klasore yapilir;"
Write-Host "  ZIP klasoru secilirse ya da silinirse eklenti bozulur."
Write-Host ""
Write-Host "Sonrasinda YouTube'da bir video actiginizda sag altta"
Write-Host "'VS Indir' paneli cikacak. Dosyalar Indirilenler'e kaydedilir."
Write-Host ""
Write-Host "Guncellemeler otomatiktir: yardimci uygulama yeni surumleri"
Write-Host "indirir, Chrome'u bir sonraki acisinizda devreye girer."

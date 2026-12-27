# VS Youtube Video Donusturucu kaldirma
# Yonetici izni yalnizca gerekiyorsa istenir (eski HKLM politikasi varsa).
# Kullanim: powershell -ExecutionPolicy Bypass -File kaldir.ps1
$ErrorActionPreference = "Continue"

$ExtId = "bomifdmlfmgpddmhhdngdagidodoaccp"
$HostName = "com.volatileshop.vs_yt"
$dir = Join-Path $env:LOCALAPPDATA "VS Youtube Donusturucu"

# Native messaging kaydi
Remove-Item "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName" -Force -ErrorAction SilentlyContinue

# Eski HKLM politikasi varsa temizle (yonetici izni gerekebilir)
$pol = "HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist"
Remove-ItemProperty -Path $pol -Name "1" -ErrorAction SilentlyContinue
$k = Get-Item $pol -ErrorAction SilentlyContinue
if ($k -and $k.Property.Count -gt 0) {
    # Bir daha dene: yonetici izni ile
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        Write-Host "Eski Chrome politikasi icin yonetici izni isteniyor (UAC'de Evet deyin)..."
        Start-Process powershell -Verb RunAs -Wait -ArgumentList @(
            "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command",
            "Remove-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist' -Name '1' -ErrorAction SilentlyContinue; " +
            "`$k = Get-Item 'HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist' -ErrorAction SilentlyContinue; " +
            "if (`$k -and `$k.Property.Count -eq 0) { Remove-Item -LiteralPath 'HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist' -Force -ErrorAction SilentlyContinue }"
        )
    }
} elseif ($k) {
    Remove-Item $pol -Force -ErrorAction SilentlyContinue
}
Remove-ItemProperty -Path "HKCU:\Software\Policies\Google\Chrome\ExtensionInstallForcelist" -Name "1" -ErrorAction SilentlyContinue

# Program dosyalari
if (Test-Path $dir) {
    Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path $dir) {
        Write-Host "Not: '$dir' tamamen silinemedi (dosyalar kullaniliyor olabilir). Chrome'u kapattiktan sonra tekrar deneyin."
        Write-Host "Ardindan chrome://extensions sayfasindan 'VS Youtube Video Donusturucu' eklentisini kaldirmaniz gerekir."
    }
}

Write-Host ""
Write-Host "Kaldirma tamamlandi."
if (Test-Path $dir) {
    Write-Host "Son adim: Chrome'da chrome://extensions acip 'VS Youtube Video Donusturucu' eklentisini 'Kaldir' ile silin."
} else {
    Write-Host "Chrome'da kaldirilacak eklenti kaldiysa: chrome://extensions sayfasindan silin."
}

# VS Youtube Video Donusturucu kaldirma
# Kullanim: powershell -ExecutionPolicy Bypass -File kaldir.ps1
$ErrorActionPreference = "Continue"

# Yonetici izni (HKLM politikasi silinecek)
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
$dir = Join-Path $env:LOCALAPPDATA "VS Youtube Donusturucu"

# Native messaging kaydi
Remove-Item "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName" -Force -ErrorAction SilentlyContinue
Remove-Item "HKLM:\SOFTWARE\Google\Chrome\NativeMessagingHosts\$HostName" -Force -ErrorAction SilentlyContinue

# Eklenti politikasi (HKLM + eski HKCU kaydi varsa temizle)
$policyKey = "HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist"
Remove-ItemProperty -Path $policyKey -Name "1" -ErrorAction SilentlyContinue
$k = Get-Item $policyKey -ErrorAction SilentlyContinue
if ($k -and $k.Property.Count -eq 0) { Remove-Item $policyKey -Force -ErrorAction SilentlyContinue }
Remove-ItemProperty -Path "HKCU:\Software\Policies\Google\Chrome\ExtensionInstallForcelist" -Name "1" -ErrorAction SilentlyContinue

# Program dosyalari
if (Test-Path $dir) {
    Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path $dir) {
        Write-Host "Not: '$dir' tamamen silinemedi (calisan bir surec kullanabilir). Chrome'u kapattiktan sonra tekrar deneyin."
    }
}

Write-Host "Kaldirma tamamlandi. Chrome'u yeniden baslatirsaniz eklenti otomatik kaldirilir."

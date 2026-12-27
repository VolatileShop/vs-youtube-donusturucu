# VS Youtube Video Donusturucu kaldirma
# Kullanim: powershell -ExecutionPolicy Bypass -File kaldir.ps1
$ErrorActionPreference = "Continue"

$ExtId = "bomifdmlfmgpddmhhdngdagidodoaccp"
$HostName = "com.volatileshop.vs_yt"
$dir = Join-Path $env:LOCALAPPDATA "VS Youtube Donusturucu"

# Native messaging kaydi
Remove-Item "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName" -Force -ErrorAction SilentlyContinue

# Eklenti politikasi
$policyKey = "HKCU:\Software\Policies\Google\Chrome\ExtensionInstallForcelist"
Remove-ItemProperty -Path $policyKey -Name "1" -ErrorAction SilentlyContinue
# Bos anahtari temizle
$k = Get-Item $policyKey -ErrorAction SilentlyContinue
if ($k -and $k.Property.Count -eq 0) { Remove-Item $policyKey -Force -ErrorAction SilentlyContinue }

# Program dosyalari
if (Test-Path $dir) {
    Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path $dir) {
        Write-Host "Not: '$dir' tamamen silinemedi (calisan bir surec kullanabilir). Chrome'u kapattiktan sonra tekrar deneyin."
    }
}

Write-Host "Kaldirma tamamlandi. Chrome'u yeniden baslatirsaniz eklenti otomatik kaldirilir."

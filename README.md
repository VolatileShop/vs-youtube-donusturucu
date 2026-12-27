# VS Youtube Video Dönüştürücü

YouTube videolarını **MP4** (kalite seçimiyle: 360p–2160p 4K) veya **MP3** olarak indiren Chrome eklentisi + yerel yardımcı uygulama. Tamamen ücretsiz.

## Nasıl çalışır?

1. YouTube'da bir video açtığınızda eklenti **bağlantıyı otomatik kopyalar** ve sağ altta küçük bir panel gösterir.
2. Panelden **MP4 Video** (kalite: 2160p / 1440p / 1080p / 720p / 480p / 360p) veya **MP3 Ses** seçip **İndir**'e basarsınız.
3. İndirme, bilgisayardaki **yerel yardımcı uygulama** (yt-dlp + ffmpeg) tarafından yapılır; ilerleme panelde canlı gösterilir.
4. Dosyalar **İndirilenler** klasörüne kaydedilir.

Hiçbir sunucu kullanılmaz; video doğrudan YouTube'dan sizin bilgisayarınıza indirilir. Hızlı, sınırsız ve ücretsizdir.

## Kurulum

1. [Releases](https://github.com/VolatileShop/vs-youtube-donusturucu/releases) sayfasından `VS-Youtube-Donusturucu.zip` dosyasını indirin ve bir klasöre çıkartın.
2. Çıkarttığınız klasördeki **`KURULUM.bat`** dosyasına **çift tıklayın** — yönetici izni gerekmez, kurulum otomatik tamamlanır ve Chrome'da `chrome://extensions` sayfası açılır.
3. Açılan sayfada **tek seferlik** bu adımları yapın:
   - Sağ üstteki **Geliştirici modu** anahtarını açın
   - **Paketlenmemiş öğe yükle** düğmesine tıklayın; açılan pencereye kurulumun panoya kopyaladığı yolu yapıştırın: `%LOCALAPPDATA%\VS Youtube Donusturucu\extension`
   - **Dikkat:** İndirdiğiniz ZIP'in içindeki `extension` klasörünü **değil**, kurulum klasörünü seçin — otomatik güncellemeler o klasöre yapılır; ZIP klasörü seçilirse ya da silinirse eklenti bozulur.
4. YouTube'da bir video açın — sağ altta **"VS İndir"** paneli çıkacak.

**Güncellemeler:** Yerel yardımcı uygulama yeni sürümleri GitHub'dan otomatik indirir; eklenti güncellemesi Chrome'un bir sonraki açılışında devreye girer. Yardımcı uygulama güncellemesi için `KURULUM.bat`'ı tekrar çalıştırmak yeterli.

### Kaldırma

Klasördeki **`KALDIR.bat`** dosyasına çift tıklayın, ardından `chrome://extensions` sayfasından eklentiyi kaldırın.

## Sıkça sorulanlar

**Panel veya indirme çalışmıyor?**
- Chrome'u kurulumdan sonra tamamen yeniden başlattınız mı?
- `chrome://extensions` sayfasında "VS Youtube Video Dönüştürücü" görünüyorsa eklenti hazır; indirme çalışmıyorsa yardımcı uygulama kurulu olmayabilir, `kurulum.ps1`'i tekrar çalıştırın.

**MP3 kalitesi?**
- En yüksek kalitede (320 kbps'ye kadar) dönüştürülür; MP3 kalitesi kaynağın ses akışına bağlıdır.

**4K (2160p) indirmede dikkat?**
- Yüksek çözünürlükler genelde VP9 codec'iyle gelir; dosya MP4 kabına yazılır fakat bazı oynatıcılar bunu açmayabilir. VLC önerilir.

**Yaş sınırı üyelik gerektiren videolar?**
- Bu sürümde desteklenmez.

## Geliştirici notları

- `extension/` : Chrome eklentisi (Manifest V3). Eklenti kimliği `bomifdmlfmgpddmhhdngdagidodoaccp`.
- `host/host.py` : Native messaging host'u; Chrome'dan komut alır, yt-dlp'yi çalıştırır, ilerlemeyi geri yollar.
- `scripts/pack_crx.py` : CRX3 paketleyici (Chrome gerektirmez, `cryptography` kütüphanesi ile imzalar).
- `scripts/kurulum.ps1` / `kaldir.ps1` : Kurulum ve kaldırma.

### Sürümlendirme ve yayın

- `extension/manifest.json` içindeki `version` alanı her sürümde artırılır.
- `v*` etiketi push'lanınca GitHub Actions: host'u derler → CRX paketler → Release oluşturur → `gh-pages` dalına `updates.xml` + `extension.crx` yayınlar → Chrome otomatik güncelleme yapar.

### Yerel geliştirme

```powershell
pip install pyinstaller cryptography
pyinstaller --clean --noconfirm host.spec   # host derleme
python scripts/pack_crx.py --extension extension --key extension.pem --out extension.crx
```

`extension.pem` depoya girmez; GitHub Actions `CRX_PRIVATE_KEY` secret'ından okur.

## Yasal not

Bu araç kişisel kullanım içindir. Telif hakkı olan içerikleri izin olmadan indirmek YouTube Kullanım Şartları'na ve yerel yasalara aykırı olabilir; sorumluluk kullanıcıya aittir.

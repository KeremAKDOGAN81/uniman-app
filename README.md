![UniMan: ders programın, ortalaman ve devamsızlığın tek uygulamada. Yanında ana sayfa ve ortalama ekranları.](docs/gorseller/tanitim.png)

# UniMan

[English](README.en.md)

UniMan üniversite öğrencileri için bir ders asistanı. Açınca günün dersleri tek bir çizgide görünür: şu an hangi derstesin, bitmesine ne kadar var, sırada ne var. Ortalamanı, finalden alman gereken notu ve kalan devamsızlık hakkını da hesaplar.

İnternetsiz çalışır. Hesap açman gerekmez, kayıtların telefonunda kalır.

> Henüz mağazada değil. Önce Google Play'de yayımlanacak, iPhone sürümü sonra gelecek.

## Ekranlar

<p align="center">
  <img src="docs/magaza/gorseller/play-ekran-2-final.png" width="32%" alt="Final hesabı: Olasılık dersinden geçmek için finalden en az 68 gerekiyor">
  <img src="docs/magaza/gorseller/play-ekran-3-ortalama.png" width="32%" alt="Dönem ortalaması 3.39, genel ortalama 2.94 ve 3.00 hedefi için gereken ortalama">
  <img src="docs/magaza/gorseller/play-ekran-4-hafta.png" width="32%" alt="Haftalık program: dersler, sınıflar ve aradaki boş saatler">
</p>
<p align="center">
  <img src="docs/magaza/gorseller/play-ekran-5-sinav.png" width="32%" alt="Yaklaşan sınav ve ödevler, kaç gün kaldığıyla">
  <img src="docs/magaza/gorseller/play-ekran-6-devamsizlik.png" width="32%" alt="Her derste kalan devamsızlık hakkı">
  <img src="docs/magaza/gorseller/play-ekran-7-not.png" width="32%" alt="Veri Yapıları dersine bağlı, tahta fotoğraflı bir not">
</p>

## Neler yapar?

### Program

- Günü ya da bütün haftayı gösterir. Hafta sonu dersleri de eklenir.
- Dersten 10, 15, 30 dakika ya da 1, 2, 3 saat önce haber verir. İstersen 07.30'da günün derslerini, sınavlarını ve ödevlerini bildirir.
- Resmî tatillerde ve dönem tarihlerinin dışında ders bildirimi göndermez. Okulunun tatillerini de ekleyebilirsin.
- Haftalık programını arkadaşına yazı olarak gönderebilirsin.

### Ortalama ve final

- Vize ve ödev notlarını girince finalden en az kaç alman gerektiğini söyler.
- Dönem ortalamanı ve genel ortalamanı (AGNO) ayrı gösterir.
- Hedeflediğin genel ortalamayı yazınca, notu girilmemiş derslerden kaç ortalama gerektiğini hesaplar.
- Harf notu sınırlarını okuluna göre değiştirebilirsin.
- Tekrar aldığın dersi eskisine bağlarsın, genel ortalamada ikisinden yalnızca biri sayılır.

### Sınav, ödev ve devamsızlık

- Sınav ve ödevden 1 saat ya da 1 gün önce hatırlatır.
- Sınav haftasında, dersin olmadığı gün sıradaki sınavını ana sayfada büyük yazar, ne kadar kaldığını gösterir.
- Derslerinin devamsızlık hakkını hesaplar, kaç hakkın kaldığını gösterir.

### Notlar ve dönemler

- Notunu dersine bağlar, yanına tahtanın fotoğrafını eklersin.
- Yarım kalan notun kaybolmaz, uygulama kapansa da kaldığın yerden sürdürürsün.
- Yeni dönem başlatınca eskisi arşive kaydedilir. Eski derslerin, notların ve ortalaman orada durur, notlarda arama arşive de bakar.

## Kayıtların sende

Uygulamanın sunucusu, reklamı ve kullanım takibi yok. Yedeğini kendin alır, yeni telefonuna kendin taşırsın. Android'de istersen 3 ayda bir seçtiğin klasöre kendiliğinden yedek alır. Ayrıntılar [gizlilik politikasında](PRIVACY.md).

UniMan bağımsız bir uygulamadır, hiçbir üniversiteyle ya da OBS sistemiyle bağlantısı yoktur. Hesapladığı ortalama bilgi içindir; resmî notun okulunun sistemindekidir.

Sorun ya da önerin varsa [GitHub Issues](https://github.com/KeremAKDOGAN81/uniman-app/issues) sayfasına yazabilirsin.

## Geliştirme

React Native (Expo SDK 58), TypeScript ve SQLite ile yazıldı.

| Belge | İçinde ne var |
| --- | --- |
| [Geliştirme notları](docs/gelistirme.md) | Kurulum, ekranlar, kodun yapısı, yedek dosyasının biçimi |
| [Tasarım dili](docs/tasarim-dili.md) | Gün çizgisi arayüzünün kuralları |
| [Ders ve dönem yapısı](docs/ders-ve-donem-yapisi.md) | Kayıtların birbirine nasıl bağlandığı |
| [Hesap kuralları](docs/hesap-kurallari.md) | Ortalama, final, tatil ve devamsızlık hesapları |
| [Yol haritası](docs/yol-haritasi.md) | Bitenler ve sıradakiler |

## Lisans

Tüm hakları saklıdır. Kod yalnızca incelenmesi için açıktır; izinsiz kopyalanamaz, değiştirilemez ve yayımlanamaz. Ayrıntılar: [LICENSE](LICENSE)

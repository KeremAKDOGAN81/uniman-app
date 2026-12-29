# Simge ve ekran görüntüleri

## İstenenler

| Görsel | Mağaza | Boyut | Durum |
| --- | --- | --- | --- |
| Uygulama simgesi | Google | 512×512 PNG, en çok 1024 KB | Hazır: `gorseller/play-simge-512.png` |
| Uygulama simgesi | Apple | 1024×1024, saydamsız | Hazır: `assets/images/icon.png`, derlemeyle gider |
| Öne çıkan görsel | Google, zorunlu | 1024×500 PNG ya da JPEG, saydamsız | Hazır: `gorseller/play-kapak-1024x500.png` (28 Aralık 2026'da üç örnekten seçildi) |
| Telefon görüntüleri | Google | 2–8 tane, kenarlar 320–3840 piksel, uzun kenar kısanın en çok 2,3 katı | Yeniden alınacak: `gorseller/play-ekran-1-ana.png` … `play-ekran-7-not.png`, 1080×1920. 28 Aralık 2026'da çekildi, eski alt çubuğu gösteriyor |
| iPhone görüntüleri | Apple | 1179×2556 ya da 1206×2622, 1–10 tane, saydamsız | iPhone denemesinde alınacak |

iPhone görüntüsü gerçek iPhone'dan alınır, Android görüntüsü konmaz. Apple'ın istediği boyutu iPhone 14 Pro, 15, 15 Pro, 16 (1179×2556) ve 16 Pro, 17, 17 Pro (1206×2622) doğrudan verir. Deneme telefonunu bunlardan bulmak işi kolaylaştırır.

## Sıra

İlk üç görüntü arama sonuçlarında görünür, bu yüzden en güçlü ekranlar başta.

| # | Ekran | Üstündeki yazı |
| --- | --- | --- |
| 1 | Ana sayfa, ders sürerken | Günün tek çizgide |
| 2 | Hesap, Final | Finalden kaç alman gerek? |
| 3 | Hesap, ortalama | Ortalaman ve hedefin |
| 4 | Program, hafta görünümü | Bütün haftan |
| 5 | Takip, sınav ve ödevler | Sınavın yaklaşınca haber verir |
| 6 | Takip, devamsızlık | Kaç hakkın kaldı? |
| 7 | Notlar, fotoğraflı bir not | Tahtanın fotoğrafı dersinin yanında |

Görüntülerdeki kayıtlar uydurma: gerçek ad, okul ya da not görünmez. Ekranlar uygulamanın kendisinden alındı, yalnızca üstteki saat ve pil satırı kırpıldı. Bu ekranlardan biri değişirse görüntüsü yayından önce yeniden alınır. README'nin başındaki görseller (`docs/gorseller/`) 1. ve 3. ekrandan yapıldı, onlar da yenilenir. Yeniden alınırsa bu dönem harf notu girilen dersler, finali bekleyen derslerden farklı seçilir; ilk çekimde Fizik II ve Veri Yapıları ikisinde de var.

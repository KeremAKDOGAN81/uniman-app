# Simge ve ekran görüntüleri

## İstenenler

| Görsel | Mağaza | Boyut | Durum |
| --- | --- | --- | --- |
| Uygulama simgesi | Google | 512×512 PNG, en çok 1024 KB | Hazır: `gorseller/play-simge-512.png` |
| Uygulama simgesi | Apple | 1024×1024, saydamsız | Hazır: `assets/images/icon.png`, derlemeyle gider |
| Öne çıkan görsel | Google, zorunlu | 1024×500 PNG ya da JPEG, saydamsız | Hazır: `gorseller/play-kapak-1024x500.png` (28 Aralık 2026'da üç örnekten seçildi) |
| Telefon görüntüleri | Google | 2–8 tane, kenarlar 320–3840 piksel, uzun kenar kısanın en çok 2,3 katı | Hazır: `gorseller/play-ekran-1-ana.png` … `play-ekran-7-not.png`, 1080×1920. 30 Aralık 2026'da yeni alt çubukla çekildi |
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

Görüntülerdeki kayıtlar uydurma: gerçek ad, okul ya da not görünmez. Ekranlar uygulamanın kendisinden alındı, yalnızca üstteki saat ve pil satırı kırpıldı. Bu ekranlardan biri değişirse görüntüsü yayından önce yeniden alınır. README'nin başındaki görseller (`docs/gorseller/`) 1. ve 3. ekrandan yapıldı, onlar da yenilenir. Bu dönem harf notu girilen dersler (Türk Dili, Web Programlama, Lineer Cebir) finali bekleyenlerden (Olasılık, Fizik II, Mantık Devreleri, Veri Yapıları) farklıdır; yeniden alınırsa bu ayrım korunur. README'deki resim açıklamalarında ekrandaki sayılar yazar, onlar da birlikte güncellenir.

Alt çubuk çerçeveye sığsın diye emülatör 1080×1929 ekranla, 400 yoğunlukta ve 28 Aralık 2026 10.35'e kurulu saatle kullanıldı.

## Görüntü açıklamaları

Play Console her görüntü için ekran okuyucuya okunacak bir açıklama istiyor (en çok 140 karakter). 2–7, README.md'dekilerle aynıdır; biri değişirse öteki de değişir.

1. Pazartesi günü tek çizgide: süren Veri Yapıları dersi, kalan süre, sıradaki dersler ve ödev
2. Final hesabı: Olasılık dersinden geçmek için finalden en az 68 gerekiyor
3. Dönem ortalaması 3.39, genel ortalama 2.94 ve 3.00 hedefi için gereken ortalama
4. Haftalık program: dersler, sınıflar ve aradaki boş saatler
5. Yaklaşan sınav ve ödevler, kaç gün kaldığıyla
6. Her derste kalan devamsızlık hakkı
7. Veri Yapıları dersine bağlı, tahta fotoğraflı bir not

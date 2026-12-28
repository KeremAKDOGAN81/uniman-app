# UniMan

[English](README.en.md)

Ders programını, dönem ve genel ortalamanı, final hedefini, notlarını ve hatırlatmalarını tek yerde tutan, internetsiz çalışan öğrenci uygulaması. **React Native (Expo SDK 58)** ile yazıldı. Bütün veriler telefondaki **SQLite** veritabanında kalır. Hesap açman gerekmez, sunucu yoktur.

**Paket:** `com.uniman.app` · **Sürüm:** 1.2.0

## Öne çıkanlar

- **Gün çizgisi arayüzü:** gün tek bir çizgi olarak akar, üzerindeki işaret şu anı gösterir. Beyaz zemin, tek vurgu yeşil, Hanken Grotesk yazı tipi, koyu tema. Kurallar [docs/tasarim-dili.md](docs/tasarim-dili.md) dosyasında.
- **Alt sekme çubuğu:** Ana Sayfa, Program, Hesap, Notlar, Takip (`InkTabBar`).
- **Bugüne odaklı ana sayfa:** selamlama, şu anki veya sıradaki ders ve **Günün dersleri** listesi.
- **Ders sayfası:** bir dersin saatleri, notları, sınavları, devamsızlığı ve harf notu tek yerde. Dersin adı buradan değişir, her yerde yeni adı görünür.
- **Dönemler ve arşiv:** yeni dönem başlatınca eskisi olduğu gibi arşive kaydedilir. Arşivdeki dönem açılır, düzenlenir, istenirse yeniden etkin yapılır.
- **Ders ve sınav hatırlatmaları:** dersten 1–3 saat önce; sınav ve ödevlerde istersen 1 saat veya 1 gün kala.
- **Hafta sonu programı:** cumartesi ve pazar dersleri de eklenebilir.
- **Genel ortalama ve hedef:** bütün dönemlerin ortalaması dönem ortalamasından ayrı görünür. Hedefini yazınca kalan derslerden kaç ortalama gerektiğini söyler.
- **Tatiller:** resmî tatilleri bilir, kendi tatillerini de eklersin. Tatilde ve dönemin tarihleri dışında ders bildirimi gelmez.
- **Harf notu sınırları:** Ayarlar'da YÖK tipik, sıkı ve esnek seçenekleri var; kendi okulunun sınırlarını da girebilirsin.
- **İlk açılış:** kısa bir tanıtım, ardından profil. Uygulama, profil kaydedilince açılır.
- **Otomatik yedek:** bir kez klasör seçince 3 ayda bir telefona yedek alınır (Android). İstediğin zaman kendin de alabilirsin.
- **Gizlilik:** yedeğini kendin paylaşmadıkça verilerin telefondan çıkmaz.

## Sekmeler

| Sekme | Ne işe yarar? |
|-------|----------------|
| **Ana Sayfa** | Selamlama, şu anki veya sıradaki ders, bugünün programı. |
| **Program** | Günlük ve haftalık görünüm (Pzt–Paz), derslik, ders hatırlatması, haftayı metin olarak paylaşma. |
| **Hesap** | **Final:** vize ve ağırlıklı etkinliklere göre finalden alman gereken not. **Ortalama:** etkin dönemin bütün dersleri ve dönem ortalaması (4,00'lük ve 100'lük), altında genel ortalama ve hedefin durumu; notu girilmeyen ders ortalamaya girmez. |
| **Notlar** | Etkin dönemin notları: ders seçimi, markdown önizleme, isteğe bağlı fotoğraf, sabitleme. Arama bütün dönemlere bakar. |
| **Takip** | Sınav ve ödev hatırlatmaları (isteğe bağlı erken uyarı) ile devamsızlık hakkı. Hak; hafta sayısı, haftalık saat ve devam yüzdesinden hesaplanır, elle de yazılabilir. |

### Diğer ekranlar

| Ekran | Ne işe yarar? |
|-------|----------------|
| **Ders sayfası** | Dersin bütün kayıtları ve işlemleri: not, devamsızlık, hatırlatma, harf notu, final hesabı, düzenleme, silme. |
| **Dönemler** | Etkin dönem ve arşiv: yeni dönem başlatma, geçmiş dönem ekleme, düzenleme, silme. Ayarlar'dan ve Hesap'taki dönem adından açılır. |
| **Genel ortalama** | Bütün dönemlerin ortalaması, uygulamadan önceki ortalaman, hedefin ve tekrar alınan derste hangi notun sayılacağı. Hesap'tan açılır. |
| **Tatiller** | Bir yıl içindeki resmî tatiller ve kendi eklediklerin. Ayarlar'dan açılır. |
| **Ayarlar** | Profil, dönemler, tatiller, harf notu sınırları, tema, bildirimler, sabah özeti, yedek. |

## Dersler ve dönemler

Her dersin tek bir kaydı vardır ve bir döneme aittir. Program saatleri, notlar, devamsızlık, sınav ve ödevler, final hesabı o kayda bağlanır; ada göre eşleştirme yapılmaz. Bir şey eklerken ders listeden seçilir ya da adı yazılır, etkin dönemde yoksa açılır.

Her zaman tek bir etkin dönem vardır, diğerleri arşivdedir. Arşivdeki derslerin haftalık bildirimi gelmez, zamanı gelmemiş sınav ve ödevlerin hatırlatması gelir. Kurallar ve tablolar [docs/ders-ve-donem-yapisi.md](docs/ders-ve-donem-yapisi.md) dosyasında, ortalama, tatil ve devamsızlık hesapları [docs/hesap-kurallari.md](docs/hesap-kurallari.md) dosyasında.

## Mimari

```
Expo Router ekranları
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (yalnızca yerel)
```

Önemli modüller: `lib/schema.ts` (tablolar ve sürüm geçişi), `lib/termScope.ts` (hangi kayıt hangi dönemde görünür), `lib/terms.ts`, `lib/gpa.ts`, `lib/overallGpa.ts` (genel ortalama ve hedef), `lib/calendar.ts` (tatiller ve ders günleri), `lib/attendance.ts`, `lib/finalGrade.ts`, `lib/morningSummary.ts`, `lib/notificationPlan.ts` (hangi bildirim ne zaman gelecek), `lib/notifications.ts` (telefondakileri plana eşitler), `components/InkTabBar.tsx`.

## Yedek

Yedek dosyası (`.uniman`) Ayarlar'dan alınır. İçinde bütün dönemler ve dersler, tatiller, program, hatırlatmalar, notlar ve fotoğrafları, final hesapları, devamsızlık, profil, tema, sabah özeti ve hesap ayarları bulunur.

- **Yedek al (Android):** dosyayı telefonda seçtiğin klasöre kaydeder. Klasör ilk seferde sorulur. Bu yedekleri uygulama silmez.
- **Otomatik yedek (Android):** aynı klasöre 3 ayda bir, uygulama açıkken kendiliğinden kaydeder. Son üç otomatik yedek kalır. Klasör seçilmediyse üç ayda bir sorulur.
- **Yedeği paylaş:** dosyayı başka telefona ya da bilgisayara gönderir. iPhone'da tek yol budur, oradan Dosyalar'a da kaydedilir.

Geri yükleyince, onayından sonra telefondaki mevcut verilerin yerine yedektekiler geçer. Dosya bozuk ya da eksikse telefondaki veriler değişmez. Kayıtlar telefonun bulut yedeğine (Android'de Google, iPhone'da iCloud) girmez; telefon değiştirirken yedek dosyası elle taşınır.

Dosyanın ilk satırı kayıtların JSON'u, devamı fotoğraflardır (`lib/backupFile.ts`). Biçimi sürüm 3'tür. Sürüm 2 dosyaları da açılır, onlarda tatiller ve hesap ayarları yoktur; 1.2.0 ve öncesindeki deneme sürümlerinin yedekleri açılmaz.

## Bilgisayarda çalıştırma

JDK 17, Android SDK ve bir cihaz veya emülatör gerekir.

**İlk kurulumda veya yeni bir native modül ekledikten sonra:**

```bash
npm install
npx expo run:android
```

**Günlük geliştirmede** (dev client cihazda veya emülatörde yüklüyse):

```bash
npm start
```

Yenilemek için Metro terminalinde `r` tuşuna bas veya emülatörde **Ctrl+M → Reload** seç.

## Telefona APK kurma (Android)

```bash
npx eas-cli build --platform android --profile preview
```

APK'yı Expo derleme sayfasından indir ve telefona kur. Telefon sorarsa bilinmeyen kaynaklardan yüklemeye izin ver.

## Gizlilik

Google Play için yayımlanan gizlilik politikası: [PRIVACY.md](PRIVACY.md)

## Lisans

Tüm hakları saklıdır. Kod yalnızca incelenmesi için açıktır; izinsiz kopyalanamaz, değiştirilemez ve yayımlanamaz. Ayrıntılar: [LICENSE](LICENSE)

## Belgeler

Expo SDK belgeleri (İngilizce): [docs.expo.dev v58](https://docs.expo.dev/versions/v58.0.0/)

# Geliştirme notları

[English](gelistirme.en.md)

**Paket:** `com.uniman.app` · **Sürüm:** 1.2.0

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

**Testler:**

```bash
npm test
npx tsc --noEmit
```

Yeni indirilen klasörde `tsc`, `transitionProperty` gibi stiller için hata verirse önce `npx expo customize tsconfig.json` çalıştır. Eksik olan `expo-env.d.ts` dosyasını oluşturur; `npm start` da aynısını yapar.

## Telefona APK kurma (Android)

```bash
npx eas-cli build --platform android --profile preview
```

APK'yı Expo derleme sayfasından indir ve telefona kur. Telefon sorarsa bilinmeyen kaynaklardan yüklemeye izin ver.

## Sekmeler

| Sekme | Ne işe yarar? |
|-------|----------------|
| **Ana Sayfa** | Selamlama, şu anki veya sıradaki ders, bugünün programı. Ders olmayan günde sıradaki sınav ve kalan süre. |
| **Program** | Günlük ve haftalık görünüm (Pzt–Paz), derslik, ders hatırlatması, haftayı metin olarak paylaşma. Bir ders birkaç güne birden eklenir, aynı saate iki ders konabilir. |
| **Hesap** | **Final:** vize ve ağırlıklı etkinliklere göre finalden alman gereken not. **Ortalama:** etkin dönemin bütün dersleri ve dönem ortalaması (4,00'lük ve 100'lük), altında genel ortalama ve hedefin durumu; notu girilmeyen ders ortalamaya girmez. |
| **Notlar** | Etkin dönemin notları: ders seçimi, markdown önizleme, isteğe bağlı fotoğraf (uzun kenarı en çok 2000 piksel saklanır; uzun ekran görüntüsü ve PNG olduğu gibi kalır), sabitleme. Arama bütün dönemlere bakar. Kaydedilmeden uygulama kapanırsa form kaldığı yerden açılır. |
| **Takip** | Sınav ve ödev hatırlatmaları (isteğe bağlı erken uyarı) ile devamsızlık hakkı. Hak; hafta sayısı, haftalık saat ve devam yüzdesinden hesaplanır, elle de yazılabilir. |

### Diğer ekranlar

| Ekran | Ne işe yarar? |
|-------|----------------|
| **İlk açılış** | Kısa bir tanıtım, ardından profil. Uygulama, profil kaydedilince açılır. |
| **Ders sayfası** | Dersin bütün kayıtları ve işlemleri: not, devamsızlık, hatırlatma, harf notu, final hesabı, düzenleme, silme. Dersin adı buradan değişir, her yerde yeni adı görünür. |
| **Dönemler** | Etkin dönem ve arşiv: yeni dönem başlatma, geçmiş dönem ekleme, arşivdekini yeniden etkin yapma, düzenleme, silme. Ayarlar'dan ve Hesap'taki dönem adından açılır. |
| **Genel ortalama** | Bütün dönemlerin ortalaması, uygulamadan önceki ortalaman, hedefin ve tekrar alınan derste hangi notun sayılacağı. Hesap'tan açılır. |
| **Tatiller** | Bir yıl içindeki resmî tatiller ve kendi eklediklerin. Ayarlar'dan açılır. |
| **Ayarlar** | Profil, dönemler, tatiller, harf notu sınırları (YÖK tipik, sıkı, esnek ya da kendi okulununki), tema, bildirimler, sabah özeti, yedek. |

## Dersler ve dönemler

Her dersin tek bir kaydı vardır ve bir döneme aittir. Program saatleri, notlar, devamsızlık, sınav ve ödevler, final hesabı o kayda bağlanır; ada göre eşleştirme yapılmaz. Bir şey eklerken ders listeden seçilir ya da adı yazılır, etkin dönemde yoksa açılır.

Her zaman tek bir etkin dönem vardır, diğerleri arşivdedir. Arşivdeki derslerin haftalık bildirimi gelmez, zamanı gelmemiş sınav ve ödevlerin hatırlatması gelir. Kurallar ve tablolar [ders-ve-donem-yapisi.md](ders-ve-donem-yapisi.md) dosyasında, ortalama, tatil ve devamsızlık hesapları [hesap-kurallari.md](hesap-kurallari.md) dosyasında.

## Mimari

```
Expo Router ekranları
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (yalnızca yerel)
```

Önemli modüller: `lib/schema.ts` (tablolar ve sürüm geçişi), `lib/termScope.ts` (hangi kayıt hangi dönemde görünür), `lib/terms.ts`, `lib/gpa.ts`, `lib/overallGpa.ts` (genel ortalama ve hedef), `lib/calendar.ts` (tatiller ve ders günleri), `lib/attendance.ts`, `lib/finalGrade.ts`, `lib/morningSummary.ts`, `lib/notificationPlan.ts` (hangi bildirim ne zaman gelecek), `lib/notifications.ts` (telefondakileri plana eşitler), `components/CapsuleTabBar.tsx`.

## Yedek

Yedek dosyası (`.uniman`) Ayarlar'dan alınır. İçinde bütün dönemler ve dersler, tatiller, program, hatırlatmalar, notlar ve fotoğrafları, final hesapları, devamsızlık, profil, tema, sabah özeti ve hesap ayarları bulunur.

- **Yedek al (Android):** dosyayı telefonda seçtiğin klasöre kaydeder. Klasör ilk seferde sorulur. Bu yedekleri uygulama silmez.
- **Otomatik yedek (Android):** aynı klasöre 3 ayda bir, uygulama açıkken kendiliğinden kaydeder. Son üç otomatik yedek kalır. Klasör seçilmediyse üç ayda bir sorulur.
- **Yedeği paylaş:** dosyayı başka telefona ya da bilgisayara gönderir. iPhone'da tek yol budur, oradan Dosyalar'a da kaydedilir.

Geri yükleyince, onayından sonra telefondaki mevcut verilerin yerine yedektekiler geçer. Dosya bozuk ya da eksikse telefondaki veriler değişmez. Kayıtlar telefonun bulut yedeğine (Android'de Google, iPhone'da iCloud) girmez; telefon değiştirirken yedek dosyası elle taşınır.

Dosyanın ilk satırı kayıtların JSON'u, devamı fotoğraflardır (`lib/backupFile.ts`). Biçimi sürüm 4'tür. Sürüm 3 ve 2 dosyaları da açılır: ikisinde ders hatırlatması saatle yazılıdır, sürüm 2'de tatiller ve hesap ayarları da yoktur; 1.2.0 ve öncesindeki deneme sürümlerinin yedekleri açılmaz.

Tabloları değiştiren bir güncelleme, kayıtlara dokunmadan önce veritabanını telefonda `uniman-onceki.db` adıyla kopyalar (`lib/schema.ts`). Yalnızca son kopya kalır, fotoğraflar içinde yoktur; 30 gün sonraki ilk açılışta silinir. Kopyayı uygulama kendisi geri yüklemez; güncelleme kayıtları bozarsa sonraki sürüm oradan kurtarabilir.

## Belgeler

Expo SDK belgeleri (İngilizce): [docs.expo.dev v58](https://docs.expo.dev/versions/v58.0.0/)

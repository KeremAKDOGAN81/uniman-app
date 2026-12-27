# UniMan

[English](README.en.md)

Ders programını, AGNO'nu, final hedefini, notlarını ve hatırlatmalarını tek yerde tutan, internetsiz çalışan öğrenci uygulaması. **React Native (Expo SDK 57)** ile yazıldı. Bütün veriler telefondaki **SQLite** veritabanında kalır. Hesap açman gerekmez, sunucu yoktur.

**Paket:** `com.uniman.app` · **Sürüm:** 1.2.0

## Öne çıkanlar

- **Gün çizgisi arayüzü:** gün tek bir çizgi olarak akar, üzerindeki işaret şu anı gösterir. Beyaz zemin, tek vurgu yeşil, Hanken Grotesk yazı tipi, koyu tema. Kurallar [docs/tasarim-dili.md](docs/tasarim-dili.md) dosyasında.
- **Alt sekme çubuğu:** Ana Sayfa, Program, Hesap, Notlar, Takip (`InkTabBar`).
- **Bugüne odaklı ana sayfa:** selamlama, şu anki veya sıradaki ders ve **Günün dersleri** listesi.
- **Ders merkezi:** bir derse dokununca not, devamsızlık, hatırlatma ve AGNO / final kısayolları açılır.
- **Ders ve sınav hatırlatmaları:** dersten 1–3 saat önce; sınav ve ödevlerde istersen 1 saat veya 1 gün kala.
- **Hafta sonu programı:** cumartesi ve pazar dersleri de eklenebilir.
- **Harf notu eşikleri:** Ayarlar'da YÖK tipik, sıkı ve esnek seçenekleri var.
- **İlk açılış:** kısa bir tanıtım, ardından profil. Uygulama, profil kaydedilince açılır.
- **Gizlilik:** JSON yedeğini kendin dışa aktarmadıkça verilerin telefondan çıkmaz.

## Sekmeler

| Sekme | Ne işe yarar? |
|-------|----------------|
| **Ana Sayfa** | Selamlama, şu anki veya sıradaki ders, bugünün programı. |
| **Program** | Günlük ve haftalık görünüm (Pzt–Paz), derslik, ders hatırlatması, haftayı metin olarak paylaşma. |
| **Hesap** | **Final:** vize ve ağırlıklı etkinliklere göre finalden alman gereken not. **AGNO:** aktif dönemin ortalaması (4,00'lük ve 100'lük). |
| **Notlar** | Derse etiketli notlar, markdown önizleme, isteğe bağlı fotoğraf, sabitleme, arama. |
| **Takip** | Sınav ve ödev hatırlatmaları (isteğe bağlı erken uyarı) ile devamsızlık sınırı. |

### Diğer ekranlar

| Ekran | Ne işe yarar? |
|-------|----------------|
| **Ders merkezi** | Derse özel işlemler: not, devamsızlık, hatırlatma; kayıt yoksa AGNO / final ekleme. |
| **Ayarlar** | Profil, dönem, harf notu eşikleri, tema, bildirimler, sabah özeti, yedek. |
| **Haftalık rapor** | İsteğe bağlı özet ekranı (ana sayfada bağlantısı yok). |

## Ortak ders adları

Program, AGNO, devamsızlık, notlar ve final hedefleri aynı ders adlarını kullanır (`lib/courseCatalog.ts`). Ders adı girerken kayıtlı dersler öneri olarak çıkar; bir dersin bütün kayıtları ders merkezinde toplanır.

## Mimari

```
Expo Router ekranları
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (yalnızca yerel)
```

Önemli modüller: `lib/gpa.ts`, `lib/finalGrade.ts`, `lib/morningSummary.ts`, `lib/notifications.ts`, `components/InkTabBar.tsx`.

## Yedek

Ayarlar'dan JSON olarak dışa aktarılır. Yedekte dersler, program, hatırlatmalar, notlar, final hedefleri, devamsızlık, profil, tema, aktif dönem, sabah özeti ve harf notu eşikleri bulunur.

İçe aktarınca, onayından sonra telefondaki mevcut verilerin yerine yedektekiler geçer. Not fotoğraflarının yolu cihaza özeldir; yedeği başka bir telefona yüklersen fotoğraflar görünmeyebilir.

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

## Belgeler

Expo SDK belgeleri (İngilizce): [docs.expo.dev v57](https://docs.expo.dev/versions/v57.0.0/)

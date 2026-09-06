# UniMan

[English](README.md)

Program, AGNO, final hedefi, not ve hatırlatma için **çevrimdışı** öğrenci asistanı. **React Native (Expo SDK 57)**. Tüm veriler telefonda **SQLite**’ta kalır — hesap yok, sunucu yok.

**Paket:** `com.kodlarinefendisi.uniman` · **Sürüm:** 1.2.0

## Öne çıkanlar

- **Campus Ink arayüz** — kağıt gri zemin, lacivert vurgu (`#0F3D68`), Source Serif başlıklar, sade ders kartları.
- **Alt sekme çubuğu** — Ana sayfa, Program, Hesap, Notlar, Takip (`InkTabBar`).
- **Ana sayfa bugüne odaklı** — selamlama + canlı/sıradaki ders + **Günün dersleri**.
- **Ders merkezi** — not, devamsızlık, hatırlatma, AGNO / final kısayolları.
- **Hatırlatmalar** — dersten 1–3 saat önce; sınav/ödevde 1 saat veya 1 gün kala.
- **Hafta sonu programı** — Cumartesi ve Pazar desteklenir.
- **Harf notu presetleri** — Ayarlar’da YÖK tipik / sıkı / esnek eşikler.
- **İlk açılış** — kısa tanıtım, profil. Profil kaydedilmeden uygulama açılmaz.
- **Gizlilik** — veriler telefondan çıkmaz; yalnızca JSON yedek dışa aktarırsan paylaşırsın.

## Sekmeler

| Sekme | Ne işe yarar? |
|-------|----------------|
| **Ana sayfa** | Selamlama, şimdiki/sıradaki ders, günün program satırları. |
| **Program** | Gün / hafta (Pzt–Paz), sınıf, ders hatırlatması, haftayı paylaş. |
| **Hesap** | **Final:** vize + ağırlıklı etkinliklerden gerekli not. **AGNO:** aktif döneme göre ortalama. |
| **Notlar** | Derse etiketli notlar, markdown, fotoğraf, sabitleme, arama. |
| **Takip** | Sınav/ödev hatırlatmaları (erken uyarı seçenekli) ve devamsızlık. |

### Ek ekranlar

| Ekran | Ne işe yarar? |
|-------|----------------|
| **Ders merkezi** | Derse özel: not, devamsızlık, hatırlatma, AGNO / final. |
| **Ayarlar** | Profil, dönem, harf eşikleri, tema, bildirimler, sabah özeti, yedek. |
| **Haftalık rapor** | İsteğe bağlı özet ekranı (ana sayfada link yok). |

## Ders birleştirme

Program, AGNO, devamsızlık, notlar ve final hesapları aynı ders kataloğunu kullanır (`lib/courseCatalog.ts`).

## Mimari

```
Expo Router ekranları
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (yalnızca yerel)
```

## Yedek

Ayarlar → JSON dışa aktar (dersler, program, hatırlatmalar, notlar, final hedefleri, devamsızlık, profil, tema, aktif dönem, sabah özeti, harf ölçeği). Not fotoğrafları cihaza özel URI’dır; başka telefonda içe aktarınca görünmeyebilir.

## Çalıştırma

JDK 17, Android SDK ve emülatör veya cihaz gerekir.

**İlk kurulum / native paket sonrası:**

```bash
npm install
npx expo run:android
```

**Günlük geliştirme** (dev client zaten yüklüyse):

```bash
npm start
```

Yenileme: Metro terminalinde `r`, veya emülatörde **Ctrl+M → Reload**.

## Telefona APK

```bash
npx eas-cli build --platform android --profile preview
```

Expo build sayfasından APK’yı indir, telefona at, kur.

## Gizlilik

Play Store için kamu politikası: [PRIVACY.md](PRIVACY.md)

## Dokümantasyon

Expo SDK: [docs.expo.dev v57](https://docs.expo.dev/versions/v57.0.0/)

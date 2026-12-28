# Mağaza formları

Cevapların hepsi tek bir gerçeğe dayanıyor: uygulama telefondan dışarı hiçbir veri göndermiyor. Hesap, sunucu, reklam, analitik ya da çevrimiçi yedek eklenirse bu sayfadaki cevaplar da değişir.

## Kerem'in dolduracakları

| Alan | Not |
| --- | --- |
| Destek e-postası | Google'da zorunlu ve mağaza sayfasında herkese görünür. Kişisel adres yerine uygulamaya özel bir adres açmak daha rahat olur. |
| Destek adresi (Apple) | Zorunlu. Açılan sayfada sana ulaşılacak gerçek bir iletişim bilgisi bulunmalı. |
| Telif satırı (Apple) | `2027 Kerem Akdoğan` |
| Satıcı bildirimi (Apple, AB) | Bütün geliştiricilerden isteniyor. Uygulama ücretsiz ve bir iş için değilse "This is not a trader account" seçilir. Yeri: Business > Agreements > Compliance. |

## Google Play Console

Gizlilik politikası adresi: `https://github.com/KeremAKDOGAN81/uniman-app/blob/main/PRIVACY.md`

Adres, bu dal `main`'e birleşip gönderilince güncel metni gösterir. Politika formu kaydetmeden önce orada olmalı.

| Bölüm | Cevap |
| --- | --- |
| Uygulama mı, oyun mu | Uygulama, ücretsiz |
| Kategori | Eğitim |
| Reklam | Hayır |
| Uygulama erişimi | Bütün özellikler giriş yapmadan açık |
| İçerik derecelendirmesi | Kategori: yardımcı uygulama. Şiddet, cinsellik, kumar, kullanıcılar arası iletişim, konum paylaşımı ve satın alma sorularının hepsi: Hayır |
| Hedef kitle | 16–17 ve 18 yaş üstü. 13 yaş altı seçilirse Google'ın aile kuralları devreye girer. |
| Veri güvenliği | "Veri topluyor ya da paylaşıyor mu?": Hayır. Telefonda kalan veri Google'ın tanımında toplanmış sayılmıyor. Form yine de doldurulmak zorunda, kapalı testte de. |
| Reklam kimliği | Kullanılmıyor |
| Haber, kamu, finans, sağlık | Hiçbiri |

**Tam saat izni:** uygulama `SCHEDULE_EXACT_ALARM` kullanıyor. Google'ın kısıtladığı izin öteki, `USE_EXACT_ALARM`; onu yalnızca alarm, zamanlayıcı ve takvim uygulamaları kullanabiliyor. Console yine de bir açıklama isterse:

> Öğrencinin kurduğu ders ve sınav hatırlatmalarını seçtiği dakikada göstermek için. İzin isteğe bağlıdır, kullanıcı telefonun ayarlarından açar. Verilmezse hatırlatmalar yine gelir, yalnızca gecikebilir.

### Yayın başvurusunda sorulacaklar

Google kapalı testten sonra bunları soruyor. Test sürerken not tutulursa başvuru hazır olur.

- Denemeye katılacak kişileri bulmak kolay mıydı?
- Deneyenler bütün özellikleri kullandı mı, gerçek kullanıcı gibi mi davrandı?
- Hangi geri bildirimler geldi, nasıl toplandı?
- Uygulama kimin için, ona ne kazandırıyor, ilk yıl kaç kurulum bekleniyor?
- Testten sonra ne değişti, yayına hazır olduğuna nasıl karar verildi?

## App Store Connect

Gizlilik politikası adresi Google'dakiyle aynı.

| Bölüm | Cevap |
| --- | --- |
| Birincil kategori | Education |
| İkincil kategori | Productivity |
| Uygulama gizliliği | Data Not Collected. Apple'ın tanımında yalnızca telefonda işlenen veri toplanmış sayılmıyor. |
| Yaş derecelendirmesi | Bütün sorular: Hayır / Yok |
| İçerik hakları | Üçüncü kişilere ait içerik yok |
| Şifreleme | Sorulmaz, cevabı uygulamanın içinde (`usesNonExemptEncryption: false`) |
| iPad | Kapalı |
| Giriş bilgisi | Gerekmiyor |

### İnceleme ekibine not

İnceleme İngilizce yapılıyor, bu yüzden not İngilizce.

```
UniMan is a planner for university students in Turkey. The interface is in Turkish.

No sign-in is needed. On first launch, tap "Tanıtımı atla" (Skip intro), type any first name, last name and department, then tap "Kaydet ve başla" (Save and start).

All data stays on the device in a local database. The app has no server, no account, no analytics and no ads. Reminders are local notifications.

To see a reminder: open the "Takip" tab, tap "+", enter a title and a date in the near future, and allow notifications when asked.

Photos are added to notes with the system photo picker. The app does not use the camera or the microphone. NSCameraUsageDescription is present only because the image picker library references the camera API.
```

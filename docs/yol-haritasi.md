# UniMan yol haritası

27 Aralık 2026'da yazıldı. Uygulama henüz hiçbir mağazada yayında değil. Hedef: Google Play ve App Store.

**28 Aralık 2026 kararı:** önce Google Play. iPhone yayını sonraya kaldı; kod iPhone'a uyumlu tutulur. Aşağıdaki iPhone denemesi, TestFlight, Apple üyeliği ve App Store kaydı o zaman yapılır, Google Play yayını bunları beklemez.

## Ana fikir

Yayından önce temel değişir, sonra özellik eklenir. Şu an kimsenin telefonunda korunması gereken eski veri yok. Yayından sonra aynı değişiklik, her kullanıcının verisini bozmadan dönüştürmeyi gerektirir. Bazı şeyler ise hiç değiştirilemez.

## Yayından önce karar verilecekler

| Konu | Bugün | Olması gereken | Neden şimdi |
| --- | --- | --- | --- |
| Paket adı | `com.uniman.app` | Aynı kalıyor (27 Aralık 2026'da karar verildi) | Google'da kalıcıdır. Apple'da ilk derleme yüklendikten sonra değişmez. |
| Ders kaydı | Program, not, devamsızlık ve ortalama birbirine ders **adıyla** bağlı | Her dersin tek kaydı ve numarası olur, diğerleri ona bağlanır | Bütün tablolar değişir. |
| Dönem | Yalnızca ortalamadaki derslerde, serbest yazı olarak var | Dönemin kendi kaydı olur: ad, başlangıç, bitiş. Dersler döneme bağlanır | Dönem geçişi, genel ortalama ve tatiller buna dayanır. |
| Gün bilgisi | "Pazartesi" yazısı olarak saklanıyor | 1–7 arası sayı | İleride başka dil eklenirse eski kayıtlar bozulmaz. |
| Bildirimler | Her kayıt kendi bildirimini kuruyor; ders bildirimi her hafta sonsuza kadar tekrarlıyor | Tek bir yer, yaklaşan bildirimleri tarihleriyle kurar | iPhone bir uygulamaya aynı anda en fazla 64 bekleyen bildirim tanıyor. |
| Expo sürümü | 57 | 58 | App Store, Nisan 2027'den itibaren iOS 27 SDK'sı istiyor; Expo 58 bununla derleniyor. Android widget'ı da 58 ile geldi. |
| Yedek dosyası | Sürüm 1, eski yapıya göre | Sürüm 2 | Yayından sonra her eski sürümü desteklemek gerekir. |
| iPad | Açık (`supportsTablet: true`) | İlk sürümde kapalı | iPad desteği sonradan eklenebilir ama yayımlandıktan sonra geri alınamaz. |

**64 bildirim sınırı kolayca aşılıyor:** 10 ders bildirimi, 14 günlük sabah özeti ve ikişer bildirimli 21 sınav/ödev, toplam 66 eder. Fazlası uyarı vermeden kaybolabilir.

## Aşamalar

Sıra önemli: her aşama bir öncekinin üstüne kurulur.

### 0. Süren işi kapat

- [x] Yeni tasarım (Gün çizgisi) ve hata düzeltmeleri tamamlanır, denenir, commit edilir.

**Bitti sayılır:** `npm test` geçiyor, çalışma klasöründe bekleyen değişiklik yok.

### 1. Temeli değiştir

- [x] Expo 58'e geç. Dosya yazma işlemi bu sürümde değişti; yedek ve not fotoğrafı kodu (`lib/noteImages.ts`, `lib/backupFile.ts`, `lib/phoneBackup.ts`) uyarlanır.
- [x] Yeni veri yapısını kur: dönem, ders, sonra bunlara bağlı program, not, devamsızlık, sınav/ödev ve final hedefi. Tasarımı: [ders-ve-donem-yapisi.md](ders-ve-donem-yapisi.md), planı: [ders-ve-donem-plani.md](ders-ve-donem-plani.md).
- [x] **Yeni dönem başlat:** eski dönem arşive kaydedilir ve açılabilir kalır, yeni dönem boş açılır.
- [x] Veritabanına sürüm numarası ver. Sonraki değişiklikler sırayla uygulanır.
- [x] Yedek dosyasını sürüm 2 yap. Korunacak gerçek veri olmadığı için eski veri ve sürüm 1 yedeği taşınmaz.
- [x] Bildirimleri tek yerden kur: en yakın bildirimler önce, toplam iPhone'da 60'ı, Android'de 200'ü geçmeden, uygulama her açıldığında yenilenerek. Sınav ve ödevler önce yer alır, çünkü kaçırılması en pahalı olan onlar; en az 20 yer derslere ve sabah özetlerine kalır. Uygulama hiç açılmazsa ders hatırlatmaları en çok 28 gün, sabah özeti 14 kez daha gelir; iPhone'da program yoğunsa ikisi de daha erken biter.

**Bitti sayılır:** Bahar başlatılınca güzün hiçbir kaydı kaybolmuyor. Aynı adlı iki ders karışmıyor. Bir dersin adı tek yerden değişiyor. 60'tan fazla bildirim gereken durum testle deneniyor.

### 2. Doğru hesap ve dönem ayrıntıları

- [x] **Final hesabı:** yuvarlama hatası giderildi. Vizesi olmayan ders de hesaplanıyor.
- [x] **Ortalama:** dönem ortalaması ve genel ortalama ayrı gösterilir. Tekrar alınan derste son notun mu yüksek notun mu sayılacağı seçilir. Uygulamaya girilmeyen eski dönemler için önceki ortalama ve AKTS yazılabilir.
- [x] **Hedef ortalama:** "Genel ortalamam 3,00 olsun, bu dönem kaç lazım?" Notu girilen dersler düşülür, kalanlardan gereken ortalama yazılır.
- [x] **Harf notları:** kullanıcı kendi okulunun sınırlarını girebilir. Üç hazır seçenek kaldı.
- [x] **Dönem tarihleri ve tatiller:** dönem dışında ve tatilde ders bildirimi gelmez, sabah özeti yalnızca o günün sınavını ve ödevini söyler. Resmî tatiller hazır gelir, kullanıcı kendi tatillerini ekler.
- [x] **Devamsızlık hakkı:** hafta sayısı, haftalık ders saati ve devam yüzdesinden hesaplanır. Oran okula göre değiştiği için elle düzeltilebilir.
- [x] **Not araması:** "istatistik" yazınca "İstatistik" bulunuyor.

Kurallar ve kaynakları: [hesap-kurallari.md](hesap-kurallari.md).

**Bitti sayılır:** Hesapların hepsinin testi var. Tatilde ve dönem dışında ders bildirimi gelmiyor.

### 3. Mağazaya hazırlık

- [x] **Mikrofon izni:** kaldırıldı. Fotoğraf seçme paketi bunu kendiliğinden ekliyordu, uygulama kullanmıyor. 28 Aralık 2026'da hazır Android paketinde bakıldı, yok.
- [x] **Kamera izni:** kapatıldı, depolama izinleri de kalktı. Fotoğraf eklerken izin sorulmuyor, telefonun kendi seçicisi açılıyor.
- [x] **Bildirim simgesi:** saydam zeminli, beyaz, 96×96 simge yapıldı, Android 16'da durum çubuğunda net görünüyor. Uygulama simgesinin yuvarlak çerçevede kesilmesi de düzeltildi.
- [x] **Bildirim saati:** Android izin olmadan bildirimi bir saate kadar, güç tasarrufunda daha da çok geciktirebiliyor. İlk hatırlatmada bir kez "Bildirimler tam saatinde gelsin mi?" diye sorulur, izin sonradan Ayarlar'dan da açılır (28 Aralık 2026'da üç örnekten seçildi). Bir saatten kısa hatırlatma ilk seçildiğinde bir kez daha sorulur. Kullanılan izin `SCHEDULE_EXACT_ALARM`; kendiliğinden açık gelen `USE_EXACT_ALARM` seçilmedi, çünkü Google onu yalnızca alarm ve takvim uygulamalarına veriyor.
- [x] **Bildirim izni:** açılışta kendiliğinden sorulmaz; tanıtımdaki "Bildirimlere izin ver" düğmesiyle ya da ilk hatırlatma kurulurken istenir.
- [x] **Telefona yedek (Android):** kullanıcı bir kez klasör seçer, 3 ayda bir kendiliğinden yedek alınır, istediği zaman kendisi de alır. Fotoğraflar tek tek yazılıp okunur; eski biçimde çok fotoğraflı yedek geri açılamıyordu.
- [x] **Tanıtım formu:** örnek yazılarda gerçek ad, bölüm ya da okul yok.
- [ ] **iPhone denemesi:** klavye, geri hareketi, bildirimler, fotoğraf, yedek alma ve yükleme gerçek cihazda denenir. Bakılacaklar: [magaza/iphone-denemesi.md](magaza/iphone-denemesi.md).
- [ ] **iPhone'da otomatik yedek:** iPhone, seçilen klasörün iznini uygulama kapanınca bitiriyor; şimdilik yalnızca paylaşarak yedek alınıyor. iPhone denemesinde karar verilir.
- [ ] **iCloud yedeği:** kayıtlar iPhone'un iCloud yedeğine girmesin. Kodu yazıldı (`modules/no-cloud-backup`), henüz iPhone için derlenmedi ve denenmedi. Android'de `allowBackup` ile kapalı.
- [ ] **Mağaza sayfaları:** metinler, form cevapları ve gizlilik politikası hazır ([magaza/](magaza/README.md)). Google Play kapağı da hazır. Yedi ekran görüntüsü, alt çubuk 29 Aralık 2026'da değiştiği için yeniden alınacak. iPhone görüntüleri iPhone denemesinde alınacak.

**Bitti sayılır:** Android ve iPhone sürümleri EAS ile derleniyor ve iki telefonda da baştan sona deneniyor.

### 4. Kapalı test ve yayın

- [ ] Google Play: en az 12 kişi, 14 gün kesintisiz kapalı testte kalır. 15–20 kişi çağırmak daha güvenli.
- [ ] App Store: aynı günlerde TestFlight ile denenir.
- [ ] Testte gelen geri bildirimler not edilir. Google, yayın başvurusunda bunları soruyor.
- [ ] Google'a yayın başvurusu yapılır, Apple'a inceleme için gönderilir.

### 5. Yayından sonra

1. Ana ekran widget'ı: sıradaki ders. Expo'nun Android widget'ı kendini zamanı gelince yenileyemiyor, bunun için Android'e özel kod gerekebilir.
2. Programı fotoğraftan ekleme
3. Telefon takvimine aktarma
4. Sınava çalışma planı
5. Saat dilimi sınırları. Sınav, ödev ve ders saatleri başka ülkede de yazıldığı gibi kalır, ama ülke değişince kurulu bildirimler uygulama açılana kadar eski ülkenin saatine göre gelir; uygulama açılmadan düzeltmek Android'e özel kod ister. Uygulama açılınca ya da arka plandan öne gelince saat de bildirimler de düzelir (28 Aralık 2026'da emülatörde görüldü).

Bu sıra kullanıcı geri bildirimine göre değişebilir.

## Takvim

Çoğu okulda bahar dönemi 25 Ocak ile 15 Şubat 2027 arasında başlıyor. Öğrenci programını o hafta kuruyor. İlk yayın bu haftalara yetişmiyor; sonraki dönem başı eylülde.

Kapalı test 14 gün, Google'ın incelemesi genellikle en fazla 7 gün sürüyor. **Kişiler 1 Şubat 2027'de aranmaya başlanacak.** İlk denemenin yapılacağı SAÜ'de derslere yazılma 1-3 Şubat'ta, dersler 8 Şubat'ta; SUBÜ'de dersler 15 Şubat'ta başlıyor (tarihler arama sonuçlarından, okulların kendi belgelerinden doğrulanmadı). Hepsi o gün katılırsa test 15 Şubat'ta biter, yayın 22 Şubat civarında olur; kişileri bulmak kaç gün sürerse yayın da o kadar kayar.

## Yapmayacaklarımız

- **OBS şifresiyle giriş:** öğrencinin okul şifresini istemek hem riskli hem de "verin telefondan çıkmaz" sözüne aykırı.
- **Hesap, sunucu, sohbet:** uygulamayı benzerlerinden ayıran şey bunların olmaması.
- **Reklam:** aynı nedenle.

## Kerem'in yapacakları

Bunlar kodla çözülmez, erken başlamak gerekir.

- [x] Paket adına son karar: `com.uniman.app` kalıyor.
- [ ] App Store Connect'te uygulama kaydını aç ve adın boşta olduğunu gör.
- [ ] Apple Developer Program üyeliği: yıllık 99 dolar. TestFlight ve App Store için şart. Mac gerekmiyor, derleme EAS'te yapılıyor.
- [ ] Deneme için bir iPhone bul.
- [ ] Kapalı test için Android telefonu olan 15–20 kişi bul.
- [ ] Google geliştirici hesabının türünü kontrol et. 12 kişilik test kuralı kişisel hesaplar için geçerli.

## Kaynaklar

- [Google Play: kapalı test kuralı ve inceleme süresi](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Google Play: paket adı kalıcıdır](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)
- [Apple: Bundle ID kuralı](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information)
- [Apple: Nisan 2027 SDK şartı](https://developer.apple.com/app-store/submissions/)
- [Apple geliştirici forumu: 64 bildirim sınırı](https://developer.apple.com/forums/thread/811171)
- [Expo 58 duyurusu](https://expo.dev/changelog/sdk-58)
- [Expo 58 bildirim belgeleri](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)
- [Expo 58 widget belgeleri](https://docs.expo.dev/versions/v58.0.0/sdk/widgets/)
- [Expo 58 fotoğraf seçici: mikrofon izni](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/)
- [Gazi Üniversitesi](https://webupload.gazi.edu.tr/upload/12/2026/7/6/16a4f169-3fd7-4302-b8b2-4d4893aa059c-2026-2027-akademik-takvim-on-lisans-ve-lisans.pdf) ve [ÇOMÜ](https://cdn.comu.edu.tr/cms/ogrenciisleri/files/852-genel-2026-2027-comu-akademik-takvimi.pdf) 2026-2027 akademik takvimleri

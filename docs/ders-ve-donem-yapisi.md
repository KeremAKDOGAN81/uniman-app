# Ders ve dönem yapısı

27 Aralık 2026. Durum: uygulandı. Yol haritasındaki 1. aşamanın parçası. Uygulama planı: [ders-ve-donem-plani.md](ders-ve-donem-plani.md).

## Amaç

Bir ders tek bir kayıt olsun, bir döneme ait olsun. Program, not, devamsızlık, sınav ve final hesabı o kayda bağlansın.

Bugün bunları birbirine bağlayan tek şey ders adı. Bu yüzden:

- Adı bir yerde değiştirince ders ikiye bölünüyor; uygulama "her yerde değişsin mi?" diye soruyor.
- Geçen dönemin Fizik'i ile bu dönemin Fizik'i aynı ders sayılıyor.
- Dönem değişince eski program ve devamsızlık ortada kalıyor, tek tek silmek gerekiyor.

## Kullanıcı ne görecek

### Dönemler ekranı

Ayarlar'daki "Dönem" satırından ve Hesap'taki dönem adından açılır. Tasarım diline uyar: çizgi dönemlerdir, işaret etkin dönemde durur.

```
Dönemler

 ●  2026-2027 Bahar          etkin
 │  6 ders
 │
 │  Arşiv
 │
 │  2026-2027 Güz
 │  Ortalama 3.12, 7 ders, 30 AKTS
 │
 │  2025-2026 Bahar
 │  Ortalama 2.87, 6 ders, 30 AKTS

 [ Yeni dönem başlat ]
```

Etkin olmayan her dönem arşivdedir. Bir döneme dokununca dersleri ve harf notları açılır; derse dokununca notları, sınavları ve devamsızlığıyla ders sayfası gelir. Geçmiş dönem de arşive buradan eklenir.

### Yeni dönem başlatma

```
Yeni dönem

 2026-2027 Bahar            sıradaki dönem önerilir
 Başlangıç   8 Şubat 2027   isteğe bağlı
 Bitiş       28 Mayıs 2027  isteğe bağlı

 2026-2027 Güz arşive kaydedilir: 7 ders, 12 not.
 Ders bildirimleri kapanır.
 Yaklaşan 2 sınavının hatırlatması kalır.

 [ Dönemi başlat ]
```

Yanlışlıkla başlatılırsa eski döneme girip "Etkin yap" denir; hiçbir şey silinmediği için her şey geri gelir.

### Değişen davranışlar

| Yer | Bugün | Yeni |
| --- | --- | --- |
| Ders ekleme | Adı yazılır | Aynı. Yazılan ad bu dönemde varsa o ders kullanılır, yoksa yeni ders açılır |
| Ders adını değiştirme | Her kayıtta ayrı, sonra soru | Ders sayfasında "Dersi düzenle"; tek yerden değişir, soru sorulmaz |
| Program, not ya da sınav düzenleme | Ders adı yazıyla değişir | Ders listeden seçilir; kayıt başka derse taşınır |
| Hesap, Ortalama | Yalnızca notu girilen dersler | Dönemin bütün dersleri. Notu olmayan soluk durur, ortalamaya girmez |
| Takip, Devamsızlık | Ayrıca eklenir | Hak sayısı girilmemiş dersler altta soluk durur, dokununca hak sorulur |
| Hakkı dolan ders | Yeni devamsızlık yazılamıyor | Yazılır, kısa bildirim çıkar; gerçek sayı görünür |
| Final hesabı | Aynı derse birden çok kayıt | Ders başına bir hesap |
| Derse bağlı olmayan sınav/ödev | Başlığı ders adı sayılıyor | "Ders seçilmedi" olarak kalır |

## Kurallar

**Etkin dönem.** Her zaman bir tane etkin dönem vardır. Ana sayfa, Program, Ortalama ve Devamsızlık onu gösterir. Yeni ders ona eklenir.

**Arşiv kilitli değildir.** Bütünleme notu yeni dönem başladıktan sonra gelebilir; not ve ders bilgisi değiştirilebilir. Yalnızca ders bildirimleri gelmez ve sabah özetinde yer almaz.

**Sınav ve ödevler.** Zamanı gelmemiş olanlar, dönemi ne olursa olsun Ana sayfada ve Takip'te görünür, hatırlatması çalışır. Bütünleme haftası yeni dönemle çakışabildiği için bu gerekli. Tamamlanan ve geçmiş olanlar yalnızca kendi döneminde görünür.

**Notlar.** Liste etkin dönemin notlarını ve derse bağlı olmayanları gösterir. Arama bütün dönemlerde çalışır, eski dönemden çıkan sonuçta dönemin adı yazar.

**Aynı ad.** Bir dönemde aynı adlı iki ders olamaz; büyük/küçük harf, ı/i ve baştaki/sondaki boşluk fark sayılmaz ("LINUX" ile "Linux" aynı derstir). Farklı dönemlerde olabilir.

**Tekrar alınan ders.** Eklenen dersin adı eski bir dönemde de varsa "Bu dersi tekrar mı alıyorsun?" diye sorulur. Evet denirse iki kayıt bağlanır; bağ sonradan "Dersi düzenle"den kurulur ya da kaldırılır. Genel ortalamada hangisinin sayılacağını kullanıcı seçer ([hesap-kurallari.md](hesap-kurallari.md)); yeni ders not almadan eskisi hiçbir zaman düşmez.

**Ders silme.** Önce ne silineceği yazılır: "Fizik ile birlikte 2 program saati, 5 not ve 1 sınav silinecek. Geri alınamaz." Onaylanırsa hepsi ve not fotoğrafları silinir. Yalnızca harf notunu silmek dersi silmez.

**Dönem silme.** Etkin dönem silinemez. Diğerlerinde aynı şekilde sayılarla onay istenir.

**İlk açılış.** İçinde bulunulan tarihe göre bir dönem hazır açılır: eylül–ocak güz, şubat–haziran bahar, temmuz–ağustos yaz. Kullanıcı adını değiştirebilir. Sabit "2025-2026 Güz" kalkar.

**Yıllık okuyanlar.** Dönemin adı serbesttir; "2026-2027 Yıllık" yazıp yıl boyunca aynı dönemde kalabilirler.

## Düşünülen yollar

1. **Ad ile bağlamayı sürdürmek, tablolara dönem yazısı eklemek.** En az iş. Ama bölünme sorunu kalır ve her yerde ad artı dönem karşılaştırılır.
2. **Dönem ve ders kaydı, diğerleri derse bağlı.** Seçilen yol. Ad bir kez yazılır, dönem geçişi tek bir ayar değişikliği olur, silme ve taşıma güvenli olur.
3. **Dersi iki kayda bölmek:** genel "Fizik" ve onun her dönemdeki hali. Tekrar alınan dersi kendiliğinden çözer. Ama her ekran iki kayıtla uğraşır; aynı sonuç ikinci yolda tek bir bağlantıyla elde ediliyor.

## Veri

```
dönem ──< ders ──< program saati
               ──< devamsızlık (her satır bir gün)
               ──< not            (derssiz olabilir)
               ──< sınav / ödev   (derssiz olabilir)
               ─── final hesabı   (en çok bir tane)
```

```sql
CREATE TABLE terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL,      -- sıra: yıl * 10 + 1 güz, 2 bahar, 3 yaz; adında yıl yoksa geçmiş dönem en eski, yeni başlatılan en yeni sayılır
  starts_on TEXT,                 -- YYYY-AA-GG
  ends_on TEXT
);
CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  credits REAL,                   -- AKTS; boşsa henüz girilmedi
  letter TEXT,                    -- boşsa notu yok
  score100 REAL,
  absence_limit INTEGER,          -- boşsa devamsızlık takip edilmiyor
  repeats_id INTEGER REFERENCES courses(id) ON DELETE SET NULL
);
CREATE TABLE class_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),  -- 1 pazartesi
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT '',
  remind_minutes INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE absences (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  missed_on TEXT,                 -- boşsa tarihsiz
  UNIQUE (course_id, missed_on)
);
CREATE TABLE final_plans (
  course_id INTEGER PRIMARY KEY NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  passing REAL NOT NULL,
  midterm_score REAL NOT NULL,
  midterm_weight REAL NOT NULL,
  extras_json TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,             -- sinav | odev
  due_at TEXT NOT NULL,           -- YYYY-MM-DDTHH:MM:SS, dilimsiz (sürüm 4)
  lead_hours INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  image_uri TEXT NOT NULL DEFAULT ''
);
CREATE INDEX courses_term ON courses(term_id);
CREATE INDEX class_slots_course ON class_slots(course_id);
CREATE INDEX absences_course ON absences(course_id);
CREATE INDEX tasks_course ON tasks(course_id);
CREATE INDEX notes_course ON notes(course_id);
```

**Ders rengi yok.** Yeni tasarım tek vurgu rengi kullanıyor, ders rengi hiçbir ekranda görünmüyor. Eski renk sütunu taşınmaz.

`settings` tablosu kalır. `active_semester` yazısının yerini `active_term_id` alır.

**Hesaplanan değer saklanmaz.** Harf notunun puanı, kullanılan devamsızlık sayısı, yıl içi puan ve finalden gereken puan her seferinde hesaplanır. Böylece birbirini tutmayan iki değer oluşamaz.

**Bağlantı denetimi.** `PRAGMA foreign_keys = ON` veritabanı her açıldığında, işlem (transaction) başlamadan önce çalıştırılır; SQLite'ta varsayılan olarak kapalıdır.

**Sürüm numarası.** `PRAGMA user_version` 0 ise eski yapı, 1 ise bu yapı. Sonraki değişiklikler 2, 3 diye sırayla eklenir. Bugünkü "sütun var mı" denetimleri kalkar.

## Eski veri ve yedek

Telefonda korunacak gerçek veri olmadığı için (27 Aralık 2026) eski veri dönüştürülmez: eski tablolar silinir, profil ve ayarlar kalır, uygulama boş bir dönemle başlar.

**Yedek sürüm 2:** bütün kayıtlar, numaralarıyla birlikte; not fotoğrafları bugünkü gibi dosyanın içinde. Geri yüklerken numaralar korunur. Hata olursa telefondaki veri değişmez.

- Sürüm 1 dosyası açılmaz: "Bu dosya UniMan yedeği değil ya da eski bir deneme sürümünden."
- Daha yeni sürümün dosyası açılmaz: "Bu yedek UniMan'ın daha yeni bir sürümünden. Önce uygulamayı güncelle."

## Kodda nereye dokunur

| Dosya | Değişiklik |
| --- | --- |
| `lib/types.ts` | `Term` eklenir; kayıtlar `courseId` taşır. Gün veritabanında ve yedekte 1–7, uygulamanın içinde bugünkü gibi adıyla durur; çeviri okuma ve yazma sırasında yapılır |
| `lib/database.ts` | Yeni tablolar, sürüm geçişi. Ad değiştirme ve sütun denetimi kodu kalkar |
| `lib/backup.ts` | Sürüm 2 |
| `store/useAppStore.ts` | Ekleme ve düzenleme `courseId` ile. Dönem başlatma, etkin yapma, ders düzenleme ve silme eklenir |
| `lib/courseCatalog.ts`, `lib/courseColor.ts`, `lib/offerCourseRename.ts`, `lib/semester.ts` | Kalkar; ada göre birleştirmeye gerek kalmaz |
| `components/forms/*` | `CourseField` ders seçer ya da yeni ders açar |
| `app/course.tsx` | Adresi ad yerine numara alır; "Dersi düzenle" ve "Dersi sil" eklenir |
| `components/GradesPane.tsx`, `AttendancePane`, `FinalPane`, Ana sayfa, Program, Notlar | Etkin dönemin dersleri |
| `app/terms.tsx` | Yeni: Dönemler ekranı |
| `lib/notifications.ts`, `lib/morningSummary.ts` | Yalnızca etkin dönemin dersleri. Açılışta telefondaki bildirimler kayıtlarla eşitlenir; yarıda kalan iş orada tamamlanır. Bildirimlerin tek yerden kurulması ayrı işti: 28 Aralık 2026'da `lib/notificationPlan.ts` ile yapıldı, tablolardaki `notification_id` sütunları kalktı (sürüm 2) |

## Bu işe girmeyenler

Genel ortalama ve hedef ortalama, kendi harf aralıkların, tatiller, devamsızlık hakkının hesaplanması ve bildirimlerin tek yerden kurulması. Hepsi bu yapının üstüne eklenir; ekledikleri sütunlar mevcut veriyi bozmaz. 28 Aralık 2026'da hepsi yapıldı: tatiller `holidays` tablosunda (sürüm 3), hesap ayarları `settings` tablosunda durur, yedek sürüm 3 oldu. Aynı gün sınav ve ödevin zamanı da ders saatleri gibi dilimsiz saklanmaya başladı (sürüm 4): başka ülkede yazıldığı saatte kalır. Eski kayıtlardaki ve yedeklerdeki UTC zamanı, telefonun o anki saatine çevrilir. Kuralları [hesap-kurallari.md](hesap-kurallari.md) dosyasında.

## Bitti sayılması için

- Bozuk ya da başka sürümden yedek yüklenince telefondaki veri değişmiyor.
- Güz'de Fizik varken Bahar'da Fizik eklenince iki ders karışmıyor.
- Ders adı değişince program, not, sınav ve bildirim metni yeni adı gösteriyor.
- Yeni dönem başlatılınca güzün ders bildirimleri susuyor, bütünleme hatırlatması kalıyor. "Etkin yap" deyince ders bildirimleri geri geliyor.
- Sürüm 2 yedeği alınıp boş telefona yüklenince her şey aynı.
- Mevcut testler yeni yapıya uyarlanmış ve geçiyor; emülatörde baştan sona denenmiş.

## Denenen

Tablolar 27 Aralık 2026'da örnek verilerle geçici bir SQLite veritabanında denendi: tekrar alınan ders, tarihsiz devamsızlık, ders silme, yarıda kesilen geçiş ve bozuk yedeğin geri alınması beklendiği gibi çalıştı.

Aynı gün Android emülatöründe baştan sona denendi: ders, not, sınav, devamsızlık ve harf notu ekleme, dersi yeniden adlandırma, yeni dönem başlatma, dersi tekrar alma, arşivdeki derse not girme, eski dönemi etkin yapma, ders ve dönem silme, fotoğraflı notla birlikte yedek alıp temiz uygulamaya geri yükleme, koyu tema ve animasyonlar kapalıyken kullanım. iPhone'da denenmedi.

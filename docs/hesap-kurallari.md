# Ortalama, tatil ve devamsızlık kuralları

28 Aralık 2026. Yol haritasındaki 2. aşamanın kuralları. Her kuralın testi `tests/` klasöründedir.

## Genel ortalama

Kod: `lib/overallGpa.ts`. Testler: `genel-ortalama.test.mjs`.

- Bütün dönemlerin dersleri AKTS ağırlığıyla sayılır. Harfi ya da AKTS'si olmayan ders girmez.
- **Uygulamadan önceki dönemler:** kullanıcı transkriptindeki genel ortalamayı ve AKTS toplamını yazar. Bu, uygulamaya eklenmiş dönemlerin dışında kalan kısımdır.
- **Tekrar alınan ders:** aynı dersin bütün alınışlarından yalnızca biri sayılır. Varsayılan son alınan nottur, kullanıcı "Yüksek not sayılır" seçebilir. Yeni dersin harfi ve AKTS'si girilene kadar eskisi sayılmaya devam eder.
- Dönem ortalaması tekrar kuralından etkilenmez; dersin o dönemde alınan notu kendi döneminde kalır.
- Birkaç kez alınan dersin aradaki kaydı ya da dönemi silinirse kalan tekrarlar birbirine bağlanır, tek ders sayılmayı sürdürür.
- Hangi notun son not olduğu dönemlerin sırasından bilinir, sıra da dönemin adındaki yıldan. Yılı yazmayan dönem en eski sayılır; arşive böyle ikinci bir dönem eklenmez, yılı istenir.
- Ortalamalar iki basamağa yuvarlanır, yarımlar yukarı: 2,925 → 2,93.

**Bilinen sınır:** eski notu "önceki ortalama"nın içinde kalan bir ders tekrar alınırsa uygulama eski notu düşemez. O dönem arşive dersleriyle eklenip önceki ortalamadan çıkarılırsa hesap doğru olur.

## Hedef ortalama

- Etkin dönemin notu girilmemiş derslerinden gereken ortalama yazılır. Notu girilenler ve önceki dönemler sabittir.
- Genel ortalamayı ekranda hedefe ulaştıran en küçük ortalama yazılır. Bu yüzden 3,00 hedefinde 3,50 yerine 3,49 çıkabilir: ortalama 2,995 olur, o da 3,00'a yuvarlanır.
- Notu beklenen dersin eski notu "son not" seçiliyse hesaptan düşer. "Yüksek not" seçiliyse yalnızca şuna bakılır: kalan derslerin hepsi FF gelse de eski notlarla hedef tutuyor mu? Tutmuyorsa eski not yine düşülür; o nota güvenip öteki derslerden düşük almak hedefi kaçırabilir.
- Hepsi AA olsa da yetmiyorsa ulaşılabilecek en yüksek genel ortalama yazılır.
- AKTS'si yazılmamış ders hesaba giremez, sayısı ayrıca söylenir.

**Bilinen sınır:** "yüksek not" seçiliyken tekrarın AKTS'si eskisinden farklıysa sayılan notla birlikte sayılan AKTS de değişir. Çok nadir durumda "ne alırsan al tutuyor" yazdığı hâlde hedef küçük farkla kaçabilir.

## Harf notu sınırları

Kod: `lib/gpa.ts`, `lib/newLetters.ts`. Testler: `harf-araligi.test.mjs`, `harf-yenileme.test.mjs`.

Üç hazır seçeneğin yanında "Kendi okulum" vardır. AA'dan FD'ye her harfin en düşük puanı yazılır, okulda olmayan harf boş bırakılır. Harflerin 4'lük karşılıkları değişmez. 100'lük notu yazılmayan ders, 100'lük ortalamada harfinin aralığının ortasıyla sayılır.

Sınırlar Ayarlar'dan ya da not formundan değişir. 100'lük notu yazılmış derslerden harfi değişecek olan varsa "2 dersin harfi yeni sınırlara göre değişsin mi?" diye sorulur, arşivdeki dönemler de içindedir. "Kalsın" denirse harfler durur. Harfi elle seçilen dersin 100'lük notu olmadığı için harfi hiç değişmez.

Sınırlar kayıtta ve yedekte harf adıyla durur: `{"AA":90,"BA":85,…}`. Eski sıralı liste de okunur.

## Tatiller ve dönem tarihleri

Kod: `lib/calendar.ts`. Testler: `tatiller.test.mjs`.

- Dönemin ilk ders gününden önce, son ders gününden sonra ve tatilde ders bildirimi gelmez, sabah özeti ders saymaz. Ana sayfa o gün dersleri değil, nedenini gösterir; sıradaki dersli günden önce sınav varsa nedenin yerinde o sınav durur. Tarih yazılmadıysa dönem sınırsızdır.
- Sınav ve ödev hatırlatmaları tatilden ve dönem tarihlerinden etkilenmez. Sabah özeti de o günün sınavını ve ödevini tatilde ve dönem dışında söyler.
- Dersi, sınavı ve ödevi olmayan günde sabah özeti gelmez.
- Resmî tatiller hazır gelir, silinemez. 28 Ekim'de ve bayram arifelerinde yalnızca 13.00 ve sonrasında başlayan dersler yapılmaz sayılır.
- Dini bayramların günü her yıl değiştiği için listeye elle eklenir. Şu an 2029 sonuna kadar var. **2030 için `RELIGIOUS` listesine ekleme yapılmalı.**
- Uygulama hiç açılmazsa ders bildirimleri 28 gün daha, sabah özeti 14 kez daha gelir. Tatiller ve dönem dışı bunlardan sayılmaz: iki haftalık tatilden dönünce ya da dönem aylar sonra başlayınca ilk gün yine haber gelir. En çok 200 gün ileriye bakılır.

## Devamsızlık hakkı

Kod: `lib/attendance.ts`. Testler: `devamsizlik-hakki.test.mjs`.

`hafta × haftalık saat × (100 − devam yüzdesi) / 100`, aşağı yuvarlanır ve güne çevrilir.

Örnek: 14 hafta × 3 saat = 42 saat. %70 devam zorunluluğunda 12 saat kaçırılabilir, bu da günde 3 saatten 4 gündür.

- Haftalık saat programdan gelir; 50 dakika ders ve 10 dakika ara bir ders saati sayılır. Kullanıcı değiştirebilir.
- Uygulama devamsızlığı gün olarak tutar. Dersin günleri eşit uzunlukta değilse en uzun güne göre çevrilir; hangi günler kaçırılırsa kaçırılsın sınır aşılmaz.
- Hesaplanan hak yalnızca öneridir, üzerine başka sayı yazılabilir. Hafta sayısı ve yüzde sonraki derste hatırlanır.

## Varsayılanların kaynağı

Kurallar üniversiteden üniversiteye değiştiği için hepsi değiştirilebilir. Varsayılanlar yaygın olanlardır.

- Resmî tatiller: [2429 sayılı Kanun](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.2429.htm)
- Bayram günleri: Diyanet takvimi [2027](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=154), [2028](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=185), [2029](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=186)
- Son alınan not: [Düzce Üniversitesi yönetmeliği](https://www.lexpera.com.tr/mevzuat/yonetmelikler/duzce-universitesi-on-lisans-egitim-ogretim-ve-sinav-yonetmeligi)
- Teorik derste %70, uygulamada %80 devam: [Sakarya Üniversitesi değişiklik tablosu](https://elt.sakarya.edu.tr/sites/elt.sakarya.edu.tr/file/Degisiklik_Tablosu.pdf)
- 14 hafta: uygulamanın varsayılanı, yaygın dönem uzunluğu

# UniMan tasarım dili: Gün çizgisi

27 Aralık 2026'da üç örnek arasından seçildi. Bu belge yeni ekran yaparken uyulacak kuralları tutar.

## Fikir

Öğrencinin günü tek bir çizgidir. Çizgi bütün sekmelerde ekranın aynı yerinde durur, üzerindeki işaret "şu an"ı ya da "şu anki değer"i gösterir.

| Ekran | Çizgi neyi gösterir | İşaret |
| --- | --- | --- |
| Ana | Bugünün dersleri, süreleriyle orantılı; altında yaklaşanlar. Ders yokken sıradaki sınav | Şu an |
| Program | Seçilen gün; "Hafta" görünümünde bütün günler. Gün şeridi bugünden başlar, geçmiş gün göstermez | Bugünse şu an |
| Hesap, Ortalama | Harf notu cetveli; dersler notlarının yanında durur | Dönem ortalaması |
| Genel ortalama | Dönemler, yeniden eskiye; yanlarında ortalamaları | Etkin dönem |
| Tatiller | Tatiller, tarih sırasıyla | Bugün |
| Hesap, Final | Kayıtlı dersler, finalden gereken puana göre sıralı | Seçili ders |
| Notlar | Notlar, yeniden eskiye | Yok |
| Takip, Hatırlatma | Sınav ve ödevler, tarih sırasıyla | Şu an |
| Takip, Devamsızlık | Yatık kısa çizgi; her parça bir hak | Yok |
| Tanıtım | Adımlar | Bulunulan adım |

## Renk

Tek vurgu rengi yeşildir. Kırmızı yalnızca silme ve dolan hak, turuncu yalnızca azalan hak için kullanılır. Tema telefonla aynı gelir, Ayarlar'dan açık ya da koyu seçilebilir. Değerler `constants/theme.ts` dosyasındadır; ekranlara renk kodu yazılmaz.

## Yazı

Tek aile: Hanken Grotesk (400, 500, 600, 700). Ağırlık `fontWeight` ile değil, `constants/typography.ts` içindeki `type` ile seçilir. Android'de yazı alanlarına özel yazı tipi verilmez. Satır yüksekliği büyük yazıda da harfin altına yetmelidir; `yazi-boylari.test.mjs` denetler.

## Kurallar

- Kutu içinde kutu yok. İçerik zeminde durur, ayrımı boşluk ve çizgi yapar.
- Ekranda tek dolu düğme olur; boş ekranda bu düğme boş ekranın kendi düğmesidir, sağ üstteki "+" sade kalır. Diğer işlemler, satıra dokununca açılan sade düğmelerdir.
- Formlar sayfada açık durmaz, `Sheet` içinde alttan açılır. Klavye açıkken geri tuşu önce klavyeyi indirir. Bir şey yazıldıysa ya da fotoğraf değiştiyse form sormadan, kayıt sürerken de hiç kapanmaz.
- Formun kaydet düğmesi formla kaymaz, sayfanın altında ve klavyenin üstünde durur. Yanına en çok bir sade düğme gelir; form sığmıyorsa üstünde ince bir çizgi görünür.
- Formda dersler alt satıra geçerek dizilir; gün, saat ve hatırlatma seçenekleri yana kayar.
- Uyarı ve soru `Alert` ile değil, `lib/ask.ts` içindeki `ask` ile gösterilir. Android'in penceresi düğmeleri büyük harfe çevirir ve Türkçe harfleri bozar.
- Yeni kayıt kaydedildiği yerde görünür: Program dersin gününe geçer, süzgeç kaydı saklıyorsa kalkar.
- Emoji, büyük harfli etiket ve başlığın altında sayfa açıklaması yok. İkonlar tek renk Ionicons.
- Kayıt yazılamazsa "Değişiklik kaydedilemedi" uyarısı çıkar, form açık kalır. Kayıtlar açılışta okunamazsa boş uygulama yerine "Kayıtların okunamadı" ekranı çıkar.
- Çakışan derslerden yalnız son başlayan büyük yazılır.
- Boş ekran tek cümleyle ne yapılacağını söyler ve düğmesini verir.
- Ders olmayan günde, sıradaki dersli günden önce sınav varsa Ana sayfada ders gibi büyük yazılır; kalan süre yeşildir. Sınav günü bugünün işleri saatinde durur. Dönem bittikten sonraki sınavların hepsi geçince "Sınavlar bitti" ve "Yeni dönem başlat" çıkar (29 Aralık 2026'da üç örnekten seçildi).
- Alt çubuk ekranın üstünde yüzen koyu bir kapsüldür, yalnızca açık sekmenin adı yazar (29 Aralık 2026'da altı örnekten seçildi). İçerik altına doğru solar; sayfanın sonunda çubuk kadar boşluk bırakılır (`Page`). Ekranın altına konan her şey yerini `barSpace` ile bulur.

## Hareket

- Hareket bir dokunuşa cevap verir: satır açılır, ders yeni notuna kayar, işaret yerine gider.
- Süre ve eğriler `lib/motion.ts` dosyasındadır.
- Sekme değişince çubuktaki yeşil parça yeni sekmeye kayar, sekme adına yer açar, simgesi dolar.
- Sekme değişince ekran çubuktaki yönünden hafifçe kayarak gelir, işaret eski sekmedeki yerinden yenisine gider.
- Tanıtımda önce işaret gider. Varınca durağın başlığı yerinde büyür, yazısı altından açılır; yazı bir boydan ötekine atlamaz.
- İşaret uzaktan gelip durunca çevresinde bir halka açılır. Dakika başı ilerlerken açılmaz.
- Basılan düğme hafifçe çöker, seçilen seçeneğin rengi geçişle değişir. Uzun listelerin satırları çökmez, yalnızca solar.
- Varışla başlayan hareket, ekranın yeniden çizilmesini beklemez (`LineBoard` içindeki `arrived`); beklerse ilk kareleri atlanıyor.
- Telefonda "hareketi azalt" açıksa geçişler oynatılmaz. `entering`, `exiting` ve `layout` geçişleri `usePlay` ile verilir; doğrudan verilirse bu ayarda satırlar görünmüyor, açılan düğmelere basılamıyor.

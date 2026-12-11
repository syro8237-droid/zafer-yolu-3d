# TÜRKİYE OTOBÜS SİMÜLATÖRÜ

## Kapsamlı Yol, Sokak, Kavşak ve Şehir Altyapısı Referans Dosyası

**Belge türü:** Oyun geliştirme teknik tasarım ve uygulama referansı\
**Kapsam:** Türkiye haritasındaki şehir içi, şehirler arası ve kırsal
yol altyapısı\
**Öncelik:** Sürüş hissi, görsel çeşitlilik, trafik uyumu, performans ve
genişletilebilirlik\
**Kaynak:** Kullanıcının sağladığı dokuz mimari/yol konsept görseli.
Görseller stil ve yerleşim referansıdır; ölçülendirilmiş mühendislik
projesi veya gerçek coğrafi veri olarak kabul edilmemelidir.

------------------------------------------------------------------------

# 1. PROJENİN ANA HEDEFİ

Oyunun yol sistemi, yalnızca iki nokta arasında uzanan bir asfalt şeridi
olmamalıdır. Her yol; çevresindeki binalar, kaldırımlar, kavşaklar,
trafik elemanları, yaya alanları, peyzaj, yol işaretlemeleri ve sürüş
davranışıyla birlikte çalışan bütünleşik bir çevre sistemi olarak
tasarlanmalıdır.

Sistem aşağıdaki hedefleri karşılamalıdır:

1.  Türkiye'deki farklı şehir karakterlerini birbirinden ayırmak.
2.  Aynı yol ve bina dizilimlerinin sürekli tekrar etmesini önlemek.
3.  Otobüsün genişliği, dönüş yarıçapı, dingil mesafesi ve ağırlığıyla
    uyumlu yollar üretmek.
4.  Oyuncuya belirlenmiş rotaya bağlı kalma zorunluluğu getirmeden
    serbest sürüş sağlamak.
5.  Navigasyonu yardımcı bir araç olarak sunmak; oyuncu isterse rotayı
    izlemeli, isterse kendi yolunu seçebilmelidir.
6.  Trafik, yaya, bisiklet ve toplu taşıma unsurlarını birbirleriyle
    çakışmayacak şekilde yönetmek.
7.  Mobil cihazlarda ve farklı donanımlarda kararlı performans sağlamak.
8.  Yeni şehir, yol tipi, bina, kavşak veya çevre varlığı eklenmesini
    mevcut sistemi bozmadan mümkün kılmak.

**Temel ilke:** Önce güvenilir yol geometrisi ve sürüş; ardından görsel
ayrıntı. Görsel efektler yolun sürülebilirliğini, çarpışma doğruluğunu
veya performansı bozmamalıdır.

------------------------------------------------------------------------

# 2. REFERANS GÖRSELLERİNİN TASARIMA DÖNÜŞTÜRÜLMESİ

Sağlanan görsellerden aşağıdaki tasarım kararları çıkarılmıştır:

## 2.1 Köşe parsel ve çok cepheli yapılaşma

-   Kavşak köşelerinde tek bir uzun bina yerine farklı genişlikte
    parseller kullanılmalı.
-   Köşe binaları iki veya daha fazla sokağa cephe verebilmeli.
-   Zemin katlarda dükkân, giriş, vitrin, kepenk ve servis kapısı
    çeşitliliği bulunmalı.
-   Üst katlarda pencere ritmi, balkon, çıkma, cephe bandı ve malzeme
    farklılıkları olmalı.
-   Köşe yapılarının yol görüşünü tamamen kapatması önlenmeli; görüş
    mesafesi kavşak güvenliğiyle uyumlu olmalı.

## 2.2 Perspektifli dar şehir sokakları

-   Dar sokaklarda yapı cepheleri yola yakın konumlanabilir.
-   Sokak genişliği, kaldırım ve park alanı şehir dokusuna göre
    değişmeli.
-   Her sokak iki taraflı park içermemeli; bazıları tek taraflı,
    bazıları parksız olmalı.
-   Sokak boyunca aynı bina modelinin kopyalanması yerine farklı cephe
    modülleri ve yükseklikler kullanılmalı.
-   Yolun uzaklaştıkça daralması yalnızca perspektif etkisi olmalı;
    gerçek mesh geometrisi hatalı ölçeklenmemeli.

## 2.3 Büyük ticari ve ofis yapıları

-   Cam cepheli, yatay bantlı, çok katlı ticari binalar ayrı bir şehir
    yapı sınıfı olmalı.
-   Zemin katlarda geniş girişler, vitrinler ve servis alanları
    kullanılmalı.
-   Büyük yapıların önünde geniş kaldırım, meydan, giriş rampası veya
    servis cebi bulunabilir.
-   Aynı cephe modülü art arda görünmemeli; pencere oranı, kat
    yüksekliği, cephe rengi ve çatı silueti çeşitlendirilmeli.

## 2.4 Düzenli apartman sokakları

-   3--7 katlı apartmanlar, farklı kat sayısı ve cephe düzenleriyle
    kümelenmeli.
-   Balkon, pencere, giriş kapısı, zemin kat ticareti ve çatı biçimleri
    değişmeli.
-   Binalar yol kenarına tek çizgi halinde dizilmek zorunda olmamalı;
    geri çekilmiş bahçeli parseller de bulunmalı.
-   Bazı sokaklarda ağaç, park etmiş araç, elektrik panosu, çöp
    konteyneri ve sokak mobilyaları kullanılmalı.

## 2.5 Yaya geçitleri ve bisiklet altyapısı

-   Yaya geçitleri kaldırım rampalarıyla aynı hizaya gelmeli.
-   Bisiklet yolu varsa fiziksel veya görsel ayırıcıları yol tipine göre
    kullanılmalı.
-   Bisiklet yolu, otobüs durağı ve yaya geçidi kesişimlerinde anlaşılır
    öncelik düzeni bulunmalı.
-   Bisiklet şeritleri her sokakta zorunlu olmamalı; uygun genişlikteki
    ana arterlerde veya özel tasarlanmış bölgelerde yer almalı.

## 2.6 Dönel kavşaklar ve kanalize adalar

-   Dönel kavşaklarda merkez ada, giriş-çıkış kolları ve yönlendirme
    işaretleri bulunmalı.
-   Bisiklet/yaya geçişleri kavşak kollarında ayrı çözümlenebilmeli.
-   Orta ada bitkilendirme, taş kaplama, çim veya sade beton olarak
    çeşitlenmeli.
-   Ağır vasıtalar ve otobüsler için dönüş alanı kontrol edilmeli;
    merkez ada gerektiğinde geçilebilir apron ile tasarlanmalı.

------------------------------------------------------------------------

# 3. YOL SINIFLANDIRMA SİSTEMİ

Her yol, veri tabanında bir `roadType` ve ona bağlı parametrelerle
tanımlanmalıdır. Değerler oyunun ölçeğine göre ayarlanabilir; aşağıdaki
aralıklar başlangıç tasarım önerileridir, kesin gerçek dünya standardı
değildir.

  ------------------------------------------------------------------------
  Yol sınıfı              Önerilen toplam taşıt yolu Tipik kullanım
                                           genişliği 
  --------------------- ---------------------------- ---------------------
  Dar mahalle sokağı                      4.5--6.0 m Eski mahalleler,
                                                     düşük hızlı sokaklar

  Yerel konut yolu                        5.5--7.0 m Apartman ve müstakil
                                                     konut alanları

  Ticari cadde                           7.0--11.0 m Dükkânlar, yoğun yaya
                                                     hareketi

  Şehir içi ana arter                   10.0--18.0 m Ana trafik akışı

  Bölünmüş şehir yolu            Her yön 6.5--11.0 m Çok şeritli şehir
                                                     bağlantısı

  Bulvar                14.0--24.0 m veya daha fazla Orta refüjlü geniş
                                                     şehir yolu

  Sanayi/lojistik yolu                   7.0--14.0 m Depo, fabrika,
                                                     terminal çevresi

  Kırsal asfalt yol                       5.0--7.5 m Köy ve ilçe
                                                     bağlantıları

  Şehirler arası                 Proje ölçeğine göre Uzun mesafe
  bölünmüş yol                                       bağlantıları

  Otoyol                         Proje ölçeğine göre Kontrollü erişimli
                                                     yüksek hızlı yol

  Terminal/otogar iç                     6.0--12.0 m Peron ve servis
  yolu                                               manevraları
  ------------------------------------------------------------------------

Genişlik parametreleri tek başına yeterli değildir. Her yol tipinde
şerit sayısı, şerit genişliği, banket, kaldırım, refüj, hız profili,
park izni, yaya erişimi, bisiklet altyapısı ve otobüs erişimi ayrı
alanlarda tutulmalıdır.

## 3.1 Yol sınıfı davranışları

### Dar mahalle sokağı

-   Genellikle tek şeritli veya iki aracın kontrollü karşılaşabileceği
    düşük hızlı düzen.
-   Kaldırım bazı eski dokularda dar olabilir.
-   Park alanı yalnızca uygun ceplerde veya izinli kenarlarda bulunmalı.
-   Büyük otobüsün erişimi bölge tasarımına göre açık veya sınırlı
    olabilir; oyuncunun kontrolünü yapay biçimde kilitlemek yerine
    fiziksel geometri ve trafik koşulları belirleyici olmalı.

### Yerel konut yolu

-   İki yönlü trafik için sade yol geometrisi.
-   Kaldırım, bina girişi, ağaç ve sokak aydınlatması.
-   Hız kesici, kasis, yaya geçidi ve park cepleri bölgesel olarak
    kullanılabilir.

### Ticari cadde

-   Geniş yaya kaldırımları ve sık yaya geçitleri.
-   Dükkân cepheleri, tabela, vitrin, yükleme alanı ve kısa süreli
    duraklama cepleri.
-   Otobüs durağı ve trafik ışığı ihtimali yüksek.
-   Park eden araçlar görüş ve şerit genişliğini bozmayacak şekilde
    konumlandırılmalı.

### Ana arter ve bulvar

-   Şerit çizgileri, yön okları, refüj ve sinyalizasyon.
-   Otobüs durağı cebi veya durak platformu.
-   Kavşaklarda dönüş şeritleri ve yeterli dönüş yarıçapı.
-   Uzun düz kesimlerde çevresel çeşitlilik ve uzaktaki siluetler.

### Sanayi ve lojistik yolu

-   Daha geniş dönüş alanları.
-   Depo girişleri, fabrika kapıları, kamyon parkı ve yükleme alanları.
-   Ağır araç trafiği.
-   Yüksek kaldırım veya dar dönüşlerle otobüsün gereksiz sıkışmasına
    neden olunmamalı.

### Kırsal ve şehirler arası yollar

-   Değişen yatay/düşey kurplar, banket, şev, drenaj ve bariyer.
-   Köprü, menfez, tünel, kavşak ve dinlenme tesisi bağlantıları.
-   Yol kenarı bitki örtüsü, arazi eğimi ve görüş mesafesi.
-   Uzun mesafelerde tekrar eden aynı ağaç/tepe dizilimi kullanılmamalı.

------------------------------------------------------------------------

# 4. YOL GEOMETRİSİ VE MODÜLER YAPI

## 4.1 Yol segmenti

Her yol, birbirine bağlanan segmentlerden oluşmalıdır. Segment en az şu
verileri taşımalıdır:

-   Benzersiz `roadSegmentId`
-   `roadType`
-   Başlangıç ve bitiş düğümü
-   Merkez çizgisi veya spline kontrol noktaları
-   Şerit sayısı ve yön bilgisi
-   Şerit genişlikleri
-   Yüzey materyali
-   Hız profili
-   Kaldırım ve banket ayarları
-   Park izni ve park şeridi bilgisi
-   Yaya/bisiklet erişimi
-   Çarpışma ve navigasyon ayarları
-   Görsel LOD ve yükleme bölgesi

## 4.2 Yol ağı düğümleri

Yol bağlantıları `RoadNode` üzerinden yönetilmelidir. Düğüm tipleri: -
Düz devam - T bağlantı - Dört kollu kavşak - Çok kollu kavşak - Dönel
kavşak - Yol ayrımı/birleşimi - Otoyol giriş-çıkışı - Köprü/tünel
bağlantısı - Terminal/otogar bağlantısı - Otopark veya tesis girişi

Bir düğümde bağlanan yolların yükseklikleri, yönleri ve şeritleri
kontrol edilmelidir. Görsel olarak birbirine değen fakat navigasyon
grafiğinde bağlanmayan yollar üretilmemelidir.

## 4.3 Spline ve mesh üretimi

-   Yol yüzeyi merkez çizgisi boyunca spline ile üretilebilir.
-   Spline örnekleme aralığı eğriliğe göre uyarlanmalı; keskin
    virajlarda daha sık, düz kesimlerde daha seyrek örneklenmeli.
-   Yol kenarları ve şerit çizgileri aynı merkez çizgisi referansından
    türetilmeli.
-   Virajlarda UV uzaması, doku bükülmesi, mesh kırılması ve şerit
    çizgisi kayması kontrol edilmeli.
-   Yol mesh'i ile çarpışma mesh'i ayrılabilir; çarpışma daha sade
    tutulmalı.
-   Kavşak yüzeyleri bağımsız ve düzgün birleştirilebilir mesh olarak
    üretilmeli.
-   Yol birleşimlerinde boşluk, üst üste binme, z-fighting ve keskin
    yüzey basamakları oluşmamalı.

## 4.4 Eğim ve kot farkı

-   Yol eğimi spline boyunca yumuşak geçişlerle değişmeli.
-   Kaldırım, bina girişi, otobüs durağı ve yol kotu birbiriyle uyumlu
    olmalı.
-   Köprü yaklaşımı, tünel girişi ve kavşaklarda ani yükseklik
    sıçramaları olmamalı.
-   Otobüsün altı yere sürtmemeli; tepe kırığı ve çukur geçişlerinde
    süspansiyon hareketi dikkate alınmalı.

------------------------------------------------------------------------

# 5. ŞERİT VE YOL İŞARETLEMELERİ

Şerit çizgileri yol tipine göre seçilmeli; her yola aynı çizgi seti
uygulanmamalıdır.

## 5.1 İşaretleme varlıkları

-   Kesik şerit çizgisi
-   Sürekli şerit çizgisi
-   Çift sürekli çizgi
-   Yol kenar çizgisi
-   Dönüş oku
-   Düz devam oku
-   Yönlendirme oku
-   Yaya geçidi
-   Bisiklet sembolü
-   Otobüs şeridi yazısı/sembolü
-   Dur çizgisi
-   Bekleme çizgisi
-   Park cebi çizgisi
-   Yavaşlama/uyarı işaretlemesi
-   Kavşak içi yönlendirme çizgileri
-   Otoyol katılım ve ayrılma çizgileri

## 5.2 Uygulama kuralları

-   Çizgiler yol yüzeyine çok az yükseltilmiş decal veya uygun mesh
    yöntemiyle uygulanmalı.
-   Dönüşlerde çizgiler spline yönünü takip etmeli.
-   Kavşak içinde çizgi ve oklar doğru bağlantıyı göstermeli.
-   Yağmur, gece ve ışık koşullarında görünürlük korunmalı.
-   Aşınmış işaretlemeler yalnızca belirli eski yol bölgelerinde
    kullanılmalı; tüm haritaya rastgele uygulanmamalı.
-   Aynı çizgi dokusunun büyük yüzeylerde tekrar ettiği belli olmamalı.

------------------------------------------------------------------------

# 6. KALDIRIM, YAYA ALANI VE KENAR ELEMANLARI

## 6.1 Kaldırım modülleri

-   Düz kaldırım
-   Köşe dönüş kaldırım
-   Rampa
-   Bordür
-   Geniş meydan kaldırımı
-   Dar eski mahalle kaldırımı
-   Ağaç çukuru
-   Drenaj ızgarası
-   Engelli erişim rampası
-   Otobüs durağı platformu
-   Bina giriş basamağı ve rampası

Kaldırım genişliği yol sınıfına göre değişmelidir. Kaldırım yol
yüzeyiyle çakışmamalı; otobüsün tekerlek ve gövde çarpışmaları gerçekçi
olmalı.

## 6.2 Yaya geçitleri

-   Yolun iki tarafındaki kaldırım rampaları hizalanmalı.
-   Yaya geçidi çizgileri kavşak geometrisine göre yerleştirilmeli.
-   Trafik ışığı olan ve olmayan geçit çeşitleri bulunmalı.
-   Yaya hareketi yolun ortasında aniden başlamamalı; yaya geçidi
    bağlantı noktaları kullanılmalı.
-   Yaya yapay zekâsı geçit dışında da çevreye göre hareket edebilmeli;
    ancak güvenli davranış öncelikli olmalı.

## 6.3 Sokak mobilyaları

-   Sokak lambası
-   Çöp kutusu ve konteyner
-   Bank
-   Saksı ve bitki kasası
-   Ağaç ve koruyucu ızgara
-   Elektrik/telekom kutusu
-   Trafik levhası direği
-   Yön tabelası
-   Reklam panosu
-   Bariyer ve duba
-   Yangın hidrantı
-   Bisiklet park demiri
-   Otobüs durağı
-   Taksi cebi
-   Telefon/elektrik direği

Bu varlıklar rastgele saçılmamalı; kaldırım genişliği, yaya akışı, bina
girişi ve görüş alanı dikkate alınarak yerleştirilmelidir.

------------------------------------------------------------------------

# 7. KAVŞAK SİSTEMİ

Kavşaklar yol sisteminin en önemli parçalarındandır. Her kavşak türü
ayrı geometri, trafik bağlantısı ve görsel set kullanmalıdır.

## 7.1 Dört kollu sinyalize kavşak

-   Dönüş şeritleri ve düz devam şeritleri tanımlanmalı.
-   Dur çizgileri doğru yerde bulunmalı.
-   Trafik ışıkları ilgili yaklaşım koluna bağlanmalı.
-   Araçlar yalnızca geçerli bağlantı hareketlerini kullanmalı.
-   Otobüsün dönüşü için yeterli süpürme alanı bırakılmalı.

## 7.2 T kavşak

-   Ana yol devamlılığı açıkça anlaşılmalı.
-   Yan yol katılımı ve dönüşleri tanımlanmalı.
-   Görüş alanı ve bina köşeleri kontrol edilmeli.
-   Dur/yol ver işaretleri kavşak tipine uygun olmalı.

## 7.3 Dönel kavşak

-   Merkez ada, çevre taşıt yolu, giriş ve çıkış kolları ayrı geometrik
    bileşenler olmalı.
-   Trafik akışı tek yönlü çevresel bağlantılarla yönetilmeli.
-   Her giriş kolunda yaklaşım ve öncelik davranışı tanımlanmalı.
-   Otobüs için iç/ dış iz ve gövde çarpışması test edilmeli.
-   Merkez ada dekoru sürüş alanına taşmamalı.
-   Yaya geçitleri kavşak kollarında konumlandırılmalı.
-   Gerekli bölgelerde bisiklet geçişleri ve ayırıcı adalar
    eklenebilmeli.

## 7.4 Kanalize kavşak ve refüj adaları

-   Dönüş trafiği fiziksel adalarla ayrılabilir.
-   Ada uçlarında görünür bordür ve reflektif elemanlar bulunmalı.
-   Ada çevresindeki çarpışma sınırları doğru olmalı.
-   Otobüsün gövdesi ve arka dingili için yeterli alan bulunmalı.

## 7.5 Otoyol bağlantıları

-   Katılım ve ayrılma kolları yumuşak eğrilerle oluşturulmalı.
-   Hızlanma/yavaşlama şeritleri bulunmalı.
-   Yön levhaları karar noktasından önce görünür olmalı.
-   Ana yol ve bağlantı yolunun navigasyon grafiği doğru bağlanmalı.
-   Yanlış yönden giriş, kesişen spline veya kopuk bağlantı oluşmamalı.

------------------------------------------------------------------------

# 8. BİSİKLET YOLU VE TOPLU TAŞIMA ALTYAPISI

## 8.1 Bisiklet yolu tipleri

1.  Taşıt yoluyla aynı seviyede işaretli bisiklet şeridi.
2.  Bordür veya ayırıcıyla korunan bisiklet yolu.
3.  Kaldırım kotunda ayrılmış bisiklet yolu.
4.  Park alanı ile taşıt yolu arasında korumalı bisiklet şeridi.
5.  Kavşak geçişi ve bisiklet bekleme alanı.

Bisiklet altyapısı her mahallede bulunmamalı. Şehir merkezi, sahil,
üniversite, park ve geniş bulvar gibi uygun alanlarda yoğunlaşmalı.

## 8.2 Otobüs şeridi

-   Ayrılmış otobüs şeridi opsiyonel bir yol özelliği olmalı.
-   Şerit başlangıç/bitiş noktaları ve kavşak geçişleri tanımlanmalı.
-   Diğer araçların şeridi kullanma davranışı oyun kurallarına göre
    ayarlanmalı.
-   Otobüs şeridi olmayan bölgelerde normal trafik akışı korunmalı.

## 8.3 Otobüs durakları

-   Kaldırım üstü durak
-   Cep durak
-   Bölünmüş yol orta platform durağı
-   Terminal/aktarma durağı
-   Kırsal durak cebi

Her durakta durak kimliği, durma hedef noktası, kapı hizası, yolcu
bekleme alanı, yaya bağlantısı ve trafik güvenliği bilgisi bulunmalı.
Durak hedefi otobüsün gövde uzunluğuna göre ayarlanabilir olmalı.

------------------------------------------------------------------------

# 9. ŞEHİR DOKUSU VE BİNA YERLEŞİMİ

Yol sistemi, bina yerleşiminden bağımsız çalışmamalıdır. Her şehir
bölgesi bir `districtProfile` ile tanımlanabilir.

## 9.1 Bölge profilleri

-   Tarihi merkez
-   Eski mahalle
-   Yeni konut bölgesi
-   Yoğun apartman bölgesi
-   Ticari merkez
-   Ofis ve iş merkezi
-   Sanayi/lojistik bölgesi
-   Üniversite çevresi
-   Sahil yolu ve turizm bölgesi
-   Kırsal yerleşim
-   Şehir giriş/çıkış bölgesi
-   Otogar ve terminal çevresi

## 9.2 Bina çeşitliliği

Bina üretim sistemi aşağıdaki parametreleri kullanmalı: - Kat sayısı -
Cephe genişliği - Parsel derinliği - Çatı biçimi - Balkon/çıkma
yoğunluğu - Pencere oranı - Zemin kat işlevi - Cephe materyali - Renk
ailesi - Giriş konumu - Geri çekilme mesafesi - Köşe bina olma durumu

## 9.3 Tekrarı önleme

-   Aynı bina modeli yakın çevrede art arda kullanılmamalı.
-   Aynı pencere dizilimi, tabela, çatı ve cephe rengi sürekli
    tekrarlanmamalı.
-   Aynı yol kesiminde iki tarafta aynı ağaç ve sokak lambası ritmi
    kullanılmamalı.
-   Modüler cephe parçaları kontrollü kombinasyonlarla birleştirilmeli.
-   Rastgelelik şehir kimliğini bozmayacak kurallara bağlı olmalı.
-   Her mahalle için bina yükseklik dağılımı, parsel yoğunluğu ve ticari
    kullanım oranı belirlenmeli.

## 9.4 Parsel ve yol ilişkisi

-   Bina kapıları doğrudan yolun ortasına veya taşıt alanına açılmamalı.
-   Girişler kaldırım ve parsel sınırlarıyla ilişkilendirilmeli.
-   Otopark girişleri, yükleme alanları ve servis yolları ana yol
    grafiğine bağlanmalı.
-   Köşe binaları kavşak görüşünü gereksiz biçimde kapatmamalı.
-   Bina temelleri eğimli arazide zemine uyarlanmalı; havada kalma veya
    zemine gömülme olmamalı.

------------------------------------------------------------------------

# 10. TRAFİK VE YOL KULLANICI SİSTEMİ

## 10.1 Araç şerit takibi

-   Trafik araçları şerit merkez çizgilerini takip etmeli.
-   Şerit değiştirme yalnızca uygun bağlantı ve güvenli boşluk varsa
    gerçekleşmeli.
-   Araçlar kavşak içinde hedef bağlantıya göre doğru şeridi seçmeli.
-   Dur-kalk, takip mesafesi ve hızlanma/yavaşlama davranışı araç tipine
    göre değişmeli.
-   Trafik aracı yol dışına, kaldırıma veya bina içine geçmemeli.

## 10.2 Otobüs davranışı

-   Otobüsün dönüşte ön ve arka çıkıntısı dikkate alınmalı.
-   Arka dingil iz takibi ve gövde salınımı yol geometrisiyle uyumlu
    olmalı.
-   Kaldırım, refüj, tabela, durak ve park etmiş araç çarpışmaları doğru
    hesaplanmalı.
-   Otobüs duraklama alanına yanaşırken tekerlek ve kapı hizası kontrol
    edilmeli.
-   Yol eğimi, kasis, çukur ve viraj süspansiyon sistemine veri
    sağlamalı.

## 10.3 Yayalar

-   Yaya noktaları kaldırımlar, duraklar, bina girişleri ve geçitlerle
    bağlanmalı.
-   Yaya geçidi kullanımı sinyal ve trafik durumuyla ilişkilendirilmeli.
-   Yaya grupları aynı rotayı birebir tekrar etmemeli.
-   Yaya modelleri düşük maliyetli LOD ve animasyon seviyelerine sahip
    olmalı.

## 10.4 Bisikletliler ve motosikletler

-   Bisikletliler tanımlı bisiklet şeritlerini kullanabilmeli.
-   Bisiklet yolu bitişlerinde güvenli geçiş davranışı bulunmalı.
-   Motosikletler normal trafik şeritlerini kullanmalı; fiziksel olarak
    mümkün olmayan dar alanlara girmemeli.

------------------------------------------------------------------------

# 11. ÇEVRESEL DETAY VE TÜRKİYE ŞEHİR KİMLİĞİ

Şehirler tek bir genel şehir görünümüne indirgenmemelidir. Bölgesel
farklılıklar yol kenarı mimarisi, peyzaj, yol genişliği, tabela, bitki
örtüsü ve zemin materyalleriyle yansıtılmalıdır.

## 11.1 Bölgesel görsel profiller

-   Akdeniz: sıcak iklim bitkileri, açık renk cepheler, sahil ve turizm
    dokusu.
-   Ege: alçak/orta katlı yapılaşma, kıyı ve ticaret alanları, bölgesel
    bitki çeşitliliği.
-   Marmara: yoğun kentsel doku, sanayi ve ticaret bölgeleri, çok katlı
    yapılar.
-   İç Anadolu: daha geniş açık alanlar, farklı apartman dokuları,
    kurak/yarı kurak peyzaj.
-   Karadeniz: eğimli arazi, yoğun yeşillik, kıyı ve vadi yolları.
-   Doğu Anadolu: yükselti, kış koşulları, taş ve beton yapı çeşitleri.
-   Güneydoğu Anadolu: sıcak iklim, farklı cephe ve avlu düzenleri,
    bölgesel zemin ve taş dokuları.

Bunlar genel görsel profillerdir; her şehrin kendi mimarisi ve çevresi
ayrıca çeşitlendirilmelidir.

## 11.2 Yol kenarı çevre varlıkları

-   Ağaç, çalı, çim ve çiçek adaları
-   Kayalık, toprak şev ve istinat duvarı
-   Park, meydan ve çocuk alanı
-   Akaryakıt istasyonu ve dinlenme tesisi
-   Sanayi tesisi ve depo
-   Apartman, dükkân ve ofis
-   Okul, hastane, belediye ve kamu yapısı
-   Köprü, viyadük ve tünel
-   Trafik levhası ve yönlendirme panosu
-   Çit, duvar ve korkuluk

Varlıklar yol sınıfına ve bölge profiline göre seçilmeli; şehirler arası
yolda yoğun şehir mobilyası, dar mahalle sokağında otoyol levhası gibi
uyumsuz yerleşimler önlenmelidir.

------------------------------------------------------------------------

# 12. YÜZEY, MATERYAL VE HAVA KOŞULLARI

## 12.1 Yol yüzeyleri

-   Yeni asfalt
-   Normal şehir asfaltı
-   Eski/aşınmış asfalt
-   Beton yol
-   Parke taş
-   Kilit taşı
-   Terminal beton zemini
-   Otopark asfaltı
-   Kırsal yol yüzeyi
-   Yol yaması ve onarım alanı

Materyallerde ölçek tutarlı olmalı. Doku tekrarları, aşırı parlaklık,
yanlış normal haritası ve yüzeyde yüzme olmamalı.

## 12.2 Hava koşulları

-   Kuru hava
-   Yağmur
-   Islak asfalt
-   Hafif su birikintileri
-   Sis
-   Kar ve buz (bölge/iklim profiline göre)

Yağış, yalnızca görsel efekt olmamalı; uygun seviyede yol tutuşu, fren
mesafesi, görüş ve ses sistemlerine veri sağlamalı. Fizik etkileri aşırı
veya ani olmamalı.

## 12.3 Gece aydınlatması

-   Sokak lambaları yol sınıfına göre yoğunlaşmalı.
-   Kavşak, yaya geçidi, durak ve terminal alanları yeterli
    aydınlatılmalı.
-   Bina pencereleri kontrollü ve rastlantısal biçimde aydınlanmalı.
-   Işık kaynakları performans bütçesine göre gruplanmalı.
-   Aydınlatma direkleri yolun içine veya otobüsün geçiş alanına
    yerleşmemeli.

------------------------------------------------------------------------

# 13. NAVİGASYON VE SERBEST SÜRÜŞ

Navigasyon sistemi yol ağının üzerinde çalışan yardımcı bir katman
olmalıdır.

-   Oyuncu başlangıç ve hedef seçerek rota oluşturabilmeli.
-   Oyuncu önerilen rotadan ayrılabilmeli.
-   Rota dışına çıkmak sürüşü durdurmamalı veya oyuncuyu zorla rotaya
    döndürmemeli.
-   Sistem oyuncunun bulunduğu yol ağına göre yeni rota önerebilir;
    ancak bunu zorunlu tutmamalı.
-   Yol kapalıysa veya bağlantı yoksa navigasyon alternatif rota
    sunmalı.
-   Yol grafiği, görsel yol mesh'iyle aynı bağlantı verisini kullanmalı.
-   Tek yön, şerit yönü, kavşak dönüşü, otoyol katılımı ve erişim
    kuralları rota maliyetine dahil edilmeli.
-   Serbest sürüşte navigasyon kapatılabilmeli.
-   Oyuncunun kendi seçtiği güzergâh, görev sistemi tarafından gereksiz
    yere engellenmemeli.

------------------------------------------------------------------------

# 14. PERFORMANS VE OPTİMİZASYON

## 14.1 LOD

-   Yakındaki yol, kaldırım, bina ve trafik elemanları yüksek ayrıntıda
    olmalı.
-   Uzak binalar sadeleştirilmeli.
-   Çok uzaktaki şehir silueti düşük poligonlu veya impostor tabanlı
    olabilir.
-   Yol çizgileri ve tabelalar uzaklıkta daha düşük maliyetli temsile
    geçmeli.
-   LOD geçişleri ani görünür sıçrama oluşturmamalı.

## 14.2 Bölgesel yükleme

-   Harita hücrelere veya streaming bölgelere ayrılmalı.
-   Oyuncunun yakın çevresi yüksek ayrıntıda yüklenmeli.
-   Uzak alanlar sadeleştirilmeli veya bellekten çıkarılmalı.
-   Hücre sınırlarında yol, navigasyon, trafik ve çevre varlıkları
    kopmamalı.
-   Şehir girişleri ve kavşaklar yükleme sırasında boş veya eksik
    görünmemeli.

## 14.3 Draw call ve materyal

-   Uygun varlıklar atlas ve instancing kullanmalı.
-   Aynı tip sokak lambası, ağaç, duba ve tabela mümkün olduğunda GPU
    instancing ile çizilmeli.
-   Gereksiz materyal çeşitliliği azaltılmalı.
-   Birleştirilmiş mesh kullanımı çarpışma ve görünürlük yönetimini
    zorlaştırmamalı.
-   Büyük şehirlerde görünürlük/occlusion culling kullanılmalı.

## 14.4 Fizik ve çarpışma

-   Görsel mesh ile fizik collider'ı gerektiğinde ayrılmalı.
-   Yol collider'ları pürüzsüz ve süreklilik taşımalı.
-   Kaldırım, bordür ve refüj çarpışmaları doğru olmalı.
-   Uzak çevre objelerinde gereksiz fizik hesaplaması yapılmamalı.
-   Otobüsün aynaları, gövdesi, ön/arka çıkıntıları ve tekerlekleri için
    test alanları bulunmalı.

------------------------------------------------------------------------

# 15. VERİ MODELİ VE ÖNERİLEN DOSYA YAPISI

Aşağıdaki yapı örnek mimaridir. Mevcut projedeki klasör ve veri tabanı
düzeni incelenmeden birebir uygulanmamalı; mevcut çalışan sistem
korunarak uyarlanmalıdır.

``` text
RoadSystem/
  Core/
    RoadNetworkManager
    RoadSegment
    RoadNode
    RoadGraph
    RoadSurfaceBuilder
    RoadCollisionBuilder
  Geometry/
    SplineRoadGenerator
    JunctionGenerator
    LaneGenerator
    SidewalkGenerator
    TerrainConnector
  Traffic/
    LaneGraph
    TrafficSignal
    TrafficSpawner
    VehiclePathFollower
    PedestrianPathGraph
    BicyclePathGraph
  Navigation/
    RoutePlanner
    RouteGuidance
    FreeDriveController
  Environment/
    RoadsideSpawner
    DistrictProfile
    StreetFurnitureSpawner
    VegetationSpawner
  Data/
    RoadTypeDefinitions
    LaneMarkingDefinitions
    JunctionDefinitions
    DistrictProfiles
    MaterialProfiles
  Validation/
    RoadNetworkValidator
    JunctionValidator
    CollisionValidator
    VisualRepetitionValidator
    PerformanceProfiler
```

## 15.1 RoadSegment örnek veri alanları

``` json
{
  "id": "road_segment_unique_id",
  "roadType": "urban_arterial",
  "startNodeId": "node_a",
  "endNodeId": "node_b",
  "laneCount": 2,
  "direction": "two_way",
  "laneWidthMeters": 3.5,
  "surfaceMaterial": "asphalt_city",
  "speedProfile": "urban_arterial",
  "sidewalkLeft": true,
  "sidewalkRight": true,
  "parkingLeft": false,
  "parkingRight": false,
  "bikeLane": false,
  "busLane": false,
  "collisionEnabled": true,
  "navigationEnabled": true,
  "districtProfile": "modern_residential"
}
```

Bu JSON yalnızca örnek şemadır. Gerçek proje veri modeli, mevcut kod ve
veritabanıyla uyumlu hale getirilmelidir. Alan adları ve enum değerleri
mevcut projede farklıysa mevcut isimlendirme korunmalıdır.

## 15.2 Yol ağı doğrulama kuralları

-   Her segmentin başlangıç ve bitiş düğümü mevcut olmalı.
-   Düğüm bağlantıları çift yönlü veya tanımlı yön mantığıyla tutarlı
    olmalı.
-   Yol mesh'i ve navigasyon grafiği aynı geometrik bağlantıyı temsil
    etmeli.
-   Kavşak bağlantıları kopuk olmamalı.
-   Şerit sayısı ve yön bilgisi geçerli olmalı.
-   Yol yüzeyleri arasında görünür boşluk bulunmamalı.
-   Çarpışma mesh'i sürüş yüzeyiyle hizalı olmalı.
-   Tek yönlü yol ters yönden rota üretmemeli.
-   Kapalı yol navigasyon tarafından kullanılmamalı.
-   Durak ve terminal hedefleri sürülebilir yüzeyde olmalı.

------------------------------------------------------------------------

# 16. MODÜLER VARLIK LİSTESİ

## Yol parçaları

-   Düz yol parçaları
-   Hafif ve keskin virajlar
-   Eğimli yol parçaları
-   Şerit daralma/genişleme
-   Yol birleşimi ve ayrımı
-   Köprü yaklaşımı
-   Tünel yaklaşımı
-   Yol kenarı banketi
-   Yol onarım/yama parçası

## Kavşaklar

-   T kavşak
-   Dört kollu kavşak
-   Sinyalize kavşak
-   Sinyalizasyonsuz kavşak
-   Dönel kavşak
-   Çok kollu kavşak
-   Kanalize kavşak
-   Otoyol katılım/ayrılma
-   Terminal giriş/çıkış kavşağı

## Kaldırım ve yaya

-   Düz kaldırım
-   Köşe kaldırım
-   Bordür
-   Rampa
-   Yaya geçidi
-   Bekleme adası
-   Kaldırım taşı
-   Ağaç çukuru
-   Yaya korkuluğu

## Trafik ekipmanları

-   Trafik ışığı
-   Hız levhası
-   Dur levhası
-   Yol ver levhası
-   Yön levhası
-   Şerit yön levhası
-   Bariyer
-   Duba
-   Esnek ayırıcı
-   Yol çizgisi
-   Reflektör
-   Aydınlatma direği

## Şehir çevresi

-   Apartman varyantları
-   Dükkân ve ticari cepheler
-   Ofis/kamu binası
-   Sanayi yapısı
-   Park ve meydan
-   Ağaç ve bitki grupları
-   Sokak mobilyası
-   Park etmiş araç
-   Otobüs durağı
-   Akaryakıt ve dinlenme tesisi

------------------------------------------------------------------------

# 17. OTOMATİK YOL VE ŞEHİR ÜRETİM KURALLARI

Prosedürel üretim kullanılacaksa tamamen kontrolsüz rastgelelik yerine
kural tabanlı üretim uygulanmalıdır.

1.  Önce yol ağı ve ana bağlantılar oluşturulur.
2.  Ana arterler, bulvarlar ve şehir girişleri yerleştirilir.
3.  Yerel sokaklar ana ağa bağlanır.
4.  Kavşak tipleri yol hiyerarşisine göre seçilir.
5.  Parseller yol ve kaldırım sınırlarından türetilir.
6.  Bina türleri bölge profiline göre atanır.
7.  Kaldırım ve sokak mobilyaları boşluk ve erişim kontrolüyle
    yerleştirilir.
8.  Trafik, yaya ve bisiklet grafikleri oluşturulur.
9.  Yol işaretlemeleri ve levhalar bağlantılara göre yerleştirilir.
10. Son aşamada görsel ve fiziksel doğrulama çalıştırılır.

## 17.1 Çeşitlilik kuralları

-   Her şehirde aynı grid düzeni kullanılmamalı.
-   Bazı mahalleler düzenli, bazıları organik ve kıvrımlı sokak yapısına
    sahip olmalı.
-   Yol genişliği, parsel boyutu ve bina yüksekliği bölge profiline göre
    değişmeli.
-   Düz ve uzun caddeler, kısa sokaklar, çıkmaz sokaklar ve meydan
    bağlantıları dengeli dağıtılmalı.
-   Kavşakların her dört yol kesişiminde aynı çevreyi üretmesi
    engellenmeli.
-   Aynı bina ve sokak varlığı için yakınlık tabanlı tekrar kontrolü
    yapılmalı.
-   Üretim tohumu kaydedilerek aynı şehir düzeninin yeniden
    üretilebilmesi sağlanmalı.

## 17.2 Şehir silueti

-   Uzakta farklı yükseklikte bina kümeleri görünmeli.
-   Şehir merkezi ile dış mahallelerin yoğunluğu ayrışmalı.
-   Sanayi bölgesi silueti konut bölgesinden farklı olmalı.
-   Sahil, dağ, ova ve vadi gibi arazi biçimleri şehir yerleşimini
    etkilemeli.

------------------------------------------------------------------------

# 18. TEST VE KALİTE KONTROL PLANI

Her yol ve kavşak türü aşağıdaki testlerden geçmelidir.

## 18.1 Geometri testleri

-   Yol parçaları birleşiyor mu?
-   Kavşakta delik veya üst üste binen yüzey var mı?
-   Şerit çizgileri virajlarda kayıyor mu?
-   Kaldırım ve yol kotu tutarlı mı?
-   Yol eğiminde ani sıçrama var mı?
-   Köprü ve tünel bağlantıları doğru mu?

## 18.2 Otobüs sürüş testleri

-   Uzun otobüs dar dönüşte takılıyor mu?
-   Arka dingil kaldırıma gereksiz çıkıyor mu?
-   Otobüs gövdesi levha, lamba ve bina köşelerine çarpıyor mu?
-   Durakta kapılar platformla hizalanıyor mu?
-   Kasis ve eğimde otobüs zemine gömülüyor mu?
-   Yağmurda tutuş değişimi kontrollü mü?
-   Yol dışına çıkıldığında araç fiziksel olarak doğru tepki veriyor mu?

## 18.3 Trafik testleri

-   Araçlar şerit değiştirebiliyor mu?
-   Kavşakta kilitlenme veya sonsuz bekleme oluyor mu?
-   Trafik ışıkları doğru kollara bağlı mı?
-   Dönel kavşakta akış doğru mu?
-   Yayalar güvenli geçiş yapıyor mu?
-   Bisikletliler araçlarla aynı noktaya hatalı biçimde yönleniyor mu?

## 18.4 Görsel testler

-   Binalar yola gömülüyor veya havada kalıyor mu?
-   Aynı bina çok sık tekrar ediyor mu?
-   Yol işaretleri doğru yönde mi?
-   Tabelalar okunabilir mesafede mi?
-   Gece aydınlatması yeterli mi?
-   Yağmur ve ıslak asfalt doğal görünüyor mu?
-   Uzaklıkta LOD geçişi rahatsız ediyor mu?

## 18.5 Performans testleri

-   Yoğun kavşakta kare hızı düşüyor mu?
-   Trafik sayısı arttığında fizik maliyeti aşırı yükseliyor mu?
-   Şehir hücreleri yüklenirken takılma oluyor mu?
-   Bellek kullanımı uzun sürüşte sürekli artıyor mu?
-   Aynı varlıkların instancing kullanımı doğru mu?

------------------------------------------------------------------------

# 19. UYGULAMA ÖNCELİKLERİ

## Aşama 1 --- Temel yol altyapısı

-   Yol sınıfları
-   Yol segmentleri ve düğümler
-   Spline yol üretimi
-   Şerit ve yol yüzeyi
-   Kaldırım ve çarpışma
-   Temel kavşak bağlantıları

**Kabul kriteri:** Oyuncu şehir içinde kesintisiz ve fiziksel olarak
tutarlı biçimde sürüş yapabilmeli.

## Aşama 2 --- Kavşak ve trafik

-   T ve dört kollu kavşak
-   Dönel kavşak
-   Trafik ışıkları
-   Şerit takibi
-   Yaya geçitleri
-   Duraklar

**Kabul kriteri:** Trafik ve otobüs aynı yol ağını doğru kullanmalı;
kavşaklarda kopukluk veya kilitlenme olmamalı.

## Aşama 3 --- Şehir dokusu

-   Bölge profilleri
-   Bina/parsel çeşitliliği
-   Sokak mobilyaları
-   Peyzaj
-   Ticari cepheler
-   Şehir silueti

**Kabul kriteri:** Farklı mahalleler ve şehirler birbirinden görsel
olarak ayırt edilebilmeli.

## Aşama 4 --- İleri altyapı

-   Bisiklet yolları
-   Otoyol bağlantıları
-   Köprü ve tüneller
-   Terminal ve dinlenme tesisi yolları
-   Hava koşulları
-   Gelişmiş yol işaretlemeleri

**Kabul kriteri:** Yeni altyapı mevcut yol grafiğini veya sürüş
sistemini bozmadan eklenebilmeli.

## Aşama 5 --- Optimizasyon ve doğrulama

-   LOD
-   Streaming
-   Instancing
-   Çarpışma sadeleştirme
-   Otomatik doğrulama
-   Performans profili

**Kabul kriteri:** Hedef cihazlarda kararlı performans ve uzun süreli
sürüşte bellek kararlılığı sağlanmalı.

------------------------------------------------------------------------

# 20. GELİŞTİRME MODELİNE VERİLECEK UYGULAMA TALİMATI

Bu belgeyi projeye uygularken aşağıdaki kurallara uy:

1.  Önce mevcut kod tabanını, yol üretim sistemini, harita verisini,
    fizik motorunu, trafik sistemini ve navigasyon yapısını incele.
2.  Mevcut çalışan özellikleri silme veya yeniden yazma. Önce mevcut
    mimariyle uyumlu entegrasyon planı çıkar.
3.  Aynı işi yapan yinelenen bileşenleri tespit et; yalnızca güvenli
    biçimde birleştirilebildiklerinden emin olduktan sonra temizle.
4.  Projede kullanılan teknoloji, dil, framework ve veri formatına sadık
    kal.
5.  Çalışan yol sistemini tek seferde büyük ve riskli bir değişiklikle
    değiştirme. Küçük, doğrulanabilir aşamalarla ilerle.
6.  Görselleri stil referansı olarak kullan; görseldeki perspektif
    çizgilerini gerçek ölçü veya koordinat sanma.
7.  Yol geometrisi, navigasyon grafiği, trafik şeritleri ve fizik
    collider'larının aynı topolojik yapıyla tutarlı olmasını sağla.
8.  Oyuncunun serbest sürüşünü koru. Navigasyon yalnızca öneri ve
    rehberlik sağlamalı; oyuncuyu zorunlu rotaya kilitlememeli.
9.  Her yeni yol tipi ve kavşak için test sahnesi oluştur.
10. Yeni özellik eklerken mevcut kayıt dosyaları ve veritabanı
    uyumluluğunu koru.
11. Hataları sessizce gizleme. Anlamlı hata mesajı, doğrulama sonucu ve
    güvenli geri dönüş davranışı üret.
12. Eksik 3D varlık varsa geçici placeholder kullan; görünmez collider
    veya sahte bağlantıyla sistemi çalışıyor gibi gösterme.
13. Mobil performansı gözet; gereksiz yüksek poligon, materyal, ışık ve
    fizik bileşeni ekleme.
14. Her aşama sonunda değişen dosyaları, yapılan işleri, test
    sonuçlarını ve kalan sorunları raporla.
15. Bir özellik mevcut mimariyle güvenli biçimde uygulanamıyorsa,
    projeyi bozacak varsayım yapmak yerine sınırlamayı açıkla ve uyumlu
    çözüm öner.

------------------------------------------------------------------------

# 21. SON KALİTE HEDEFİ

Ortaya çıkacak yol sistemi: - Görsel olarak zengin ve bölgesel
çeşitliliğe sahip, - Geometrik olarak kesintisiz, - Otobüs fiziğiyle
uyumlu, - Trafik ve yaya sistemleriyle entegre, - Navigasyon ve serbest
sürüşü birlikte destekleyen, - Modüler ve genişletilebilir, - Mobil
cihazlarda optimize, - Otomatik testlerle doğrulanabilir olmalıdır.

**En önemli başarı ölçütü:** Oyuncu Türkiye haritasında bir şehir
sokağından ana caddeye, bulvara, çevre yoluna ve şehirler arası yola
geçerken yol sistemi tek bir bütün gibi hissettirmeli; çevre çeşitliliği
ve sürüş fiziği tutarlı kalmalıdır.

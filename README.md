# Zafer Yolu — Şehir Bina Çeşitliliği Paketi

Türkiye haritasındaki 81 ilin her birine ayrı bir mimari kimlik, yoğunluk ve bina dağılımı veren bağımsız bir modül paketi.

## Ne içerir

| Dosya | Amaç |
|---|---|
| `data/cities.json` | 81 il: id, ad, bölge, yaklaşık nüfus, merkez koordinatı |
| `data/city_profiles.json` | Python betiğinin ürettiği şehir profilleri (üretilmiş dosya, elle düzenlemeyin) |
| `scripts/city_profiles.py` | Profil üretici ve doğrulayıcı |
| `src/world/cityBuildings.js` | Şehir bina katmanı: InstancedMesh, iki seviye LOD, yol kenarı yerleşimi |
| `src/world/cityStreaming.js` | Oyuncuya yakın şehirleri yükleyen ve uzaklaşınca boşaltan yönetici |
| `preview.html` | Tarayıcıda tek şehri görmek için yerel önizleme |
| `tests/test_city_profiles.py` | Veri ve profil birim testleri |
| `prompts/ai_studio_prompt.md` | Gemini AI Studio'ya adım adım gönderilecek görev promptu |

## Hızlı başlangıç

### 1. Profilleri üret ve doğrula

```bash
python3 scripts/city_profiles.py          # data/city_profiles.json üretir
python3 scripts/city_profiles.py --check  # sadece doğrular
python3 -m unittest discover -s tests -v  # testler
```

Beklenen çıktı: `Doğrulama: temiz` ve 12 testin tamamı `OK`.

### 2. Tarayıcıda önizle

Dosyaları bir yerel sunucu üzerinden açmanız gerekir (ES modülleri `file://` ile çalışmaz):

```bash
python3 -m http.server 8000
```

Sonra `http://localhost:8000/preview.html?city=istanbul` adresini açın. Açılır listeden başka bir il seçebilirsiniz. Demo yol ağı sahte bir ızgaradır; gerçek projede kendi yol verinizi kullanın.

## Tasarım özeti

**Bölgesel kimlik.** Yedi bölge (Marmara, Ege, Akdeniz, Karadeniz, İç Anadolu, Doğu, Güneydoğu) kendi duvar renkleri, cam tonları, çatı renkleri ve kat yüksekliklerine sahiptir. Her il bu bölge paletini tohumlu rastgelelikle biraz değiştirerek kullanır; böylece aynı bölgedeki iki şehir de birbirinin kopyası görünmez.

**Yoğunluk.** Nüfus logaritmasına göre `radius`, `centerCount`, `heightScale` ve `roadDensity` hesaplanır. İstanbul gibi büyük şehirler uzun ve sık binalıdır; küçük ilçeler seyrek kalır. Nüfusu 50 binin üzerindeki şehirlere ayrıca sanayi tipi binalar eklenir.

**Yerleşim.** Binalar iki kaynaktan gelir. Yol kenarları, yol polilinleri boyunca yola paralel ve geri çekilmiş yerleştirilir. Şehir merkezi ise merkeze doğru yoğunlaşan bir kümedir. Her yerleşim uzamsal ızgara ile çakışma kontrolünden geçer ve `keepOut` daireleri boş kalır.

**Performans.**
- Her stil için tek bir pencere dokusu (atlas) vardır; varyantlar onu klonlar.
- Her varyant için bir `InstancedMesh` kullanılır. Şehir başına yaklaşık 8 benzersiz geometri ve 6000'e kadar instance.
- LOD iki seviyelidir: 400 m'ye kadar detaylı binalar, 400–1400 m arası tek kutu meshleri, 1400 m'nin ötesi gizli. LOD her 0.4 saniyede bir güncellenir.
- Şehir yükleme yöneticisi her kontrolde en fazla bir şehir yükler, böylece kare sıçraması olmaz.

**Çarpışma ve kayıt.** Binalar yalnızca görseldir; çarpışma kutusu eklenmez. Kayıt verisi değişmez; yerleşim şehir id'sinden deterministik üretildiği için kaydedilmesi gerekmez.

## Entegrasyon kontrol listesi

Bu adımları sırayla yapın ve her birinden sonra oyunu test edin.

- [ ] Mevcut yol grafiğinizden `getRoads(id)` fonksiyonunu yazın: şehir yakınındaki yolları `[{x,z}, ...]` dizileri olarak döndürsün.
- [ ] `getCenter(id)` fonksiyonunda mevcut lat/lon → dünya koordinatı projeksiyonunu kullanın.
- [ ] `createCityStreamer` yöneticisini dünya hazır olduğunda bir kez oluşturun.
- [ ] Oyun döngüsünde `streamer.update(dt, {x, z})` çağırın.
- [ ] Dünyadan çıkışta ve ana menüde `streamer.dispose()` çağırın.
- [ ] Yol bağlantıları, navigasyon, çarpışma ve kayıt/yükleme davranışlarının değişmediğini doğrulayın.
- [ ] Gaz/fren/direksiyon ve FPS'i cihazda ölçün; sorun varsa `loadRadius` ve `maxBuildings` değerlerini düşürün.

## Ayarlanabilir değerler

| Yer | Değer | Etkisi |
|---|---|---|
| `cityStreaming.loadRadius` | 3500 m | Ne kadar uzaktaki şehirler yüklenir |
| `cityStreaming.maxLoaded` | 12 | Aynı anda yüklü şehir sayısı |
| `cityBuildings.LOD_NEAR` | 400 m | Detaylı bina mesafesi |
| `cityBuildings.LOD_FAR` | 1400 m | Görünür en uzak bina mesafesi |
| `profile.maxBuildings` | 6000 | Şehir başına instance üst sınırı |
| `profile.roadSpacing` | 28 / 45 m | Yol kenarı bina aralığı |

Değerleri `scripts/city_profiles.py` içindeki `density_for` ve `REGIONS` sözlüklerinde değiştirip profilleri yeniden üretebilirsiniz.

## Bilinen sınırlar

- `cities.json` içindeki nüfus ve koordinatlar **yaklaşık değerlerdir**. Resmî TÜİK verisiyle ve kendi harita projeksiyonunuzla kontrol edin.
- Demo önizleme gerçek yol ağı yerine basit bir ızgara kullanır.
- Landmark'lar (ör. Galata Kulesi, Kız Kulesi) bu pakette yoktur. İlk sürümden sonra küçük GLB modelleriyle eklenebilir.
- Çatı türleri şu an düz ve piramit ile sınırlıdır. Gerekirse `createPrototypes` içinde yeni tipler eklenebilir.
- Marka: Yeni içerikte gerçek marka veya livery kullanılmaz.

## Sıradaki adımlar

1. AI Studio'da `prompts/ai_studio_prompt.md` içindeki Adım 1'i çalıştırın ve yol/projeksiyon kodlarını raporlatın.
2. `preview.html` ile birkaç şehri (İstanbul, Rize, İzmir, Konya, Gaziantep) yerelde kontrol edin.
3. Entegrasyonu tek adımda değil, kontrol listesinden küçük parçalar halinde yapın.

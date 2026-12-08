import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Türkiye Otobüs Navigasyonu - Java 17 (harici kütüphane gerektirmez).
 * Derleme : javac TurkiyeOtobusNavigasyon.java
 * Çalıştırma: java TurkiyeOtobusNavigasyon İstanbul Ankara [kisa] [1.15]
 */
public class TurkiyeOtobusNavigasyon {

    // ---------- Veri modelleri ----------
    public record Place(String name, double lat, double lon) {}
    public record Step(String text, double distanceMeters) {}
    public record Route(double distanceMeters, double durationSeconds,
                        List<double[]> coords /* {lat, lon} */, List<Step> steps) {
        public Route withDurationFactor(double f) {
            return new Route(distanceMeters, durationSeconds * f, coords, steps);
        }
    }

    /** Oyun tarafı entegrasyon arayüzü (JS'teki GameNavigationAdapter karşılığı). */
    public interface NavigationAdapter {
        void onRouteCalculated(Place start, Place end, Route route);
        default void onRouteCleared() {}
    }

    public enum Mode { NORMAL, SHORT }

    // ---------- 81 il ----------
    static final List<Place> PROVINCES = List.of(
        new Place("Adana", 36.9914, 35.3308),
        new Place("Adıyaman", 37.7648, 38.2786),
        new Place("Afyonkarahisar", 38.7507, 30.5567),
        new Place("Ağrı", 39.7191, 43.0506),
        new Place("Aksaray", 38.3687, 34.0370),
        new Place("Amasya", 40.6539, 35.8330),
        new Place("Ankara", 39.9334, 32.8597),
        new Place("Antalya", 36.8969, 30.7133),
        new Place("Ardahan", 41.1105, 42.7022),
        new Place("Artvin", 41.1828, 41.8183),
        new Place("Aydın", 37.8560, 27.8416),
        new Place("Balıkesir", 39.6484, 27.8826),
        new Place("Bartın", 41.6344, 32.3375),
        new Place("Batman", 37.8812, 41.1351),
        new Place("Bayburt", 40.2552, 40.2249),
        new Place("Bilecik", 40.0567, 30.0665),
        new Place("Bingöl", 38.8854, 40.4966),
        new Place("Bitlis", 38.4006, 42.1095),
        new Place("Bolu", 40.7350, 31.6061),
        new Place("Burdur", 37.7203, 30.2908),
        new Place("Bursa", 40.1885, 29.0610),
        new Place("Çanakkale", 40.1553, 26.4142),
        new Place("Çankırı", 40.6013, 33.6134),
        new Place("Çorum", 40.5506, 34.9556),
        new Place("Denizli", 37.7765, 29.0864),
        new Place("Diyarbakır", 37.9144, 40.2306),
        new Place("Düzce", 40.8438, 31.1565),
        new Place("Edirne", 41.6818, 26.5623),
        new Place("Elazığ", 38.6810, 39.2264),
        new Place("Erzincan", 39.7500, 39.5000),
        new Place("Erzurum", 39.9055, 41.2658),
        new Place("Eskişehir", 39.7767, 30.5206),
        new Place("Gaziantep", 37.0662, 37.3833),
        new Place("Giresun", 40.9128, 38.3895),
        new Place("Gümüşhane", 40.4603, 39.4814),
        new Place("Hakkari", 37.5744, 43.7408),
        new Place("Hatay", 36.2021, 36.1600),
        new Place("Iğdır", 39.9237, 44.0450),
        new Place("Isparta", 37.7648, 30.5566),
        new Place("İstanbul", 41.0082, 28.9784),
        new Place("İzmir", 38.4237, 27.1428),
        new Place("Kahramanmaraş", 37.5858, 36.9371),
        new Place("Karabük", 41.2061, 32.6204),
        new Place("Karaman", 37.1759, 33.2287),
        new Place("Kars", 40.6013, 43.0975),
        new Place("Kastamonu", 41.3766, 33.7765),
        new Place("Kayseri", 38.7205, 35.4826),
        new Place("Kırıkkale", 39.8468, 33.5153),
        new Place("Kırklareli", 41.7351, 27.2252),
        new Place("Kırşehir", 39.1425, 34.1709),
        new Place("Kilis", 36.7184, 37.1212),
        new Place("Kocaeli", 40.8533, 29.8815),
        new Place("Konya", 37.8746, 32.4932),
        new Place("Kütahya", 39.4167, 29.9833),
        new Place("Malatya", 38.3552, 38.3095),
        new Place("Manisa", 38.6191, 27.4289),
        new Place("Mardin", 37.3212, 40.7245),
        new Place("Mersin", 36.8121, 34.6415),
        new Place("Muğla", 37.2153, 28.3636),
        new Place("Muş", 38.9462, 41.7539),
        new Place("Nevşehir", 38.6244, 34.7239),
        new Place("Niğde", 37.9698, 34.6766),
        new Place("Ordu", 40.9839, 37.8764),
        new Place("Osmaniye", 37.0742, 36.2478),
        new Place("Rize", 41.0201, 40.5234),
        new Place("Sakarya", 40.6940, 30.4358),
        new Place("Samsun", 41.2867, 36.3300),
        new Place("Siirt", 37.9333, 41.9500),
        new Place("Sinop", 42.0268, 35.1551),
        new Place("Sivas", 39.7477, 37.0179),
        new Place("Şanlıurfa", 37.1674, 38.7955),
        new Place("Şırnak", 37.5164, 42.4611),
        new Place("Tekirdağ", 40.9780, 27.5110),
        new Place("Tokat", 40.3167, 36.5500),
        new Place("Trabzon", 41.0027, 39.7168),
        new Place("Tunceli", 39.1079, 39.5401),
        new Place("Uşak", 38.6823, 29.4082),
        new Place("Van", 38.4891, 43.4089),
        new Place("Yalova", 40.6500, 29.2667),
        new Place("Yozgat", 39.8181, 34.8147),
        new Place("Zonguldak", 41.4564, 31.7987)
    );
    static final Map<String, Place> BY_NAME = new HashMap<>();
    static { for (Place p : PROVINCES) BY_NAME.put(normalize(p.name()), p); }

    /** Türkçe karakter ve büyük/küçük harf duyarsız normalleştirme (ı->i, ş->s ...). */
    public static String normalize(String s) {
        String t = s.trim().toLowerCase(Locale.forLanguageTag("tr-TR")).replace('ı', 'i');
        return Normalizer.normalize(t, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
    }

    // ---------- Servis istemcisi ----------
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final Map<String, Place> geoCache = new ConcurrentHashMap<>();
    private final String osrmBase, nominatimBase;
    private NavigationAdapter adapter;

    public TurkiyeOtobusNavigasyon() { this("https://router.project-osrm.org", "https://nominatim.openstreetmap.org"); }
    public TurkiyeOtobusNavigasyon(String osrmBase, String nominatimBase) { this.osrmBase = osrmBase; this.nominatimBase = nominatimBase; }
    public void setAdapter(NavigationAdapter a) { this.adapter = a; }

    private Object getJson(String url) throws IOException, InterruptedException {
        IOException last = null;
        for (int i = 0; i < 2; i++) {
            try {
                HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(12))
                        .header("User-Agent", "TurkiyeOtobusNavigasyon/1.0").GET().build();
                HttpResponse<String> r = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                if (r.statusCode() / 100 != 2) throw new IOException("HTTP " + r.statusCode());
                return Json.parse(r.body());
            } catch (IOException e) { last = e; Thread.sleep(500); }
        }
        throw last;
    }

    /** İl adı ya da serbest metin -> koordinat (il listesi önce, sonra Nominatim, önbellekli). */
    public Place resolve(String text) throws IOException, InterruptedException {
        String k = normalize(text);
        Place p = BY_NAME.get(k);
        if (p != null) return p;
        Place c = geoCache.get(k);
        if (c != null) return c;
        String url = nominatimBase + "/search?format=json&limit=1&countrycodes=tr&accept-language=tr&q="
                + URLEncoder.encode(text, StandardCharsets.UTF_8);
        List<?> arr = (List<?>) getJson(url);
        if (arr.isEmpty()) throw new IOException("\"" + text + "\" bulunamadı");
        Map<?, ?> m = (Map<?, ?>) arr.get(0);
        Place r = new Place(text, Double.parseDouble((String) m.get("lat")), Double.parseDouble((String) m.get("lon")));
        geoCache.put(k, r);
        return r;
    }

    /** Alternatifleriyle birlikte rotaları getirir (OSRM sırası: en hızlıdan başlar). */
    public List<Route> routes(Place a, Place b) throws IOException, InterruptedException {
        String url = String.format(Locale.ROOT,
                "%s/route/v1/driving/%f,%f;%f,%f?overview=full&geometries=geojson&steps=true&alternatives=3",
                osrmBase, a.lon(), a.lat(), b.lon(), b.lat());
        Map<?, ?> data = (Map<?, ?>) getJson(url);
        if (!"Ok".equals(data.get("code")) || ((List<?>) data.get("routes")).isEmpty())
            throw new IOException("Bu iki nokta arasında rota bulunamadı.");
        List<Route> out = new ArrayList<>();
        for (Object o : (List<?>) data.get("routes")) out.add(parseRoute((Map<?, ?>) o));
        return out;
    }

    /** Ana akış: rota seçer, süreyi otobüs katsayısıyla çarpar, adaptöre bildirir. */
    public Route plan(String start, String end, Mode mode, double durationFactor) throws IOException, InterruptedException {
        if (normalize(start).equals(normalize(end))) throw new IllegalArgumentException("Başlangıç ve varış aynı olamaz.");
        Place a = resolve(start), b = resolve(end);
        List<Route> rs = new ArrayList<>(routes(a, b));
        if (mode == Mode.SHORT) rs.sort(Comparator.comparingDouble(Route::distanceMeters));
        Route r = rs.get(0).withDurationFactor(durationFactor);
        if (adapter != null) adapter.onRouteCalculated(a, b, r);
        return r;
    }

    public void clear() { if (adapter != null) adapter.onRouteCleared(); }

    // ---------- Ayrıştırma ----------
    @SuppressWarnings("unchecked")
    static Route parseRoute(Map<?, ?> r) {
        List<double[]> coords = new ArrayList<>();
        for (Object c : (List<?>) ((Map<?, ?>) r.get("geometry")).get("coordinates")) {
            List<Double> ll = (List<Double>) c;
            coords.add(new double[]{ll.get(1), ll.get(0)});
        }
        List<Step> steps = new ArrayList<>();
        List<?> legs = (List<?>) r.get("legs");
        if (legs != null && !legs.isEmpty()) {
            for (Object so : (List<?>) ((Map<?, ?>) legs.get(0)).get("steps")) {
                Map<?, ?> s = (Map<?, ?>) so;
                double d = ((Number) s.get("distance")).doubleValue();
                String type = String.valueOf(((Map<?, ?>) s.get("maneuver")).get("type"));
                if (d > 150 || type.equals("arrive") || type.equals("depart")) steps.add(new Step(stepText(s), d));
            }
        }
        return new Route(((Number) r.get("distance")).doubleValue(), ((Number) r.get("duration")).doubleValue(), coords, steps);
    }

    static final Map<String, String> MOD = Map.of("left", "sola", "slight left", "hafif sola", "sharp left", "keskin sola",
            "right", "sağa", "slight right", "hafif sağa", "sharp right", "keskin sağa", "straight", "düz", "uturn", "U dönüşü yaparak");

    static String stepText(Map<?, ?> s) {
        Map<?, ?> m = (Map<?, ?>) s.get("maneuver");
        String type = String.valueOf(m.get("type")), mod = MOD.getOrDefault(String.valueOf(m.get("modifier")), "");
        String name = s.get("name") instanceof String n && !n.isEmpty() ? " • " + n : "";
        return switch (type) {
            case "depart" -> "Yola çık" + name;
            case "arrive" -> "Varış noktasına ulaştın";
            case "turn", "end of road" -> mod.isEmpty() ? "Devam et" + name : cap(mod) + " dön" + name;
            case "roundabout", "rotary", "roundabout turn" ->
                    "Kavşaktan " + (m.get("exit") != null ? ((Number) m.get("exit")).intValue() + ". çıkışa gir" : "devam et") + name;
            case "merge" -> "Yola katıl" + name;
            case "on ramp" -> "Bağlantı yoluna gir" + name;
            case "off ramp" -> "Çıkıştan ayrıl" + name;
            case "fork" -> (mod.isEmpty() ? "" : mod + " ") + "ayrımda devam et" + name;
            default -> "Devam et" + name;
        };
    }
    static String cap(String s) { return s.substring(0, 1).toUpperCase(Locale.forLanguageTag("tr-TR")) + s.substring(1); }

    // ---------- Biçimlendirme ----------
    public static String fmtKm(double m) { return String.format(Locale.ROOT, m < 10000 ? "%.1f km" : "%.0f km", m / 1000); }
    public static String fmtDuration(double sec) { long mins = Math.round(sec / 60); return mins >= 60 ? (mins / 60) + " sa " + (mins % 60) + " dk" : mins + " dk"; }

    /** Kuş uçuşu mesafe (metre) - il seçimi / hızlı ön tahmin için. */
    public static double haversine(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1), dLon = Math.toRadians(lon2 - lon1);
        double h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.pow(Math.sin(dLon / 2), 2);
        return 12_742_000 * Math.asin(Math.sqrt(h));
    }

    /** Verilen noktaya en yakın il merkezi. */
    public static Place nearestProvince(double lat, double lon) {
        return Collections.min(PROVINCES, Comparator.<Place>comparingDouble(p -> haversine(lat, lon, p.lat(), p.lon())));
    }

    // ---------- Minimal JSON ayrıştırıcı ----------
    static final class Json {
        private final String s; private int i;
        private Json(String s) { this.s = s; }
        static Object parse(String s) { Json j = new Json(s); Object v = j.value(); j.ws(); return v; }
        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        private Object value() {
            ws(); char c = s.charAt(i);
            switch (c) {
                case '{': { i++; Map<String, Object> m = new LinkedHashMap<>(); ws();
                    if (s.charAt(i) == '}') { i++; return m; }
                    while (true) { ws(); String k = str(); ws(); i++; m.put(k, value()); ws();
                        if (s.charAt(i++) == '}') return m; } }
                case '[': { i++; List<Object> l = new ArrayList<>(); ws();
                    if (s.charAt(i) == ']') { i++; return l; }
                    while (true) { l.add(value()); ws(); if (s.charAt(i++) == ']') return l; } }
                case '"': return str();
                case 't': i += 4; return Boolean.TRUE;
                case 'f': i += 5; return Boolean.FALSE;
                case 'n': i += 4; return null;
                default: { int st = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
                    return Double.parseDouble(s.substring(st, i)); }
            }
        }
        private String str() {
            StringBuilder b = new StringBuilder(); i++;
            while (true) { char c = s.charAt(i++);
                if (c == '"') return b.toString();
                if (c != '\\') { b.append(c); continue; }
                char e = s.charAt(i++);
                switch (e) { case 'n' -> b.append('\n'); case 't' -> b.append('\t'); case 'r' -> b.append('\r');
                    case 'b' -> b.append('\b'); case 'f' -> b.append('\f');
                    case 'u' -> { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
                    default -> b.append(e); } }
        }
    }

    // ---------- Komut satırı ----------
    public static void main(String[] args) throws Exception {
        String start = args.length > 0 ? args[0] : "İstanbul", end = args.length > 1 ? args[1] : "Ankara";
        Mode mode = args.length > 2 && normalize(args[2]).startsWith("k") ? Mode.SHORT : Mode.NORMAL;
        double factor = args.length > 3 ? Double.parseDouble(args[3]) : 1.15;
        TurkiyeOtobusNavigasyon nav = new TurkiyeOtobusNavigasyon();
        nav.setAdapter((a, b, r) -> System.out.printf("[Adaptör] %s -> %s | %d nokta, %d adım%n", a.name(), b.name(), r.coords().size(), r.steps().size()));
        try {
            Route r = nav.plan(start, end, mode, factor);
            System.out.println(start + " → " + end + " (" + (mode == Mode.SHORT ? "en kısa" : "en hızlı") + ")");
            System.out.println("Mesafe: " + fmtKm(r.distanceMeters()) + " | Süre: " + fmtDuration(r.durationSeconds()));
            r.steps().forEach(s -> System.out.printf("  - %s (%s)%n", s.text(), fmtKm(s.distanceMeters())));
        } catch (Exception e) { System.err.println("Hata: " + e.getMessage()); System.exit(1); }
    }
}

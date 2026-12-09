import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.text.NumberFormat;
import java.util.*;
import java.util.function.*;
import java.util.stream.*;

/**
 * Sonsuz Yol Türkiye — İkinci El Otobüs Pazarı (Java 17+, harici kütüphane yok)
 *
 * Çalıştır:   java Pazar.java            (konsol arayüzü)
 *             java Pazar.java --selftest (otomatik doğrulama)
 *
 * Mimari: Db = değişmez anlık görüntü gibi kullanılır (copy-on-write).
 *   Motor.islem() kopya üzerinde çalışır, hata olursa kayıt DEĞİŞMEZ (atomik), başarıda yerine geçer ve diske yazılır.
 *   Arka plan iş parçacığı NPC cevaplarını, gelen teklifleri ve pazar hareketini üretir.
 * Oyuna bağlama: Motor'u gameStore katmanına bağla (Depo arayüzü) ve bakiyeyi Motor.bakiyeAyarla() ile eşitle.
 */
public class Pazar {
    static final int YIL = 2026;
    static final boolean DEBUG = true;               // false → test menüsü gizlenir
    static final String[] SATICI = {"Ahmet T.", "Mehmet Turizm", "Ayşe Ltd.", "Kaan Seyahat", "Deniz Tur", "Burak A.", "Elif Transfer", "Cem Otomotiv"};
    static final String[] RENK = {"beyaz", "kırmızı", "mavi", "sarı", "yeşil", "antrasit", "gümüş"};
    static final NumberFormat NF = NumberFormat.getInstance(Locale.forLanguageTag("tr-TR"));

    enum Para { NAKIT("Nakit"), ALTIN("Altın"); final String ad; Para(String a) { ad = a; } }
    record Model(String marka, String ad, int hp, int kapasite, int yakit, int taban) {
        int altin() { return Math.round(taban / 500f); }
        String tam() { return marka + " " + ad; }
    }
    static final Model[] MODELLER = {
        new Model("Temsa", "Safir Plus", 420, 46, 24, 42000), new Model("Mercedes-Benz", "Tourismo", 450, 50, 26, 60000),
        new Model("Setra", "S 515 HD", 428, 49, 25, 58000), new Model("MAN", "Lion's Coach", 440, 51, 26, 55000),
        new Model("Otokar", "Territo U", 280, 38, 21, 30000), new Model("Isuzu", "Turquoise", 300, 40, 20, 32000),
        new Model("BMC", "Probus", 300, 33, 19, 26000), new Model("Neoplan", "Tourliner", 460, 55, 27, 64000)};

    // ---------------------------------------------------------------- veri (Serializable → kayıt + derin kopya)
    static final class Hata extends RuntimeException { Hata(String m) { super(m); } }
    static final class Otobus implements Serializable {
        String id, renk, ilan; int model, yil, durum; long km;
        String ad() { return MODELLER[model].tam(); }
    }
    static final class Ilan implements Serializable {
        String id, satici, durum = "active"; Otobus otobus; long fiyat, t, taban, sonraki; Para para;
        boolean benim() { return satici.equals("ben"); }
        boolean aktif() { return durum.equals("active"); }
    }
    static final class Teklif implements Serializable {
        String id, ilanId, yon, kim, durum = "pending"; long tutar, t, vade, bitis; Para para;
        boolean bekliyor() { return durum.equals("pending"); }
    }
    static final class Gecmis implements Serializable { long t; String metin; }
    static final class Db implements Serializable {
        String ad = "ZAFER", sirket = "TURİZM", aktif; long nakit = 10700, altin = 10, tohum = 20260101L, sonraki; int sira = 1, surum = 2;
        Map<String, Otobus> otobusler = new LinkedHashMap<>();
        List<String> garaj = new ArrayList<>(), favori = new ArrayList<>();
        List<Ilan> ilanlar = new ArrayList<>(); List<Teklif> teklifler = new ArrayList<>(); List<Gecmis> gecmis = new ArrayList<>();
        long bak(Para p) { return p == Para.ALTIN ? altin : nakit; }
        void ekle(Para p, long n) { if (p == Para.ALTIN) altin += n; else nakit += n; }
        Ilan ilan(String id) { for (Ilan l : ilanlar) if (l.id.equals(id)) return l; return null; }
    }

    // ---------------------------------------------------------------- değer / yardımcılar
    static long now() { return System.currentTimeMillis(); }
    static String f(long n) { return NF.format(n); }
    static String para(long n, Para p) { return f(n) + " " + p.ad; }
    static long deger(Otobus b) {
        Model m = MODELLER[b.model];
        double v = m.taban() * (0.3 + 0.7 * Math.pow(0.88, YIL - b.yil)) * Math.max(0.5, 1 - b.km / 1.5e6) * (0.55 + 0.45 * b.durum / 100.0);
        return Math.round(v / 100.0) * 100;
    }
    static long ref(Otobus b, Para p) { long v = deger(b); return p == Para.ALTIN ? Math.max(1, Math.round(v / 500.0)) : v; }
    static String durumYazi(int c) { return c >= 85 ? "Mükemmel" : c >= 65 ? "İyi" : c >= 45 ? "Orta" : "Bakım gerekli"; }
    static String once(long t) {
        long m = (now() - t) / 60000;
        return m < 1 ? "az önce" : m < 60 ? m + " dk önce" : m < 1440 ? m / 60 + " sa önce" : m / 1440 + " gün önce";
    }
    static String firsat(Ilan l) {
        double r = (double) l.fiyat / ref(l.otobus, l.para);
        return r <= .93 ? "FIRSAT" : r >= 1.12 ? "PAHALI" : "";
    }
    static void gecmis(Db d, String metin) {
        Gecmis g = new Gecmis(); g.t = now(); g.metin = metin; d.gecmis.add(0, g);
        while (d.gecmis.size() > 100) d.gecmis.remove(d.gecmis.size() - 1);
    }

    static void uret(Db d, Random r, long yasMs) {
        int yil = 2008 + r.nextInt(18);
        Otobus b = new Otobus(); b.id = "B" + d.sira++; b.model = r.nextInt(MODELLER.length); b.yil = yil;
        b.km = Math.round((YIL - yil + .5) * (40000 + r.nextDouble() * 50000) / 1000.0) * 1000;
        b.durum = (int) Math.round(35 + r.nextDouble() * 60); b.renk = RENK[r.nextInt(RENK.length)];
        Para p = r.nextDouble() < .15 ? Para.ALTIN : Para.NAKIT; long v = deger(b);
        long ask = p == Para.ALTIN ? Math.max(1, Math.round(v / 500.0 * (.9 + r.nextDouble() * .3))) : Math.round(v * (.9 + r.nextDouble() * .3) / 100.0) * 100;
        Ilan l = new Ilan(); l.id = "L" + d.sira++; l.otobus = b; l.satici = SATICI[r.nextInt(SATICI.length)]; l.fiyat = ask; l.para = p;
        l.t = now() - (long) (r.nextDouble() * yasMs); l.taban = Math.round(ask * (.82 + r.nextDouble() * .13));
        d.ilanlar.add(l);
    }
    static Db yeniDb() {
        Db d = new Db(); d.sonraki = now() + 60_000;
        Otobus b = new Otobus(); b.id = "B" + d.sira++; b.model = 0; b.yil = 2021; b.km = 184000; b.durum = 78; b.renk = RENK[0];
        d.otobusler.put(b.id, b); d.garaj.add(b.id); d.aktif = b.id;
        Random r = new Random(d.tohum); for (int i = 0; i < 120; i++) uret(d, r, 86_400_000L);
        return d;
    }

    // ---------------------------------------------------------------- arka plan mantığı (saf fonksiyonlar)
    static void iade(Db d, Teklif o) { d.ekle(o.para, o.tutar); }
    static void al(Db d, Ilan l) {
        l.durum = "sold"; d.otobusler.put(l.otobus.id, l.otobus); d.garaj.add(l.otobus.id);
        for (Teklif o : d.teklifler) if (o.ilanId.equals(l.id) && o.yon.equals("out") && o.bekliyor()) { o.durum = "cancelled"; iade(d, o); }
    }
    static void hareket(Db d, Random rnd) {
        List<Ilan> act = d.ilanlar.stream().filter(l -> l.aktif() && !l.benim()).toList();
        if (act.size() < 100 || (act.size() <= 140 && rnd.nextBoolean())) uret(d, rnd, 3_600_000L);
        else act.get(rnd.nextInt(act.size())).durum = "sold";
        List<Teklif> np = d.teklifler.stream().filter(o -> !o.bekliyor()).toList();
        Set<Teklif> at = Collections.newSetFromMap(new IdentityHashMap<>()); at.addAll(np.subList(0, Math.max(0, np.size() - 60)));
        d.teklifler.removeIf(at::contains);
        d.ilanlar.removeIf(l -> !l.aktif() && d.teklifler.stream().noneMatch(o -> o.ilanId.equals(l.id)));
        d.favori.removeIf(id -> d.ilanlar.stream().noneMatch(l -> l.id.equals(id) && l.aktif()));
    }
    /** bit 1: oyuncuyu ilgilendiren değişiklik, bit 2: pazar hareketi, bit 4: yeni gelen teklif */
    static int tik(Db d, Random rnd, long t) {
        int f = 0;
        for (Teklif o : d.teklifler) {
            if (!o.bekliyor()) continue;
            Ilan l = d.ilan(o.ilanId);
            if (o.yon.equals("out")) {
                if (l == null || !l.aktif()) { o.durum = "cancelled"; iade(d, o); f |= 1; continue; }
                if (t >= o.vade) {
                    f |= 1;
                    if (o.tutar >= l.taban) { o.durum = "accepted"; al(d, l); gecmis(d, l.otobus.ad() + " teklifin kabul edildi: " + para(o.tutar, o.para)); }
                    else { o.durum = "rejected"; iade(d, o); gecmis(d, l.otobus.ad() + " teklifin reddedildi"); }
                }
            } else if (l == null || !l.aktif() || t >= o.bitis) { o.durum = (l == null || !l.aktif()) ? "rejected" : "expired"; f |= 1; }
        }
        for (Ilan l : d.ilanlar) if (l.benim() && l.aktif() && t >= l.sonraki) {
            l.sonraki = t + (30 + rnd.nextInt(41)) * 1000L;
            long bek = d.teklifler.stream().filter(o -> o.ilanId.equals(l.id) && o.yon.equals("in") && o.bekliyor()).count();
            if (bek < 3) {
                Teklif o = new Teklif(); o.id = "O" + d.sira++; o.ilanId = l.id; o.yon = "in"; o.kim = SATICI[rnd.nextInt(SATICI.length)];
                o.tutar = Math.round(l.fiyat * (.8 + rnd.nextDouble() * .2)); o.para = l.para; o.t = t; o.bitis = t + 180_000; d.teklifler.add(o); f |= 5;
            }
        }
        if (t >= d.sonraki) { d.sonraki = t + (45 + rnd.nextInt(76)) * 1000L; hareket(d, rnd); f |= 2; }
        return f;
    }
    static long sonrakiVade(Db d) {
        long m = d.sonraki;
        for (Teklif o : d.teklifler) if (o.bekliyor()) m = Math.min(m, o.yon.equals("out") ? o.vade : o.bitis);
        for (Ilan l : d.ilanlar) if (l.benim() && l.aktif()) m = Math.min(m, l.sonraki);
        return m;
    }

    // ---------------------------------------------------------------- Motor: atomik işlemler + kalıcı kayıt
    static final class Motor {
        private volatile Db db; private final Path dosya; private final Random rnd = new Random();
        volatile Consumer<String> dinleyici = s -> {};
        Motor(Path dosya) { this.dosya = dosya; this.db = yukle(); }
        Db oku() { return db; }                                  // değişmez anlık görüntü: dışarıdan değiştirme
        private Db yukle() {
            try (ObjectInputStream in = new ObjectInputStream(new BufferedInputStream(Files.newInputStream(dosya)))) {
                Db d = (Db) in.readObject(); if (d.sonraki == 0) d.sonraki = now() + 60_000; return d;
            } catch (Exception e) { Db d = yeniDb(); kaydet(d); return d; }
        }
        private void kaydet(Db d) {
            try {
                Path tmp = dosya.resolveSibling(dosya.getFileName() + ".tmp");
                try (ObjectOutputStream o = new ObjectOutputStream(new BufferedOutputStream(Files.newOutputStream(tmp)))) { o.writeObject(d); }
                try { Files.move(tmp, dosya, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE); }
                catch (AtomicMoveNotSupportedException e) { Files.move(tmp, dosya, StandardCopyOption.REPLACE_EXISTING); }
            } catch (IOException e) { System.err.println("Kayıt yazılamadı: " + e.getMessage()); }
        }
        private static Db kopya(Db d) {
            try (ByteArrayOutputStream bo = new ByteArrayOutputStream(); ObjectOutputStream o = new ObjectOutputStream(bo)) {
                o.writeObject(d); o.flush();
                try (ObjectInputStream in = new ObjectInputStream(new ByteArrayInputStream(bo.toByteArray()))) { return (Db) in.readObject(); }
            } catch (Exception e) { throw new IllegalStateException(e); }
        }
        /** Hata fırlatırsa db değişmez. */
        synchronized <T> T islem(Function<Db, T> fn) { Db w = kopya(db); T r = fn.apply(w); db = w; kaydet(w); return r; }
        /** Arka plan döngüsünden çağrılır; vadesi gelmemişse kopya bile almaz. */
        synchronized void tikla() {
            if (now() < sonrakiVade(db)) return;
            Db w = kopya(db); int f = tik(w, rnd, now()); db = w; kaydet(w);
            if ((f & 4) != 0) dinleyici.accept("Yeni teklif geldi → Bekleyen teklifler");
            else if ((f & 1) != 0) dinleyici.accept("Bir teklifin durumu değişti → Bekleyen teklifler / Geçmiş");
        }
        void sifirla() { synchronized (this) { db = yeniDb(); kaydet(db); } }
        void bakiyeAyarla(Long nakit, Long altin) { islem(d -> { if (nakit != null) d.nakit = Math.max(0, nakit); if (altin != null) d.altin = Math.max(0, altin); return null; }); }

        void yeniAl(int mi, Para p) { islem(d -> {
            Model m = MODELLER[mi]; long fiyat = p == Para.ALTIN ? m.altin() : m.taban();
            if (d.bak(p) < fiyat) throw new Hata("Yetersiz bakiye");
            d.ekle(p, -fiyat); Otobus b = new Otobus(); b.id = "B" + d.sira++; b.model = mi; b.yil = YIL; b.km = 0; b.durum = 100; b.renk = RENK[rnd.nextInt(RENK.length)];
            d.otobusler.put(b.id, b); d.garaj.add(b.id); gecmis(d, m.tam() + " (sıfır) satın alındı: " + para(fiyat, p)); return null; }); }
        void satinAl(String lid) { islem(d -> {
            Ilan l = d.ilan(lid);
            if (l == null || !l.aktif()) throw new Hata("Bu ilan artık satışta değil");
            if (l.benim()) throw new Hata("Kendi ilanını alamazsın");
            if (d.bak(l.para) < l.fiyat) throw new Hata("Yetersiz bakiye");
            d.ekle(l.para, -l.fiyat); al(d, l); gecmis(d, l.otobus.ad() + " satın alındı: " + para(l.fiyat, l.para)); return null; }); }
        void ilanVer(String id, long fiyat, Para p) { islem(d -> {
            Otobus b = d.otobusler.get(id);
            if (b == null || !d.garaj.contains(id)) throw new Hata("Otobüs sana ait değil");
            if (b.ilan != null) throw new Hata("Zaten satışta");
            if (id.equals(d.aktif)) throw new Hata("Aktif otobüs satılamaz; önce başka otobüsü aktif yap");
            long r = ref(b, p); if (!(fiyat >= r * .5 && fiyat <= r * 2)) throw new Hata("Fiyat piyasa değerinin %50–%200 aralığında olmalı (" + f(Math.round(r * .5)) + " – " + f(r * 2) + ")");
            Ilan l = new Ilan(); l.id = "L" + d.sira++; l.otobus = b; l.satici = "ben"; l.fiyat = fiyat; l.para = p; l.t = now(); l.sonraki = now() + (15 + rnd.nextInt(31)) * 1000L;
            b.ilan = l.id; d.ilanlar.add(0, l); gecmis(d, b.ad() + " satışa çıkarıldı: " + para(fiyat, p)); return null; }); }
        void ilanKaldir(String lid) { islem(d -> {
            Ilan l = d.ilan(lid); if (l == null || !l.aktif() || !l.benim()) throw new Hata("İlan kaldırılamaz");
            l.durum = "cancelled"; l.otobus.ilan = null;
            for (Teklif o : d.teklifler) if (o.ilanId.equals(lid) && o.bekliyor()) o.durum = "rejected"; return null; }); }
        void teklifVer(String lid, long tutar) { islem(d -> {
            Ilan l = d.ilan(lid);
            if (l == null || !l.aktif()) throw new Hata("İlan artık satışta değil");
            if (l.benim()) throw new Hata("Kendi ilanına teklif veremezsin");
            if (!(tutar >= l.fiyat * .5 && tutar <= l.fiyat)) throw new Hata("Teklif, fiyatın %50–%100 aralığında olmalı");
            if (d.teklifler.stream().anyMatch(o -> o.ilanId.equals(lid) && o.yon.equals("out") && o.bekliyor())) throw new Hata("Bu ilanda bekleyen teklifin var");
            if (d.bak(l.para) < tutar) throw new Hata("Yetersiz bakiye");
            d.ekle(l.para, -tutar);
            Teklif o = new Teklif(); o.id = "O" + d.sira++; o.ilanId = lid; o.yon = "out"; o.kim = l.satici; o.tutar = tutar; o.para = l.para; o.t = now(); o.vade = now() + (8 + rnd.nextInt(13)) * 1000L;
            d.teklifler.add(o); return null; }); }
        void teklifGeriCek(String oid) { islem(d -> {
            Teklif o = d.teklifler.stream().filter(x -> x.id.equals(oid)).findFirst().orElse(null);
            if (o == null || !o.bekliyor()) throw new Hata("Teklif artık geçerli değil");
            o.durum = "cancelled"; if (o.yon.equals("out")) iade(d, o); return null; }); }
        void cevapla(String oid, boolean evet) { islem(d -> {
            Teklif o = d.teklifler.stream().filter(x -> x.id.equals(oid)).findFirst().orElse(null); Ilan l = o == null ? null : d.ilan(o.ilanId);
            if (o == null || !o.bekliyor() || l == null || !l.aktif()) throw new Hata("Teklif artık geçerli değil");
            if (!evet) { o.durum = "rejected"; return null; }
            if (!d.garaj.contains(l.otobus.id)) throw new Hata("Otobüs sana ait değil");
            o.durum = "accepted"; l.durum = "sold"; d.ekle(o.para, o.tutar); d.garaj.remove(l.otobus.id); d.otobusler.remove(l.otobus.id);
            gecmis(d, l.otobus.ad() + " satıldı (" + o.kim + "): " + para(o.tutar, o.para));
            for (Teklif x : d.teklifler) if (x.ilanId.equals(l.id) && x != o && x.bekliyor()) x.durum = "rejected"; return null; }); }
        void aktifYap(String id) { islem(d -> {
            if (!d.garaj.contains(id) || d.otobusler.get(id).ilan != null) throw new Hata("Bu otobüs aktif yapılamaz"); d.aktif = id; return null; }); }
        void favori(String lid) { islem(d -> { if (!d.favori.remove(lid)) d.favori.add(lid); return null; }); }
    }

    // ---------------------------------------------------------------- konsol arayüzü
    static final class Konsol {
        static final int SAYFA = 12;
        final Motor m; final BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        String q = "", marka = ""; int minYil = 0; long maksKm = 0, maksFiyat = 0; Para para = null; String sira = "pa"; boolean sadeceFav = false;
        static final class Cikis extends RuntimeException {}
        Konsol(Motor m) { this.m = m; }

        String oku(String ps) {
            System.out.print(ps);
            try { String s = in.readLine(); if (s == null) throw new Cikis(); return s.trim(); } catch (IOException e) { throw new Cikis(); }
        }
        String okuV(String ps, String v) { String s = oku(ps); return s.isEmpty() ? v : s; }
        Long sayi(String s) { try { return Long.parseLong(s.replace(".", "").replace(" ", "")); } catch (Exception e) { return null; } }
        void hata(Runnable r) { try { r.run(); } catch (Hata h) { System.out.println("  ! " + h.getMessage()); } }
        void ust() {
            Db d = m.oku();
            System.out.println("\n══ " + d.ad + " " + d.sirket + "   Altın: " + f(d.altin) + "   Nakit: " + f(d.nakit) + " ══");
        }

        void ana() {
            while (true) {
                ust();
                System.out.println(" 1) Otobüslerim  2) Galeri (sıfır)  3) İkinci el pazarı  4) Bekleyen teklifler  5) Geçmiş" + (DEBUG ? "  9) Test" : "") + "  0) Çıkış");
                switch (oku("> ")) {
                    case "1" -> otobuslerim(); case "2" -> galeri(); case "3" -> pazar(); case "4" -> bekleyen(); case "5" -> gecmisGoster();
                    case "9" -> { if (DEBUG) test(); } case "0" -> { return; } default -> System.out.println("  ? Geçersiz seçim");
                }
            }
        }

        void spec(Otobus b) {
            Model md = MODELLER[b.model];
            System.out.printf("   %s · %d · %s km · %s (%%%d) · %d HP · %d kişi · %.1f L/100km · renk: %s%n", b.ad(), b.yil, f(b.km), durumYazi(b.durum), b.durum, md.hp(), md.kapasite(), md.yakit() * (1 + (100 - b.durum) / 400.0), b.renk);
        }
        String ilanSatir(int no, Ilan l, Db d) {
            return String.format("%3d%s %-24s %d  %10s km  %%%-3d %12s  %-14s %-9s %s", no, d.favori.contains(l.id) ? "*" : " ", l.otobus.ad(), l.otobus.yil, f(l.otobus.km), l.otobus.durum,
                para(l.fiyat, l.para), l.benim() ? "SENİN İLANIN" : l.satici, once(l.t), firsat(l));
        }

        // --- otobüslerim
        void otobuslerim() {
            while (true) {
                Db d = m.oku(); List<String> g = d.garaj; ust(); System.out.println("OTOBÜSLERİM (" + g.size() + ")");
                for (int i = 0; i < g.size(); i++) {
                    Otobus b = d.otobusler.get(g.get(i)); Ilan l = b.ilan == null ? null : d.ilan(b.ilan);
                    System.out.printf("%3d  %-24s %d  %s km  %%%d  değer≈%s%s%s%n", i + 1, b.ad(), b.yil, f(b.km), b.durum, para(deger(b), Para.NAKIT),
                        b.id.equals(d.aktif) ? "  [AKTİF]" : "", l != null && l.aktif() ? "  [SATIŞTA " + para(l.fiyat, l.para) + "]" : "");
                }
                System.out.println(" komut: d <no> detay · s <no> satışa çıkar · k <no> ilanı kaldır · a <no> aktif yap · 0 geri");
                String[] p = oku("garaj> ").split("\\s+");
                if (p[0].equals("0") || p[0].isEmpty()) return;
                hata(() -> {
                    Long no = p.length > 1 ? sayi(p[1]) : null; if (no == null || no < 1 || no > g.size()) throw new Hata("Geçerli bir numara gir");
                    String id = g.get((int) (no - 1)); Otobus b = d.otobusler.get(id);
                    switch (p[0]) {
                        case "d" -> spec(b);
                        case "a" -> { m.aktifYap(id); System.out.println("  ✓ Aktif otobüs değişti"); }
                        case "k" -> { if (b.ilan == null) throw new Hata("Bu otobüs satışta değil"); m.ilanKaldir(b.ilan); System.out.println("  ✓ İlan kaldırıldı"); }
                        case "s" -> {
                            System.out.println("  Piyasa değeri: " + para(deger(b), Para.NAKIT) + " (" + ref(b, Para.ALTIN) + " altın)");
                            Para pr = oku("  Para birimi (n=nakit, a=altın) [n]: ").equalsIgnoreCase("a") ? Para.ALTIN : Para.NAKIT;
                            Long fy = sayi(okuV("  Fiyat [" + ref(b, pr) + "]: ", String.valueOf(ref(b, pr))));
                            if (fy == null) throw new Hata("Geçersiz tutar"); m.ilanVer(id, fy, pr); System.out.println("  ✓ İlan yayında");
                        }
                        default -> throw new Hata("Bilinmeyen komut");
                    }
                });
            }
        }

        // --- galeri
        void galeri() {
            while (true) {
                ust(); System.out.println("GALERİ — sıfır otobüsler");
                for (int i = 0; i < MODELLER.length; i++) { Model md = MODELLER[i]; System.out.printf("%3d  %-24s %d HP · %d kişi · %d L/100km   %s nakit / %d altın%n", i + 1, md.tam(), md.hp(), md.kapasite(), md.yakit(), f(md.taban()), md.altin()); }
                String[] p = oku("galeri (b <no> satın al, 0 geri)> ").split("\\s+");
                if (p[0].equals("0") || p[0].isEmpty()) return;
                hata(() -> {
                    Long no = p.length > 1 ? sayi(p[1]) : null; if (!p[0].equals("b") || no == null || no < 1 || no > MODELLER.length) throw new Hata("Kullanım: b <no>");
                    Para pr = oku("  Para birimi (n=nakit, a=altın) [n]: ").equalsIgnoreCase("a") ? Para.ALTIN : Para.NAKIT;
                    m.yeniAl((int) (no - 1), pr); System.out.println("  ✓ Sıfır otobüs garajında");
                });
            }
        }

        // --- pazar
        List<Ilan> filtre(Db d) {
            String qq = q.toLowerCase(Locale.forLanguageTag("tr")).trim();
            Comparator<Ilan> c = switch (sira) {
                case "pd" -> Comparator.comparingLong((Ilan l) -> l.fiyat).reversed(); case "km" -> Comparator.comparingLong(l -> l.otobus.km);
                case "y" -> Comparator.comparingInt((Ilan l) -> l.otobus.yil).reversed(); case "hp" -> Comparator.comparingInt((Ilan l) -> MODELLER[l.otobus.model].hp()).reversed();
                default -> Comparator.comparingLong(l -> l.fiyat); };
            return d.ilanlar.stream().filter(l -> l.aktif()
                    && (qq.isEmpty() || l.otobus.ad().toLowerCase(Locale.forLanguageTag("tr")).contains(qq))
                    && (marka.isEmpty() || MODELLER[l.otobus.model].marka().equalsIgnoreCase(marka))
                    && (minYil == 0 || l.otobus.yil >= minYil) && (maksKm == 0 || l.otobus.km <= maksKm) && (maksFiyat == 0 || l.fiyat <= maksFiyat)
                    && (para == null || l.para == para) && (!sadeceFav || d.favori.contains(l.id)))
                .sorted((x, y) -> x.para == y.para ? c.compare(x, y) : (x.para == Para.NAKIT ? -1 : 1)).collect(Collectors.toList());
        }
        void pazar() {
            int sayfa = 0;
            while (true) {
                Db d = m.oku(); List<Ilan> a = filtre(d); int top = Math.max(1, (a.size() + SAYFA - 1) / SAYFA); sayfa = Math.max(0, Math.min(sayfa, top - 1));
                ust(); System.out.println("İKİNCİ EL PAZARI — " + a.size() + " ilan · sayfa " + (sayfa + 1) + "/" + top + " · sıralama: " + sira
                        + (sadeceFav ? " · sadece favoriler" : "") + (q.isEmpty() ? "" : " · ara: " + q));
                for (int i = sayfa * SAYFA; i < Math.min(a.size(), (sayfa + 1) * SAYFA); i++) System.out.println(ilanSatir(i + 1, a.get(i), d));
                if (a.isEmpty()) System.out.println("  Filtrene uyan ilan yok.");
                System.out.println(" n/p sayfa · d <no> detay · b <no> satın al · o <no> teklif · k <no> favori · c <no> <no> [<no>] karşılaştır\n f filtre · t temizle · s sırala (pa/pd/km/y/hp) · * favoriler · r yenile · 0 geri");
                String[] p = oku("pazar> ").split("\\s+"); final int[] sy = {sayfa};
                if (p[0].equals("0")) return;
                final List<Ilan> A = a;
                hata(() -> {
                    switch (p[0]) {
                        case "n" -> sy[0]++; case "p" -> sy[0]--; case "r", "" -> {}
                        case "*" -> { sadeceFav = !sadeceFav; sy[0] = 0; }
                        case "t" -> { q = marka = ""; minYil = 0; maksKm = maksFiyat = 0; para = null; sadeceFav = false; sira = "pa"; sy[0] = 0; }
                        case "s" -> { String v = p.length > 1 ? p[1] : ""; if (!List.of("pa", "pd", "km", "y", "hp").contains(v)) throw new Hata("Kullanım: s pa|pd|km|y|hp"); sira = v; }
                        case "f" -> { filtreDuzenle(); sy[0] = 0; }
                        case "c" -> karsilastir(A, p);
                        case "d", "b", "o", "k" -> {
                            Long no = p.length > 1 ? sayi(p[1]) : null; if (no == null || no < 1 || no > A.size()) throw new Hata("Geçerli bir numara gir");
                            Ilan l = A.get((int) (no - 1));
                            switch (p[0]) {
                                case "d" -> { ilanDetay(l); }
                                case "b" -> { m.satinAl(l.id); System.out.println("  ✓ Satın alındı → garajına eklendi"); }
                                case "k" -> { m.favori(l.id); System.out.println("  ✓ Favori güncellendi"); }
                                default -> {
                                    long lo = Math.round(l.fiyat * .5);
                                    Long t = sayi(okuV("  Teklif (" + f(lo) + " – " + f(l.fiyat) + " " + l.para.ad + ") [" + Math.round(l.fiyat * .9) + "]: ", String.valueOf(Math.round(l.fiyat * .9))));
                                    if (t == null) throw new Hata("Geçersiz tutar"); m.teklifVer(l.id, t); System.out.println("  ✓ Teklif gönderildi (tutar bloke edildi) → Bekleyen teklifler");
                                }
                            }
                        }
                        default -> throw new Hata("Bilinmeyen komut");
                    }
                });
                sayfa = sy[0];
            }
        }
        void ilanDetay(Ilan l) {
            spec(l.otobus);
            System.out.println("   Fiyat: " + para(l.fiyat, l.para) + " · piyasa değeri: " + para(ref(l.otobus, l.para), l.para) + " " + firsat(l) + " · satıcı: " + (l.benim() ? "Sen" : l.satici) + " · " + once(l.t));
        }
        void karsilastir(List<Ilan> a, String[] p) {
            List<Ilan> ls = new ArrayList<>();
            for (int i = 1; i < Math.min(p.length, 4); i++) { Long no = sayi(p[i]); if (no == null || no < 1 || no > a.size()) throw new Hata("Geçerli numaralar gir"); ls.add(a.get((int) (no - 1))); }
            if (ls.size() < 2) throw new Hata("En az 2 ilan seç: c 1 2 [3]");
            String[] ad = {"Fiyat", "Yıl", "Kilometre", "Durum %", "Motor HP", "Kapasite", "Yakıt L/100km"};
            for (int r = 0; r < ad.length; r++) {
                final int rr = r; ToDoubleFunction<Ilan> v = l -> switch (rr) {
                    case 0 -> l.para == Para.NAKIT ? l.fiyat : l.fiyat * 500.0; case 1 -> l.otobus.yil; case 2 -> l.otobus.km; case 3 -> l.otobus.durum;
                    case 4 -> MODELLER[l.otobus.model].hp(); case 5 -> MODELLER[l.otobus.model].kapasite(); default -> MODELLER[l.otobus.model].yakit(); };
                boolean kucukIyi = r == 0 || r == 2 || r == 6;
                double best = ls.stream().mapToDouble(v).reduce(kucukIyi ? Math::min : Math::max).getAsDouble();
                StringBuilder sb = new StringBuilder(String.format("  %-14s", ad[r]));
                for (Ilan l : ls) {
                    String s = r == 0 ? para(l.fiyat, l.para) : f(Math.round(v.applyAsDouble(l)));
                    sb.append(String.format(" %-22s", s + (v.applyAsDouble(l) == best ? " ★" : "")));
                }
                System.out.println(sb);
            }
            System.out.println("  Modeller: " + ls.stream().map(l -> l.otobus.ad()).collect(Collectors.joining(" | ")));
        }
        void filtreDuzenle() {
            String s;
            q = oku("  Ara (marka/model) [" + q + "]: ");
            marka = oku("  Marka [" + marka + "] (boş=hepsi): ");
            s = oku("  Min yıl [" + minYil + "]: "); minYil = s.isEmpty() ? 0 : (int) (long) Optional.ofNullable(sayi(s)).orElse(0L);
            s = oku("  Maks km [" + maksKm + "]: "); maksKm = s.isEmpty() ? 0 : Optional.ofNullable(sayi(s)).orElse(0L);
            s = oku("  Maks fiyat [" + maksFiyat + "]: "); maksFiyat = s.isEmpty() ? 0 : Optional.ofNullable(sayi(s)).orElse(0L);
            s = oku("  Para (n=nakit, a=altın, boş=hepsi): "); para = s.equalsIgnoreCase("n") ? Para.NAKIT : s.equalsIgnoreCase("a") ? Para.ALTIN : null;
        }

        // --- bekleyen / geçmiş
        void bekleyen() {
            while (true) {
                Db d = m.oku(); ust(); List<Teklif> ps = d.teklifler.stream().filter(Teklif::bekliyor).collect(Collectors.toList());
                System.out.println("BEKLEYEN TEKLİFLER");
                if (ps.isEmpty()) System.out.println("  Bekleyen teklif yok.");
                for (int i = 0; i < ps.size(); i++) {
                    Teklif o = ps.get(i); Ilan l = d.ilan(o.ilanId);
                    System.out.printf("%3d  %-8s %-24s %s%s  %s%n", i + 1, o.yon.equals("out") ? "VERDİĞİM" : "GELEN", l == null ? "?" : l.otobus.ad(), para(o.tutar, o.para),
                        l == null ? "" : " (ilan: " + para(l.fiyat, l.para) + ")", (o.yon.equals("out") ? "satıcı: " : "veren: ") + o.kim);
                }
                System.out.println(" g <no> geri çek (verdiğim) · y <no> kabul (gelen) · r <no> reddet (gelen) · e yenile · 0 geri");
                String[] p = oku("teklif> ").split("\\s+"); if (p[0].equals("0")) return; if (p[0].equals("e") || p[0].isEmpty()) continue;
                hata(() -> {
                    Long no = p.length > 1 ? sayi(p[1]) : null; if (no == null || no < 1 || no > ps.size()) throw new Hata("Geçerli bir numara gir");
                    Teklif o = ps.get((int) (no - 1));
                    switch (p[0]) {
                        case "g" -> { if (!o.yon.equals("out")) throw new Hata("Bu teklif sana gelen bir teklif"); m.teklifGeriCek(o.id); System.out.println("  ✓ Teklif geri çekildi, tutar iade edildi"); }
                        case "y" -> { if (!o.yon.equals("in")) throw new Hata("Bu teklifi sen verdin"); m.cevapla(o.id, true); System.out.println("  ✓ Satış tamamlandı"); }
                        case "r" -> { if (!o.yon.equals("in")) throw new Hata("Bu teklifi sen verdin"); m.cevapla(o.id, false); System.out.println("  ✓ Teklif reddedildi"); }
                        default -> throw new Hata("Bilinmeyen komut");
                    }
                });
            }
        }
        void gecmisGoster() {
            Db d = m.oku(); ust(); System.out.println("GEÇMİŞ (son 20)");
            if (d.gecmis.isEmpty()) System.out.println("  Henüz kayıt yok.");
            java.time.format.DateTimeFormatter df = java.time.format.DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm:ss");
            for (Gecmis g : d.gecmis.stream().limit(20).toList()) System.out.println("  " + java.time.LocalDateTime.ofInstant(java.time.Instant.ofEpochMilli(g.t), java.time.ZoneId.systemDefault()).format(df) + "  " + g.metin);
            oku("(Enter) ");
        }
        void test() {
            System.out.println(" 1) +100.000 nakit  2) +100 altın  3) Veritabanını sıfırla  0) geri");
            switch (oku("test> ")) {
                case "1" -> m.islem(d -> { d.nakit += 100000; return null; }); case "2" -> m.islem(d -> { d.altin += 100; return null; });
                case "3" -> { m.sifirla(); System.out.println("  ✓ Sıfırlandı"); } default -> {}
            }
        }
    }

    // ---------------------------------------------------------------- otomatik doğrulama
    static void kontrol(boolean ok, String ad) { System.out.println((ok ? "  [OK]   " : "  [HATA] ") + ad); if (!ok) throw new AssertionError(ad); }
    static void selftest() throws Exception {
        Path tmp = Files.createTempFile("pazar-test", ".bin"); Files.deleteIfExists(tmp);
        Motor m = new Motor(tmp);
        kontrol(m.oku().ilanlar.size() == 120 && m.oku().garaj.size() == 1, "başlangıç verisi: 120 ilan, 1 otobüs");
        Ilan pahali = m.oku().ilanlar.stream().filter(l -> l.para == Para.NAKIT).max(Comparator.comparingLong(l -> l.fiyat)).get();
        m.islem(d -> { d.nakit = 100; return null; });
        long once = m.oku().nakit;
        try { m.satinAl(pahali.id); kontrol(false, "yetersiz bakiye engellenmeli"); } catch (Hata e) { kontrol(m.oku().nakit == once && m.oku().ilan(pahali.id).aktif(), "yetersiz bakiye: kayıt değişmedi (atomik)"); }
        m.bakiyeAyarla(1_000_000L, 1000L);
        m.satinAl(pahali.id);
        kontrol(m.oku().garaj.contains(pahali.otobus.id) && !m.oku().ilan(pahali.id).aktif() && m.oku().nakit == 1_000_000 - pahali.fiyat, "satın alma: garaj + bakiye + ilan kapandı");
        try { m.satinAl(pahali.id); kontrol(false, "çifte satın alma engellenmeli"); } catch (Hata e) { kontrol(true, "çifte satın alma engellendi"); }
        try { m.ilanVer(m.oku().aktif, 1000, Para.NAKIT); kontrol(false, "aktif otobüs satılamaz"); } catch (Hata e) { kontrol(true, "aktif otobüs satılamaz"); }
        m.aktifYap(m.oku().aktif);
        m.ilanVer(pahali.otobus.id, deger(pahali.otobus), Para.NAKIT);
        Ilan benim = m.oku().ilanlar.get(0);
        kontrol(benim.benim() && benim.aktif() && m.oku().otobusler.get(pahali.otobus.id).ilan.equals(benim.id), "ilan verme");
        try { m.ilanVer(pahali.otobus.id, 5, Para.NAKIT); kontrol(false, "çift ilan/fiyat aralığı engellenmeli"); } catch (Hata e) { kontrol(true, "çift ilan engellendi"); }
        // teklif emaneti: bloke + geri çekince iade
        Ilan hedef = m.oku().ilanlar.stream().filter(l -> l.aktif() && !l.benim() && l.para == Para.NAKIT).findFirst().get();
        long b0 = m.oku().nakit; long tutar = Math.round(hedef.fiyat * .6);
        m.teklifVer(hedef.id, tutar);
        kontrol(m.oku().nakit == b0 - tutar, "teklif tutarı bloke edildi");
        String oid = m.oku().teklifler.stream().filter(o -> o.yon.equals("out") && o.bekliyor()).findFirst().get().id;
        m.teklifGeriCek(oid);
        kontrol(m.oku().nakit == b0, "teklif geri çekilince iade");
        try { m.teklifVer(hedef.id, 1); kontrol(false, "teklif aralığı"); } catch (Hata e) { kontrol(true, "teklif aralık dışı reddedildi"); }
        // NPC kabul/ret: tik ile zaman ilerlet
        m.teklifVer(hedef.id, hedef.fiyat); // tam fiyat → taban üstü, kabul edilir
        Db w = Motor.kopya(m.oku()); int fl = tik(w, new Random(1), now() + 60_000);
        kontrol((fl & 1) != 0 && w.garaj.contains(hedef.otobus.id), "NPC teklifi kabul etti → otobüs garaja girdi");
        // gelen teklif → kabul → para alınır, otobüs gider
        Db w2 = Motor.kopya(m.oku()); w2.ilanlar.stream().filter(Ilan::benim).findFirst().get().sonraki = 0;
        int fl2 = tik(w2, new Random(2), now() + 1);
        kontrol((fl2 & 4) != 0 && w2.teklifler.stream().anyMatch(o -> o.yon.equals("in") && o.bekliyor()), "gelen teklif üretildi");
        // kalıcılık
        long nakit = m.oku().nakit, adet = m.oku().ilanlar.size();
        Motor m2 = new Motor(tmp);
        kontrol(m2.oku().nakit == nakit && m2.oku().ilanlar.size() == adet, "kayıt diske yazıldı ve geri yüklendi");
        kontrol(m2.oku().ilanlar.stream().filter(Ilan::benim).allMatch(l -> m2.oku().otobusler.get(l.otobus.id) == l.otobus || !m2.oku().otobusler.containsKey(l.otobus.id)), "ilan–otobüs referansı kayıttan sonra aynı nesne");
        // hareket: pazar canlılığı
        Db w3 = Motor.kopya(m.oku()); w3.sonraki = 0; int fl3 = tik(w3, new Random(3), now());
        kontrol((fl3 & 2) != 0, "pazar hareketi tetiklendi");
        long aktifNpc = w3.ilanlar.stream().filter(l -> l.aktif() && !l.benim()).count();
        kontrol(aktifNpc >= 90 && aktifNpc <= 145, "NPC ilan sayısı dengede (" + aktifNpc + ")");
        // para korunumu: toplam nakit+bloke, satın alma sonrası
        System.out.println("TÜM TESTLER GEÇTİ");
        Files.deleteIfExists(tmp);
    }

    public static void main(String[] args) throws Exception {
        System.setOut(new PrintStream(System.out, true, StandardCharsets.UTF_8));
        if (args.length > 0 && args[0].equals("--selftest")) { selftest(); return; }
        Path dosya = Path.of(System.getProperty("pazar.kayit", "otobus_pazar_db_v2.bin"));
        Motor m = new Motor(dosya);
        m.dinleyici = s -> System.out.println("\n  [!] " + s);
        var ex = java.util.concurrent.Executors.newSingleThreadScheduledExecutor(r -> { Thread t = new Thread(r, "pazar-tick"); t.setDaemon(true); return t; });
        ex.scheduleWithFixedDelay(() -> { try { m.tikla(); } catch (Exception e) { /* döngü sürsün */ } }, 1, 1, java.util.concurrent.TimeUnit.SECONDS);
        try { new Konsol(m).ana(); } catch (Konsol.Cikis e) { /* girdi bitti */ }
        ex.shutdownNow();
        System.out.println("Güle güle!");
    }
}

# Zafer Yolu · Mod Ayrımı Promt'u

Kariyer Modu ve Sonsuz Sürüş ayrı, ikisi de tam çalışır. Tek promt, AI Studio ya da Base44 e yapıştırılır.

## Önce bilinmesi gerekenler

- Önceki iki promt birbiriyle çelişiyordu. Bu sürüm Sonsuz Sürüş'ü **korur**, kaldırmaz.
- Kariyer verisi (`zaferYolu.save.v1`) değiştirilmez. Sonsuz Sürüş kendi kayıt anahtarını kullanır.
- Bu promt'u göndermeden önce mevcut sürümün yedeğini (AI Studio sürüm geçmişi veya Git) alın.
- Günlük limit dolmuşsa promt'u adımlara bölmeden, limit yenilenince tek seferde gönderin.

## Promt

```
Do NOT remove Free Drive. Treat Career and Free Drive as two fully independent game modes with separate entry points and separate data.

Homepage buttons:
- "KARİYERE DEVAM" opens Career Mode.
- "SONSUZ SÜRÜŞ" opens Free Drive.

STEP 1 – INSPECT (no edits yet)
List every route, component, store, and Firebase path that Career and Free Drive share. Report exactly where they became coupled, and which Career dashboard parts (charts, stat cards, progress bars, achievements, records) are missing or were replaced compared to the last working version.

STEP 2 – RESTORE CAREER MODE
- Restore the original Career dashboard, charts, stat cards, progress indicators, achievements and records.
- Restore progression: earnings, XP, level, completed trips, statistics.
- Use existing components and existing data only. Do not invent statistics. Do not delete any record.
- Keep the Career save key zaferYolu.save.v1 unchanged.

STEP 3 – ISOLATE SONSUZ SÜRÜŞ
- Give Free Drive its own state store and its own save key (for example zaferYolu.freedrive.v1).
- Free Drive must never write to Career progression, earnings, XP, statistics or achievements.
- Career must never read Free Drive session state.
- Keep unrestricted driving: no mandatory route, no forced steering, no road restrictions, no missions.

STEP 4 – OPTIONAL NAVIGATION (shared engine, both modes)
- The driver can open navigation at any time.
- Select start and destination. Generate alternative routes on request. Show instructions and route info.
- Navigation is never forced. The bus is never steered automatically toward a route.
- Career missions use navigation only where their explicit objectives require it.

STEP 5 – SHARED SYSTEMS
Reuse the driving engine, physics, road network, vehicle systems and navigation engine. Do not merge mode screens, progression or data.

STEP 6 – PROTECTION
- Keep all Firebase connections and existing saved data.
- Make small, incremental changes. Do not rewrite the app.
- Remove a Free Drive component only after checking its dependencies.

STEP 7 – VERIFY AND REPORT
- Career opens from the homepage and works on its own.
- Sonsuz Sürüş opens from the homepage and works on its own.
- Each mode keeps its own data. Switching modes does not overwrite progress.
- Career charts and statistics are visible.
- TypeScript check, relevant tests and production build all pass.
- Report: files changed, files restored, files deleted (with dependency check), remaining issues.
```

## Gönderdikten sonra kontrol listesi

**1. Keşif raporu** Paylaşılan yerleri ve eksik Kariyer parçalarını görmeden düzenlemeye izin vermeyin.

**2. Kariyer** Ana sayfadan açılıyor mu, grafikler ve istatistikler dolu mu?

**3. Sonsuz Sürüş** Rota zorlamadan sürülebiliyor mu, navigasyon isteğe bağlı mı?

**4. Veri** Modlar arası geçişte iki kayıt da duruyor mu?

**5. Build** TypeScript, testler ve üretim derlemesi geçti mi?

Hazır
# Gemini AI Studio — Görev Promptu: Şehir Bina Çeşitliliği

**Kullanım notu (Türkçe):** Bu prompt'u AI Studio'daki projeye tek seferde yapıştırmayın. Önce açık sorunlar (gaz hatası, şerit düğmeleri, sol/sağ tuşları, geçici dosya) kapatılmış olmalı. Sonra aşağıdaki bloğu gönderin. AI Studio ilk adımda sadece inceleme yapacak; onayladıktan sonra "STEP 2"ye geçin. Her adımdan sonra çalışıp çalışmadığını test edin.

---

```text
You are working on an existing Turkish bus driving game built with React and Three.js
(project: "Zafer Yolu / Sonsuz Yol Türkiye"). Do NOT rewrite the project. Make small,
incremental changes and keep all existing behavior intact.

=== HARD CONSTRAINTS ===
- Map: real Turkey only. No fictional countries, maps, or cities.
- Do NOT break: city connections, the road graph, navigation, collision detection,
  existing save data (localStorage/save key "zaferYolu.save.v1" and any other keys),
  Sonsuz mod world streaming, or the existing HUD.
- No real brand names, logos, company names, or copied livery in any new content.
- Do not add new npm dependencies. Use only three (already in the project).
- Do not publish or deploy. Only edit code.
- Target: stable 60 FPS on a mid-range Android tablet.

=== GOAL ===
Make every Turkish city visually distinct and denser: different building styles,
heights, colors and layouts per city; more buildings along roads and city entrances;
no empty city centers; no identical buildings side by side.

=== STEP 1 — INSPECT ONLY (no code changes yet) ===
Find and list the files and functions for:
- city generation / city data
- map and projection (lat/lon -> world x,z)
- road graph (how roads are stored; how to get polylines near a city)
- terrain height
- any existing building or environment code
- game loop (where the per-frame update happens)
- save/load code (to confirm it will not be touched)
Report: file paths, function names, and where you plan to hook in. Wait for approval.

=== STEP 2 — ADD MODULES ===
Create these two files exactly as provided (I will paste them in the next message):
- src/world/cityBuildings.js  (per-city instanced building layer, LOD, road-side placement)
- src/world/cityStreaming.js  (loads/unloads city layers by distance)
Do not change any other file in this step.

=== STEP 3 — ADD CITY DATA ===
Create data/city_profiles.json from the provided generator output (81 provinces, each with
its own styles, heights, and density). Load it with a JSON import. Do not edit the JSON by hand.

=== STEP 4 — HOOK INTO THE EXISTING CITY LOADER ===
- Create the streamer once when the world/map is ready:
    createCityStreamer({ scene, profiles, getCenter, getRoads, getKeepOut })
  where getCenter(id) uses the EXISTING lat/lon -> world projection,
  getRoads(id) returns the EXISTING road polylines near that city as [{x,z},...] arrays
  in world coordinates, and getKeepOut(id) returns interchange circles (or []).
- Call streamer.update(dt, {x: player.x, z: player.z}) every frame in the existing loop.
- Call streamer.dispose() when leaving the world or resetting the map.
- Do not add colliders for buildings. Buildings are visual only.

=== STEP 5 — PERFORMANCE RULES (must follow) ===
- No per-frame allocations in update loops (no new Vector3/Matrix4 inside frame code).
- LOD updates throttled (already in cityBuildings.js, do not remove).
- Max ~6000 instances per city (profile.maxBuildings). Max 8 unique geometries per city.
- Shared materials and the window atlas texture per style; do not load textures per building.
- Load at most one city per check (already in cityStreaming.js).
- Keep draw calls low: near buildings use InstancedMesh; distant ones use one box mesh per style.

=== STEP 6 — VERIFY ===
- No console errors, no missing textures, no NaN positions.
- No buildings on road centerlines (keep the setback in profile.roadSetback).
- No buildings in keep-out circles.
- Every city id in city_profiles.json loads without error (test at least 5 cities across regions:
  one big city such as istanbul, one Black Sea city such as rize, one Aegean city such as izmir,
  one Central Anatolian city such as konya, one southeast city such as gaziantep).
- If the project has a debug overlay, report FPS and building counts.

=== STEP 7 — REPORT ===
Report: changed files, new files, city counts per region, measured or estimated instance
counts, known limits, and anything you could not verify.
```

---

## Ek notlar

- **Gemini modeli:** Prompt model bağımsızdır. Modelin adı (ör. "hydrogen") önemli değil; AI Studio'da hangi Gemini modeli seçiliyse aynı prompt çalışır.
- **Kopyala-yapıştır sırası:** Adım 1 → onay → Adım 2 (`cityBuildings.js` ve `cityStreaming.js` içeriğini ekleyin) → Adım 3 → Adım 4 → Adım 5 ve 6 → Adım 7.
- **Büyük hata çıkarsa:** Tek adımı tekrar istemek, tüm prompt'u baştan göndermekten daha güvenlidir.

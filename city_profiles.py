#!/usr/bin/env python3
"""
city_profiles.py
Türkiye şehirleri için bina profili üretir ve doğrular.

Girdi : data/cities.json        -> [{"id","name","region","population","lat","lon"}, ...]
Çıktı : data/city_profiles.json -> {id: profil}

Kullanım:
    python scripts/city_profiles.py            # üret + doğrula
    python scripts/city_profiles.py --check    # sadece doğrula (dosya yazmaz)
"""
import collections
import json
import math
import pathlib
import random
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "cities.json"
DST = ROOT / "data" / "city_profiles.json"

TR_BBOX = (35.8, 42.2, 25.6, 44.9)  # lat min/max, lon min/max
MAX_BUILDINGS_PER_CITY = 6000
MAX_UNIQUE_GEOMETRIES = 8           # profil başına varyant sayısı üst sınırı (toplam)

REGIONS = {
    "marmara": {
        "walls": ["#d8d0c4", "#b9c2c9", "#e6dfd3"], "glass": "#2f3e4c",
        "roof": "#6b4f3f", "core_h": (18, 55), "sub_h": (6, 12),
    },
    "ege": {
        "walls": ["#f4f1ea", "#e9e2d0", "#dcd3bf"], "glass": "#2d5f7a",
        "roof": "#c9582f", "core_h": (9, 24), "sub_h": (4, 8),
    },
    "akdeniz": {
        "walls": ["#eee6d4", "#e2c9a2", "#f7f3ea"], "glass": "#3a6f8f",
        "roof": "#b5532c", "core_h": (8, 22), "sub_h": (4, 8),
    },
    "karadeniz": {
        "walls": ["#7a5b43", "#d7c7a7", "#8c7460"], "glass": "#34434d",
        "roof": "#3f4a4f", "core_h": (6, 18), "sub_h": (4, 9),
    },
    "ic_anadolu": {
        "walls": ["#c28b5c", "#b9a58a", "#d6c6a8"], "glass": "#4a4a4a",
        "roof": "#7b3b2b", "core_h": (8, 20), "sub_h": (4, 9),
    },
    "dogu": {
        "walls": ["#b8a68a", "#d2c09d", "#a58f75"], "glass": "#3d3d3d",
        "roof": "#5c4a3a", "core_h": (6, 16), "sub_h": (3, 7),
    },
    "guneydogu": {
        "walls": ["#d9bf93", "#c7a878", "#e8d6b3"], "glass": "#5a4b3a",
        "roof": "#8d6a45", "core_h": (6, 16), "sub_h": (3, 7),
    },
}
DEFAULT_REGION = "ic_anadolu"


def density_for(pop: int) -> dict:
    """Nüfusa göre yoğunluk. Büyük şehirler daha yoğun ve daha uzun binalı olur."""
    k = max(0.3, min(2.5, math.log10(max(pop, 1)) - 3.2))
    return {
        "radius": int(900 + 700 * k),
        "centerCount": int(60 + 260 * k),
        "roadDensity": round(min(0.9, 0.35 + 0.15 * k), 2),
        "roadSpacing": 28 if k > 1.5 else 45,
        "heightScale": round(0.6 + 0.35 * k, 2),
        "maxBuildings": MAX_BUILDINGS_PER_CITY,
    }


def make_variants(rng, n, w, d, h, roof_color, roof_kinds):
    return [
        {
            "w": round(rng.uniform(*w), 1),
            "d": round(rng.uniform(*d), 1),
            "h": round(rng.uniform(*h), 1),
            "roof": rng.choice(roof_kinds),
            "roofColor": roof_color,
            "weight": round(rng.uniform(0.5, 1.5), 2),
        }
        for _ in range(n)
    ]


def build_styles(city_id: str, region: str, pop: int, rng: random.Random) -> list:
    r = REGIONS[region]
    roof = r["roof"]
    styles = [
        {
            "name": f"{city_id}-core",
            "wall": r["walls"][0],
            "glass": r["glass"],
            "farColor": r["walls"][1],
            "weight": 3,
            "variants": make_variants(rng, 3, (12, 22), (12, 20), r["core_h"], roof, ["flat", "flat", "pyramid"]),
        },
        {
            "name": f"{city_id}-suburb",
            "wall": r["walls"][1],
            "glass": r["glass"],
            "farColor": r["walls"][2],
            "weight": 2,
            "variants": make_variants(rng, 3, (7, 12), (8, 12), r["sub_h"], roof, ["pyramid", "flat"]),
        },
    ]
    if pop >= 50_000:
        styles.append({
            "name": f"{city_id}-industrial",
            "wall": "#9aa0a6",
            "glass": "#5b6168",
            "farColor": "#8a9096",
            "weight": 0.6,
            "variants": make_variants(rng, 2, (25, 40), (30, 50), (8, 12), "#6a6f75", ["flat"]),
        })
    return styles


def build_profile(city: dict) -> dict:
    rng = random.Random(city["id"])  # aynı şehir her çalıştırmada aynı profili verir
    pop = int(city.get("population", 10_000))
    region = city.get("region", DEFAULT_REGION)
    if region not in REGIONS:
        region = DEFAULT_REGION
    prof = {
        "id": city["id"],
        "region": region,
        "gridAngle": round(rng.uniform(0, math.pi), 3),
        "roadSetback": 6,
        "roadJitter": 8,
        **density_for(pop),
    }
    prof["styles"] = build_styles(city["id"], region, pop, rng)
    return prof


def validate(cities: list, profiles: dict) -> list:
    problems = []

    ids = [c.get("id") for c in cities]
    dup = [i for i, n in collections.Counter(ids).items() if n > 1]
    if dup:
        problems.append(f"Tekrarlı şehir id'leri: {dup}")

    if len(cities) != 81:
        problems.append(f"81 il bekleniyordu, {len(cities)} kayıt var")

    lat_min, lat_max, lon_min, lon_max = TR_BBOX
    for c in cities:
        cid = c.get("id", "?")
        if c.get("lat") is None or c.get("lon") is None:
            problems.append(f"{cid}: koordinat eksik")
        elif not (lat_min <= c["lat"] <= lat_max and lon_min <= c["lon"] <= lon_max):
            problems.append(f"{cid}: koordinat Türkiye sınırları dışında")
        if c.get("region") not in REGIONS:
            problems.append(f"{cid}: bilinmeyen bölge '{c.get('region')}'")

    for pid, p in profiles.items():
        if len(p["styles"]) < 2:
            problems.append(f"{pid}: en az 2 stil olmalı")
        total = sum(len(s["variants"]) for s in p["styles"])
        if total > MAX_UNIQUE_GEOMETRIES + 4:
            problems.append(f"{pid}: varyant sayısı fazla ({total})")
        if p["maxBuildings"] > MAX_BUILDINGS_PER_CITY:
            problems.append(f"{pid}: maxBuildings üst sınırı aşıyor")
    return problems


def main(argv: list) -> int:
    check_only = "--check" in argv
    cities = json.loads(SRC.read_text(encoding="utf-8"))
    profiles = {c["id"]: build_profile(c) for c in cities}

    if not check_only:
        DST.parent.mkdir(parents=True, exist_ok=True)
        DST.write_text(json.dumps(profiles, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"{len(profiles)} şehir profili yazıldı -> {DST}")

    counts = collections.Counter(p["region"] for p in profiles.values())
    for region, n in counts.most_common():
        print(f"  {region}: {n}")

    problems = validate(cities, profiles)
    for p in problems:
        print("UYARI:", p)
    print("Doğrulama:", "temiz" if not problems else f"{len(problems)} uyarı")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

"""
Çalıştırma (proje kökünden):
    python -m unittest discover -s tests -v
"""
import json
import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import city_profiles as cp  # noqa: E402


class CityDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cities = json.loads((ROOT / "data" / "cities.json").read_text(encoding="utf-8"))

    def test_has_81_provinces(self):
        self.assertEqual(len(self.cities), 81)

    def test_ids_unique(self):
        ids = [c["id"] for c in self.cities]
        self.assertEqual(len(ids), len(set(ids)))

    def test_all_coordinates_inside_turkey(self):
        lat_min, lat_max, lon_min, lon_max = cp.TR_BBOX
        for c in self.cities:
            self.assertTrue(lat_min <= c["lat"] <= lat_max, c["id"])
            self.assertTrue(lon_min <= c["lon"] <= lon_max, c["id"])

    def test_every_region_is_known(self):
        for c in self.cities:
            self.assertIn(c["region"], cp.REGIONS, c["id"])

    def test_validate_real_data_is_clean(self):
        profiles = {c["id"]: cp.build_profile(c) for c in self.cities}
        self.assertEqual(cp.validate(self.cities, profiles), [])


class ProfileTests(unittest.TestCase):
    def test_deterministic_output(self):
        city = {"id": "konya", "region": "ic_anadolu", "population": 2340000, "lat": 37.87, "lon": 32.49}
        self.assertEqual(cp.build_profile(city), cp.build_profile(dict(city)))

    def test_bigger_city_is_denser(self):
        small = cp.density_for(50_000)
        big = cp.density_for(15_000_000)
        self.assertGreater(big["centerCount"], small["centerCount"])
        self.assertGreater(big["radius"], small["radius"])
        self.assertGreater(big["heightScale"], small["heightScale"])

    def test_density_is_clamped(self):
        tiny = cp.density_for(1)
        huge = cp.density_for(10**12)
        self.assertGreaterEqual(tiny["heightScale"], 0.6)
        self.assertLessEqual(huge["heightScale"], 1.5)  # yuvarlama payı dahil

    def test_industrial_only_in_larger_cities(self):
        small = cp.build_profile({"id": "kilis", "region": "guneydogu", "population": 20000})
        large = cp.build_profile({"id": "adana", "region": "akdeniz", "population": 2290000})
        small_names = [s["name"] for s in small["styles"]]
        large_names = [s["name"] for s in large["styles"]]
        self.assertTrue(any("industrial" in n for n in large_names))
        self.assertFalse(any("industrial" in n for n in small_names))

    def test_every_city_has_multiple_styles_and_variants(self):
        cities = json.loads((ROOT / "data" / "cities.json").read_text(encoding="utf-8"))
        for c in cities:
            p = cp.build_profile(c)
            self.assertGreaterEqual(len(p["styles"]), 2, c["id"])
            total = sum(len(s["variants"]) for s in p["styles"])
            self.assertGreaterEqual(total, 6, c["id"])

    def test_style_names_are_unique_per_city(self):
        # atlas önbelleği stil adına göre çalışır; ad çakışması yanlış doku verir
        cities = json.loads((ROOT / "data" / "cities.json").read_text(encoding="utf-8"))
        names = []
        for c in cities:
            names += [s["name"] for s in cp.build_profile(c)["styles"]]
        self.assertEqual(len(names), len(set(names)))

    def test_unknown_region_falls_back(self):
        p = cp.build_profile({"id": "x", "region": "narnia", "population": 1000})
        self.assertEqual(p["region"], cp.DEFAULT_REGION)


if __name__ == "__main__":
    unittest.main()

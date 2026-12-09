// cityStreaming.js
// Oyuncuya yakın şehirlerin bina katmanlarını yükler, uzaklaşınca boşaltır.
// Sonsuz mod ve harita geçişlerinde bellek ve draw call sayısını sabit tutar.

import { createCityBuildings } from './cityBuildings.js';

/**
 * @param {object} opts
 * @param {THREE.Scene} opts.scene
 * @param {object} opts.profiles          city_profiles.json içeriği ({id: profil})
 * @param {(id:string)=>{x:number,z:number}} opts.getCenter   şehir merkezi (dünya koordinatı)
 * @param {(id:string)=>Array}  opts.getRoads   o şehrin yol polilinleri (yalnızca yakın şehirler için çağrılır)
 * @param {(id:string)=>Array}  [opts.getKeepOut]  kavşak / köprü daireleri
 * @param {number} [opts.loadRadius=3500]   m: bu mesafede olan şehir yüklenir
 * @param {number} [opts.unloadRadius=4500] m: bu mesafenin ötesinde boşaltılır (histerezis)
 * @param {number} [opts.maxLoaded=12]      aynı anda yüklü şehir sınırı
 * @param {number} [opts.checkEvery=1.0]    s: yükleme kontrol aralığı
 * @param {boolean} [opts.debug=false]
 */
export function createCityStreamer({
  scene,
  profiles,
  getCenter,
  getRoads,
  getKeepOut = () => [],
  loadRadius = 3500,
  unloadRadius = 4500,
  maxLoaded = 12,
  checkEvery = 1.0,
  debug = false,
}) {
  if (unloadRadius <= loadRadius) throw new Error('unloadRadius, loadRadius değerinden büyük olmalı');

  const loaded = new Map(); // cityId -> layer
  const ids = Object.keys(profiles);
  const centers = new Map(ids.map((id) => [id, getCenter(id)]));
  let clock = 0;
  let lastCheck = -Infinity;

  const distTo = (id, p) => {
    const c = centers.get(id);
    return Math.hypot(c.x - p.x, c.z - p.z);
  };

  const load = (id) => {
    const profile = profiles[id];
    const layer = createCityBuildings({
      scene,
      cityId: id,
      center: centers.get(id),
      roads: getRoads(id),
      profile,
      styles: profile.styles,
      keepOut: getKeepOut(id),
    });
    loaded.set(id, layer);
    if (debug) console.info(`[streaming] yüklendi: ${id} (${layer.count} bina)`);
  };

  const unload = (id) => {
    loaded.get(id)?.dispose();
    loaded.delete(id);
    if (debug) console.info(`[streaming] boşaltıldı: ${id}`);
  };

  /**
   * Her karede çağrılır.
   * @param {number} dt         saniye
   * @param {{x:number,z:number}} playerPos   oyuncu / kamera konumu
   */
  const update = (dt, playerPos) => {
    clock += dt;

    if (clock - lastCheck >= checkEvery) {
      lastCheck = clock;

      // Boşaltma: uzaklaşan şehirler
      for (const id of [...loaded.keys()]) {
        if (distTo(id, playerPos) > unloadRadius) unload(id);
      }

      // Yükleme: en yakından başla, her kontrolde en fazla bir şehir (kare sıçramasını önler)
      if (loaded.size < maxLoaded) {
        const candidates = ids
          .filter((id) => !loaded.has(id))
          .map((id) => ({ id, d: distTo(id, playerPos) }))
          .filter((x) => x.d < loadRadius)
          .sort((a, b) => a.d - b.d);
        if (candidates.length) load(candidates[0].id);
      }
    }

    for (const layer of loaded.values()) layer.update(dt, playerPos);
  };

  const dispose = () => {
    for (const id of [...loaded.keys()]) unload(id);
  };

  return {
    update,
    dispose,
    isLoaded: (id) => loaded.has(id),
    get loadedIds() {
      return [...loaded.keys()];
    },
    get loadedCount() {
      return loaded.size;
    },
  };
}

/*
 * ENTEGRASYON ÖRNEĞİ (oyun döngüsünde)
 *
 * import profiles from './data/city_profiles.json' with { type: 'json' };
 * import { createCityStreamer } from './src/world/cityStreaming.js';
 *
 * const streamer = createCityStreamer({
 *   scene,
 *   profiles,
 *   getCenter: (id) => worldPosOfCity(id),     // mevcut harita projeksiyonunuz (lat/lon -> x,z)
 *   getRoads:  (id) => roadGraph.polylinesIn(id), // mevcut yol grafiğinizden
 *   getKeepOut: (id) => interchangesIn(id),    // kavşak daireleri (isteğe bağlı)
 * });
 *
 * // her karede:
 * streamer.update(dt, { x: player.x, z: player.z });
 *
 * // oyun kapanırken / ana menüye dönünce:
 * streamer.dispose();
 */

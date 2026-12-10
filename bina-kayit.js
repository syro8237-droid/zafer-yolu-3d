// bina-kayit.js
// Oyun içi bina kayıt defteri ve bölge tabanlı yerleştirme.
// Marka ya da tabela içermez; GLB dosyaları dışarıdan verilir.
//
// Kullanım:
//   import { BuildingRegistry, BUILDING_DEFS } from './bina-kayit.js';
//   const buildings = new BuildingRegistry(scene);
//   buildings.registerAll(BUILDING_DEFS);
//   await buildings.populate({ roadPoints, zone: 'merkez', count: 40, seed: 42 });
//   buildings.dispose();   // oyun sonunda ya da bölge değişince

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

function loadModel(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve, reject) => {
      loader.load(url, gltf => resolve(gltf.scene), undefined, reject);
    }));
  }
  return cache.get(url).then(scene => scene.clone(true));
}

// Basit deterministik rastgele sayı üreteci (aynı seed, aynı şehir düzeni)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bina tanımları: footprint = taban boyutu (m), zones = uygun bölgeler ve ağırlık
export const BUILDING_DEFS = [
  { id: 'konut',        modelUrl: '/genel_konut_blogu.glb',        footprint: [24, 12], zones: { merkez: 3, konut: 6, kenar: 2 } },
  { id: 'ofis',         modelUrl: '/genel_ofis_kulesi.glb',        footprint: [28, 20], zones: { merkez: 4, sanayi: 1 } },
  { id: 'avm',          modelUrl: '/genel_avm.glb',                footprint: [80, 50], zones: { merkez: 1, kenar: 1 } },
  { id: 'okul',         modelUrl: '/genel_okul.glb',               footprint: [70, 20], zones: { konut: 1, kenar: 1 } },
  { id: 'benzin',       modelUrl: '/genel_benzin_istasyonu.glb',   footprint: [50, 24], zones: { kenar: 2, merkez: 1 } },
  { id: 'ev',           modelUrl: '/genel_ev.glb',                 footprint: [10, 8],  zones: { konut: 5, kenar: 4 } },
];

export class BuildingRegistry {
  constructor(scene) {
    this.scene = scene;
    this.defs = new Map();
    this.placed = [];          // { root, box2d: {minX,maxX,minZ,maxZ} }
  }

  register(def) {
    if (!def.id || !def.modelUrl || !def.footprint || !def.zones) {
      throw new Error('Bina tanımında id, modelUrl, footprint ve zones zorunlu');
    }
    this.defs.set(def.id, def);
  }

  registerAll(defs = BUILDING_DEFS) {
    for (const d of defs) this.register(d);
    return this;
  }

  // Bir bölge için ağırlıklı seçim
  pickDef(zone, rnd) {
    const pool = [];
    for (const def of this.defs.values()) {
      const w = def.zones[zone] ?? 0;
      if (w > 0) pool.push({ def, w });
    }
    if (!pool.length) return null;
    const total = pool.reduce((s, p) => s + p.w, 0);
    let r = rnd() * total;
    for (const p of pool) { r -= p.w; if (r <= 0) return p.def; }
    return pool[pool.length - 1].def;
  }

  // Çakışma kontrolü: XZ düzleminde kutu kesişimi
  overlaps(box) {
    return this.placed.some(p => !(box.maxX < p.box.minX || box.minX > p.box.maxX ||
                                   box.maxZ < p.box.minZ || box.minZ > p.box.maxZ));
  }

  // Yol noktaları boyunca, bölgeye uygun binaları yerleştirir.
  // roadPoints: THREE.Vector3[] (yol merkez çizgisi)
  // offsetRange: yol merkezinden uzaklık aralığı [min, max] metre
  async populate({ roadPoints, zone = 'konut', count = 20, seed = 1, offsetRange = [12, 30], maxTries = 6 }) {
    const rnd = mulberry32(seed);
    let made = 0;
    for (let attempt = 0; made < count && attempt < count * maxTries; attempt++) {
      const def = this.pickDef(zone, rnd);
      if (!def) break;

      const i = Math.floor(rnd() * (roadPoints.length - 2)) + 1;
      const a = roadPoints[i - 1], b = roadPoints[i + 1], p = roadPoints[i];
      const tangent = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
      const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
      const dir = rnd() < 0.5 ? 1 : -1;
      const dist = offsetRange[0] + rnd() * (offsetRange[1] - offsetRange[0]);
      const center = p.clone().addScaledVector(side, dir * (dist + def.footprint[1] / 2));

      const [w, d] = def.footprint;
      const box = {
        minX: center.x - w / 2, maxX: center.x + w / 2,
        minZ: center.z - d / 2, maxZ: center.z + d / 2,
      };
      if (this.overlaps(box)) continue;

      // Cephe yola dönük olsun
      const facing = side.clone().multiplyScalar(-dir);
      const yaw = Math.atan2(facing.x, facing.z);

      const root = await loadModel(def.modelUrl);
      root.name = `Building_${def.id}`;
      root.position.copy(center);
      root.rotation.y = yaw;
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.scene.add(root);
      this.placed.push({ root, box, id: def.id });
      made++;
    }
    return made;
  }

  // Yalnızca bir kimliğe göre temizle, ya da tümünü
  clear(id) {
    this.placed = this.placed.filter(p => {
      if (id && p.id !== id) return true;
      this.scene.remove(p.root);
      return false;
    });
  }

  dispose() {
    this.clear();
  }
}

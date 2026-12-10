// arac-tanimlari.js
// arac-kayit.js ile birlikte kullanılır. Yalnızca genel (markasız) araç modellerini kaydeder.
// Değerler başlangıç tahminidir; oyun içi testle ayarlanmalıdır.
//
// Kullanım:
//   import { VehicleRegistry } from './arac-kayit.js';
//   import { registerVehicles } from './arac-tanimlari.js';
//   const registry = new VehicleRegistry(scene);
//   registerVehicles(registry);
//   await registry.spawn('sedan', { position: new THREE.Vector3(0, 0, 0) });

// Her araç için: id, model yolu, kütle (kg), en yüksek hız (m/s) ve tekerlek yarıçapı (m).
// Tekerlek yarıçapı, ilgili GLB modelindeki tekerleklerin gerçek boyutundan alınmıştır.
export const VEHICLE_DEFS = [
  { id: 'sedan',      name: 'Sedan',      modelUrl: '/genel_sedan.glb',      mass: 1400,  maxSpeed: 50, wheelRadius: 0.33 },
  { id: 'hatchback',  name: 'Hatchback',  modelUrl: '/genel_hatchback.glb',  mass: 1200,  maxSpeed: 45, wheelRadius: 0.31 },
  { id: 'pikap',      name: 'Pikap',      modelUrl: '/genel_pikap.glb',      mass: 2000,  maxSpeed: 40, wheelRadius: 0.37 },
  { id: 'suv',        name: 'SUV',        modelUrl: '/genel_suv_araci.glb',  mass: 1900,  maxSpeed: 42, wheelRadius: 0.36 },
  { id: 'minibus',    name: 'Minibüs',    modelUrl: '/genel_minibus.glb',    mass: 3200,  maxSpeed: 30, wheelRadius: 0.42 },
  { id: 'kamyon',     name: 'Kamyon',     modelUrl: '/genel_kamyon.glb',     mass: 7500,  maxSpeed: 25, wheelRadius: 0.48 },
  { id: 'itfaiye',    name: 'İtfaiye Aracı', modelUrl: '/genel_itfaiye_araci.glb', mass: 12000, maxSpeed: 28, wheelRadius: 0.50 },
  { id: 'otobus',     name: 'Otobüs',     modelUrl: '/zafer_yolu_otobus.glb', mass: 12000, maxSpeed: 25, wheelRadius: 0.50 },
];

// Tüm araçları kayıt defterine ekler
export function registerVehicles(registry, defs = VEHICLE_DEFS) {
  for (const def of defs) registry.register(def);
  return registry;
}

// Yalnızca belirli kimlikleri kaydetmek için (ör. oyun moduna göre)
export function registerSubset(registry, ids) {
  const set = new Set(ids);
  return registerVehicles(registry, VEHICLE_DEFS.filter(d => set.has(d.id)));
}

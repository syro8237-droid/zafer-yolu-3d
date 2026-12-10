// arac-kayit.js
// Oyun içi araç kayıt defteri. Marka ya da model içermez; GLB dosyaları dışarıdan verilir.
// Kullanım:
//   import { VehicleRegistry } from './arac-kayit.js';
//   const registry = new VehicleRegistry(scene);
//   registry.register({ id: 'kurgusal-suv', name: 'Kurgusal SUV', modelUrl: '/genel_suv_araci.glb', mass: 1900, maxSpeed: 32 });
//   const car = await registry.spawn('kurgusal-suv', { position: new THREE.Vector3(0, 0, 0) });
//   registry.update(dt, speedMs);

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

export class VehicleRegistry {
  constructor(scene) {
    this.scene = scene;
    this.defs = new Map();
    this.active = null;
    this.wheels = [];
  }

  // Araç tanımı: id benzersiz, modelUrl GLB yolu. Marka adı tanıma alanı yoktur.
  register(def) {
    if (!def.id || !def.modelUrl) throw new Error('Araç tanımında id ve modelUrl zorunlu');
    this.defs.set(def.id, {
      name: def.name ?? def.id,
      modelUrl: def.modelUrl,
      mass: def.mass ?? 1500,
      maxSpeed: def.maxSpeed ?? 30,       // m/s
      wheelRadius: def.wheelRadius ?? 0.36,
    });
  }

  list() {
    return [...this.defs.entries()].map(([id, d]) => ({ id, name: d.name }));
  }

  async spawn(id, { position = new THREE.Vector3(), rotationY = 0 } = {}) {
    const def = this.defs.get(id);
    if (!def) throw new Error(`Kayıtlı olmayan araç: ${id}`);
    if (this.active) this.despawn();

    const root = await loadModel(def.modelUrl);
    root.name = `Vehicle_${id}`;
    root.position.copy(position);
    root.rotation.y = rotationY;
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

    // Tekerlekler: GLB içinde adı "Wheel_" ile başlayan düğümler
    this.wheels = [];
    root.traverse(o => { if (o.name && o.name.startsWith('Wheel_')) this.wheels.push(o); });

    this.scene.add(root);
    this.active = { id, root, def, speed: 0 };
    return root;
  }

  despawn() {
    if (!this.active) return;
    this.scene.remove(this.active.root);
    this.active = null;
    this.wheels = [];
  }

  // Tekerleklerin dönüşü. Hız m/s, tekerlek yarıçapı tanımdan alınır.
  update(dt, speedMs) {
    if (!this.active) return;
    this.active.speed = speedMs;
    const r = this.active.def.wheelRadius;
    const delta = (speedMs / r) * dt;
    for (const w of this.wheels) w.rotation.x += delta;
  }
}

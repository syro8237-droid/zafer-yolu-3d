// yol-kenari-yerlesim.js
// Tarafsız ofis binasını (sehir_ofis_binasi.glb) yol kenarına yerleştirir.
// Logo, slogan veya parti kimliği içermez; tabela paneli boştur.
//
// Kullanım:
//   import { placeRoadsideBuilding } from './yol-kenari-yerlesim.js';
//   const building = await placeRoadsideBuilding(scene, {
//     roadPoints: centerlinePoints,   // THREE.Vector3[] yol merkez çizgisi
//     index: 120,                     // hangi noktada
//     side: 1,                        // 1 = sağ, -1 = sol
//     offset: 14,                     // yol merkezinden uzaklık (m)
//     modelUrl: '/sehir_ofis_binasi.glb',
//   });
//
// Not: Model 16 m x 12 m, cephesi +Z yönünde. Bu modül cepheyi yola bakacak şekilde döndürür.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

function loadGLB(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve, reject) => {
      loader.load(url, gltf => resolve(gltf.scene), undefined, reject);
    }));
  }
  return cache.get(url).then(scene => scene.clone(true));
}

// Yolun belirli bir noktasındaki yön ve yan vektörü
function frameAt(points, index) {
  const i = THREE.MathUtils.clamp(index, 1, points.length - 2);
  const tangent = new THREE.Vector3().subVectors(points[i + 1], points[i - 1]).setY(0).normalize();
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
  return { pos: points[i].clone(), tangent, side };
}

function makeSidewalk(length, width) {
  const geo = new THREE.BoxGeometry(width, 0.15, length);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8c8880, roughness: 0.95 });
  return new THREE.Mesh(geo, mat);
}

// Basit durak: iki direk, çatı ve oturak. Logo ya da yazı yoktur.
function makeBusStop() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x5c6670, metalness: 0.7, roughness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fc4d6, transparent: true, opacity: 0.35, roughness: 0.05 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.6 });
  const bench = new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 0.8 });

  [-2.2, 2.2].forEach(x => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), steel);
    post.position.set(x, 1.3, 0);
    g.add(post);
  });
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 1.8), roof);
  roofMesh.position.set(0, 2.65, 0);
  g.add(roofMesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 0.05), glass);
  back.position.set(0, 1.5, -0.85);
  g.add(back);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.5), bench);
  seat.position.set(0, 0.5, -0.5);
  g.add(seat);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export async function placeRoadsideBuilding(scene, opts) {
  const { roadPoints, index, side = 1, offset = 14, modelUrl, withStop = true } = opts;
  const { pos, tangent, side: sideVec } = frameAt(roadPoints, index);

  // Bina merkezi: yol kenarından offset kadar uzakta
  const center = pos.clone().addScaledVector(sideVec, side * offset);

  // Cephe (+Z) yola bakmalı. Yol yönüne göre yaw hesapla.
  const facing = sideVec.clone().multiplyScalar(-side);
  const yaw = Math.atan2(facing.x, facing.z);

  const building = await loadGLB(modelUrl);
  building.name = 'RoadsideBuilding';
  building.position.copy(center);
  building.rotation.y = yaw;
  building.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(building);

  // Kaldırım: bina ile yol arasında uzanan şerit
  const sidewalkLen = 60;
  const sidewalk = makeSidewalk(sidewalkLen, 3.0);
  const sidewalkPos = pos.clone().addScaledVector(sideVec, side * 7.5);
  sidewalk.position.set(sidewalkPos.x, 0.075, sidewalkPos.z);
  sidewalk.rotation.y = Math.atan2(tangent.x, tangent.z);
  sidewalk.receiveShadow = true;
  scene.add(sidewalk);

  // Otobüs durağı: kaldırım üzerinde, yola yakın
  if (withStop) {
    const stop = makeBusStop();
    const stopPos = pos.clone().addScaledVector(sideVec, side * 9.0);
    stop.position.set(stopPos.x, 0, stopPos.z);
    stop.rotation.y = Math.atan2(tangent.x, tangent.z);
    scene.add(stop);
  }

  return building;
}

// zafer-graphics.js
// Zafer Yolu grafik katmanı (Three.js r160+).
// Kullanım:
//   const gfx = createGraphics({ renderer, scene, camera, quality: 'medium' });
//   const bus = await loadBusModel(scene, '/zafer_yolu_otobus.glb');
//   gfx.applyBus(bus);
//   gfx.buildRoadside(centerlinePoints);        // yol boyu ağaçlar
//   loop: gfx.setTarget(bus.position); gfx.update(dt, bus.userData.speed);
//
// Not: Güneş gölgesi ve yağmur gibi pahalı özellikler kalite seviyesine göre açılır/kapanır.
// PCFSoftShadowMap yerine PCFShadowMap kullanılır (yeni sürümlerde uyarı vermez).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const QUALITY = {
  low:    { pixelRatio: 1.0, shadowMap: 1024, shadowExtent: 40, shadows: false, trees: 300,  rain: 0,    fogDensity: 0.0010, envIntensity: 0.6 },
  medium: { pixelRatio: 1.5, shadowMap: 2048, shadowExtent: 60, shadows: true,  trees: 800,  rain: 1200, fogDensity: 0.0007, envIntensity: 0.9 },
  high:   { pixelRatio: 2.0, shadowMap: 4096, shadowExtent: 80, shadows: true,  trees: 1600, rain: 2500, fogDensity: 0.0005, envIntensity: 1.1 },
};

// Gün içi renk anahtarları: [saat, üst gökyüzü, ufuk, güneş rengi, ortam yoğunluğu]
const DAY_KEYS = [
  [5.0,  0x2b3a55, 0xf3a26b, 0xffb48a, 0.25],
  [7.5,  0x6ea8d8, 0xcfe6f2, 0xfff1d8, 0.7],
  [12.0, 0x3b8fd6, 0xbfe0f5, 0xfff8ec, 1.0],
  [17.5, 0x4b6fa8, 0xf2b880, 0xffc27a, 0.8],
  [19.5, 0x1d2540, 0x6a4a6a, 0xff8e5a, 0.35],
  [21.0, 0x070b18, 0x1a2236, 0x102040, 0.12],
  [29.0, 0x2b3a55, 0xf3a26b, 0xffb48a, 0.25], // 5:00 ertesi gün
];

function sampleDay(hour) {
  const h = ((hour % 24) + 24) % 24 + (hour < 5 ? 24 : 0);
  for (let i = 0; i < DAY_KEYS.length - 1; i++) {
    const a = DAY_KEYS[i], b = DAY_KEYS[i + 1];
    if (h >= a[0] && h <= b[0]) {
      const t = (h - a[0]) / (b[0] - a[0]);
      return {
        top: new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), t),
        horizon: new THREE.Color(a[2]).lerp(new THREE.Color(b[2]), t),
        sun: new THREE.Color(a[3]).lerp(new THREE.Color(b[3]), t),
        ambient: a[4] + (b[4] - a[4]) * t,
        night: THREE.MathUtils.smoothstep(hour, 18.5, 19.5) - THREE.MathUtils.smoothstep(hour, 5.0, 6.0),
      };
    }
  }
  return sampleDay(5);
}

// Gökyüzü kubbesi (gradyan + güneş halesi)
function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
        float s = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(s, 6.0) * 0.25 + pow(s, 400.0) * 3.0);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  mesh.frustumCulled = false;
  return mesh;
}

// Yağmur: sabit sayıda çizgi, kamera etrafında geri sarılır
function createRain(count) {
  const positions = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  const geo = new THREE.BufferGeometry();
  const box = 60;
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * box, y = Math.random() * 30, z = (Math.random() - 0.5) * box;
    positions.set([x, y, z, x, y - 0.6, z], i * 6);
    speeds[i] = 18 + Math.random() * 8;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xbfd6e6, transparent: true, opacity: 0.35, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = count > 0;
  return { lines, positions, speeds, box, count };
}

export function createGraphics({ renderer, scene, camera, quality = 'medium' }) {
  let q = QUALITY[quality];
  let wetness = 0;
  let timeOfDay = 12;

  // Renderer ayarları
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));

  // Yansıma ortamı (PBR için kritik)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = q.envIntensity;

  // Gökyüzü ve sis
  const sky = createSky();
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0xbfe0f5, q.fogDensity);

  // Işıklar
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a3328, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = q.shadows;
  sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  setShadowExtent(q.shadowExtent);
  scene.add(sun);
  scene.add(sun.target);

  function setShadowExtent(ext) {
    const c = sun.shadow.camera;
    c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext;
    c.near = 1; c.far = 300;
    c.updateProjectionMatrix();
  }

  // Yol ıslaklığı için paylaşılan malzeme
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.85, metalness: 0.0 });

  // Yağmur
  let rain = createRain(q.rain);
  scene.add(rain.lines);

  // Ağaçlar (InstancedMesh)
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.2, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.6, 1);
  crownGeo.translate(0, 3.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.8, flatShading: true });
  const groups = [];

  function buildRoadside(points, perSide = 0) {
    // Eski ağaç gruplarını temizle
    groups.forEach(g => { scene.remove(g.trunks); scene.remove(g.crowns); g.trunks.dispose(); g.crowns.dispose(); });
    groups.length = 0;
    const count = perSide || Math.floor(q.trees / 2);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
    trunks.castShadow = q.shadows; crowns.castShadow = q.shadows;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), tangent = new THREE.Vector3(), side = new THREE.Vector3(), s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * (points.length - 1));
      const a = points[idx], b = points[idx + 1];
      tangent.subVectors(b, a).normalize();
      side.crossVectors(tangent, up).normalize();
      const dist = (7 + Math.random() * 18) * (Math.random() < 0.5 ? -1 : 1);
      p.copy(a).addScaledVector(side, dist);
      const sc = 0.8 + Math.random() * 0.6;
      s.set(sc, sc * (0.9 + Math.random() * 0.3), sc);
      m.compose(p, new THREE.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI * 2), s);
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    scene.add(trunks, crowns);
    groups.push({ trunks, crowns });
  }

  // Gündüz/gece döngüsü
  function setTimeOfDay(hour) {
    timeOfDay = hour;
    const s = sampleDay(hour);
    const sunAngle = ((hour - 6) / 12) * Math.PI; // 6:00 doğuş, 18:00 batış
    const elev = Math.sin(sunAngle);
    const dir = new THREE.Vector3(Math.cos(sunAngle) * 0.6, Math.max(elev, -0.2), -0.8).normalize();
    sky.material.uniforms.uTop.value.copy(s.top);
    sky.material.uniforms.uHorizon.value.copy(s.horizon);
    sky.material.uniforms.uSunColor.value.copy(s.sun);
    sky.material.uniforms.uSunDir.value.copy(dir);
    sun.color.copy(s.sun);
    sun.intensity = Math.max(0, elev) * 2.6 + 0.02;
    hemi.intensity = 0.25 + s.ambient * 0.5;
    scene.fog.color.copy(s.horizon);
    renderer.toneMappingExposure = 0.9 + s.ambient * 0.25;
    lampLights.forEach(l => { l.intensity = s.night * 1.2; });
    headlightMats.forEach(m => { m.emissiveIntensity = s.night * 2.5; });
    sun.userData.dir = dir;
  }

  // Yoldaki sokak lambaları (gece yanar)
  const lampLights = [];

  function setWeather({ wetness: w = 0, rainAmount } = {}) {
    wetness = THREE.MathUtils.clamp(w, 0, 1);
    roadMat.roughness = THREE.MathUtils.lerp(0.85, 0.22, wetness);
    roadMat.color.setHex(0x3a3d40).multiplyScalar(1 - wetness * 0.35);
    roadMat.envMapIntensity = 0.4 + wetness * 1.4;
    if (rainAmount !== undefined) rain.lines.material.opacity = 0.35 * THREE.MathUtils.clamp(rainAmount, 0, 1);
    scene.fog.density = q.fogDensity * (1 + wetness * 0.8);
  }

  // Otobüs malzemeleri: GLB içindeki malzeme adlarına göre (zafer_yolu_otobus.glb uyumlu)
  const headlightMats = [];
  const busWheels = [];
  function applyBus(root) {
    root.traverse(obj => {
      if (!obj.isMesh) return;
      obj.castShadow = q.shadows;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const next = mats.map(old => {
        const n = (old.name || '').toLowerCase();
        const base = old.color ? old.color.clone() : new THREE.Color(0xffffff);
        if (n === 'body') {
          return new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.45, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.08 });
        }
        if (n === 'accent') {
          return new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.1 });
        }
        if (n === 'glass') {
          return new THREE.MeshPhysicalMaterial({ color: 0x0a1218, roughness: 0.05, metalness: 0.2, envMapIntensity: 2.0, clearcoat: 1.0 });
        }
        if (n === 'rim') {
          return new THREE.MeshStandardMaterial({ color: base, roughness: 0.3, metalness: 0.85 });
        }
        if (n === 'tire') {
          return new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.92 });
        }
        if (n === 'light') {
          const m = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe9a0, emissiveIntensity: 0, roughness: 0.2 });
          headlightMats.push(m);
          return m;
        }
        return old;
      });
      obj.material = Array.isArray(obj.material) ? next : next[0];
      if (obj.parent && obj.parent.name && obj.parent.name.startsWith('Wheel_')) busWheels.push(obj.parent);
      else if (obj.name && obj.name.startsWith('Wheel_')) busWheels.push(obj);
    });
    return root;
  }

  // Tekerlek dönüşü: pivot tekerlek merkezi, silindir X ekseninde
  function spinWheels(speedMs, dt, radius = 0.5) {
    const delta = (speedMs / radius) * dt;
    busWheels.forEach(w => { w.rotation.x += delta; });
  }

  // Otomatik kalite: FPS düşükse kademeli düşür
  let fpsAvg = 60, lowTime = 0, highTime = 0;
  const order = ['low', 'medium', 'high'];
  function autoQuality(dt) {
    const fps = 1 / Math.max(dt, 1e-3);
    fpsAvg = fpsAvg * 0.95 + fps * 0.05;
    const idx = order.indexOf(quality);
    if (fpsAvg < 38) { lowTime += dt; highTime = 0; }
    else if (fpsAvg > 58) { highTime += dt; lowTime = 0; }
    else { lowTime = 0; highTime = 0; }
    if (lowTime > 2 && idx > 0) { lowTime = 0; setQuality(order[idx - 1]); }
    if (highTime > 10 && idx < order.length - 1) { highTime = 0; setQuality(order[idx + 1]); }
  }

  function setQuality(name) {
    if (!QUALITY[name] || name === quality) return;
    quality = name; q = QUALITY[name];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
    sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    sun.shadow.map && sun.shadow.map.dispose();
    sun.shadow.map = null;
    setShadowExtent(q.shadowExtent);
    scene.environmentIntensity = q.envIntensity;
    scene.fog.density = q.fogDensity * (1 + wetness * 0.8);
    rain.lines.visible = q.rain > 0;
    if (q.rain !== rain.count) {
      scene.remove(rain.lines); rain.lines.geometry.dispose(); rain.lines.material.dispose();
      rain = createRain(q.rain); scene.add(rain.lines);
    }
    setWeather({ wetness });
    setTimeOfDay(timeOfDay);
  }

  function setTarget(pos) {
    sun.target.position.copy(pos);
    if (sun.userData.dir) sun.position.copy(pos).addScaledVector(sun.userData.dir, 120);
  }

  let rainCam = new THREE.Vector3();
  function update(dt, speedMs = 0) {
    autoQuality(dt);
    spinWheels(speedMs, dt);
    if (rain.count > 0 && rain.lines.visible) {
      rainCam.copy(camera.position);
      const P = rain.positions;
      for (let i = 0; i < rain.count; i++) {
        const k = i * 6;
        const dy = -rain.speeds[i] * dt;
        P[k + 1] += dy; P[k + 4] += dy;
        if (P[k + 1] < rainCam.y - 2) {
          const x = rainCam.x + (Math.random() - 0.5) * rain.box;
          const z = rainCam.z + (Math.random() - 0.5) * rain.box;
          const y = rainCam.y + 10 + Math.random() * 20;
          P[k] = x; P[k + 1] = y; P[k + 2] = z;
          P[k + 3] = x; P[k + 4] = y - 0.6; P[k + 5] = z;
        }
      }
      rain.lines.geometry.attributes.position.needsUpdate = true;
    }
    sky.position.copy(camera.position);
  }

  // Başlangıç durumu
  setTimeOfDay(12);
  setWeather({ wetness: 0, rainAmount: 0 });

  function dispose() {
    pmrem.dispose();
    envTex.dispose();
    roadMat.dispose();
    trunkGeo.dispose(); crownGeo.dispose(); trunkMat.dispose(); crownMat.dispose();
    groups.forEach(g => { scene.remove(g.trunks, g.crowns); g.trunks.dispose(); g.crowns.dispose(); });
    scene.remove(rain.lines); rain.lines.geometry.dispose(); rain.lines.material.dispose();
    scene.remove(sky, hemi, sun, sun.target);
    sky.geometry.dispose(); sky.material.dispose();
    scene.environment = null;
  }

  return {
    get quality() { return quality; },
    applyBus,
    buildRoadside,
    setTimeOfDay,
    setWeather,
    setTarget,
    setQuality,
    update,
    dispose,
    roadMaterial: roadMat,
    lampLights,
  };
}

// GLB otobüs modelini yükler, gölge ve malzemeleri hazır döndürür
export function loadBusModel(scene, url) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(url, gltf => {
      const root = gltf.scene;
      root.name = 'Bus';
      scene.add(root);
      resolve(root);
    }, undefined, reject);
  });
}

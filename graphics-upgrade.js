/* =====================================================================
 * graphics-upgrade.js  —  Otobüs simülatörü AAA render yükseltmesi
 * Oyun mantığına (fizik, kontroller, döngü) DOKUNMAZ; yalnızca render katmanı.
 *
 * 0) importmap (index.html) — "three/addons/" tanımı şart:
 *    { "imports": { "three": ".../three.module.js", "three/addons/": ".../examples/jsm/" } }
 *    Renderer'ı  antialias:false, powerPreference:'high-performance'  ile oluştur (SMAA var).
 *
 * 1) Renderer + sahne + GLB yüklendikten SONRA tek sefer:
 *      import { initGraphics } from './graphics-upgrade.js';
 *      const gfx = initGraphics({ renderer, scene, camera, bus: gltf.scene,
 *                                 road: roadMesh, roadRepeat: [150,150], quality: 'high' });
 *
 * 2) Mevcut döngüde SADECE şu iki satır değişir (mantık satırlarına dokunma):
 *      renderer.render(scene, camera);   →   gfx.update(bus.position); gfx.render();
 *
 * 3) Mevcut resize işleyicinin sonuna:   gfx.resize(innerWidth, innerHeight);
 * ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ---------------------------------------------------------------- 0. Sabitler */
const SUN_DIR = new THREE.Vector3(0.55, 0.62, 0.35).normalize(); // güneş yönü (gökyüzü + ışık + env aynı)
const SKY = {
  zenith: new THREE.Color(0x2f6fd6),
  horizon: new THREE.Color(0xbcd4ec), // FogExp2 rengi ile BİREBİR aynı olmalı
  ground: new THREE.Color(0x8a8f86),
};
const SHADOW_R = 45;          // gölge frustum yarıçapı (m) — otobüs çevresi
const SHADOW_MAP = 4096;

/* ---------------------------------------------------------------- 1. Renderer */
export function setupRenderer(renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;               // ACES'i grade pass'i yapıyor (çift tonemap olmasın)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Cam (transmission) ikinci geçişi ucuzlat: yeni three sürümlerinde mevcut
  if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = 0.5;
}

/* ------------------------------------------------- 2. Gökyüzü + Sis + Ortam haritası */
function makeSkyMesh() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    uniforms: {
      zenith: { value: SKY.zenith }, horizon: { value: SKY.horizon },
      ground: { value: SKY.ground }, sunDir: { value: SUN_DIR },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.9999; // her zaman en arkada, far-plane'e takılmaz
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir; uniform vec3 zenith, horizon, ground, sunDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = h > 0.0 ? mix(horizon, zenith, pow(clamp(h,0.0,1.0), 0.45))   // atmosferik gradyan
                           : mix(horizon, ground, pow(clamp(-h*4.0,0.0,1.0), 0.6));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += vec3(1.0,0.85,0.6) * pow(s, 8.0) * 0.25;   // Mie benzeri hale
        col += vec3(1.0,0.95,0.8) * pow(s, 900.0) * 12.0; // güneş diski (HDR>1 → bloom yakalar)
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -1;
  return mesh;
}

export function createSky(scene) {
  const mesh = makeSkyMesh();
  scene.add(mesh);
  scene.background = null;
  scene.fog = new THREE.FogExp2(SKY.horizon.clone(), 0.002); // ufuk rengiyle eşleşir, zemin kenarını gizler
  return { mesh };
}

export function createEnvironment(renderer, scene) {
  // Prosedürel HDR ortam: aynı gökyüzü shader'ı → PMREM → doğru yansımalar
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(makeSkyMesh());
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 0.7;
  pmrem.dispose();
}

/* ------------------------------------------------------------------ 3. Işıklar */
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export function createLighting(scene) {
  const sun = new THREE.DirectionalLight(0xfff1d6, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  const c = sun.shadow.camera;
  c.left = -SHADOW_R; c.right = SHADOW_R; c.top = SHADOW_R; c.bottom = -SHADOW_R;
  c.near = 1; c.far = 220;                       // frustum sadece otobüs çevresi → maksimum çözünürlük
  sun.shadow.bias = -0.00005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x9ec9ff, 0x4b4033, 0.45); // gökyüzü mavisi / zemin kahvesi bounce
  scene.add(hemi);
  return { sun, hemi };
}

// Her karede çağır: gölge frustum'u otobüsü takip eder, texel-snap ile titreme (shimmer) yok
export function updateSun(sun, target) {
  const texel = (2 * SHADOW_R) / SHADOW_MAP;
  _r.crossVectors(UP, SUN_DIR).normalize();
  _u.crossVectors(SUN_DIR, _r).normalize();
  const x = Math.round(target.dot(_r) / texel) * texel;
  const y = Math.round(target.dot(_u) / texel) * texel;
  const z = target.dot(SUN_DIR);
  _p.set(0, 0, 0).addScaledVector(_r, x).addScaledVector(_u, y).addScaledVector(SUN_DIR, z);
  sun.target.position.copy(_p);
  sun.position.copy(_p).addScaledVector(SUN_DIR, 100);
  sun.target.updateMatrixWorld();
}

/* ------------------------------------------------------- 4. Asfalt (prosedürel PBR) */
function tileNoise(size, cells, seed) { // dikişsiz (wrap'li) value-noise
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
    const ya = (y0 % cells) * cells, yb = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
      const xa = x0 % cells, xb = (x0 + 1) % cells;
      const top = g[ya + xa] + (g[ya + xb] - g[ya + xa]) * sx;
      const bot = g[yb + xa] + (g[yb + xb] - g[yb + xa]) * sx;
      out[y * size + x] = top + (bot - top) * sy;
    }
  }
  return out;
}

export function createAsphaltMaterial({ renderer, repeat = [150, 150] } = {}) {
  const N = 256, a = tileNoise(N, 8, 11), b = tileNoise(N, 32, 23), c = tileNoise(N, 128, 37);
  const h = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.25 + b[i] * 0.35 + c[i] * 0.4; // iri taneli agrega
  const nrm = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4), S = 3.0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xl = h[y * N + ((x - 1 + N) % N)], xr = h[y * N + ((x + 1) % N)];
    const yu = h[((y - 1 + N) % N) * N + x], yd = h[((y + 1) % N) * N + x];
    let nx = (xl - xr) * S, ny = (yu - yd) * S, nz = 1; const l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4;
    nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
    const r = Math.min(1, Math.max(0, 0.72 + (h[y * N + x] - 0.5) * 0.5 + (a[y * N + x] - 0.5) * 0.25)); // speküler kırılma
    rgh[i] = rgh[i + 1] = rgh[i + 2] = r * 255; rgh[i + 3] = 255;
  }
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() ?? 8;
  const mk = (data) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); // veri dokusu: sRGB değil
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = Math.min(8, maxAniso);
    t.repeat.set(repeat[0], repeat[1]); t.needsUpdate = true;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    color: 0x303236, metalness: 0, roughness: 1,
    roughnessMap: mk(rgh), normalMap: mk(nrm), normalScale: new THREE.Vector2(1.4, 1.4),
  });
}

/* --------------------------------------------------- 5. Otobüs GLB materyal yükseltmesi */
const GLASS_RE = /glass|window|windshield|windscreen|cam\b|pencere/i;
const RUBBER_RE = /tire|tyre|rubber|wheel|lastik|jant/i;
const LIGHT_RE = /head|lamp|light|far\b|stop|tail|signal/i;
const BODY_RE = /body|paint|kaporta|exterior|chassis|karoser/i;

export function upgradeBus(root, { renderer } = {}) {
  const volume = new Map(), box = new THREE.Box3(), sz = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = true; o.castShadow = true; o.receiveShadow = true;
    box.setFromObject(o).getSize(sz);
    for (const m of [].concat(o.material)) volume.set(m, (volume.get(m) || 0) + sz.x * sz.y * sz.z);
  });
  // İsimle eşleşme yoksa: cam/lastik olmayan en büyük hacimli materyal = kaporta
  let fallback = null, best = 0;
  for (const [m, v] of volume) {
    if (GLASS_RE.test(m.name) || RUBBER_RE.test(m.name) || m.transparent) continue;
    if (v > best) { best = v; fallback = m; }
  }
  const hasNamedBody = [...volume.keys()].some((m) => BODY_RE.test(m.name));
  const cache = new Map();
  const convert = (m) => {
    if (cache.has(m)) return cache.get(m);
    let out = m;
    if (GLASS_RE.test(m.name) || (m.transparent && m.opacity < 0.95)) {
      out = new THREE.MeshPhysicalMaterial({
        color: 0xffffff, transmission: 1.0, ior: 1.52, thickness: 0.05, roughness: 0.0, metalness: 0,
        opacity: 1.0, transparent: true, attenuationColor: new THREE.Color(0xcfe8e4), attenuationDistance: 2.0,
        side: THREE.FrontSide, name: m.name,
      });
    } else if (hasNamedBody ? BODY_RE.test(m.name) : m === fallback) {
      out = new THREE.MeshPhysicalMaterial({ // otomotiv boyası
        color: m.color, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, aoMap: m.aoMap,
        clearcoat: 1.0, clearcoatRoughness: 0.1, metalness: 0.6, roughness: 0.3, name: m.name,
      });
    } else if (RUBBER_RE.test(m.name)) {
      m.roughness = 0.9; m.metalness = 0;
    } else if (LIGHT_RE.test(m.name) && m.emissive) { // farlar HDR>1 parlar → bloom yakalar
      if (m.emissive.getHex() === 0) m.emissive.copy(m.color);
      m.emissiveIntensity = 4.0;
    }
    cache.set(m, out);
    return out;
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
  });
}

/* ------------------------------------------------ 6. InstancedMesh (draw-call azaltma) */
// SADECE statik nesneler için (ağaç, tabela, şerit...). Hareketli nesnelere filtreyle dokunma!
// 'root' dünya matrisi birim olan bir kök olmalı (genelde scene).
const STATIC_RE = /tree|sign|pole|lamp|cone|line|dash|marking|bush|rock|barrier|agac|tabela|direk/i;

export function instanceDuplicates(root, { minCount = 4, filter = (o) => STATIC_RE.test(o.name) } = {}) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !filter(o)) return;
    const k = o.geometry.uuid + '|' + o.material.uuid;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  });
  let removed = 0;
  for (const list of groups.values()) {
    if (list.length < minCount) continue;
    const f = list[0];
    const im = new THREE.InstancedMesh(f.geometry, f.material, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m.matrixWorld));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = f.castShadow; im.receiveShadow = f.receiveShadow;
    im.computeBoundingSphere?.(); im.computeBoundingBox?.(); // doğru frustum culling
    im.frustumCulled = true;
    root.add(im);
    list.forEach((m) => m.removeFromParent());
    removed += list.length - 1;
  }
  return removed; // kazanılan draw-call sayısı
}

/* ------------------------------------------------------- 7. Post-processing zinciri */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, exposure: { value: 0.95 }, contrast: { value: 0.35 }, saturation: { value: 1.08 }, vignette: { value: 0.18 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float exposure, contrast, saturation, vignette; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); } // ACES filmic (Narkowicz)
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb * exposure;      // lineer HDR
      c = aces(c);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation);
      c *= mix(vec3(0.92,1.02,1.07), vec3(1.07,1.0,0.90), smoothstep(0.15, 0.75, l)); // gölge=teal, ışık=turuncu
      c = mix(c, c*c*(3.0-2.0*c), contrast);                  // S-eğrisi kontrast
      vec2 q = vUv - 0.5; c *= 1.0 - vignette * dot(q,q) * 2.2;
      gl_FragColor = vec4(c, 1.0);                            // lineer çıkış → OutputPass sRGB'ye çevirir
    }`,
};

export function createComposer(renderer, scene, camera, { quality = 'high' } = {}) {
  const w = window.innerWidth, h = window.innerHeight, pr = renderer.getPixelRatio();
  const composer = new EffectComposer(renderer); // varsayılan HalfFloat hedef → HDR bloom için şart
  composer.setPixelRatio(pr); composer.setSize(w, h);

  composer.addPass(new RenderPass(scene, camera));

  const ssao = new SSAOPass(scene, camera, w, h);     // temas gölgeleri (lastik/asfalt, bina/çim)
  ssao.kernelRadius = 1.2; ssao.minDistance = 0.0006; ssao.maxDistance = 0.06; // camera near/far'a göre ince ayar
  composer.addPass(ssao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.6, 0.95); // strength, radius, threshold (HDR)
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());                 // tonemap=None → sadece sRGB dönüşümü
  composer.addPass(new SMAAPass(w * pr, h * pr));     // AA, sRGB uzayında (son pass)

  const setQuality = (q) => {
    ssao.enabled = q !== 'low';
    bloom.strength = q === 'low' ? 0.25 : 0.35;
    if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = q === 'low' ? 0.35 : 0.5;
  };
  setQuality(quality);
  return { composer, ssao, bloom, grade, setQuality };
}

/* --------------------------------------------------------------- 8. Tek giriş noktası */
export function initGraphics({ renderer, scene, camera, bus = null, road = null, roadRepeat = [150, 150], instanceFilter, quality = 'high' }) {
  setupRenderer(renderer);
  const sky = createSky(scene);
  createEnvironment(renderer, scene);
  const { sun } = createLighting(scene);

  if (bus) upgradeBus(bus, { renderer });
  if (road) {
    road.material = createAsphaltMaterial({ renderer, repeat: roadRepeat });
    road.receiveShadow = true;
  }
  const savedDrawCalls = instanceDuplicates(scene, { filter: instanceFilter });
  scene.traverse((o) => { if (o.isMesh && o !== sky.mesh) o.frustumCulled = true; });

  const fx = createComposer(renderer, scene, camera, { quality });
  const target = new THREE.Vector3();

  return {
    ...fx, sun, savedDrawCalls,
    update(busPosition) {                // oyun mantığı değil: sadece görsel takip
      sky.mesh.position.copy(camera.position);
      updateSun(sun, target.copy(busPosition));
    },
    render() { fx.composer.render(); },  // renderer.render(scene, camera) yerine
    resize(w, h) {                       // mevcut resize işleyicinin sonuna ekle
      fx.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      fx.composer.setSize(w, h);
    },
  };
}

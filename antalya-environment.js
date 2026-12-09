/* =====================================================================
 * antalya-environment.js — Antalya yol çevresi + şehir unsurları (prosedürel, harici model YOK)
 *
 * KULLANIM (graphics-upgrade.js'ten SONRA):
 *   import { AntalyaEnvironment } from './antalya-environment.js';
 *   const env = new AntalyaEnvironment(scene, { quality: 'high' });
 *   // döngüde (gfx.update'ten önce/sonra fark etmez):   env.update(bus.position);
 *   env.setNight(0..1);   env.setQuality('medium');   env.zoneAt(s).z.tr   // HUD için bölge adı
 *
 * YOL EKSENİ: varsayılan düz yol, -Z yönünde (s = -z). Kendi rotan/eğrin varsa:
 *   new AntalyaEnvironment(scene, { path: (s)=>({x,z,tx,tz,y}), getS: (pos)=>rotadaKatedilenMesafe(pos) })
 *   tx,tz = birim teğet. Yol yarı genişliği 6 m varsayılır (roadHalfWidth).
 *
 * PERFORMANS: tüm unsurlar vertex-color'lı birleştirilmiş geometri + InstancedMesh (varlık başına 1 draw-call).
 * Yol boyunca 120 m'lik parçalar (chunk) tohumlu rastgelelikle üretilir; sadece oyuncunun önünde/arkasındaki
 * pencere çizilir. Gölge sadece 70 m yakındaki nesneler için ayrı "proxy" instance'lardan atılır.
 * ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================ ANALİZ KATALOĞU ============================
 * Antalya'da yol çevresinde karşılaşılan unsurların gruplanmış envanteri ve oyundaki karşılıkları. */
export const ANTALYA_CATALOG = [
  { id: 'palm', tr: 'Palmiye (Washingtonia/Phoenix)', zones: ['coast', 'city', 'oldtown'], assets: ['palm'], note: 'Sahil bulvarı ve park kenarlarının simgesi' },
  { id: 'citrus', tr: 'Portakal/turunç ağacı', zones: ['city', 'orchard'], assets: ['orange'], note: 'Cadde ağacı olarak şehirde, bahçe olarak kırsalda' },
  { id: 'pine', tr: 'Kızılçam (Pinus brutia)', zones: ['forest'], assets: ['pine'], note: 'Toros eteği ve Kemer yönü yollarının ana ormanı' },
  { id: 'olive-cypress', tr: 'Zeytin ve servi', zones: ['orchard', 'forest'], assets: ['olive', 'cypress'], note: 'Rüzgâr perdesi ve bahçe sınırı' },
  { id: 'flowers', tr: 'Zakkum ve begonvil', zones: ['city', 'coast', 'oldtown'], assets: ['oleander', 'bougain'], note: 'Refüj/jardiniyer çiçeklenmesi' },
  { id: 'apartments', tr: 'Apartman blokları + çatı güneş enerjili su ısıtıcı', zones: ['city', 'coast'], assets: ['apt4', 'apt6', 'apt8'], note: 'Balkonlu 4-8 katlı bloklar; çatıda tank+kolektör çok yaygın' },
  { id: 'hotels', tr: 'Otel kuleleri', zones: ['coast'], assets: ['hotel'], note: 'Konyaaltı/Lara aksı' },
  { id: 'villa', tr: 'Kırmızı kiremitli villa/çiftlik evi', zones: ['coast', 'orchard'], assets: ['villa'], note: '' },
  { id: 'oldtown', tr: 'Kaleiçi Osmanlı evleri', zones: ['oldtown'], assets: ['oldHouse'], note: 'Cumbalı, ahşap kirişli' },
  { id: 'shops', tr: 'Dükkân sırası (tente)', zones: ['city'], assets: ['shops'], note: '' },
  { id: 'mosque', tr: 'Cami + minare', zones: ['city'], assets: ['mosque'], note: '' },
  { id: 'landmarks', tr: 'Hadrian Kapısı, Yivli Minare, Saat Kulesi', zones: ['oldtown'], assets: ['hadrian', 'yivli', 'clock'], note: 'Kaleiçi çevresi simge yapılar' },
  { id: 'greenhouse', tr: 'Seralar', zones: ['orchard'], assets: ['greenhouse'], note: 'Antalya\'nın tarım peyzajı' },
  { id: 'beach', tr: 'Kumsal, deniz, şemsiyeler', zones: ['coast'], assets: ['sand', 'sea', 'umbrella'], note: '' },
  { id: 'mountains', tr: 'Toros ve Beydağları fonu (karlı zirveler)', zones: ['all'], assets: ['mountains'], note: 'Uzak arka plan' },
  { id: 'signs', tr: 'Trafik levhaları (kahverengi turistik, mavi yön, yeşil şehirlerarası)', zones: ['all'], assets: ['signRound', 'signBrown', 'signBlue', 'signGreen'], note: '' },
  { id: 'lights', tr: 'Aydınlatma, trafik ışığı, yaya geçidi, üst geçit', zones: ['city', 'oldtown', 'coast'], assets: ['lamp', 'trafficLight', 'zebra', 'overpass'], note: 'Gece emissive + bloom' },
  { id: 'tram', tr: 'Tramvay katener direkleri ve hat teli', zones: ['city'], assets: ['tramPole', 'wire'], note: '' },
  { id: 'street', tr: 'Otobüs durağı, büfe, meyve tezgâhı, akaryakıt, reklam panosu, bayrak', zones: ['city', 'orchard'], assets: ['busstop', 'kiosk', 'stand', 'gas', 'billboard', 'flagPole'], note: '' },
  { id: 'road', tr: 'Kaldırım, çizgiler, korkuluk, km taşı, kaya', zones: ['all'], assets: ['sidewalk', 'dash', 'edgeLine', 'guardrail', 'kmPost', 'rock'], note: '' },
];

/* ============================ GEOMETRİ YARDIMCILARI ============================ */
const v3a = new THREE.Vector3(), v3b = new THREE.Vector3(), qa = new THREE.Quaternion(), ea = new THREE.Euler(), ma = new THREE.Matrix4(), ca = new THREE.Color();
function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  ma.compose(v3a.set(...pos), qa.setFromEuler(ea.set(...rot)), v3b.set(...scl)); g.applyMatrix4(ma);
  ca.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = ca.r; a[i * 3 + 1] = ca.g; a[i * 3 + 2] = ca.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const box = (w, h, d, c, p, r, s) => part(new THREE.BoxGeometry(w, h, d), c, p, r, s);
const cyl = (rt, rb, h, c, p, seg = 8, r, s) => part(new THREE.CylinderGeometry(rt, rb, h, seg), c, p, r, s);
const ico = (rad, c, p, s, det = 1) => part(new THREE.IcosahedronGeometry(rad, det), c, p, [0, 0, 0], s);
const mrg = (arr) => mergeGeometries(arr.flat(), false);
const PI = Math.PI;

/* ============================ VARLIKLAR ============================
 * Yerel eksen: +Z = nesnenin "ön yüzü" (yola bakar). shadow: yakın gölge; tint: instance rengi; decal: yola yapışık. */
const floorsBuilding = (floors, W = 12, D = 14) => () => {
  const H = floors * 3, p = [box(W, H, D, '#ffffff', [0, H / 2, 0])];
  for (let f = 0; f < floors; f++) for (let c = 0; c < 4; c++) {
    const x = -4.5 + c * 3, y = 1.7 + f * 3;
    p.push(box(1.3, 1.5, 0.06, '#324a5f', [x, y, D / 2 + 0.02]));
    if (c % 2 === 0) p.push(box(2.6, 0.14, 1.2, '#cfcabd', [x, y - 0.85, D / 2 + 0.6]), box(2.6, 0.9, 0.05, '#aeb4b9', [x, y - 0.35, D / 2 + 1.15]));
  }
  p.push(box(W + 0.5, 0.35, D + 0.5, '#c9c4b8', [0, H + 0.17, 0]), box(2.8, 2.2, 2.8, '#d8d4cb', [-3.5, H + 1.4, -3]),
    cyl(0.5, 0.5, 1.4, '#eef0f2', [3.5, H + 0.95, -2], 10, [0, 0, PI / 2]), cyl(0.5, 0.5, 1.4, '#eef0f2', [1.0, H + 0.95, -2], 10, [0, 0, PI / 2]),
    box(1.8, 0.06, 1.3, '#1f3a5f', [2.2, H + 1.2, -4], [-0.5, 0, 0])); // güneş enerjili su ısıtıcı: tank + kolektör
  return mrg(p);
};

const ASSETS = {
  /* --- bitki örtüsü --- */
  palm: { shadow: true, build() {
    const p = [cyl(0.18, 0.3, 7, '#8b7a63', [0, 3.5, 0]), ico(0.55, '#3f7d2c', [0, 7.1, 0], [1, 0.7, 1], 0)];
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; p.push(box(3.2, 0.04, 0.45, '#3f7d2c', [Math.cos(a) * 1.5, 6.95, Math.sin(a) * 1.5], [0, -a, -0.4])); }
    return mrg(p); } },
  pine: { shadow: true, build: () => mrg([cyl(0.15, 0.28, 5, '#6b4a32', [0, 2.5, 0], 6), ico(2.1, '#2f5d2a', [0, 5.4, 0], [1, 0.7, 1], 0),
    ico(1.5, '#386d31', [0.9, 6.6, 0.3], [1, 0.8, 1], 0), ico(1.3, '#2c5827', [-0.8, 6.2, -0.5], [1, 0.8, 1], 0)]) },
  cypress: { shadow: true, build: () => mrg([cyl(0.12, 0.2, 1, '#5a3d26', [0, 0.5, 0], 6), cyl(0, 0.95, 7, '#1f4a2a', [0, 4, 0])]) },
  orange: { shadow: true, build() {
    const p = [cyl(0.12, 0.17, 1.4, '#5a3d26', [0, 0.7, 0], 6), ico(1.25, '#3d8a2e', [0, 2.2, 0], [1, 0.9, 1])];
    for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 1.7 + ((i * 37) % 10) / 10; p.push(ico(0.13, '#ff8c1a', [Math.cos(a) * 1.1, y, Math.sin(a) * 1.1], [1, 1, 1], 0)); }
    return mrg(p); } },
  olive: { shadow: true, build: () => mrg([cyl(0.2, 0.32, 1.6, '#7a6f5a', [0, 0.8, 0], 6, [0, 0, 0.12]), ico(1.5, '#7d8f63', [0, 2.1, 0], [1.3, 0.8, 1.3], 0), ico(1, '#6f8458', [0.9, 1.8, 0.3], [1, 0.8, 1], 0)]) },
  oleander: { build() {
    const p = [ico(0.75, '#2d6a3a', [0, 0.55, 0], [1.4, 0.9, 1.4])];
    for (let i = 0; i < 6; i++) p.push(ico(0.13, i % 2 ? '#f6e3ea' : '#e91e8c', [Math.cos(i * 1.05) * 0.9, 0.8 + (i % 3) * 0.12, Math.sin(i * 1.05) * 0.9], [1, 1, 1], 0));
    return mrg(p); } },
  bougain: { build() {
    const p = [ico(0.8, '#2f7a3a', [0, 0.6, 0], [1.5, 1, 1.5])];
    for (let i = 0; i < 8; i++) p.push(ico(0.28, i % 3 ? '#d81b60' : '#8e24aa', [Math.cos(i * 0.8) * 0.95, 0.7 + (i % 4) * 0.15, Math.sin(i * 0.8) * 0.95], [1, 0.8, 1], 0));
    return mrg(p); } },
  rock: { tint: true, build: () => mrg([ico(1.2, '#ffffff', [0, 0.6, 0], [1.2, 0.8, 1], 1), ico(0.7, '#e8e8e8', [0.9, 0.3, 0.4], [1, 0.7, 1], 0)]) },

  /* --- aydınlatma, tabela, sinyalizasyon --- */
  lamp: { shadow: true, build: () => mrg([cyl(0.07, 0.11, 8, '#555a60', [0, 4, 0], 6), box(0.08, 0.08, 1.9, '#555a60', [0, 8, 0.9])]) },
  lampHead: { glow: true, mat: () => new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe2a0, emissiveIntensity: 0.4 }), build: () => box(0.28, 0.1, 0.7, '#fff3c4', [0, 7.93, 1.7]) },
  tramPole: { build: () => mrg([cyl(0.09, 0.13, 7.5, '#6b7075', [0, 3.75, 0], 6), box(0.07, 0.07, 4, '#6b7075', [0, 6.8, 2])]) },
  wire: { build: () => box(0.03, 0.03, 30, '#222222', [0, 6.5, 0]) },
  signPole: { build: () => cyl(0.04, 0.04, 2.8, '#8a8f94', [0, 1.4, 0], 6) },
  signRound: { build: () => mrg([cyl(0.42, 0.42, 0.04, '#d62828', [0, 2.9, 0.03], 20, [PI / 2, 0, 0]), cyl(0.32, 0.32, 0.045, '#ffffff', [0, 2.9, 0.04], 20, [PI / 2, 0, 0])]) },
  signBrown: { build: () => mrg([box(1.4, 0.8, 0.05, '#ffffff', [0, 2.9, 0.03]), box(1.3, 0.7, 0.055, '#6b3f1d', [0, 2.9, 0.035])]) },
  signBlue: { build: () => mrg([box(1.4, 0.8, 0.05, '#ffffff', [0, 2.9, 0.03]), box(1.3, 0.7, 0.055, '#1565c0', [0, 2.9, 0.035])]) },
  signGreen: { build: () => mrg([box(2.6, 1.1, 0.05, '#ffffff', [0, 2.7, 0.03]), box(2.5, 1.0, 0.055, '#1b7a3d', [0, 2.7, 0.035])]) },
  trafficLight: { build: () => mrg([cyl(0.08, 0.1, 5, '#444444', [0, 2.5, 0], 6), box(0.08, 0.08, 3, '#444444', [0, 5, 1.5]), box(0.3, 1, 0.35, '#222222', [0, 4.6, 2.8]),
    ...[-0.2, 0.2].flatMap((x) => [ico(0.11, '#e53935', [x, 4.95, 2.8], [1, 1, 1], 0), ico(0.11, '#fdd835', [x, 4.6, 2.8], [1, 1, 1], 0), ico(0.11, '#43a047', [x, 4.25, 2.8], [1, 1, 1], 0)])]) },
  kmPost: { build: () => mrg([box(0.3, 0.9, 0.2, '#f4f4f4', [0, 0.45, 0]), box(0.3, 0.2, 0.2, '#d62828', [0, 0.95, 0])]) },
  flagPole: { build: () => mrg([cyl(0.06, 0.08, 9, '#d0d0d0', [0, 4.5, 0], 6), box(2.4, 1.6, 0.02, '#e30a17', [1.3, 8.0, 0]),
    cyl(0.4, 0.4, 0.03, '#ffffff', [0.9, 8, 0.015], 16, [PI / 2, 0, 0]), cyl(0.32, 0.32, 0.035, '#e30a17', [1.0, 8, 0.03], 16, [PI / 2, 0, 0])]) },
  billboard: { tint: true, shadow: true, build: () => mrg([cyl(0.15, 0.2, 8, '#ffffff', [-3, 4, 0], 6), cyl(0.15, 0.2, 8, '#ffffff', [3, 4, 0], 6), box(10, 4.5, 0.3, '#ffffff', [0, 9.5, 0])]) },

  /* --- yol yüzeyi (decal) ve kaldırım --- */
  dash: { decal: true, cap: 400, build: () => box(0.2, 0.01, 4, '#f2f2f2', [0, 0.02, 0]) },
  edgeLine: { decal: true, cap: 800, build: () => box(0.14, 0.01, 12, '#f2f2f2', [0, 0.02, 0]) },
  zebra: { decal: true, cap: 80, build() { const p = []; for (let i = 0; i < 12; i++) p.push(box(0.5, 0.02, 3.2, '#f2f2f2', [-5.5 + i, 0.02, 0])); return mrg(p); } },
  sidewalk: { cap: 800, build: () => box(2.2, 0.2, 12, '#c9c5bc', [0, 0.1, 0]) },
  guardrail: { cap: 800, build: () => mrg([box(0.1, 0.35, 4, '#b8bcc0', [0, 0.7, 0]), cyl(0.05, 0.05, 0.9, '#8a8f94', [0, 0.45, -1.6], 5), cyl(0.05, 0.05, 0.9, '#8a8f94', [0, 0.45, 1.6], 5)]) },
  overpass: { build() {
    const c = '#7f8c8d', p = [box(17, 0.4, 2.4, c, [0, 6, 0]), box(17, 1, 0.1, '#aeb6b8', [0, 6.7, 1.15]), box(17, 1, 0.1, '#aeb6b8', [0, 6.7, -1.15])];
    for (const x of [-8.3, 8.3]) p.push(cyl(0.3, 0.35, 6, c, [x, 3, 0]), box(2.2, 0.3, 10, c, [x, 3, 4], [0.64, 0, 0]));
    return mrg(p); } },

  /* --- sokak mobilyası --- */
  busstop: { shadow: true, build: () => mrg([box(3.4, 0.1, 1.6, '#9aa0a6', [0, 0.05, 0]), box(3.6, 0.08, 1.8, '#34495e', [0, 2.6, 0]), box(3.2, 2.2, 0.05, '#9fd3e6', [0, 1.4, -0.7]),
    box(2.2, 0.08, 0.4, '#8d6e4a', [0, 0.5, -0.45]), cyl(0.04, 0.04, 2.5, '#555555', [-1.7, 1.3, 0.7], 5), cyl(0.04, 0.04, 2.5, '#555555', [1.7, 1.3, 0.7], 5), box(0.5, 0.5, 0.05, '#1565c0', [2.1, 2.4, 0.7])]) },
  kiosk: { build: () => mrg([box(3, 2.6, 2.6, '#d7d2c8', [0, 1.3, 0]), box(2, 0.9, 0.05, '#2b4458', [0, 1.5, 1.32]), box(3.2, 0.1, 1.2, '#d35400', [0, 2.3, 1.8], [0.3, 0, 0])]) },
  stand: { build() {
    const p = [box(2.4, 0.9, 1.2, '#8d6e4a', [0, 0.45, 0]), box(2.8, 0.08, 1.7, '#2e7d32', [0, 2.4, 0.2], [0.15, 0, 0]), cyl(0.04, 0.04, 2.4, '#6b6b6b', [-1.3, 1.2, -0.5], 5), cyl(0.04, 0.04, 2.4, '#6b6b6b', [1.3, 1.2, -0.5], 5)];
    for (let i = 0; i < 4; i++) p.push(ico(0.38, i % 2 ? '#ff8c1a' : '#fdd835', [-0.8 + i * 0.55, 1.1, 0], [1, 0.8, 1], 0));
    return mrg(p); } },
  gas: { shadow: true, build() {
    const p = [box(14, 0.5, 10, '#e0e0e0', [0, 5.5, 0]), box(8, 3.5, 5, '#cfd8dc', [0, 1.75, -9])];
    for (const x of [-6, 6]) for (const z of [-4, 4]) p.push(cyl(0.25, 0.25, 5.5, '#9e9e9e', [x, 2.75, z], 6));
    for (const x of [-2.5, 2.5]) p.push(box(0.5, 1.4, 0.5, '#c0392b', [x, 0.7, 0]));
    return mrg(p); } },

  /* --- binalar (tint: instance rengi duvarları boyar) --- */
  apt4: { tint: true, shadow: true, cap: 300, build: floorsBuilding(4) },
  apt6: { tint: true, shadow: true, cap: 300, build: floorsBuilding(6) },
  apt8: { tint: true, shadow: true, cap: 300, build: floorsBuilding(8) },
  hotel: { tint: true, shadow: true, cap: 120, build() {
    const W = 42, D = 16, F = 10, H = F * 3, p = [box(W, H, D, '#ffffff', [0, H / 2, 0])];
    for (let f = 0; f < F; f++) { const y = 1.7 + f * 3; p.push(box(W - 3, 1.4, 0.06, '#2f4558', [0, y, D / 2 + 0.02]), box(W - 2, 0.16, 1.4, '#e6e1d6', [0, y - 0.85, D / 2 + 0.7])); }
    p.push(box(W + 0.6, 0.5, D + 0.6, '#d9d4c8', [0, H + 0.25, 0]), box(14, 2, 6, '#c9c4b8', [8, H + 1.5, -3]), box(10, 3.2, 5, '#e8e2d4', [0, 1.6, D / 2 + 3]));
    return mrg(p); } },
  villa: { tint: true, shadow: true, cap: 200, build: () => mrg([box(10, 4, 10, '#fff7ea', [0, 2, 0]), part(new THREE.ConeGeometry(7.8, 2.8, 4), '#b5532e', [0, 5.4, 0], [0, PI / 4, 0]),
    box(1.3, 1.5, 0.06, '#324a5f', [-3, 2.4, 5.02]), box(1.3, 1.5, 0.06, '#324a5f', [3, 2.4, 5.02]), box(1.2, 2.2, 0.06, '#6b3f1d', [0, 1.1, 5.03]), box(4, 3, 4, '#f3ead8', [7.2, 1.5, -2])]) },
  oldHouse: { tint: true, shadow: true, cap: 200, build() {
    const p = [box(7, 3, 6, '#e8dcc8', [0, 1.5, 0]), box(8, 3, 6.8, '#efe3cc', [0, 4.5, 0.4]), box(8.1, 0.18, 6.9, '#5a3d26', [0, 3.05, 0.4]), box(1.2, 2.2, 0.05, '#6b3f1d', [0, 1.1, 3.02]),
      box(9, 0.15, 4.6, '#b5532e', [0, 6.2, 2.47], [0.45, 0, 0]), box(9, 0.15, 4.6, '#b5532e', [0, 6.2, -1.67], [-0.45, 0, 0])];
    for (const x of [-3.6, -1.2, 1.2, 3.6]) p.push(box(0.18, 3, 0.12, '#5a3d26', [x, 4.5, 3.85]));
    for (const x of [-2, 2]) p.push(box(1, 1.3, 0.05, '#35485a', [x, 4.6, 3.84]));
    return mrg(p); } },
  shops: { tint: true, shadow: true, cap: 200, build() {
    const p = [box(14, 4.2, 8, '#ffffff', [0, 2.1, 0]), box(13.6, 0.6, 0.1, '#f5f0e6', [0, 3.9, 4.05]), box(14.4, 0.3, 8.4, '#b8b2a5', [0, 4.35, 0])], aw = ['#c0392b', '#d68910', '#2874a6'];
    [-4.6, 0, 4.6].forEach((x, i) => p.push(box(3.4, 2.2, 0.06, '#2b4458', [x, 1.5, 4.02]), box(3.8, 0.1, 1.5, aw[i], [x, 3.3, 4.7], [0.35, 0, 0])));
    return mrg(p); } },
  mosque: { shadow: true, cap: 60, build() {
    const p = [box(14, 8, 14, '#efe9dd', [0, 4, 0]), part(new THREE.SphereGeometry(5.5, 14, 8, 0, PI * 2, 0, PI / 2), '#8fa3a8', [0, 8, 0]), cyl(0.7, 0.85, 22, '#f2eee6', [10, 11, -5], 10),
      cyl(1.2, 1.2, 0.5, '#d9cfba', [10, 17, -5], 10), cyl(0, 0.8, 3.5, '#8d9aa0', [10, 24.5, -5], 10)];
    return mrg(p); } },
  greenhouse: { side: THREE.DoubleSide, cap: 200, build: () => mrg([part(new THREE.CylinderGeometry(6, 6, 40, 12, 1, true, PI / 2, PI), '#e9f3ee', [0, 0, 0], [PI / 2, 0, 0], [1, 1, 0.55]), box(12, 0.1, 40, '#7a6a52', [0, 0.05, 0])]) },

  /* --- Antalya simge yapıları --- */
  hadrian: { shadow: true, cap: 8, build() {
    const c = '#e1dac8', p = [box(13.2, 1.2, 3.8, c, [0, 11.4, 0]), box(13.2, 2.2, 3.8, c, [0, 9.7, 0]), box(19, 0.9, 4.6, '#efe9db', [0, 12.45, 0])];
    for (const x of [-7, 7]) p.push(box(3.4, 12, 4.2, c, [x, 6, 0]));
    for (const x of [-2.4, 2.4]) p.push(box(1.8, 8.6, 3.8, c, [x, 4.3, 0]));
    return mrg(p); } },
  yivli: { shadow: true, cap: 8, build() {
    const p = [box(16, 8, 13, '#efe9dd', [0, 4, 0]), part(new THREE.SphereGeometry(6.2, 14, 8, 0, PI * 2, 0, PI / 2), '#8fa3a8', [0, 8, 0]), box(8, 6, 8, '#d9cfba', [13, 3, -3]),
      cyl(1.5, 1.7, 30, '#9a4a2f', [13, 21, -3]), cyl(2.2, 2.2, 0.7, '#d9cfba', [13, 36.4, -3]), cyl(1.3, 1.3, 2.2, '#9a4a2f', [13, 37.8, -3]), cyl(0, 1.5, 3.2, '#9aa3a8', [13, 40.5, -3])];
    for (const y of [14, 20, 26, 32]) p.push(cyl(1.75, 1.75, 0.9, '#1fa7a8', [13, y, -3]));
    return mrg(p); } },
  clock: { shadow: true, cap: 8, build() {
    const p = [box(5, 12, 5, '#d8cdb8', [0, 6, 0]), box(5.8, 0.5, 5.8, '#c4b79e', [0, 12.2, 0]), box(4.6, 3.6, 4.6, '#e3d9c4', [0, 14.3, 0]), cyl(0, 4, 3.6, '#8d2b2b', [0, 18.4, 0], 4, [0, PI / 4, 0])];
    for (const z of [2.35, -2.35]) p.push(cyl(1.3, 1.3, 0.08, '#ffffff', [0, 14.3, z], 20, [PI / 2, 0, 0]));
    for (const x of [2.35, -2.35]) p.push(cyl(1.3, 1.3, 0.08, '#ffffff', [x, 14.3, 0], 20, [0, 0, PI / 2]));
    return mrg(p); } },

  /* --- sahil --- */
  umbrella: { tint: true, cap: 400, build: () => mrg([cyl(0.03, 0.03, 2.4, '#8d6e4a', [0, 1.2, 0], 5), cyl(0, 1.3, 0.55, '#ffffff', [0, 2.5, 0])]) },
  sand: { cap: 80, build: (L) => box(28, 0.04, L, '#e9d9a6', [0, 0.02, 0]) },
  sea: { cap: 80, mat: () => new THREE.MeshPhysicalMaterial({ color: 0x169fb2, roughness: 0.06, metalness: 0, clearcoat: 0.6 }), build: (L) => box(1800, 0.06, L, '#169fb2', [0, 0.03, 0]) },
};

/* ============================ BÖLGELER ============================ */
const ZONES = [
  { id: 'city', tr: 'Şehir merkezi', len: 2400 }, { id: 'oldtown', tr: 'Kaleiçi', len: 960 }, { id: 'coast', tr: 'Konyaaltı/Lara sahili', len: 2160 },
  { id: 'orchard', tr: 'Seralar ve narenciye', len: 2640 }, { id: 'forest', tr: 'Toros eteği (kızılçam)', len: 2160 },
];
const TINTS = ['#ffffff', '#f2e6d0', '#e9d4b8', '#f0dcdc', '#dfe6e9', '#f5e0c8'];
const BT = { apt4: { w: 12, d: 14 }, apt6: { w: 12, d: 14 }, apt8: { w: 12, d: 14 }, hotel: { w: 42, d: 16 }, shops: { w: 14, d: 8 }, mosque: { w: 16, d: 14 }, villa: { w: 10, d: 10 }, oldHouse: { w: 8, d: 6 } };

function rngFor(seed, k) { // mulberry32
  let a = (seed ^ Math.imul(k + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickW = (rng, mix) => { let t = rng() * mix.reduce((a, m) => a + m[1], 0); for (const [n, w] of mix) { if ((t -= w) <= 0) return n; } return mix[0][0]; };

/* ----- bölge kuralları: ctx.put(varlık, s, yanal, {sc, yaw, tint, align, face, y}) ----- */
function sideSign(ctx, s, name, side, kind) {
  const lat = side * 8.8; ctx.put('signPole', s, lat);
  ctx.put(kind, s, lat);
}
function rowBuildings(ctx, side, mix, front = 11, gapProb = 0.1) {
  let s = ctx.s0 + ctx.rng() * 3;
  for (;;) {
    const t = pickW(ctx.rng, mix), T = BT[t], step = T.w + 3;
    if (s + step > ctx.s1) break;
    if (ctx.rng() < gapProb) { s += step; continue; }
    ctx.put(t, s + T.w / 2, side * (front + T.d / 2), { sc: [1, 0.95 + ctx.rng() * 0.2, 1], tint: TINTS[(ctx.rng() * TINTS.length) | 0] });
    s += step + ctx.rng() * 4;
  }
}
const sidewalks = (ctx) => { for (let s = ctx.s0; s < ctx.s1; s += 12) for (const sd of [-1, 1]) ctx.put('sidewalk', s + 6, sd * 7.6, { align: true }); };
const lamps = (ctx, step = 36) => { for (let s = ctx.s0 + 6; s < ctx.s1; s += step) { ctx.put('lamp', s, 7.9); ctx.put('lampHead', s, 7.9); ctx.put('lamp', s + step / 2, -7.9); ctx.put('lampHead', s + step / 2, -7.9); } };

const RULES = {
  city(ctx) {
    const { rng, put, d, s0, s1, k } = ctx;
    sidewalks(ctx); lamps(ctx);
    for (let s = s0 + 9; s < s1; s += 18) for (const sd of [-1, 1]) if (rng() < d) put(rng() < 0.25 ? 'palm' : 'orange', s, sd * 8.4, { face: false, yaw: rng() * 6.28, sc: 0.9 + rng() * 0.3 });
    rowBuildings(ctx, -1, [['apt6', 3], ['apt4', 2], ['apt8', 1.5], ['shops', 2], ['mosque', 0.3]]);
    rowBuildings(ctx, 1, [['apt6', 3], ['apt4', 2], ['apt8', 1.5], ['shops', 2], ['mosque', 0.3]]);
    if (rng() < 0.5) put('busstop', s0 + 30 + rng() * 60, 8.2);
    if (k % 2 === 0) { const s = s0 + 60; put('zebra', s, 0, { align: true }); put('trafficLight', s - 6, 8.3); put('trafficLight', s + 6, -8.3); }
    sideSign(ctx, s0 + 100, 'r', 1, rng() < 0.5 ? 'signRound' : 'signBlue');
    if (k % 7 === 3) put('overpass', s0 + 60, 0, { align: true });
    if (rng() < 0.35) put('flagPole', s0 + 10 + rng() * 90, 8.9);
    if (rng() < 0.25) put('kiosk', s0 + 10 + rng() * 90, rng() < 0.5 ? 10 : -10);
    if (ctx.o.tram) for (let i = 0; i < 4; i++) { put('tramPole', s0 + 15 + 30 * i, -9.6, { face: true }); put('wire', s0 + 30 + 30 * i, -5.5, { align: true }); }
  },
  oldtown(ctx) {
    const { rng, put, d, s0, s1, j } = ctx;
    sidewalks(ctx); lamps(ctx, 30);
    const LM = { 1: ['hadrian', 1, 16], 3: ['clock', -1, 12], 5: ['yivli', 1, 18] }[j];
    for (const sd of [-1, 1]) {
      if (LM && LM[1] === sd) continue; // simge yapı olan tarafta ev yok
      for (let s = s0 + 5; s + 6 < s1; s += 11) if (rng() > 0.1) put('oldHouse', s + 3, sd * 14, { sc: [1, 0.95 + rng() * 0.15, 1], tint: TINTS[(rng() * 6) | 0] });
    }
    if (LM) { put(LM[0], s0 + 60, LM[1] * LM[2]); sideSign(ctx, s0 + 30, 'r', 1, 'signBrown'); }
    for (let s = s0 + 11; s < s1; s += 22) for (const sd of [-1, 1]) if (rng() < d) put(rng() < 0.5 ? 'palm' : 'bougain', s, sd * 8.3, { face: false, yaw: rng() * 6.28 });
  },
  coast(ctx) {
    const { rng, put, d, s0, s1 } = ctx;
    sidewalks(ctx); lamps(ctx, 30);
    for (let s = s0 + 7; s < s1; s += 14) for (const sd of [-1, 1]) if (rng() < d) put('palm', s, sd * 9.4, { face: false, yaw: rng() * 6.28, sc: 0.9 + rng() * 0.3 });
    for (let s = s0 + 12; s < s1; s += 24) put(rng() < 0.5 ? 'oleander' : 'bougain', s, -8.2, { face: false, yaw: rng() * 6.28 });
    rowBuildings(ctx, -1, [['hotel', 3.5], ['apt8', 2.5], ['apt6', 2.5], ['villa', 1.5]], 14, 0.08);
    put('sand', s0 + 60, 30, { align: true }); put('sea', s0 + 60, 944, { align: true });
    for (let i = 0, n = Math.round(10 * d); i < n; i++) put('umbrella', s0 + rng() * 118, 18 + rng() * 22, { face: false, tint: ['#e53935', '#1e88e5', '#fb8c00', '#fdd835', '#ffffff'][(rng() * 5) | 0] });
    if (rng() < 0.3) put('kiosk', s0 + 20 + rng() * 80, 12);
    sideSign(ctx, s0 + 70, 'r', 1, rng() < 0.5 ? 'signBrown' : 'signBlue');
  },
  orchard(ctx) {
    const { rng, put, d, s0, s1 } = ctx;
    for (const sd of [-1, 1]) {
      for (const lat of [24, 30, 36]) for (let s = s0 + 3; s < s1; s += 6) if (rng() < d) put('orange', s, sd * lat, { face: false, yaw: rng() * 6.28, sc: 0.9 + rng() * 0.25 });
      if (rng() < 0.6) put('greenhouse', s0 + 60, sd * 46, { align: true });
      for (let i = 0; i < 4; i++) if (rng() < d) put('olive', s0 + rng() * 118, sd * (9 + rng() * 5), { face: false, yaw: rng() * 6.28 });
      if (rng() < 0.5) put('villa', s0 + 20 + rng() * 80, sd * 17, { tint: TINTS[(rng() * 6) | 0] });
      if (rng() < 0.4) for (let s = s0 + 5; s < s1; s += 12) put('cypress', s, sd * 10.5, { face: false, sc: 0.9 + rng() * 0.3 });
    }
    if (rng() < 0.25) put('stand', s0 + 20 + rng() * 80, 9);
    if (rng() < 0.15) put('billboard', s0 + 10 + rng() * 100, 11, { tint: TINTS[(rng() * 6) | 0] });
    if (ctx.k % 19 === 5) put('gas', s0 + 60, 18);
    sideSign(ctx, s0 + 90, 'r', 1, rng() < 0.4 ? 'signGreen' : 'signBrown');
  },
  forest(ctx) {
    const { rng, put, d, s0, s1 } = ctx;
    for (let s = s0; s < s1; s += 4) for (const sd of [-1, 1]) put('guardrail', s + 2, sd * 6.9, { align: true });
    for (const sd of [-1, 1]) {
      for (let i = 0, n = Math.round(14 * d); i < n; i++) put('pine', s0 + rng() * 118, sd * (9 + rng() * 55), { face: false, yaw: rng() * 6.28, sc: 0.8 + rng() * 0.6 });
      for (let i = 0; i < 3; i++) if (rng() < d) put('cypress', s0 + rng() * 118, sd * (10 + rng() * 20), { face: false, sc: 0.9 + rng() * 0.4 });
      for (let i = 0, n = Math.round(6 * d); i < n; i++) { const g = 0.6 + rng() * 0.3; put('rock', s0 + rng() * 118, sd * (8 + rng() * 32), { face: false, yaw: rng() * 6.28, sc: 0.6 + rng() * 1.6, tint: `rgb(${(g * 255) | 0},${(g * 245) | 0},${(g * 225) | 0})` }); }
    }
    sideSign(ctx, s0 + 50, 'r', 1, rng() < 0.5 ? 'signBrown' : 'signRound');
  },
};

/* ============================ DAĞ FONU ============================ */
function buildMountains(fogColor) {
  const g = new THREE.Group(), horizon = fogColor ? fogColor.clone() : new THREE.Color(0xbcd4ec);
  const rock = new THREE.MeshStandardMaterial({ color: new THREE.Color('#5b6f86').lerp(horizon, 0.5), flatShading: true, roughness: 1, fog: false });
  const snow = new THREE.MeshStandardMaterial({ color: new THREE.Color('#ffffff').lerp(horizon, 0.25), flatShading: true, roughness: 1, fog: false });
  const ridge = (side, n, dMin, dMax, hMin, hMax) => {
    for (let i = 0; i < n; i++) {
      const r = 380 + ((i * 53) % 7) * 50, h = hMin + (((i * 97) % 11) / 10) * (hMax - hMin), x = side * (dMin + (((i * 31) % 5) / 4) * (dMax - dMin)), z = -2600 + i * (5200 / n);
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), rock); m.position.set(x, h / 2 - 5, z); m.rotation.y = i; g.add(m);
      const sn = new THREE.Mesh(new THREE.ConeGeometry(r * 0.29, h * 0.28, 7, 1), snow); sn.position.set(x, h * 0.86 - 5, z); sn.rotation.y = i; g.add(sn);
    }
  };
  ridge(-1, 12, 1500, 1900, 900, 1500); // iç taraf: Toros (sol)
  ridge(1, 9, 2100, 2400, 600, 1100);   // deniz tarafı: körfezin karşısı, Beydağları (sağ)
  g.traverse((o) => { o.frustumCulled = false; });
  return g;
}

/* ============================ ANA SINIF ============================ */
const QUALITY = { high: { d: 1, ahead: 9 }, medium: { d: 0.7, ahead: 7 }, low: { d: 0.45, ahead: 5 } };

export class AntalyaEnvironment {
  constructor(scene, o = {}) {
    this.scene = scene;
    this.o = { seed: 2007, chunkLen: 120, shadowRadius: 70, quality: 'high', tram: true, mountains: true, path: (s) => ({ x: 0, z: -s, tx: 0, tz: -1, y: 0 }), getS: (p) => -p.z, ...o };
    this.L = this.o.chunkLen; this.behind = 2; this.chunks = new Map(); this.kc = null; this.lastShadow = new THREE.Vector3(1e9, 0, 1e9);
    this.total = ZONES.reduce((a, z) => a + z.len, 0);
    this.group = new THREE.Group(); this.group.name = 'antalya-env'; scene.add(this.group);
    this.shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.meshes = {}; this.proxies = {};
    for (const [name, a] of Object.entries(ASSETS)) this.makeAsset(name, a);
    this.mountains = null;
    if (this.o.mountains) { this.mountains = buildMountains(scene.fog?.color); this.group.add(this.mountains); }
    this.setQuality(this.o.quality);
  }
  makeAsset(name, a) {
    const geo = a.build(this.L), cap = a.cap || 1500;
    const mat = a.mat ? a.mat() : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: a.side ?? THREE.FrontSide,
      ...(a.decal ? { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 } : {}) });
    if (a.glow) this.lampMat = mat;
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'av_' + name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (a.tint) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    this.group.add(mesh); this.meshes[name] = mesh;
    if (a.shadow) {
      const px = new THREE.InstancedMesh(geo, this.shadowMat, 400);
      px.count = 0; px.frustumCulled = false; px.castShadow = true; px.name = 'av_shadow_' + name;
      this.group.add(px); this.proxies[name] = px;
    }
  }
  setQuality(q) { const c = QUALITY[q] || QUALITY.high; this.d = c.d; this.ahead = c.ahead; this.chunks.clear(); this.kc = null; }
  setNight(f) { if (this.lampMat) this.lampMat.emissiveIntensity = 0.4 + f * 6; }
  zoneAt(s) {
    let m = ((s % this.total) + this.total) % this.total, acc = 0;
    for (const z of ZONES) { if (m < acc + z.len) return { z, start: s - (m - acc) }; acc += z.len; }
    return { z: ZONES[0], start: s };
  }

  /* --- parça üretimi (tohumlu → her seferinde aynı sonucu verir) --- */
  generate(k) {
    const L = this.L, s0 = k * L, s1 = s0 + L, { z, start } = this.zoneAt(s0 + L / 2), rng = rngFor(this.o.seed, k), items = {}, path = this.o.path;
    const put = (name, s, lat, op = {}) => {
      const P = path(s), rx = -P.tz, rz = P.tx;
      let yaw = op.yaw || 0;
      if (op.align) yaw += Math.atan2(P.tx, P.tz);
      else if (op.face !== false && lat !== 0) { const sg = Math.sign(lat); yaw += Math.atan2(-rx * sg, -rz * sg); }
      const sc = op.sc === undefined ? [1, 1, 1] : Array.isArray(op.sc) ? op.sc : [op.sc, op.sc, op.sc];
      ca.set(op.tint || '#ffffff');
      (items[name] ||= []).push(P.x + rx * lat, (P.y || 0) + (op.y || 0), P.z + rz * lat, yaw, sc[0], sc[1], sc[2], ca.r, ca.g, ca.b);
    };
    const ctx = { k, s0, s1, L, j: Math.floor((s0 - start) / L), rng, put, d: this.d, o: this.o };
    for (let s = s0; s < s1; s += 12) put('dash', s + 6, 0, { align: true });
    for (let s = s0; s < s1; s += 12) for (const sd of [-1, 1]) put('edgeLine', s + 6, sd * 5.6, { align: true });
    if (Math.floor(s1 / 1000) > Math.floor(s0 / 1000)) put('kmPost', Math.floor(s1 / 1000) * 1000, 6.8);
    RULES[z.id](ctx);
    return items;
  }

  /* --- pencere yeniden yazımı: yalnızca parça sınırı geçilince --- */
  rebuild() {
    const k0 = this.kc - this.behind, k1 = this.kc + this.ahead, win = [];
    for (let k = k0; k <= k1; k++) { if (!this.chunks.has(k)) this.chunks.set(k, this.generate(k)); win.push(this.chunks.get(k)); }
    for (const key of [...this.chunks.keys()]) if (key < k0 - 2 || key > k1 + 2) this.chunks.delete(key);
    this.win = win;
    for (const [name, mesh] of Object.entries(this.meshes)) {
      const cap = mesh.instanceMatrix.count, mat = mesh.instanceMatrix.array, col = mesh.instanceColor?.array; let n = 0;
      for (const items of win) {
        const it = items[name]; if (!it) continue;
        for (let i = 0; i < it.length && n < cap; i += 10, n++) {
          const c = Math.cos(it[i + 3]), s = Math.sin(it[i + 3]), o = n * 16;
          mat[o] = c * it[i + 4]; mat[o + 1] = 0; mat[o + 2] = -s * it[i + 4]; mat[o + 3] = 0;
          mat[o + 4] = 0; mat[o + 5] = it[i + 5]; mat[o + 6] = 0; mat[o + 7] = 0;
          mat[o + 8] = s * it[i + 6]; mat[o + 9] = 0; mat[o + 10] = c * it[i + 6]; mat[o + 11] = 0;
          mat[o + 12] = it[i]; mat[o + 13] = it[i + 1]; mat[o + 14] = it[i + 2]; mat[o + 15] = 1;
          if (col) { col[n * 3] = it[i + 7]; col[n * 3 + 1] = it[i + 8]; col[n * 3 + 2] = it[i + 9]; }
        }
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  /* --- gölge proxy'leri: sadece otobüse yakın nesneler gölge atar --- */
  refreshShadow(pos) {
    const R2 = this.o.shadowRadius ** 2; this.lastShadow.copy(pos);
    for (const [name, px] of Object.entries(this.proxies)) {
      const arr = px.instanceMatrix.array, cap = px.instanceMatrix.count; let n = 0;
      for (const items of this.win) {
        const it = items[name]; if (!it) continue;
        for (let i = 0; i < it.length && n < cap; i += 10) {
          const dx = it[i] - pos.x, dz = it[i + 2] - pos.z; if (dx * dx + dz * dz > R2) continue;
          const c = Math.cos(it[i + 3]), s = Math.sin(it[i + 3]), o = n * 16;
          arr[o] = c * it[i + 4]; arr[o + 1] = 0; arr[o + 2] = -s * it[i + 4]; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = it[i + 5]; arr[o + 6] = 0; arr[o + 7] = 0;
          arr[o + 8] = s * it[i + 6]; arr[o + 9] = 0; arr[o + 10] = c * it[i + 6]; arr[o + 11] = 0; arr[o + 12] = it[i]; arr[o + 13] = it[i + 1]; arr[o + 14] = it[i + 2]; arr[o + 15] = 1; n++;
        }
      }
      px.count = n; px.instanceMatrix.needsUpdate = true;
    }
  }
  /* --- her karede çağır (ucuz): oyuncu konumuna göre pencereyi kaydırır --- */
  update(pos) {
    const kc = Math.floor(this.o.getS(pos) / this.L);
    if (kc !== this.kc) { this.kc = kc; this.rebuild(); this.refreshShadow(pos); }
    else if (pos.distanceToSquared(this.lastShadow) > 225) this.refreshShadow(pos);
    if (this.mountains) this.mountains.position.set(pos.x, 0, pos.z);
  }
  stats() { let n = 0; for (const m of Object.values(this.meshes)) n += m.count; return { instances: n, drawCalls: Object.keys(this.meshes).length + Object.keys(this.proxies).length, chunks: this.chunks.size }; }
  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose?.(); o.material.dispose?.(); o.dispose(); } else if (o.isMesh) { o.geometry.dispose(); } });
  }
}

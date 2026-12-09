// cityBuildings.js
// Şehir bina katmanı: InstancedMesh + iki seviye LOD + yol kenarı ve merkez yerleşimi.
// Bağımlılık: yalnızca three (r150+). Oyunun framework'ünden bağımsızdır.

import * as THREE from 'three';

export const CELL = 250;           // m: uzamsal hücre ve LOD parçası
export const LOD_NEAR = 400;       // m: detaylı instanced binalar
export const LOD_FAR = 1400;       // m: basit kutular; bunun ötesi gizli
export const LOD_INTERVAL = 0.4;   // s: LOD güncelleme aralığı
const DEFAULT_MAX_BUILDINGS = 6000;

// ---------- küçük yardımcılar ----------

/** Metin -> 32 bit tohum (FNV-1a). Aynı şehir id her zaman aynı düzeni üretir. */
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministik, hızlı PRNG (mulberry32). Çağrı başına [0,1) döner. */
export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rnd, items) {
  const total = items.reduce((s, it) => s + (it.weight ?? 1), 0);
  let r = rnd() * total;
  for (const it of items) {
    r -= it.weight ?? 1;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

const cellKey = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

function push(map, key, val) {
  let list = map.get(key);
  if (!list) map.set(key, (list = []));
  list.push(val);
}

// ---------- doku ve geometri (şehir başına bir kez) ----------

// Stil başına tek pencere dokusu. Varyantlar bunu klonlar; görüntü tekrar yüklenmez.
const atlasCache = new Map();

function windowAtlas(style) {
  const cached = atlasCache.get(style.name);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = style.wall;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = style.glass;
  for (const [x, y] of [[16, 18], [82, 18], [16, 74], [82, 74]]) g.fillRect(x, y, 30, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  atlasCache.set(style.name, tex);
  return tex;
}

/** Atlas'ı kaldırır (şehir değil, stil bazlı). Oyun kapanırken çağrılabilir. */
export function disposeAtlases() {
  for (const tex of atlasCache.values()) tex.dispose();
  atlasCache.clear();
}

function createPrototypes(styles, heightScale) {
  return styles.map((style) => {
    const atlas = windowAtlas(style);
    return {
      far: {
        geo: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
        mat: new THREE.MeshStandardMaterial({
          color: style.farColor ?? style.wall,
          roughness: 0.9,
        }),
      },
      variants: style.variants.map((v) => {
        const h = v.h * heightScale;
        const tex = atlas.clone();
        tex.repeat.set(Math.max(1, v.w / 6), Math.max(1, h / 6));
        tex.needsUpdate = true;
        return {
          h,
          geo: new THREE.BoxGeometry(v.w, h, v.d).translate(0, h / 2, 0),
          mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }),
          roof:
            v.roof === 'pyramid'
              ? new THREE.ConeGeometry(Math.max(v.w, v.d) * 0.7, h * 0.25, 4)
                  .rotateY(Math.PI / 4)
                  .translate(0, h * 1.125, 0)
              : null,
          roofMat: new THREE.MeshStandardMaterial({
            color: v.roofColor ?? '#555555',
            roughness: 0.8,
          }),
        };
      }),
    };
  });
}

// ---------- yerleşim ----------

/**
 * Bina konumlarını üretir.
 * - Yol kenarları: yol polilinleri boyunca, yola paralel, geri çekilmiş.
 * - Merkez: merkeze doğru yoğunlaşan dağınık küme.
 * - Çakışma: uzamsal ızgara ile kontrol; keepOut daireleri boş kalır.
 */
function generatePlacements({ rnd, center, roads, profile, styles, keepOut }) {
  const spatial = new Map();
  const out = [];
  const cap = profile.maxBuildings ?? DEFAULT_MAX_BUILDINGS;

  for (const k of keepOut) push(spatial, cellKey(k.x, k.z), { x: k.x, z: k.z, r: k.r });

  const free = (x, z, r) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) {
        const list = spatial.get(`${i},${j}`);
        if (!list) continue;
        for (const b of list) if (Math.hypot(b.x - x, b.z - z) < b.r + r) return false;
      }
    }
    return true;
  };

  const choose = () => {
    const si = styles.indexOf(pickWeighted(rnd, styles));
    const vi = styles[si].variants.indexOf(pickWeighted(rnd, styles[si].variants));
    return { si, vi, v: styles[si].variants[vi] };
  };

  const place = (x, z, rot, { si, vi, v }) => {
    if (out.length >= cap) return;
    const r = Math.hypot(v.w, v.d) / 2 + 1;
    if (!free(x, z, r)) return;
    push(spatial, cellKey(x, z), { x, z, r });
    out.push({
      x, z, rot, si, vi,
      w: v.w, d: v.d, h: v.h * profile.heightScale,
      tint: 0.85 + rnd() * 0.25,
    });
  };

  // 1) Yol kenarları
  for (const road of roads) {
    for (let i = 0; i < road.length - 1; i++) {
      const a = road[i], b = road[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1) continue;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const rot = Math.atan2(dx, dz); // bina derinliği yol yönüne bakar

      for (let s = profile.roadSpacing * rnd(); s < len; s += profile.roadSpacing) {
        const px = a.x + dx * s, pz = a.z + dz * s;
        const dist = Math.hypot(px - center.x, pz - center.z);
        if (dist > profile.radius * 1.6 && rnd() > 0.25) continue; // dış yollar seyrek
        if (rnd() > profile.roadDensity) continue;

        const sel = choose();
        const side = rnd() < 0.5 ? -1 : 1;
        const off = profile.roadSetback + sel.v.w / 2 + rnd() * profile.roadJitter;
        // yolun normali: (-dz, dx)
        place(px - dz * side * off, pz + dx * side * off, rot, sel);
      }
    }
  }

  // 2) Şehir merkezi kümesi
  for (let n = 0; n < profile.centerCount; n++) {
    const r = profile.radius * Math.pow(rnd(), 1.5);
    const ang = rnd() * Math.PI * 2;
    place(
      center.x + Math.cos(ang) * r,
      center.z + Math.sin(ang) * r,
      profile.gridAngle + (rnd() - 0.5) * 0.12,
      choose()
    );
  }
  return out;
}

// ---------- hücre başına instanced gruplar ----------

function buildCell(items, protos) {
  const nearGroup = new THREE.Group();
  const farGroup = new THREE.Group();

  const byVariant = new Map();
  const byStyle = new Map();
  for (const b of items) {
    push(byVariant, `${b.si}:${b.vi}`, b);
    push(byStyle, b.si, b);
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const unit = new THREE.Vector3(1, 1, 1);

  const fill = (mesh, list, scaleOf, tintOf) => {
    list.forEach((b, i) => {
      p.set(b.x, 0, b.z);
      q.setFromAxisAngle(up, b.rot);
      m.compose(p, q, scaleOf(b));
      mesh.setMatrixAt(i, m);
      if (tintOf) mesh.setColorAt(i, c.setScalar(tintOf(b)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  };

  for (const [key, list] of byVariant) {
    const [si, vi] = key.split(':').map(Number);
    const pr = protos[si].variants[vi];

    const body = new THREE.InstancedMesh(pr.geo, pr.mat, list.length);
    fill(body, list, () => unit, (b) => b.tint);
    nearGroup.add(body);

    if (pr.roof) {
      const roof = new THREE.InstancedMesh(pr.roof, pr.roofMat, list.length);
      fill(roof, list, () => unit, null);
      nearGroup.add(roof);
    }
  }

  for (const [si, list] of byStyle) {
    const pr = protos[si].far;
    const mesh = new THREE.InstancedMesh(pr.geo, pr.mat, list.length);
    fill(mesh, list, (b) => new THREE.Vector3(b.w, b.h, b.d), null);
    farGroup.add(mesh);
  }

  return { nearGroup, farGroup };
}

// ---------- dışa açık API ----------

/**
 * Şehir bina katmanı oluşturur.
 * @param {object} opts
 * @param {THREE.Scene} opts.scene
 * @param {string} opts.cityId       şehir id (tohum olarak kullanılır)
 * @param {{x:number,z:number}} opts.center   şehir merkezi, dünya koordinatı
 * @param {Array<Array<{x:number,z:number}>>} opts.roads   yol polilinleri, dünya koordinatı
 * @param {object} opts.profile      city_profiles.json içindeki kayıt
 * @param {Array} opts.styles        profile.styles
 * @param {Array<{x:number,z:number,r:number}>} [opts.keepOut]  boş bırakılacak daireler
 * @param {number} [opts.seed=0]     ek tohum (aynı şehri farklı düzende üretmek için)
 * @returns {{root, update(dt, camPos), dispose(), count:number, stats():object}}
 */
export function createCityBuildings({
  scene, cityId, center, roads, profile, styles, keepOut = [], seed = 0,
}) {
  if (!profile || !styles?.length) throw new Error(`[cityBuildings] profil/stil yok: ${cityId}`);

  const rnd = mulberry32((hash(cityId) ^ seed) >>> 0);
  const placements = generatePlacements({ rnd, center, roads, profile, styles, keepOut });
  const protos = createPrototypes(styles, profile.heightScale);

  const cells = new Map();
  for (const b of placements) push(cells, cellKey(b.x, b.z), b);

  const root = new THREE.Group();
  root.name = `buildings:${cityId}`;

  const lod = [];
  let instanceCount = 0;
  for (const items of cells.values()) {
    const { nearGroup, farGroup } = buildCell(items, protos);
    root.add(nearGroup, farGroup);
    instanceCount += items.length;
    let sx = 0, sz = 0;
    for (const b of items) { sx += b.x; sz += b.z; }
    lod.push({ nearGroup, farGroup, x: sx / items.length, z: sz / items.length });
  }
  scene.add(root);

  let acc = LOD_INTERVAL; // ilk karede hemen güncellensin
  const update = (dt, camPos) => {
    acc += dt;
    if (acc < LOD_INTERVAL) return;
    acc = 0;
    for (const c of lod) {
      // hücre yarıçapı payı: hücrenin köşesi kameraya yakınsa detaylı kalsın
      const d = Math.hypot(c.x - camPos.x, c.z - camPos.z) - CELL * 0.7;
      c.nearGroup.visible = d < LOD_NEAR;
      c.farGroup.visible = d >= LOD_NEAR && d < LOD_FAR;
    }
  };

  const dispose = () => {
    scene.remove(root);
    root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose?.();
    });
    for (const p of protos) {
      p.far.geo.dispose();
      p.far.mat.dispose();
      for (const v of p.variants) {
        v.geo.dispose();
        v.mat.map?.dispose(); // klon doku; kaynak görüntü atlas'ta kalır
        v.mat.dispose();
        v.roof?.dispose();
        v.roofMat.dispose();
      }
    }
  };

  const stats = () => ({
    cityId,
    buildings: instanceCount,
    cells: lod.length,
    nearCells: lod.filter((c) => c.nearGroup.visible).length,
    farCells: lod.filter((c) => c.farGroup.visible).length,
  });

  return { root, update, dispose, count: placements.length, stats };
}

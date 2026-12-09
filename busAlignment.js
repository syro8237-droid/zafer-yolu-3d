// busAlignment.js
// Saf matematik: three.js bağımlılığı yok, Node ile test edilebilir.
//
// Amaç: otobüsün dört tekerleğinin altındaki zemin yüksekliğine göre
// gövdenin yüksekliğini, pitch (burun yukarı/aşağı) ve roll (yan yatma)
// açılarını hesaplamak. Böylece otobüs zeminin içine gömülmez, havada kalmaz
// ve sebepsiz yere devrilmez.
//
// Eksen kuralları (three.js, Euler sırası 'YXZ'):
//   heading : Y ekseni etrafında. 0 iken ileri = +Z.
//   pitch   : rotation.x. Pozitif değer burnu AŞAĞI indirir.
//             Bu yüzden pitch = -atan2(ön - arka, dayanak).
//   roll    : rotation.z. Pozitif değer +X kenarını YUKARI kaldırır.
//             roll = atan2(+X kenarı - -X kenarı, iz).

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * @param {object} p
 * @param {(x:number,z:number)=>number} p.heightAt  zemin yüksekliği (oyunun terrain fonksiyonu)
 * @param {number} p.x            gövde merkezi (dünya)
 * @param {number} p.z
 * @param {number} p.heading      radyan
 * @param {number} [p.wheelBase=7.0]  ön-arka aks mesafesi (m)
 * @param {number} [p.track=2.1]      tekerlek izi (m)
 * @param {number} [p.prevY]      önceki kare yüksekliği (yumuşatma için)
 * @param {number} [p.prevPitch=0]
 * @param {number} [p.prevRoll=0]
 * @param {number} [p.dt=1/60]
 * @param {number} [p.stiffness=14]   yumuşatma hızı (büyük = daha sert takip)
 * @param {number} [p.maxTilt=0.4]    radyan cinsinden üst sınır
 * @returns {{y:number, pitch:number, roll:number, flipped:boolean,
 *            wheelHeights:{fl:number,fr:number,rl:number,rr:number}}}
 */
export function solveGroundPose({
  heightAt,
  x,
  z,
  heading,
  wheelBase = 7.0,
  track = 2.1,
  prevY,
  prevPitch = 0,
  prevRoll = 0,
  dt = 1 / 60,
  stiffness = 14,
  maxTilt = 0.4,
}) {
  const fx = Math.sin(heading), fz = Math.cos(heading); // ileri
  const rx = Math.cos(heading), rz = -Math.sin(heading); // +X kenarı yönü
  const hl = wheelBase / 2;
  const ht = track / 2;

  const fl = heightAt(x + fx * hl - rx * ht, z + fz * hl - rz * ht); // ön, -X
  const fr = heightAt(x + fx * hl + rx * ht, z + fz * hl + rz * ht); // ön, +X
  const rl = heightAt(x - fx * hl - rx * ht, z - fz * hl - rz * ht); // arka, -X
  const rr = heightAt(x - fx * hl + rx * ht, z - fz * hl + rz * ht); // arka, +X

  const front = (fl + fr) / 2;
  const rear = (rl + rr) / 2;
  const negSide = (fl + rl) / 2;
  const posSide = (fr + rr) / 2;

  const targetY = (fl + fr + rl + rr) / 4;
  const rawPitch = -Math.atan2(front - rear, wheelBase);
  const rawRoll = Math.atan2(posSide - negSide, track);

  const pitch = clamp(rawPitch, -maxTilt, maxTilt);
  const roll = clamp(rawRoll, -maxTilt, maxTilt);

  // Kare hızından bağımsız yumuşatma (üstel yaklaşım)
  const k = 1 - Math.exp(-stiffness * dt);
  const y = prevY === undefined ? targetY : prevY + (targetY - prevY) * k;

  return {
    y,
    pitch: prevPitch + (pitch - prevPitch) * k,
    roll: prevRoll + (roll - prevRoll) * k,
    // Yamaç bu açıdan dikse kullanıcıya/oyuna "devrilme riski" bildirilir
    flipped: Math.abs(rawRoll) > 1.0 || Math.abs(rawPitch) > 1.0,
    wheelHeights: { fl, fr, rl, rr },
  };
}

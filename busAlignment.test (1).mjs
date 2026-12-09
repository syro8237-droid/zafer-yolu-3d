import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveGroundPose } from '../src/graphics/busAlignment.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `beklenen ${b}, gelen ${a}`);

test('düz zemin: y = zemin, pitch ve roll sıfır', () => {
  const p = solveGroundPose({ heightAt: () => 5, x: 0, z: 0, heading: 0 });
  near(p.y, 5);
  near(p.pitch, 0);
  near(p.roll, 0);
  assert.equal(p.flipped, false);
});

test('ileri eğim: burun yukarı, pitch negatif', () => {
  const p = solveGroundPose({ heightAt: (x, z) => z * 0.1, x: 0, z: 0, heading: 0, wheelBase: 7, track: 2.1 });
  near(p.pitch, -Math.atan(0.1));
});

test('+X kenarı yüksekse roll pozitif', () => {
  const p = solveGroundPose({ heightAt: (x) => x * 0.1, x: 0, z: 0, heading: 0, track: 2.1 });
  near(p.roll, Math.atan(0.1));
});

test('heading 90° döndüğünde ileri eğim pitch üretmez, yan eğim roll üretir', () => {
  const p = solveGroundPose({ heightAt: (x, z) => z * 0.1, x: 0, z: 0, heading: Math.PI / 2, wheelBase: 7, track: 2.1 });
  near(p.pitch, 0, 1e-9);
  near(p.roll, -Math.atan(0.1));
});

test('yumuşatma: tek karede hedefe tam ulaşılmaz', () => {
  const dt = 1 / 60, stiffness = 14;
  const p = solveGroundPose({ heightAt: () => 10, x: 0, z: 0, heading: 0, prevY: 0, dt, stiffness });
  const k = 1 - Math.exp(-stiffness * dt);
  near(p.y, 10 * k, 1e-9);
  assert.ok(p.y > 0 && p.y < 10);
});

test('maxTilt sınırı aşılmaz', () => {
  const p = solveGroundPose({ heightAt: (x, z) => z * 10, x: 0, z: 0, heading: 0, maxTilt: 0.4 });
  near(p.pitch, -0.4);
  assert.equal(p.flipped, true);
});

test('dik yamaç devrilme riski olarak işaretlenir', () => {
  const p = solveGroundPose({ heightAt: (x, z) => z * 5, x: 0, z: 0, heading: 0 });
  assert.equal(p.flipped, true);
});

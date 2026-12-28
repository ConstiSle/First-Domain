// Ausführen: node --test fitness/tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../logic.js';
import { FOODS, defaultPlans, upgradePlans } from '../foods.js';

const me = { sex: 'm', height: 180, age: 30, activity: 'sitzend', goal: 'recomp', strengthPerWeek: 3, strengthMin: 60, runsPerWeek: 2.5, runKm: 5 };

test('Grundumsatz und Ziel', () => {
  assert.equal(Math.round(L.bmr(me, 80)), 1780);
  const t = L.targets(me, 80);
  assert.ok(t.kcal > 2150 && t.kcal < 2350, String(t.kcal));
  assert.equal(t.protein, 160);
  assert.ok(Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.kcal) < 15);
});
test('kein Defizit unter 18 oder bei Untergewicht', () => {
  assert.ok(L.targets({ ...me, age: 16 }, 80).noDeficit);
  const t = L.targets(me, 58);
  assert.ok(t.noDeficit && Math.abs(t.kcal - t.tdee) <= 5);
});
test('Zahlen mit Komma', () => {
  assert.equal(L.num('82,5'), 82.5); assert.equal(L.num('0'), 0);
  for (const x of ['', 'abc', '-3', '1,2,3', null]) assert.equal(L.num(x), null);
});
test('Datum über Monats- und Zeitumstellungsgrenzen', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(L.mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(L.mondayOf('2027-01-03'), '2026-12-28');
});
test('Progression', () => {
  const ex = { sets: 3, lo: 6, hi: 10, step: 2.5 }, s = (kg, ...r) => r.map((reps) => ({ kg, reps }));
  assert.deepEqual(L.suggest(ex, s(60, 10, 10, 10)), { kg: 62.5, reps: 6, up: true });
  assert.deepEqual(L.suggest(ex, s(60, 10, 9, 8)), { kg: 60, reps: 9, up: false });
  assert.equal(L.suggest(ex, s(60, 10)).up, false);
  assert.equal(L.suggest(ex, []), null);
});
test('Scheiben', () => {
  assert.deepEqual(L.plates(82.5).plates, [25, 5, 1.25]);
  assert.deepEqual(L.plates(20).plates, []);
  assert.equal(L.plates(15), null);
  assert.ok(L.plates(61).rest > 0);
});
test('gemessener Verbrauch', () => {
  const food = [], body = [];
  for (let i = 28; i >= 1; i--) {
    const date = L.addDays('2026-12-28', -i);
    food.push({ date, kcal: 2300 }); body.push({ date, kg: 83 - (28 - i) * 0.05 });
  }
  const m = L.measuredTdee(food, body, '2026-12-28');
  assert.ok(m.ready && Math.abs(m.tdee - 2685) <= 10, JSON.stringify(m));
  assert.equal(L.measuredTdee(food.slice(20), body, '2026-12-28').ready, false);
});
test('Barcode und Open Food Facts', () => {
  assert.ok(L.validEan('3017620422003')); assert.ok(!L.validEan('3017620422004')); assert.ok(L.validEan('96385074'));
  const p = L.fromOff({ product_name: 'Creme', brands: 'Marke,B', nutriments: { 'energy-kcal_100g': 539, proteins_100g: '6.3' } }, '1');
  assert.equal(p.name, 'Creme (Marke)'); assert.equal(p.kcal, 539); assert.equal(p.p, 6.3);
  assert.equal(L.fromOff({ nutriments: { energy_100g: 418.4 } }).kcal, 100);
  assert.equal(L.fromOff({ product_name: 'x', nutriments: {} }), null);
});
test('Lebensmittel plausibel: Makros passen zu den Kalorien', () => {
  for (const x of FOODS) {
    if (/Bier|Wein/.test(x.name)) continue; // Alkohol liefert eigene Kalorien
    const m = x.p * 4 + x.c * 4 + x.f * 9;
    assert.ok(Math.abs(m - x.kcal) <= Math.max(18, x.kcal * 0.12), `${x.name}: ${m} statt ${x.kcal}`);
  }
  for (const p of defaultPlans()) for (const e of p.ex) assert.ok(e.n && e.hi, JSON.stringify(e));
});
test('Trainingsplan: Übungen vollständig, geänderte Pläne bleiben erhalten', () => {
  const show = defaultPlans().map((p) => p.ex.map((e) => `${e.n} ${e.sets}x${e.lo}-${e.hi}`));
  assert.deepEqual(show, [
    ['Dips 3x6-10', 'Klimmzüge 3x6-10', 'Butterfly-Maschine 3x10-15', 'Low Rows 3x8-12', 'Seitheben 3x12-20', 'Trizeps Pushdowns 2x10-15'],
    ['Kniebeugen 3x6-10', 'Bizeps-Curls 3x8-12', 'Beinbeuger 3x10-15', 'Seitheben 3x12-20', 'Reverse Butterfly 3x12-15', 'Wadenheben 3x12-15'],
    ['Dips 3x6-10', 'Klimmzüge 3x6-10', 'Hammer-Curls 3x8-12', 'Butterfly-Maschine 3x10-15', 'Low Rows 2x8-12', 'Beinstrecker 3x10-15', 'Overhead-Trizeps 3x10-15', 'Seitheben 2x12-20'],
  ]);
  const own = [{ name: 'Meiner', ex: [{ n: 'Dips' }] }];
  assert.equal(upgradePlans(own), own);
  const old = [['A', 'Kniebeuge,Bankdrücken,Rudern am Kabel,Seitheben,Bizepscurls,Crunches am Kabel'], ['B', 'Rumänisches Kreuzheben,Schulterdrücken Kurzhantel,Latzug,Ausfallschritte,Trizepsdrücken am Kabel,Wadenheben'], ['C', 'Beinpresse,Schrägbankdrücken Kurzhantel,Klimmzüge,Beinbeuger,Face Pulls,Beinheben hängend']]
    .map(([n, e]) => ({ name: `Ganzkörper ${n}`, ex: e.split(',').map((x) => ({ n: x })) }));
  assert.equal(upgradePlans(old)[0].id, 'mo');
});

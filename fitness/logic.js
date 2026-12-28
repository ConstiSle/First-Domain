// Reine Rechenfunktionen, ohne DOM. Getestet in tests/logic.test.mjs

export const PAL = { sitzend: 1.35, gemischt: 1.5, stehend: 1.65, koerperlich: 1.8 };
export const GOALS = {
  recomp: { kcal: -0.15, protein: 2.0, rate: [-0.5, -0.1] },
  cut: { kcal: -0.2, protein: 2.2, rate: [-0.8, -0.3] },
  keep: { kcal: 0, protein: 1.6, rate: [-0.15, 0.15] },
  bulk: { kcal: 0.08, protein: 1.8, rate: [0.1, 0.4] },
};
const KCAL_PER_KG = 7700;

export function isoDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + n));
}
export function dayNum(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
}
export function mondayOf(iso) {
  return addDays(iso, -((dayNum(iso) + 3) % 7));
}

/** "82,5" und "82.5" werden akzeptiert; alles Ungültige oder Negative ergibt null. */
export function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null;
  const s = String(v ?? '').trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

/** Grundumsatz nach Mifflin-St Jeor */
export function bmr({ sex, height, age }, kg) {
  return 10 * kg + 6.25 * height - 5 * age + (sex === 'w' ? -161 : 5);
}
// Zusätzlich zum Alltag verbrauchte Energie (netto), nicht die Brutto-Werte einer Uhr
export const strengthKcal = (min, kg) => (3 * kg * min) / 60;
export const runKcal = (km, kg) => 0.95 * kg * km;

export function weeklyTraining(p, kg) {
  return p.strengthPerWeek * strengthKcal(p.strengthMin, kg) + p.runsPerWeek * runKcal(p.runKm, kg);
}

/** Kalorienziel und Makros. p.tdee ist optional der aus echten Daten gemessene Verbrauch. */
export function targets(p, kg) {
  const training = weeklyTraining(p, kg) / 7;
  const basal = bmr(p, kg);
  const tdee = p.tdee || basal * PAL[p.activity] + training;
  const goal = GOALS[p.goal];
  const bmi = kg / (p.height / 100) ** 2;
  // Kein Defizit für Minderjährige oder bei Untergewicht
  const noDeficit = goal.kcal < 0 && (p.age < 18 || bmi < 18.5);
  const floor = noDeficit ? tdee : Math.min(basal, tdee);
  const kcal = Math.round(Math.max(tdee * (1 + goal.kcal), floor) / 10) * 10;
  const protein = Math.round((goal.protein * kg) / 5) * 5;
  const fat = Math.round((0.9 * kg) / 5) * 5;
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
  return { kcal, protein, fat, carbs, tdee, bmr: basal, base: tdee - training, noDeficit };
}

export function sumFood(list) {
  return list.reduce((a, x) => ({
    kcal: a.kcal + (x.kcal || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0),
  }), { kcal: 0, p: 0, c: 0, f: 0 });
}
export function portion(per100, g) {
  const r = (v) => Math.round((v || 0) * g / 10) / 10;
  return { kcal: Math.round((per100.kcal || 0) * g / 100), p: r(per100.p), c: r(per100.c), f: r(per100.f) };
}

/** Geglätteter Gewichtsverlauf; berücksichtigt Lücken zwischen Messungen. */
export function trend(points) {
  let t = null, last = null;
  return [...points].sort((a, b) => a.date.localeCompare(b.date)).map(({ date, kg }) => {
    if (t === null) t = kg;
    else t += (1 - 0.85 ** Math.max(1, dayNum(date) - dayNum(last))) * (kg - t);
    last = date;
    return { date, kg, trend: t };
  });
}

/** Lineare Steigung in kg pro Tag, null wenn zu wenig Daten */
export function slope(points, minPoints = 5, minSpan = 10) {
  if (points.length < minPoints) return null;
  const xs = points.map((p) => dayNum(p.date)), ys = points.map((p) => p.kg);
  if (Math.max(...xs) - Math.min(...xs) < minSpan) return null;
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  let n = 0, d = 0;
  xs.forEach((x, i) => { n += (x - mx) * (ys[i] - my); d += (x - mx) ** 2; });
  return n / d;
}

/** Tatsächlicher Verbrauch aus gegessenen Kalorien und Gewichtsverlauf der letzten 28 Tage */
export function measuredTdee(food, body, today) {
  const from = addDays(today, -28);
  const days = {};
  for (const f of food) if (f.date >= from && f.date < today) days[f.date] = (days[f.date] || 0) + f.kcal;
  const full = Object.values(days).filter((k) => k >= 1000);
  const s = slope(body.filter((b) => b.kg && b.date >= from && b.date <= today), 6, 14);
  if (full.length < 14 || s === null) return { ready: false, days: full.length };
  const intake = full.reduce((a, b) => a + b) / full.length;
  const tdee = Math.round((intake - s * KCAL_PER_KG) / 10) * 10;
  if (tdee < 1200 || tdee > 6000) return { ready: false, days: full.length };
  return { ready: true, days: full.length, tdee };
}

/** Geschätztes Maximum für eine Wiederholung (Epley) */
export const e1rm = (kg, reps) => (reps <= 1 ? kg : kg * (1 + Math.min(reps, 15) / 30));

/** Doppelte Progression: erst Wiederholungen bis zum oberen Ende, dann mehr Gewicht */
export function suggest(ex, last) {
  if (!last || !last.length) return null;
  const kg = Math.max(...last.map((s) => s.kg));
  const top = last.filter((s) => s.kg === kg);
  if (last.length >= ex.sets && top.length === last.length && last.every((s) => s.reps >= ex.hi)) {
    return { kg: kg + ex.step, reps: ex.lo, up: true };
  }
  return { kg, reps: Math.min(ex.hi, Math.min(...top.map((s) => s.reps)) + 1), up: false };
}

/** Scheiben je Seite für eine Langhantel */
export function plates(kg, bar = 20) {
  let rest = Math.round(((kg - bar) / 2) * 100) / 100;
  if (rest < 0) return null;
  const out = [];
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (rest >= p - 1e-9) { out.push(p); rest = Math.round((rest - p) * 100) / 100; }
  return { plates: out, rest };
}

/** Prüfziffer von EAN-8, UPC-A und EAN-13 */
export function validEan(code) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const d = [...code].map(Number), check = d.pop();
  return (10 - (d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10)) % 10 === check;
}

/** Produkt von Open Food Facts in unser Format; null ohne brauchbare Kalorienangabe */
export function fromOff(p, code) {
  const n = p?.nutriments || {};
  const val = (k) => { const v = n[k]; return v === undefined || v === '' ? null : num(Number(v)); };
  const kj = val('energy-kj_100g') ?? val('energy_100g');
  const kcal = val('energy-kcal_100g') ?? (kj === null ? null : kj / 4.184);
  if (kcal === null || kcal > 950) return null;
  const brand = Array.isArray(p.brands) ? p.brands[0] : String(p.brands || '').split(',')[0].trim();
  const name = p.product_name_de || p.product_name || '';
  const g = num(Number(p.serving_quantity));
  return {
    name: [name, brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `(${brand})` : ''].filter(Boolean).join(' ').slice(0, 80) || 'Unbenanntes Produkt',
    code: String(code || p.code || ''),
    kcal: Math.round(kcal), p: val('proteins_100g') ?? 0, c: val('carbohydrates_100g') ?? 0, f: val('fat_100g') ?? 0,
    g: g && g <= 1000 ? g : 100,
  };
}

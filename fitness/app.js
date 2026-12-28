import * as L from './logic.js';
import { FOODS, EXERCISES, defaultPlans, upgradePlans } from './foods.js';
import { chart, fmt, shortDate } from './charts.js';
import { scanLive, scanImage } from './scanner.js';

// ---------- Speicher ----------
const KEY = 'hantelbuch';
const LISTS = ['food', 'items', 'workouts', 'runs', 'body', 'plans'];
const fresh = () => ({ v: 1, profile: null, food: [], items: [], workouts: [], runs: [], body: [], plans: defaultPlans(), draft: null, backup: null });
const merge = (d) => { const s = { ...fresh(), ...d }; s.plans = upgradePlans(s.plans); return s; };
function load() {
  const text = localStorage.getItem(KEY);
  if (!text) return fresh();
  try { return merge(JSON.parse(text)); } catch {
    localStorage.setItem(`${KEY}-defekt`, text); // nichts still überschreiben
    return fresh();
  }
}
let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Speichern fehlgeschlagen. Bitte im Profil ein Backup erstellen.'); }
}
addEventListener('storage', (e) => { if (e.key === KEY) { S = load(); render(); } });

// ---------- Helfer ----------
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => L.isoDate();
const dec = (v) => fmt(v, 2).replace(/,?0+$/, (m) => (m.includes(',') ? '' : m)).replace(/(,\d)0$/, '$1');
const raw = (v) => String(Math.round(v * 100) / 100).replace('.', ','); // für Eingabefelder, ohne Tausenderpunkt
const byDate = (a, b) => a.date.localeCompare(b.date);
const round1 = (v) => Math.round(v * 10) / 10;
const longDate = (iso) => {
  const diff = L.dayNum(iso) - L.dayNum(today());
  if (diff === 0) return 'Heute'; if (diff === -1) return 'Gestern';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
};
const pace = (sec, km) => { const s = Math.round(sec / km); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ICON = {
  heute: '<path d="M4 11 12 4l8 7v9H4z"/>', essen: '<path d="M7 3v7a3 3 0 0 1-3 0V3M5.5 11v10M17 3c-3 2-3 8 0 9v9"/>',
  training: '<path d="M2 12h20M6 6v12M9 8v8M15 8v8M18 6v12"/>', verlauf: '<path d="M4 19h16M5 15l5-5 4 3 6-7"/>',
  profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 9v6M12 9v6M16 9v6"/>', waage: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9a6 6 0 0 1 8 0l-4 3z"/>',
  lauf: '<path d="M3 16l5-9 3 3 3 1 6 3c1 1 1 4-1 4H5c-2 0-2-1-2-2zM11 10l-2 3"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="M5 13l4 4L19 7"/>',
  links: '<path d="M15 5l-7 7 7 7"/>', rechts: '<path d="M9 5l7 7-7 7"/>', hoch: '<path d="M6 14l6-6 6 6"/>', stift: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', stern: '<path d="M12 4l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.500-.8z"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const iconBtn = (n, label, attrs) => `<button class="icon" aria-label="${esc(label)}" ${attrs}>${icon(n)}</button>`;

let toastTimer;
function toast(text, undo) {
  const box = $('#toast'), d = document.createElement('div');
  d.append(text);
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Rückgängig';
    b.onclick = () => { box.replaceChildren(); undo(); };
    d.append(b);
  }
  box.replaceChildren(d);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.replaceChildren(), undo ? 6000 : 3500);
}
function removeFrom(list, id, text) {
  const i = S[list].findIndex((x) => x.id === id);
  if (i < 0) return;
  const [x] = S[list].splice(i, 1);
  save(); render();
  toast(text, () => { S[list].push(x); save(); render(); });
}

// ---------- Abgeleitete Werte ----------
function profile() {
  const p = S.profile;
  return { ...p, age: p.age + Math.floor((L.dayNum(today()) - L.dayNum(p.ageDate)) / 365.25) };
}
const weights = () => S.body.filter((b) => b.kg).sort(byDate);
function weightOn(date) {
  const w = L.trend(weights());
  return (w.filter((x) => x.date <= date).pop() || w[0]).trend;
}
const goal = () => L.targets(profile(), weightOn(today()));
function burn(date) {
  const kg = weightOn(date), g = L.targets(profile(), kg);
  const gym = S.workouts.filter((w) => w.date === date).reduce((a, w) => a + L.strengthKcal(w.min, kg), 0);
  const run = S.runs.filter((r) => r.date === date).reduce((a, r) => a + L.runKcal(r.km, kg), 0);
  return { base: g.base, gym, run, total: g.base + gym + run };
}
function lastSets(name, before) {
  const w = S.workouts.filter((x) => !before || x.date < before).sort(byDate).reverse().find((x) => x.ex.some((e) => e.n === name));
  return w ? { date: w.date, sets: w.ex.find((e) => e.n === name).sets } : null;
}
const isBw = (name) => EXERCISES.find((e) => e.n === name)?.kind === 'bw';
const bestE1rm = (e, date) => Math.max(...e.sets.map((s) => L.e1rm(s.kg + (isBw(e.n) ? weightOn(date) : 0), s.reps)));
const setsText = (sets, bw) => {
  const same = sets.every((s) => s.kg === sets[0].kg);
  const kg = (v) => (bw ? (v ? `+${dec(v)} kg` : 'Körpergewicht') : `${dec(v)} kg`);
  return same ? `${kg(sets[0].kg)} × ${sets.map((s) => s.reps).join(', ')}` : sets.map((s) => `${kg(s.kg)} × ${s.reps}`).join(', ');
};

// ---------- Navigation ----------
let tab = 'heute', day = today(), openDay = today(), range = 30, liftPick = null, bodyPick = 'waist';
const TABS = { heute: 'Heute', essen: 'Essen', training: 'Training', verlauf: 'Verlauf' };
function go(t) { if (location.hash === `#${t}`) { tab = t; render(); } else location.hash = t; scrollTo(0, 0); }
addEventListener('hashchange', () => { tab = readHash(); if ($('#sheet').open) $('#sheet').close(); render(); });
const readHash = () => { const h = location.hash.slice(1); return TABS[h] || h === 'profil' ? h : 'heute'; };

function render() {
  const main = $('#main'), nav = $('#tabs');
  nav.hidden = !S.profile;
  if (!S.profile) { main.innerHTML = viewWelcome(); return; }
  nav.innerHTML = Object.entries(TABS).map(([k, n]) => `<button class="t-${k}" data-a="tab" data-t="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}${n}</button>`).join('');
  main.innerHTML = { heute: viewToday, essen: viewFood, training: viewTraining, verlauf: viewProgress, profil: viewProfile }[tab]();
  if (tab === 'verlauf') mountCharts();
}
const dayNav = () => `<div class="head"><div class="row" style="gap:2px;margin-left:-10px">
  ${iconBtn('links', 'Tag zurück', 'data-a="day" data-n="-1"')}<h1>${esc(longDate(day))}</h1>
  ${day < today() ? iconBtn('rechts', 'Tag vor', 'data-a="day" data-n="1"') : ''}</div>
  ${iconBtn('profil', 'Profil und Einstellungen', 'data-a="tab" data-t="profil"')}</div>`;

// ---------- Heute ----------
function barbell(eaten, target) {
  const scale = Math.max(target * 1.12, eaten), n = Math.floor(eaten / 200), rest = eaten % 200;
  const disc = (k) => `<i style="width:calc(${(k / 200) * 100}cqw * ${200 / scale} - 2px);height:${k < 200 ? 26 : 42}px"></i>`;
  return `<div class="barbell" style="container-type:inline-size" role="img" aria-label="${fmt(eaten)} von ${fmt(target)} Kilokalorien">
    <div class="fill">${disc(200).repeat(n)}${rest > 12 ? disc(rest) : ''}</div>
    <div class="mark" style="left:calc(${(target / scale) * 100}% - 1px)"></div></div>`;
}
const macro = (name, v, t, c) => `<div style="--c:var(--${c})"><span class="small muted">${name}</span><br><b>${fmt(v)}</b> <span class="small muted">/ ${t} g</span>
  <div class="bar"><i style="width:${Math.min(100, (v / t) * 100 || 0)}%"></i></div></div>`;
function kcalCard() {
  const g = goal(), s = L.sumFood(S.food.filter((f) => f.date === day)), left = g.kcal - s.kcal;
  return `<section class="card"><div class="row between" style="align-items:flex-end;margin:0">
    <div><div class="big ${left < 0 ? 'over' : ''}">${fmt(Math.abs(left))}</div><div>${left >= 0 ? 'kcal übrig' : 'kcal über dem Ziel'}</div></div>
    <div class="small muted" style="text-align:right">${fmt(s.kcal)} gegessen<br>Ziel ${fmt(g.kcal)}</div></div>
    ${barbell(s.kcal, g.kcal)}<div class="small muted">Jede Scheibe steht für 200 kcal, der Strich ist dein Ziel.</div>
    <div class="macros">${macro('Protein', s.p, g.protein, 'blue')}${macro('Kohlenhydr.', s.c, g.carbs, 'yellow')}${macro('Fett', s.f, g.fat, 'green')}</div></section>`;
}
// Haken für Lauf und Gym: legt einen Eintrag mit den üblichen Werten aus dem Profil an (quick)
function checks() {
  const kg = weightOn(day), gym = S.workouts.filter((w) => w.date === day), runs = S.runs.filter((x) => x.date === day), b = burn(day);
  const box = (k, cls, title, on, text, quick) => `<div class="check ${cls} ${on ? 'on' : ''}"><button data-a="check" data-k2="${k}" aria-pressed="${on}"><span class="box">${icon('check')}</span><span><b>${title}</b><span class="small">${text}</span></span></button>
    ${quick ? `<button class="adj" data-a="adjust" data-k2="${k}">Anpassen</button>` : ''}</div>`;
  const km = S.profile.runKm || 5, min = S.profile.strengthMin || 60;
  return `<div class="checks">${box('run', 'k-run', 'Gelaufen', runs.length > 0, runs.length ? `${dec(round1(runs.reduce((a, x) => a + x.km, 0)))} km, +${fmt(b.run)} kcal` : `+${fmt(L.runKcal(km, kg))} kcal`, runs.some((x) => x.quick))}
    ${box('gym', 'k-gym', 'Im Gym', gym.length > 0, gym.length ? `${gym.reduce((a, w) => a + w.min, 0)} min, +${fmt(b.gym)} kcal` : `+${fmt(L.strengthKcal(min, kg))} kcal`, gym.some((w) => w.quick))}</div>`;
}
function toggleCheck(k) {
  const list = k === 'run' ? 'runs' : 'workouts', on = S[list].filter((x) => x.date === day);
  if (on.some((x) => !x.quick)) { toast(k === 'run' ? 'Dieser Lauf ist genau eingetragen. Löschen kannst du ihn unten bei Training.' : 'Dieses Training ist genau eingetragen. Löschen kannst du es unten bei Training.'); return; }
  if (on.length) S[list] = S[list].filter((x) => x.date !== day);
  else if (k === 'run') S.runs.push({ id: uid(), date: day, km: S.profile.runKm || 5, sec: null, quick: true });
  else {
    const [y, m, d] = day.split('-').map(Number), due = S.plans.find((p) => p.day === new Date(y, m - 1, d).getDay());
    S.workouts.push({ id: uid(), date: day, plan: due?.id || null, name: due?.name || 'Krafttraining', min: S.profile.strengthMin || 60, ex: [], quick: true });
  }
  save(); render();
}
function sheetAdjust(k) {
  const run = k === 'run', x = S[run ? 'runs' : 'workouts'].find((e) => e.date === day && e.quick);
  openSheet(run ? 'Lauf anpassen' : 'Training anpassen', `${run ? `${field('km', 'Strecke in km', show(x.km))}<div class="two">${field('min', 'Minuten <span>(optional)</span>')}${field('sec', 'Sekunden')}</div>` : field('min', 'Dauer in Minuten', show(x.min))}
    <p class="err" id="err" role="alert"></p><button class="btn main full" id="ok" style="margin-top:8px">Speichern</button>`);
  $('#ok').onclick = () => {
    const v = val(run ? 'km' : 'min');
    if (!v || v > (run ? 200 : 600)) { $('#err').textContent = run ? 'Bitte prüf die Strecke.' : 'Bitte prüf die Dauer.'; return; }
    if (run) { x.km = v; x.sec = Math.round((val('min') || 0) * 60 + (val('sec') || 0)) || null; } else x.min = Math.round(v);
    save(); closeSheet(); render(); toast('Gespeichert');
  };
}
function viewToday() {
  const b = burn(day), eaten = L.sumFood(S.food.filter((f) => f.date === day)).kcal, bal = eaten - b.total;
  const w = weights(), last = w[w.length - 1], onDay = S.body.find((x) => x.date === day && x.kg);
  const done = S.workouts.filter((x) => x.date === day), runs = S.runs.filter((x) => x.date === day);
  const oldBackup = S.food.length + S.workouts.length > 20 && (!S.backup || L.dayNum(today()) - L.dayNum(S.backup) > 30);
  return `${dayNav()}
  ${S.draft ? `<button class="btn main gym full" style="margin-bottom:12px" data-a="tab" data-t="training">${icon('training')}Training fortsetzen</button>` : ''}
  ${kcalCard()}
  ${checks()}
  <div class="actions"><button class="k-food" data-a="addFood">${icon('plus')}Essen</button><button class="k-food" data-a="scan">${icon('scan')}Barcode</button>
    <button class="k-run" data-a="addRun">${icon('lauf')}Lauf</button><button class="k-body" data-a="addBody">${icon('waage')}Gewicht</button></div>
  <section class="card k-food"><div class="row between"><h2>Verbrauch</h2><b class="val">${fmt(b.total)} kcal</b></div>
    <div class="eq"><span>Grundumsatz und Alltag</span><span>${fmt(b.base)}</span></div>
    <div class="eq"><span>Krafttraining</span><span>${fmt(b.gym)}</span></div>
    <div class="eq"><span>Laufen</span><span>${fmt(b.run)}</span></div>
    ${eaten ? `<div class="eq sum"><span>Gegessen minus Verbrauch</span><span>${bal > 0 ? '+' : bal < 0 ? '−' : ''}${fmt(Math.abs(bal))} kcal</span></div>` : ''}
    <p class="small muted" style="margin-top:6px">Gerechnet auf den ganzen Tag. Dein Kalorienziel enthält dein Training schon im Wochenschnitt, du musst an Trainingstagen also nichts extra essen.</p></section>
  <section class="card k-gym"><div class="row between"><h2>Training</h2><button class="link" data-a="tab" data-t="training">Öffnen</button></div>
    ${done.length + runs.length ? `<ul class="list">${workoutRows(done)}${runRows(runs)}</ul>` : '<p class="empty">An diesem Tag ist noch nichts eingetragen.</p>'}</section>
  <section class="card k-body"><div class="row between" style="margin:0"><div><h2>Gewicht</h2><span class="small muted">${onDay ? 'An diesem Tag gemessen' : `Zuletzt ${esc(longDate(last.date))}`}</span></div>
    <button class="btn" data-a="addBody"><b class="val">${dec((onDay || last).kg)} kg</b></button></div></section>
  ${oldBackup ? '<section class="card"><h3>Zeit für ein Backup</h3><p class="small muted" style="margin:4px 0 10px">Deine Daten liegen nur auf diesem Handy. Mit einer Backup-Datei sind sie sicher.</p><button class="btn full" data-a="export">Backup erstellen</button></section>' : ''}`;
}

// ---------- Essen ----------
const MEALS = ['Frühstück', 'Mittagessen', 'Snack', 'Abendessen'];
const mealNow = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return MEALS[h < 10.5 ? 0 : h < 15 ? 1 : h < 17.5 ? 2 : 3]; };
let meal = null;
function viewFood() {
  const list = S.food.filter((f) => f.date === day);
  return `${dayNav()}${kcalCard()}
  <div class="actions" style="grid-template-columns:repeat(3,1fr)"><button class="k-food" data-a="addFood">${icon('plus')}Suchen</button><button class="k-food" data-a="scan">${icon('scan')}Barcode</button><button class="k-food" data-a="quick">${icon('stift')}Nur Kalorien</button></div>
  ${MEALS.map((m) => {
    const xs = list.filter((f) => f.meal === m);
    return `<section class="card ${xs.length ? 'k-food' : ''}"><div class="row between" style="margin:0"><h2>${m}</h2><div class="row" style="gap:2px"><span class="val small muted">${xs.length ? `${fmt(L.sumFood(xs).kcal)} kcal` : ''}</span>
      ${iconBtn('plus', `${m} eintragen`, `data-a="addFood" data-meal="${m}"`)}</div></div>
      ${xs.length ? `<ul class="list">${xs.map((f) => `<li><button class="pick" data-a="editFood" data-id="${f.id}"><span class="n">${esc(f.name)}</span><span class="small muted">${f.g ? `${dec(f.g)} g · ` : ''}${fmt(f.p)} g Protein</span></button><span class="val">${fmt(f.kcal)}</span>
        ${iconBtn('x', `${f.name} löschen`, `data-a="delFood" data-id="${f.id}"`)}</li>`).join('')}</ul>` : ''}</section>`;
  }).join('')}`;
}

let results = [];
function searchFoods(q) {
  const seen = new Set(), out = [], words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const add = (x, sub) => {
    const k = x.name.toLowerCase();
    if (seen.has(k) || !words.every((w) => k.includes(w))) return;
    seen.add(k); out.push({ ...x, sub });
  };
  S.items.filter((x) => x.fav).forEach((x) => add(x, 'Favorit'));
  S.food.slice(-300).reverse().forEach((f) => f.item && add({ ...f.item, g: f.g || f.item.g }, 'Zuletzt'));
  S.items.forEach((x) => add(x, 'Gespeichert'));
  FOODS.forEach((x) => add(x));
  return out.slice(0, 60);
}
function foodRows() {
  return results.map((x, i) => `<li><button class="pick" data-a="pickFood" data-i="${i}"><span class="n">${esc(x.name)}</span><span class="small muted">${x.sub ? `${x.sub} · ` : ''}${x.fixed ? `${fmt(x.kcal)} kcal pro Portion` : `${fmt(x.kcal)} kcal, ${dec(x.p)} g Protein pro 100 g`}</span></button></li>`).join('')
    || '<li class="empty">Nichts gefunden. Such online oder trag die Kalorien direkt ein.</li>';
}
function sheetFood() {
  results = searchFoods('');
  openSheet('Essen eintragen', `<input id="q" type="search" placeholder="Lebensmittel suchen" aria-label="Lebensmittel suchen" autocomplete="off" enterkeyhint="search">
    <div class="chips"><button class="chip" data-a="scan">Barcode</button><button class="chip" data-a="quick">Nur Kalorien</button><button class="chip" data-a="newItem">Eigenes anlegen</button></div>
    <ul class="list" id="foods" style="margin-top:8px">${foodRows()}</ul><button class="btn full" data-a="online">Online suchen (Open Food Facts)</button>`);
  $('#q').oninput = (e) => { results = searchFoods(e.target.value); $('#foods').innerHTML = foodRows(); };
  $('#q').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
}
const mealSelect = (m) => `<label class="f">Mahlzeit<select id="meal">${MEALS.map((x) => `<option ${x === m ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
const field = (id, label, value = '', extra = '') => `<label class="f">${label}<input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(value)}" ${extra}></label>`;
const val = (id) => L.num($(`#${id}`).value);
const show = (v) => (v == null ? '' : raw(v));

function sheetPortion(item, entry) {
  const isFav = () => S.items.some((x) => x.fav && x.name === item.name);
  const g0 = entry?.g || item.g || 100, std = item.g || 100;
  const opts = item.fixed ? [] : [...new Set([std / 2, std, std * 1.5, std * 2, 100])].sort((a, b) => a - b);
  let factor = entry?.factor || 1;
  openSheet(item.name, `${item.fixed ? field('amount', 'Portionen', show(factor)) : field('amount', 'Menge in Gramm oder ml', show(g0))}
    ${opts.length ? `<div class="chips">${opts.map((g) => `<button class="chip" data-g="${g}">${dec(g)} g</button>`).join('')}</div>` : ''}
    <div class="macros" id="live" style="grid-template-columns:repeat(4,1fr)"></div>
    ${mealSelect(entry?.meal || meal || mealNow())}
    <p class="err" id="err" role="alert"></p>
    <button class="btn main full" id="ok" style="margin-top:8px">${entry ? 'Änderung speichern' : 'Eintragen'}</button>
    <button class="btn full" id="fav" style="margin-top:8px"></button>`);
  const calc = () => {
    const a = val('amount');
    if (!a) return null;
    return item.fixed ? { kcal: Math.round(item.kcal * a), p: round1(item.p * a), c: round1(item.c * a), f: round1(item.f * a), factor: a } : { ...L.portion(item, a), g: a };
  };
  const live = () => {
    const r = calc() || { kcal: 0, p: 0, c: 0, f: 0 };
    $('#live').innerHTML = [['kcal', r.kcal], ['Protein', r.p], ['Kohlenh.', r.c], ['Fett', r.f]].map(([n, v]) => `<div><b>${fmt(v)}</b><br><span class="small muted">${n}</span></div>`).join('');
    $('#err').textContent = '';
  };
  const favLabel = () => { $('#fav').innerHTML = `${icon('stern')}${isFav() ? 'Aus Favoriten entfernen' : 'Zu Favoriten'}`; };
  live(); favLabel();
  $('#amount').oninput = live;
  sheetEl().querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { $('#amount').value = raw(+b.dataset.g); live(); }; });
  $('#fav').onclick = () => {
    const x = S.items.find((y) => y.name === item.name);
    if (x) x.fav = !x.fav; else S.items.push({ ...item, sub: undefined, id: uid(), fav: true });
    save(); favLabel();
  };
  $('#ok').onclick = () => {
    const r = calc();
    if (!r) { $('#err').textContent = 'Bitte eine Menge größer als 0 eintragen.'; return; }
    const { sub, id, fav, ...snap } = item;
    const data = { name: item.name, meal: $('#meal').value, item: entry && !entry.item ? null : snap, ...r };
    if (entry) Object.assign(entry, data); else S.food.push({ id: uid(), date: day, ...data });
    save(); closeSheet(); render(); toast(entry ? 'Geändert' : `${fmt(r.kcal)} kcal eingetragen`);
  };
}
function sheetQuick() {
  openSheet('Nur Kalorien', `${field('kcal', 'Kalorien (kcal)')}${field('prot', 'Protein in g <span>(optional)</span>')}
    <label class="f">Bezeichnung <span>(optional)</span><input id="name" maxlength="60" autocomplete="off" placeholder="z. B. Mensa"></label>${mealSelect(meal || mealNow())}
    <p class="err" id="err" role="alert"></p><button class="btn main full" id="ok" style="margin-top:8px">Eintragen</button>`);
  $('#kcal').focus();
  $('#ok').onclick = () => {
    const kcal = val('kcal'), p = val('prot') || 0;
    if (!kcal || kcal > 10000) { $('#err').textContent = 'Bitte die Kalorien als Zahl eintragen, zum Beispiel 450.'; return; }
    const given = $('#name').value.trim(), name = given || 'Schnelleintrag';
    const base = { name, kcal, p, c: 0, f: 0 };
    S.food.push({ id: uid(), date: day, meal: $('#meal').value, ...base, factor: 1, item: given ? { ...base, fixed: true } : null });
    save(); closeSheet(); render(); toast(`${fmt(kcal)} kcal eingetragen`);
  };
}
function sheetItem(code = '', note = '') {
  openSheet('Eigenes Lebensmittel', `${note ? `<p class="hint">${esc(note)}</p>` : ''}<label class="f">Name<input id="name" maxlength="80" autocomplete="off"></label>
    <p class="small muted" style="margin-top:12px">Werte pro 100 g, sie stehen auf der Packung.</p>
    <div class="two">${field('kcal', 'Kalorien (kcal)')}${field('p', 'Protein (g)')}${field('c', 'Kohlenhydrate (g)')}${field('f', 'Fett (g)')}</div>
    ${field('g', 'Übliche Portion (g)', '100')}<p class="err" id="err" role="alert"></p><button class="btn main full" id="ok" style="margin-top:8px">Speichern und Menge wählen</button>`);
  $('#ok').onclick = () => {
    const name = $('#name').value.trim(), kcal = val('kcal');
    if (!name || kcal === null || kcal > 950) { $('#err').textContent = 'Bitte einen Namen und die Kalorien pro 100 g (höchstens 950) eintragen.'; return; }
    const item = { id: uid(), name, code, kcal, p: val('p') || 0, c: val('c') || 0, f: val('f') || 0, g: val('g') || 100 };
    S.items.push(item); save(); sheetPortion(item);
  };
}
const OFF = 'https://world.openfoodfacts.org';
const OFF_FIELDS = 'fields=code,product_name,product_name_de,brands,nutriments,serving_quantity';
async function offFetch(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (r.status === 404) return {};
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function online(btn) {
  const q = $('#q').value.trim();
  if (q.length < 2) { toast('Gib oben zuerst ein, was du suchst.'); $('#q').focus(); return; }
  btn.disabled = true; btn.textContent = 'Suche läuft …';
  try {
    const d = await offFetch(`${OFF}/cgi/search.pl?action=process&json=1&search_simple=1&page_size=30&sort_by=unique_scans_n&tagtype_0=countries&tag_contains_0=contains&tag_0=germany&search_terms=${encodeURIComponent(q)}&${OFF_FIELDS}`);
    if (!btn.isConnected) return;
    results = (d.products || []).map((p) => L.fromOff(p)).filter(Boolean).map((x) => ({ ...x, sub: 'Online' }));
    $('#foods').innerHTML = foodRows();
    $('#foods').scrollIntoView({ block: 'nearest' });
  } catch { toast(navigator.onLine ? 'Open Food Facts antwortet gerade nicht. Versuch es gleich nochmal.' : 'Keine Internetverbindung.'); }
  btn.disabled = false; btn.textContent = 'Online suchen (Open Food Facts)';
}
async function lookup(code) {
  const own = S.items.find((x) => x.code === code);
  if (own) return sheetPortion(own);
  openSheet('Produkt wird gesucht', `<p class="empty">Barcode ${esc(code)}</p>`);
  const mine = sheetEl().firstChild;
  let item = null, note = 'Dieses Produkt ist nicht in der Datenbank. Trag es einmal ein, beim nächsten Scan wird es erkannt.';
  try {
    const d = await offFetch(`${OFF}/api/v2/product/${code}.json?${OFF_FIELDS}`);
    if (d.product) { item = L.fromOff(d.product, code); if (!item) note = 'Zu diesem Produkt fehlen die Nährwerte. Trag sie einmal ein, beim nächsten Scan sind sie da.'; }
  } catch { note = 'Die Datenbank ist gerade nicht erreichbar. Du kannst das Produkt selbst eintragen oder es später nochmal scannen.'; }
  if (!$('#sheet').open || !mine.isConnected) return; // inzwischen geschlossen
  if (!item) return sheetItem(code, note);
  item.id = uid(); S.items.push(item); save(); sheetPortion(item);
}
function sheetScan() {
  openSheet('Barcode scannen', `<div class="cam"><video playsinline muted></video></div><p class="hint" id="msg" role="status">Halte den Strichcode der Packung in den Rahmen.</p>
    <label class="btn full" style="margin-top:12px">Foto vom Barcode wählen<input type="file" id="img" accept="image/*" hidden></label>
    <div class="row" style="align-items:flex-end">${field('code', 'Oder Nummer eintippen', '', 'maxlength="13"').replace('class="f"', 'class="f grow"')}<button class="btn" id="ok">Suchen</button></div>`);
  const ctl = new AbortController();
  onClose = () => ctl.abort();
  const found = (code) => { navigator.vibrate?.(60); lookup(code); };
  const msg = (t) => { if (!ctl.signal.aborted) $('#msg').textContent = t; };
  scanLive($('.cam video'), found, ctl.signal).catch((e) => {
    if (ctl.signal.aborted) return;
    $('.cam').hidden = true;
    msg(e.name === 'NotAllowedError' ? 'Der Kamerazugriff ist nicht erlaubt. Erlaube ihn in den Browser-Einstellungen oder nimm eine der Möglichkeiten unten.' : 'Die Kamera lässt sich nicht öffnen. Nimm eine der Möglichkeiten unten.');
  });
  $('#img').onchange = async (e) => {
    if (!e.target.files[0]) return;
    msg('Foto wird gelesen …');
    const code = await scanImage(e.target.files[0]).catch(() => null);
    if (ctl.signal.aborted) return;
    if (code) found(code); else { msg('Auf dem Foto war kein Barcode zu erkennen. Geh näher ran und achte auf Schärfe.'); e.target.value = ''; }
  };
  $('#ok').onclick = () => { const c = $('#code').value.replace(/\s/g, ''); if (L.validEan(c)) lookup(c); else msg('Diese Nummer stimmt nicht. Tipp alle 8 oder 13 Ziffern unter dem Strichcode ab.'); };
}

// ---------- Training ----------
const workoutRows = (xs) => xs.map((w) => `<li><button class="pick" data-a="showWorkout" data-id="${w.id}"><span class="n">${esc(w.name)}</span><span class="small muted">${esc(longDate(w.date))} · ${w.min} min${w.ex.length ? ` · ${w.ex.reduce((a, e) => a + e.sets.length, 0)} Sätze` : ''}</span></button>${icon('rechts')}</li>`).join('');
const runRows = (xs) => xs.map((r) => `<li><div class="grow" style="padding:8px 0"><span class="n">Lauf, ${dec(r.km)} km</span><span class="small muted">${esc(longDate(r.date))} ${r.sec ? `· ${pace(r.sec, r.km)} min/km` : ''}</span></div>${iconBtn('x', 'Lauf löschen', `data-a="delRun" data-id="${r.id}"`)}</li>`).join('');
const slots = (done, plan, c) => `<div class="slots" style="--c:var(--${c})" role="img" aria-label="${done} von ${plan}">${Array.from({ length: Math.max(done, Math.ceil(plan)) }, (_, i) => `<i class="${i < done ? 'on' : i >= plan - 0.5 && plan % 1 ? 'opt' : ''}"></i>`).join('')}</div>`;
const planText = (n) => (n === 2.5 ? '2 bis 3' : dec(n));
const DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const dayName = (p) => (p.day == null ? '' : DAYS[p.day]);
function nextPlan() {
  // Der Plan für den heutigen Wochentag hat Vorrang, sonst geht es der Reihe nach weiter
  const due = S.plans.find((p) => p.day === new Date().getDay());
  if (due && !S.workouts.some((w) => w.date === today() && w.plan === due.id)) return due;
  const last = [...S.workouts].sort(byDate).reverse().find((w) => S.plans.some((p) => p.id === w.plan));
  return S.plans[last ? (S.plans.findIndex((p) => p.id === last.plan) + 1) % S.plans.length : 0];
}
function viewTraining() {
  if (S.draft) return viewWorkout();
  const mon = L.mondayOf(today()), p = S.profile, wk = (x) => x.date >= mon && x.date <= today();
  const gym = S.workouts.filter(wk).length, runs = S.runs.filter(wk), next = nextPlan();
  const hist = [...S.workouts.map((x) => ({ ...x, w: 1 })), ...S.runs].sort((a, b) => byDate(b, a)).slice(0, 20);
  return `<div class="head"><h1>Training</h1></div>
  <section class="card"><h2 style="margin-bottom:12px">Diese Woche</h2><div class="two">
    <div>${slots(gym, p.strengthPerWeek, 'blue')}<div style="margin-top:8px"><b>${gym}</b> von ${dec(p.strengthPerWeek)}<br><span class="small muted">Krafttraining</span></div></div>
    <div>${slots(runs.length, p.runsPerWeek, 'green')}<div style="margin-top:8px"><b>${runs.length}</b> von ${planText(p.runsPerWeek)}<br><span class="small muted">Laufen, ${dec(round1(runs.reduce((a, r) => a + r.km, 0)))} km</span></div></div></div></section>
  <section class="card hero"><span class="small muted">${next.day === new Date().getDay() && !S.workouts.some((w) => w.date === today() && w.plan === next.id) ? 'Heute dran' : `Als Nächstes dran${next.day == null ? '' : `, ${dayName(next)}`}`}</span><h2>${esc(next.name)}</h2><p class="small muted" style="margin:4px 0 14px">${next.ex.map((e) => esc(e.n)).join(', ') || 'Noch keine Übungen'}</p>
    <button class="btn main full" data-a="start" data-id="${esc(next.id)}">Training starten</button><button class="btn full" style="margin-top:8px" data-a="addRun">${icon('lauf')}Lauf eintragen</button></section>
  <section class="card k-gym"><h2 style="margin-bottom:6px">Pläne</h2>
    ${S.plans.map((x) => `<div class="plan"><button class="pick" data-a="start" data-id="${esc(x.id)}"><span class="n">${esc(x.name)}</span><span class="small muted">${x.day == null ? '' : `${dayName(x)} · `}${x.ex.length} Übungen</span></button>${iconBtn('stift', `${x.name} bearbeiten`, `data-a="editPlan" data-id="${esc(x.id)}"`)}</div>`).join('')}
    <button class="link" data-a="newPlan">Neuen Plan anlegen</button></section>
  <section class="card"><h2 style="margin-bottom:6px">Letzte Einheiten</h2>${hist.length ? `<ul class="list">${hist.map((x) => (x.w ? workoutRows([x]) : runRows([x]))).join('')}</ul>` : '<p class="empty">Hier erscheinen deine Trainings und Läufe.</p>'}</section>`;
}
const draftEx = (e) => {
  const last = lastSets(e.n);
  return { ...e, last, sug: L.suggest(e, last?.sets), sets: Array.from({ length: e.sets }, () => ({ kg: '', reps: '', done: false })) };
};
/** Vorgabe für leere Felder: vorheriger Satz, sonst der Vorschlag */
function hintFor(e, i) {
  const prev = e.sets.slice(0, i).reverse().find((s) => L.num(s.kg) !== null);
  return { kg: prev ? prev.kg : e.sug ? raw(e.sug.kg) : e.kind === 'bw' ? '0' : '', reps: String(e.sug ? e.sug.reps : e.lo) };
}
function loadHtml(e) {
  if (e.kind !== 'bar') return '';
  const i = Math.max(0, e.sets.findIndex((s) => !s.done)), kg = L.num(e.sets[i].kg) ?? L.num(hintFor(e, i).kg);
  if (!kg) return '';
  const r = L.plates(kg);
  if (!r) return '<span>Leichter als die 20-kg-Stange</span>';
  const C = { 25: ['red', 44, 9], 20: ['blue', 44, 8], 15: ['yellow', 38, 7], 10: ['green', 32, 7], 5: ['steel', 24, 6], 2.5: ['steel', 18, 5], 1.25: ['steel', 14, 4] };
  return `<i class="rod"></i>${r.plates.map((p) => `<i class="disc" style="background:var(--${C[p][0]});height:${C[p][1]}px;width:${C[p][2]}px"></i>`).join('')}<i class="rod"></i>
    <span>${r.plates.length ? `Je Seite ${r.plates.map(dec).join(' + ')}` : 'Leere Stange'}${r.rest ? `, ${dec(r.rest)} kg nicht steckbar` : ''}</span>`;
}
const restText = (s) => (s < 120 ? `${s} s` : `${dec(s / 60)} min`);
function viewWorkout() {
  const d = S.draft;
  return `<div class="head"><h1>${esc(d.name)}</h1><button class="link" data-a="cancelWorkout">Verwerfen</button></div>
  ${d.note ? `<p class="card">${esc(d.note)}</p>` : ''}
  ${d.ex.map((e, xi) => `<section class="card ex ${e.sets.every((s) => s.done) ? 'full' : ''}" data-x="${xi}"><div class="row between"><div class="grow"><h2>${esc(e.n)}</h2><span class="small muted">${e.note ? `${esc(e.note)}<br>` : ''}${e.lo} bis ${e.hi} Wiederholungen, ${restText(e.rest || 120)} Pause</span></div>${iconBtn('x', `${e.n} entfernen`, `data-a="dropEx" data-x="${xi}"`)}</div>
    ${e.last ? `<p class="small muted">${esc(longDate(e.last.date))}: ${esc(setsText(e.last.sets, e.kind === 'bw'))}</p>` : ''}
    ${e.sug ? `<p class="hint ${e.sug.up ? 'up' : ''}">${e.sug.up ? `<b>Mehr Gewicht:</b> heute ${dec(e.sug.kg)} kg${e.kind === 'bw' ? ' Zusatz' : ''} mit mindestens ${e.sug.reps} Wiederholungen` : `Heute ${e.kind === 'bw' && !e.sug.kg ? '' : `${dec(e.sug.kg)} kg, `}Ziel ${e.sug.reps} Wiederholungen pro Satz`}</p>` : '<p class="hint">Erstes Mal: Nimm ein Gewicht, bei dem am Satzende noch 1 bis 2 Wiederholungen möglich wären.</p>'}
    <div class="load">${loadHtml(e)}</div>
    <div class="set sethead"><span></span><span>${e.kind === 'bw' ? 'kg zusätzlich' : 'kg'}</span><span>Wdh.</span><span></span></div>
    ${e.sets.map((s, i) => { const h = hintFor(e, i); return `<div class="set ${s.done ? 'done' : ''}" data-i="${i}"><span class="no">${i + 1}</span>
      <input inputmode="decimal" autocomplete="off" data-k="kg" aria-label="Satz ${i + 1}, Gewicht" value="${esc(s.kg)}" placeholder="${esc(h.kg)}">
      <input inputmode="numeric" autocomplete="off" data-k="reps" aria-label="Satz ${i + 1}, Wiederholungen" value="${esc(s.reps)}" placeholder="${esc(h.reps)}">
      <button class="ok" data-a="tick" aria-pressed="${s.done}" aria-label="Satz ${i + 1} erledigt">${icon('check')}</button></div>`; }).join('')}
    <button class="link" data-a="addSet" data-x="${xi}">Satz hinzufügen</button></section>`).join('')}
  <button class="btn full" style="background:var(--card);margin-bottom:12px" data-a="addEx">${icon('plus')}Übung hinzufügen</button>
  <button class="btn main gym full" data-a="finish">Training beenden</button>`;
}
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset?.k;
  if (!k || !S.draft) return;
  const card = ev.target.closest('[data-x]'), e = S.draft.ex[card.dataset.x], i = +ev.target.closest('.set').dataset.i;
  e.sets[i][k] = ev.target.value; save();
  card.querySelectorAll('.set[data-i]').forEach((row, j) => { $('[data-k=kg]', row).placeholder = hintFor(e, j).kg; });
  $('.load', card).innerHTML = loadHtml(e);
});
function tick(btn) {
  const card = btn.closest('[data-x]'), row = btn.closest('.set'), e = S.draft.ex[card.dataset.x], i = +row.dataset.i, s = e.sets[i];
  if (s.done) s.done = false;
  else {
    const h = hintFor(e, i), kg = L.num(s.kg === '' ? h.kg : s.kg), reps = L.num(s.reps === '' ? h.reps : s.reps);
    if (kg === null || (!kg && e.kind !== 'bw')) { toast('Trag zuerst das Gewicht ein.'); $('[data-k=kg]', row).focus(); return; }
    if (!Number.isInteger(reps) || reps < 1) { toast('Trag die Wiederholungen als ganze Zahl ein.'); $('[data-k=reps]', row).focus(); return; }
    s.kg = raw(kg); s.reps = String(reps); s.done = true;
    startTimer(e.rest || 120);
  }
  save();
  row.classList.toggle('done', s.done); card.classList.toggle('full', e.sets.every((x) => x.done)); btn.setAttribute('aria-pressed', s.done);
  $('[data-k=kg]', row).value = s.kg; $('[data-k=reps]', row).value = s.reps;
  card.querySelectorAll('.set[data-i]').forEach((r, j) => { $('[data-k=kg]', r).placeholder = hintFor(e, j).kg; });
  $('.load', card).innerHTML = loadHtml(e);
}
let timerEnd = 0, timerId = null, wake = null;
function startTimer(sec = 120) { timerEnd = Date.now() + sec * 1000; clearInterval(timerId); timerId = setInterval(tickTimer, 250); document.body.classList.add('timing'); tickTimer(); keepAwake(); }
function stopTimer() { clearInterval(timerId); $('#timer').hidden = true; document.body.classList.remove('timing'); }
function tickTimer() {
  const box = $('#timer'), left = Math.ceil((timerEnd - Date.now()) / 1000);
  if (left <= 0) { navigator.vibrate?.([200, 100, 200]); stopTimer(); if (left > -5) toast('Pause vorbei, nächster Satz'); return; }
  if (box.hidden || !box.firstChild) { box.hidden = false; box.innerHTML = '<span class="small">Pause</span><b></b><button data-a="more">+30 s</button><button data-a="skip">Überspringen</button>'; }
  $('b', box).textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
async function keepAwake() { if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen').catch(() => null); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (S.draft) keepAwake();
  if (today() !== openDay) { if (day === openDay) day = today(); openDay = today(); if (!S.draft && !$('#sheet').open) render(); }
});

function sheetFinish() {
  const d = S.draft, ex = d.ex.map((e) => ({ n: e.n, sets: e.sets.filter((s) => s.done).map((s) => ({ kg: L.num(s.kg), reps: L.num(s.reps) })).filter((s) => s.kg !== null && s.reps) })).filter((e) => e.sets.length);
  if (!ex.length) { toast('Hake zuerst mindestens einen Satz ab.'); return; }
  const open = d.ex.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0);
  const min = Math.min(180, Math.max(5, Math.round((Date.now() - d.start) / 60000)));
  openSheet('Training beenden', `${open ? `<p class="hint">${open} ${open === 1 ? 'Satz ist' : 'Sätze sind'} nicht abgehakt und ${open === 1 ? 'wird' : 'werden'} nicht gespeichert.</p>` : ''}
    <label class="f">Datum<input type="date" id="date" value="${L.isoDate(new Date(d.start))}" max="${today()}"></label>${field('min', 'Dauer in Minuten', min)}
    <p class="err" id="err" role="alert"></p><button class="btn main full" id="ok" style="margin-top:8px">Speichern</button>`);
  $('#ok').onclick = () => {
    const m = val('min'), date = $('#date').value;
    if (!m || m > 600 || !date || date > today()) { $('#err').textContent = 'Bitte Datum und Dauer prüfen.'; return; }
    const prs = ex.filter((e) => { const old = S.workouts.flatMap((w) => w.ex.filter((x) => x.n === e.n).map((x) => bestE1rm(x, w.date))); return old.length && bestE1rm(e, date) > Math.max(...old) + 0.01; });
    S.workouts = S.workouts.filter((w) => !(w.quick && w.date === date)); // der Haken wird durch das echte Training ersetzt
    S.workouts.push({ id: uid(), date, plan: d.plan, name: d.name, min: Math.round(m), ex });
    S.draft = null; save(); stopTimer(); wake?.release?.(); closeSheet(); render(); scrollTo(0, 0);
    toast(prs.length ? `Neue Bestleistung: ${prs.map((e) => e.n).join(', ')}` : 'Training gespeichert');
  };
}
function sheetWorkout(id) {
  const w = S.workouts.find((x) => x.id === id);
  openSheet(w.name, `<p class="muted">${esc(longDate(w.date))}, ${w.min} Minuten, etwa ${fmt(L.strengthKcal(w.min, weightOn(w.date)))} kcal</p>
    <ul class="list" style="margin:8px 0 12px">${w.ex.map((e) => `<li><div style="padding:8px 0"><b>${esc(e.n)}</b><br><span class="muted">${esc(setsText(e.sets, isBw(e.n)))}</span></div></li>`).join('')}</ul>
    <button class="btn full danger" id="del">Training löschen</button>`);
  $('#del').onclick = () => { closeSheet(); removeFrom('workouts', id, 'Training gelöscht'); };
}
function sheetPickEx(done) {
  const known = [...new Set([...EXERCISES.map((e) => e.n), ...S.plans.flatMap((p) => p.ex.map((e) => e.n))])];
  const list = (q) => known.filter((n) => n.toLowerCase().includes(q.toLowerCase())).map((n) => `<li><button class="pick">${esc(n)}</button></li>`).join('')
    + (q.trim() && !known.some((n) => n.toLowerCase() === q.trim().toLowerCase()) ? `<li><button class="pick" data-new="1"><b>„${esc(q.trim())}“ neu anlegen</b></button></li>` : '');
  openSheet('Übung wählen', `<input id="q" type="search" placeholder="Suchen oder neuen Namen eingeben" aria-label="Übung suchen" autocomplete="off" maxlength="50"><ul class="list" id="exs">${list('')}</ul>`);
  $('#q').oninput = (e) => { $('#exs').innerHTML = list(e.target.value); };
  $('#exs').onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const n = b.dataset.new ? $('#q').value.trim() : b.textContent;
    const base = EXERCISES.find((e) => e.n === n) || S.plans.flatMap((p) => p.ex).find((e) => e.n === n) || { n, kind: '', lo: 8, hi: 12, step: 2.5 };
    done({ rest: 90, ...base, sets: 3 });
  };
}
function sheetPlan(id) {
  const orig = S.plans.find((x) => x.id === id), p = structuredClone(orig || { id: uid(), name: '', ex: [] });
  const draw = () => {
    openSheet(orig ? 'Plan bearbeiten' : 'Neuer Plan', `<label class="f">Name<input id="name" maxlength="40" autocomplete="off" value="${esc(p.name)}"></label>
      <label class="f">Wochentag<select id="wday"><option value="">Kein fester Tag</option>${[1, 2, 3, 4, 5, 6, 0].map((n) => opt(n, DAYS[n], p.day)).join('')}</select></label>
      <div style="margin-top:12px">${p.ex.map((e, i) => `<div style="border-top:1px solid var(--grid);padding:8px 0 12px" data-e="${i}"><div class="row" style="gap:0"><h3 class="grow">${esc(e.n)}</h3>${i ? iconBtn('hoch', `${e.n} nach oben`, 'data-up') : ''}${iconBtn('x', `${e.n} entfernen`, 'data-rm')}</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${[['sets', 'Sätze'], ['lo', 'Wdh. von'], ['hi', 'bis'], ['step', '+ kg'], ['rest', 'Pause s']].map(([k, n]) => `<label class="small muted">${n}<input inputmode="decimal" data-f="${k}" value="${raw(e[k] ?? 120)}" style="padding:0 8px"></label>`).join('')}</div></div>`).join('')}</div>
      <button class="btn full" id="add">${icon('plus')}Übung hinzufügen</button><p class="err" id="err" role="alert"></p>
      <button class="btn main full" id="ok">Plan speichern</button>${orig && S.plans.length > 1 ? '<button class="btn full danger" id="del" style="margin-top:8px">Plan löschen</button>' : ''}`);
    const read = () => { p.name = $('#name').value.trim(); p.day = $('#wday').value === '' ? null : +$('#wday').value; sheetEl().querySelectorAll('[data-e]').forEach((r) => r.querySelectorAll('[data-f]').forEach((i) => { p.ex[r.dataset.e][i.dataset.f] = L.num(i.value) ?? 0; })); };
    sheetEl().querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { read(); p.ex.splice(b.closest('[data-e]').dataset.e, 1); draw(); }; });
    sheetEl().querySelectorAll('[data-up]').forEach((b) => { b.onclick = () => { read(); const i = +b.closest('[data-e]').dataset.e; [p.ex[i - 1], p.ex[i]] = [p.ex[i], p.ex[i - 1]]; draw(); }; });
    $('#add').onclick = () => { read(); sheetPickEx((e) => { if (!p.ex.some((x) => x.n === e.n)) p.ex.push(e); draw(); }); };
    if ($('#del')) $('#del').onclick = () => { if (confirm(`Plan „${orig.name}“ löschen? Deine gespeicherten Trainings bleiben erhalten.`)) { S.plans = S.plans.filter((x) => x !== orig); save(); closeSheet(); render(); } };
    $('#ok').onclick = () => {
      read();
      const bad = p.ex.find((e) => !Number.isInteger(e.sets) || e.sets < 1 || e.sets > 10 || !Number.isInteger(e.lo) || !Number.isInteger(e.hi) || e.lo < 1 || e.hi < e.lo || e.rest < 10 || e.rest > 600);
      if (!p.name || !p.ex.length || bad) { $('#err').textContent = bad ? `Bei „${bad.n}“ stimmen Sätze, Wiederholungen oder Pause nicht.` : 'Der Plan braucht einen Namen und mindestens eine Übung.'; return; }
      if (orig) Object.assign(orig, p); else S.plans.push(p);
      save(); closeSheet(); render(); toast('Plan gespeichert');
    };
  };
  draw();
}
function sheetRun() {
  openSheet('Lauf eintragen', `${field('km', 'Strecke in km')}<div class="two">${field('min', 'Minuten')}${field('sec', 'Sekunden <span>(optional)</span>')}</div>
    <label class="f">Datum<input type="date" id="date" value="${day}" max="${today()}"></label><p class="hint" id="live">Tempo und Kalorien erscheinen hier.</p>
    <p class="err" id="err" role="alert"></p><button class="btn main full" id="ok" style="margin-top:8px">Speichern</button>`);
  const read = () => { const km = val('km'), sec = Math.round((val('min') || 0) * 60 + (val('sec') || 0)); return km && sec && km <= 200 ? { km, sec } : null; };
  sheetEl().oninput = () => { if (!$('#live')) return; const r = read(); $('#live').textContent = r ? `${pace(r.sec, r.km)} min/km, etwa ${fmt(L.runKcal(r.km, weightOn(day)))} kcal` : 'Tempo und Kalorien erscheinen hier.'; };
  $('#ok').onclick = () => {
    const r = read(), date = $('#date').value;
    if (!r || !date || date > today()) { $('#err').textContent = 'Bitte Strecke, Zeit und Datum prüfen.'; return; }
    S.runs = S.runs.filter((x) => !(x.quick && x.date === date)); // der Haken wird durch den echten Lauf ersetzt
    S.runs.push({ id: uid(), date, ...r }); save(); closeSheet(); render(); toast('Lauf gespeichert');
  };
}

// ---------- Körper ----------
const MEASURES = { waist: 'Bauch', chest: 'Brust', arm: 'Oberarm', thigh: 'Oberschenkel', bf: 'Körperfett' };
function sheetBody() {
  const x = S.body.find((b) => b.date === day) || {};
  openSheet('Körperwerte', `<p class="muted">${esc(longDate(day))}. Am besten morgens nüchtern wiegen, das ist am besten vergleichbar.</p>${field('kg', 'Gewicht in kg', show(x.kg))}
    <details ${Object.keys(MEASURES).some((k) => x[k]) ? 'open' : ''}><summary>Umfänge und Körperfett</summary><div class="two">${Object.entries(MEASURES).map(([k, n]) => field(k, `${n} (${k === 'bf' ? '%' : 'cm'})`, show(x[k]))).join('')}</div></details>
    <p class="err" id="err" role="alert"></p><button class="btn main full" id="ok" style="margin-top:8px">Speichern</button>`);
  $('#ok').onclick = () => {
    const n = { date: day }; let bad = false;
    for (const k of ['kg', ...Object.keys(MEASURES)]) { const v = val(k); if (v) n[k] = v; else if ($(`#${k}`).value.trim()) bad = true; }
    if (bad || (n.kg && (n.kg < 30 || n.kg > 300)) || Object.keys(n).length < 2) { $('#err').textContent = 'Bitte prüf die Zahlen. Das Gewicht muss zwischen 30 und 300 kg liegen.'; return; }
    const rest = S.body.filter((b) => b.date !== day);
    if (!n.kg && !rest.some((b) => b.kg)) { $('#err').textContent = 'Mindestens ein Gewicht muss gespeichert bleiben.'; return; }
    S.body = [...rest, n]; save(); closeSheet(); render(); toast('Körperwerte gespeichert');
  };
}

// ---------- Verlauf ----------
function verdict() {
  const s = L.slope(weights().filter((w) => w.date > L.addDays(today(), -21)));
  if (s === null) return { t: 'Noch zu früh für ein Urteil', d: 'Wieg dich mindestens fünfmal, verteilt über zehn Tage. Dann siehst du hier, ob dein Kalorienziel passt.' };
  const wk = s * 7, [lo, hi] = L.GOALS[S.profile.goal].rate;
  const t = Math.abs(wk) < 0.05 ? 'Dein Gewicht ist stabil' : wk < 0 ? `Du verlierst ${fmt(-wk, 1)} kg pro Woche` : `Du nimmst ${fmt(wk, 1)} kg pro Woche zu`;
  const d = wk < lo ? 'Das ist schneller nach unten als geplant. Iss etwa 150 kcal mehr am Tag, damit du keine Muskeln verlierst.'
    : wk > hi ? (goal().noDeficit ? 'Dein Ziel ist aktuell, das Gewicht zu halten.' : 'Das liegt über deinem Ziel. Prüf, ob du alles einträgst, oder iss etwa 150 kcal weniger am Tag.')
      : 'Das passt genau zu deinem Ziel. Bleib dabei.';
  return { t, d, k: wk >= lo && wk <= hi ? 'good' : 'warn' };
}
function viewProgress() {
  const v = verdict(), m = L.measuredTdee(S.food, S.body, today()), g = goal();
  return `<div class="head"><h1>Verlauf</h1><button class="link" data-a="addBody">Körperwerte eintragen</button></div>
  <section class="card ${v.k || ''}"><h2>${esc(v.t)}</h2><p style="margin-top:4px">${esc(v.d)}</p></section>
  <div class="chips" style="margin:0 0 12px">${[[30, '30 Tage'], [90, '3 Monate'], [365, '1 Jahr']].map(([n, t]) => `<button class="chip" style="${n === range ? '' : 'background:var(--card)'}" data-a="range" data-n="${n}" aria-pressed="${n === range}">${t}</button>`).join('')}</div>
  <section class="card k-body"><h2>Gewicht</h2><p class="small muted">Linie: geglättet. Punkte: einzelne Messungen.</p><div id="c-weight"></div></section>
  <section class="card k-food"><h2>Kalorien</h2><p class="small muted">${range > 30 ? 'Tagesdurchschnitt pro Woche' : 'Gegessen pro Tag'}</p><div id="c-kcal"></div></section>
  <section class="card k-gym"><h2>Kraft</h2><p class="small muted">Geschätztes Maximum für eine Wiederholung${liftPick && isBw(liftPick) ? ', Körpergewicht eingerechnet' : ''}</p><div id="c-lift"></div></section>
  <section class="card k-run"><h2>Laufen</h2><p class="small muted">Kilometer pro Woche</p><div id="c-run"></div></section>
  <section class="card k-body"><h2>Umfänge und Körperfett</h2><div id="c-body"></div></section>
  <section class="card k-food"><h2>Dein echter Verbrauch</h2>${S.profile.tdee ? `<p style="margin:4px 0 10px">Dein Ziel rechnet mit <b>${fmt(S.profile.tdee)} kcal</b>, gemessen aus deinen eigenen Daten.</p>` : ''}
    ${m.ready ? `<p style="margin:4px 0 12px">Aus Essen und Gewicht der letzten 4 Wochen ergibt sich ein Verbrauch von <b>${fmt(m.tdee)} kcal</b> pro Tag. Die Rechnung liegt gerade bei ${fmt(g.tdee)} kcal.</p><button class="btn full" data-a="useTdee" data-n="${m.tdee}">Messwert übernehmen</button>`
      : `<p style="margin-top:4px">Formeln liegen oft ein paar hundert Kalorien daneben. Sobald du in 4 Wochen 14 Tage vollständig einträgst und dich an mindestens 6 Tagen wiegst, berechnet die App deinen echten Wert. Bisher: ${m.days} ${m.days === 1 ? 'Tag' : 'Tage'}.</p>`}
    ${S.profile.tdee ? '<button class="link" data-a="useTdee" data-n="0">Zurück zur Formel</button>' : ''}</section>`;
}
function mountCharts() {
  const from = L.addDays(today(), -range + 1), css = (n) => `var(--${n})`;
  const put = (id, pts, opt, min = 1, text = 'In diesem Zeitraum gibt es noch keine Einträge.') => {
    const h = $(id);
    if (pts.filter((p) => p.v != null).length < min) { h.innerHTML = `<p class="empty" style="margin-top:8px">${text}</p>`; return; }
    chart(h, { points: pts, ...opt });
  };
  put('#c-weight', L.trend(weights()).filter((w) => w.date >= from).map((w) => ({ date: w.date, v: w.trend, raw: w.kg })), { type: 'line', color: css('yellow'), unit: 'kg', digits: 1, names: ['Trend', 'gemessen'] });

  const perDay = {}; S.food.forEach((f) => { perDay[f.date] = (perDay[f.date] || 0) + f.kcal; });
  const weekly = (fn, n) => Array.from({ length: n }, (_, i) => { const d = L.addDays(L.mondayOf(today()), -7 * (n - 1 - i)); return { date: d, v: fn(d, L.addDays(d, 6)) }; });
  const weeks = range === 365 ? 52 : 13, wl = (d) => `Woche ab ${shortDate(d)}`;
  const kc = range > 30 ? weekly((a, b) => { const x = Object.keys(perDay).filter((d) => d >= a && d <= b && d < today()); return x.length ? x.reduce((s, d) => s + perDay[d], 0) / x.length : null; }, weeks)
    : Array.from({ length: 30 }, (_, i) => { const date = L.addDays(from, i); return { date, v: perDay[date] ?? null }; });
  put('#c-kcal', kc, { type: 'bar', color: css('red'), unit: 'kcal', names: [range > 30 ? 'Schnitt' : 'Gegessen'], ref: { v: goal().kcal, name: 'Ziel' } });

  const names = [...new Set([...S.workouts].sort(byDate).reverse().flatMap((w) => w.ex.map((e) => e.n)))];
  if (!names.includes(liftPick)) liftPick = names[0] || null;
  if (liftPick) {
    const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Übung'); sel.style.marginTop = '10px';
    names.forEach((n) => sel.add(new Option(n, n, false, n === liftPick)));
    sel.onchange = () => { liftPick = sel.value; const y = scrollY; render(); scrollTo(0, y); };
    $('#c-lift').before(sel);
  }
  put('#c-lift', S.workouts.filter((w) => w.date >= from).sort(byDate).flatMap((w) => w.ex.filter((e) => e.n === liftPick).map((e) => ({ date: w.date, v: bestE1rm(e, w.date) }))),
    { type: 'line', color: css('blue'), unit: 'kg', digits: 1, names: ['Maximum'] }, 1, 'Nach deinem ersten Training siehst du hier deinen Kraftverlauf.');

  put('#c-run', weekly((a, b) => round1(S.runs.filter((r) => r.date >= a && r.date <= b).reduce((s, r) => s + r.km, 0)) || null, range === 30 ? 5 : weeks), { type: 'bar', color: css('green'), unit: 'km', digits: 1, names: ['Strecke'] }, 1, 'Nach deinem ersten Lauf siehst du hier deine Wochenkilometer.');

  const chips = document.createElement('div'); chips.className = 'chips';
  chips.innerHTML = Object.entries(MEASURES).map(([k, n]) => `<button class="chip" data-a="measure" data-k2="${k}" aria-pressed="${k === bodyPick}">${n}</button>`).join('');
  $('#c-body').before(chips);
  put('#c-body', S.body.filter((b) => b[bodyPick] && b.date >= from).sort(byDate).map((b) => ({ date: b.date, v: b[bodyPick] })), { type: 'line', color: css('yellow'), unit: bodyPick === 'bf' ? '%' : 'cm', digits: 1, names: [MEASURES[bodyPick]] });
}
let rw; addEventListener('resize', () => { clearTimeout(rw); rw = setTimeout(() => { if (tab === 'verlauf' && S.profile && innerWidth !== lastW) { lastW = innerWidth; render(); } }, 200); });
let lastW = innerWidth;

// ---------- Profil ----------
const opt = (v, t, cur) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`;
function profileForm(p, first) {
  return `<div class="two"><label class="f">Geschlecht<select id="sex"><option value="">Wählen</option>${opt('m', 'Männlich', p.sex)}${opt('w', 'Weiblich', p.sex)}</select></label>${field('age', 'Alter', show(p.age))}
    ${field('height', 'Größe in cm', show(p.height))}${first ? field('kg', 'Gewicht in kg') : ''}</div>
    <label class="f">Alltag ohne Sport<select id="activity">${opt('sitzend', 'Meist sitzend (Büro, Schule, Uni)', p.activity)}${opt('gemischt', 'Mal sitzend, mal unterwegs', p.activity)}${opt('stehend', 'Viel stehen und gehen', p.activity)}${opt('koerperlich', 'Körperliche Arbeit', p.activity)}</select></label>
    <label class="f">Ziel<select id="goal">${opt('recomp', 'Fett verlieren und Muskeln aufbauen', p.goal)}${opt('cut', 'Schneller Fett verlieren', p.goal)}${opt('keep', 'Gewicht halten', p.goal)}${opt('bulk', 'Muskeln aufbauen', p.goal)}</select></label>
    <div class="two"><label class="f">Kraft pro Woche<select id="strengthPerWeek">${[0, 1, 2, 3, 4, 5, 6].map((n) => opt(n, `${n}-mal`, p.strengthPerWeek)).join('')}</select></label>${field('strengthMin', 'Minuten pro Training', show(p.strengthMin))}
    <label class="f">Läufe pro Woche<select id="runsPerWeek">${[0, 1, 2, 2.5, 3, 4, 5, 6].map((n) => opt(n, `${n === 2.5 ? '2- bis 3' : n}-mal`, p.runsPerWeek)).join('')}</select></label>${field('runKm', 'km pro Lauf', show(p.runKm))}</div>
    <p class="err" id="err" role="alert"></p><button class="btn main full" style="margin-top:8px" data-a="saveProfile">${first ? 'Los geht’s' : 'Speichern'}</button>`;
}
const DEFAULTS = { activity: 'sitzend', goal: 'recomp', strengthPerWeek: 3, strengthMin: 70, runsPerWeek: 2.5, runKm: 5 };
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIos = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function viewWelcome() {
  return `<div class="head" style="margin-top:10px"><h1>Hantelbuch</h1></div>
  ${standalone() ? '' : `<section class="card"><h3>Zuerst auf den Homescreen legen</h3><p class="small muted" style="margin-top:4px">${isIos ? 'Tipp in Safari auf Teilen und dann auf „Zum Home-Bildschirm“. Öffne die App danach von dort, denn Safari und die App speichern getrennt.' : 'Öffne das Browser-Menü und wähl „App installieren“ oder „Zum Startbildschirm“.'}</p></section>`}
  <section class="card"><h2>Deine Angaben</h2><p class="small muted">Daraus berechnet die App deinen Verbrauch und dein Kalorienziel. Alles bleibt auf diesem Gerät.</p>${profileForm(DEFAULTS, true)}</section>
  <button class="btn full" style="background:var(--card)" data-a="import">Backup einspielen</button>`;
}
function viewProfile() {
  const g = goal(), p = profile();
  return `<div class="head"><h1>Profil</h1><button class="link" data-a="tab" data-t="heute">Fertig</button></div>
  <section class="card"><h2 style="margin-bottom:6px">So kommt dein Ziel zustande</h2>
    <div class="eq"><span>Grundumsatz</span><span>${fmt(g.bmr)} kcal</span></div>
    <div class="eq"><span>Verbrauch im Schnitt, mit Training</span><span>${fmt(g.tdee)} kcal</span></div>
    <div class="eq sum"><span>Tagesziel</span><span>${fmt(g.kcal)} kcal</span></div>
    <div class="eq"><span>Protein, Kohlenhydrate, Fett</span><span>${g.protein} / ${g.carbs} / ${g.fat} g</span></div>
    <p class="small muted" style="margin-top:6px">${g.noDeficit ? 'Unter 18 oder bei niedrigem Gewicht plant die App kein Kaloriendefizit. ' : ''}${S.profile.tdee ? 'Der Verbrauch stammt aus deinen eigenen Daten.' : 'Der Verbrauch ist eine Schätzung nach Mifflin-St Jeor.'} Die App ersetzt keine ärztliche Beratung.</p></section>
  <section class="card"><h2>Angaben</h2>${profileForm(p, false)}</section>
  <section class="card"><h2>Deine Daten</h2><p class="small muted" style="margin:4px 0 12px">Alles liegt nur auf diesem Gerät. ${S.backup ? `Letztes Backup: ${esc(longDate(S.backup))}.` : 'Du hast noch kein Backup.'} Beim Scannen und bei der Online-Suche gehen nur Barcode oder Suchwort an Open Food Facts.</p>
    <button class="btn full" data-a="export">Backup erstellen</button><button class="btn full" style="margin-top:8px" data-a="import">Backup einspielen</button>
    <button class="btn full danger" style="margin-top:8px" data-a="wipe">Alle Daten löschen</button></section>
  <p class="small muted">Produktdaten: Open Food Facts (ODbL).</p>`;
}
function saveProfile() {
  const first = !S.profile, p = {};
  for (const k of ['sex', 'activity', 'goal']) p[k] = $(`#${k}`).value;
  for (const k of ['age', 'height', 'strengthPerWeek', 'strengthMin', 'runsPerWeek', 'runKm']) p[k] = val(k);
  const kg = first ? val('kg') : null;
  const bad = !p.sex ? 'Bitte wähl dein Geschlecht, die Formel braucht es.' : !p.age || p.age < 14 || p.age > 100 ? 'Das Alter muss zwischen 14 und 100 liegen.'
    : !p.height || p.height < 120 || p.height > 230 ? 'Die Größe muss in cm angegeben sein, zum Beispiel 180.' : first && (!kg || kg < 30 || kg > 300) ? 'Das Gewicht muss zwischen 30 und 300 kg liegen.'
      : p.strengthMin === null || p.strengthMin > 300 || p.runKm === null || p.runKm > 100 ? 'Bitte prüf die Angaben zum Training.' : '';
  if (bad) { $('#err').textContent = bad; return; }
  p.ageDate = today(); p.age = Math.floor(p.age); p.tdee = S.profile?.tdee || null;
  S.profile = p;
  if (first) { S.body.push({ date: today(), kg }); navigator.storage?.persist?.(); }
  save();
  if (first) { tab = 'heute'; render(); scrollTo(0, 0); } else { render(); toast('Gespeichert, dein Ziel ist neu berechnet'); scrollTo(0, 0); }
}
async function exportData() {
  const file = new File([JSON.stringify(S)], `hantelbuch-${today()}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    S.backup = today(); save(); render(); toast('Backup erstellt');
  } catch (e) { if (e.name !== 'AbortError') toast('Das Backup hat nicht geklappt. Versuch es nochmal.'); }
}
function importData() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    try {
      const d = JSON.parse(await i.files[0].text());
      if (d.v !== 1 || !d.profile || !LISTS.every((k) => Array.isArray(d[k])) || !d.body.some((b) => b.kg) || !d.plans.length) throw 0;
      if (S.profile && !confirm('Das Backup ersetzt alle Daten auf diesem Gerät. Fortfahren?')) return;
      S = merge(d); save(); render(); toast('Backup eingespielt');
    } catch { toast('Diese Datei ist kein gültiges Hantelbuch-Backup.'); }
  };
  i.click();
}

// ---------- Blatt (Dialog) ----------
let onClose = null;
const sheetEl = () => $('#sheet .sheet');
function openSheet(title, html) {
  const d = $('#sheet');
  onClose?.(); onClose = null;
  d.innerHTML = `<div class="sheet"><div class="head"><h2 id="sheet-title">${esc(title)}</h2>${iconBtn('x', 'Schließen', 'data-a="close"')}</div>${html}</div>`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
function closeSheet() { $('#sheet').close(); }
$('#sheet').addEventListener('close', () => { onClose?.(); onClose = null; meal = null; $('#sheet').replaceChildren(); });
$('#sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });

// ---------- Aktionen ----------
const ACT = {
  tab: (d) => go(d.t), close: closeSheet, day: (d) => { day = L.addDays(day, +d.n); if (day > today()) day = today(); render(); },
  addFood: (d) => { meal = d.meal || null; sheetFood(); }, scan: sheetScan, quick: sheetQuick, newItem: () => sheetItem(), online: (d, el) => online(el),
  pickFood: (d) => sheetPortion(results[d.i]), delFood: (d) => removeFrom('food', d.id, 'Eintrag gelöscht'),
  editFood: (d) => { const f = S.food.find((x) => x.id === d.id); sheetPortion(f.item || { name: f.name, kcal: f.kcal / (f.factor || 1), p: f.p / (f.factor || 1), c: 0, f: 0, fixed: true }, f); },
  check: (d) => toggleCheck(d.k2), adjust: (d) => sheetAdjust(d.k2),
  addRun: sheetRun, delRun: (d) => removeFrom('runs', d.id, 'Lauf gelöscht'), addBody: sheetBody,
  start: (d) => { const p = S.plans.find((x) => x.id === d.id); if (!p.ex.length) return sheetPlan(p.id); S.draft = { plan: p.id, name: p.name, note: p.note, start: Date.now(), ex: p.ex.map(draftEx) }; save(); render(); scrollTo(0, 0); keepAwake(); },
  editPlan: (d) => sheetPlan(d.id), newPlan: () => sheetPlan(), showWorkout: (d) => sheetWorkout(d.id),
  tick: (d, el) => tick(el), more: () => { timerEnd += 30000; tickTimer(); }, skip: stopTimer,
  addSet: (d) => { S.draft.ex[d.x].sets.push({ kg: '', reps: '', done: false }); save(); render(); },
  dropEx: (d) => { const [e] = S.draft.ex.splice(d.x, 1); save(); render(); toast(`${e.n} entfernt`, () => { if (!S.draft) return; S.draft.ex.splice(d.x, 0, e); save(); render(); }); },
  addEx: () => sheetPickEx((e) => { S.draft.ex.push(draftEx(e)); save(); closeSheet(); render(); }), finish: sheetFinish,
  cancelWorkout: () => { if (!S.draft.ex.some((e) => e.sets.some((s) => s.done)) || confirm('Dieses Training verwerfen? Die abgehakten Sätze gehen verloren.')) { S.draft = null; save(); stopTimer(); wake?.release?.(); render(); } },
  range: (d) => { range = +d.n; const y = scrollY; render(); scrollTo(0, y); }, measure: (d) => { bodyPick = d.k2; const y = scrollY; render(); scrollTo(0, y); },
  useTdee: (d) => { S.profile.tdee = +d.n || null; save(); render(); toast('Dein Kalorienziel ist angepasst'); },
  saveProfile, export: exportData, import: importData,
  wipe: () => { if (confirm('Wirklich alle Daten löschen? Das lässt sich nicht rückgängig machen.')) { S = fresh(); save(); stopTimer(); render(); scrollTo(0, 0); } },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a]?.(b.dataset, b); });

tab = readHash();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

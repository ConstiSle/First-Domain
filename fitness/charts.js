// Kleine SVG-Diagramme. Beschriftungen kommen über textContent, nie als HTML.
import { dayNum } from './logic.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, text) => {
  const e = document.createElementNS(NS, n);
  for (const k in a) e.setAttribute(k, a[k]);
  if (text !== undefined) e.textContent = text;
  return e;
};
export const fmt = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const shortDate = (iso) => `${+iso.slice(8)}.${+iso.slice(5, 7)}.`;

function ticks(lo, hi, n = 4) {
  const raw = (hi - lo) / n || 1, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const out = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step - 1e-9; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

/**
 * type 'line': points [{date, v, raw?}] (raw = Messpunkt neben der Trendlinie)
 * type 'bar':  points [{date, v}], v null = kein Eintrag
 */
export function chart(host, { type, points, color, unit, digits = 0, ref, names = ['Wert'], dateLabel = shortDate }) {
  host.replaceChildren();
  host.classList.add('chart');
  const W = Math.max(260, host.clientWidth), H = 190, L = 40, R = type === 'line' ? 14 : 6, T = 18, B = 24;
  const vals = points.flatMap((p) => [p.v, p.raw]).filter((v) => v != null);
  if (ref) vals.push(ref.v);
  let lo = type === 'bar' ? 0 : Math.min(...vals), hi = Math.max(...vals);
  if (type === 'line' && hi - lo < 2) { const m = (hi + lo) / 2; lo = Math.max(0, m - 1); hi = m + 1; }
  const tk = ticks(lo, hi), y0 = tk[0], y1 = tk[tk.length - 1];
  const y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const d0 = dayNum(points[0].date), span = dayNum(points[points.length - 1].date) - d0;
  const slot = (W - L - R) / points.length;
  const x = type === 'bar' ? (p, i) => L + slot * (i + 0.5)
    : (p) => (span ? L + 8 + ((dayNum(p.date) - d0) / span) * (W - L - R - 8) : (L + W - R) / 2);
  const xs = points.map(x);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, tabindex: 0, role: 'img',
    'aria-label': `${names[0]}, ${points.length} Einträge. Werte mit den Pfeiltasten oder in der Tabelle darunter.` });
  const td = tk.some((t) => t % 1) ? 1 : 0;
  for (const t of tk) svg.append(
    el('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: 'grid' }),
    el('text', { x: L - 6, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }, fmt(t, td)));
  let lastX = -99;
  points.forEach((p, i) => {
    if (xs[i] - lastX < 52 || (i && i < points.length - 1 && xs[xs.length - 1] - xs[i] < 52)) return;
    lastX = xs[i];
    svg.append(el('text', { x: Math.min(xs[i], W - 14), y: H - 6, class: 'tick', 'text-anchor': 'middle' }, dateLabel(p.date)));
  });
  const marks = [];
  if (type === 'bar') {
    const w = Math.min(24, Math.max(3, slot - 2));
    points.forEach((p, i) => {
      if (!p.v) return;
      const top = y(p.v), r = Math.min(4, w / 2, y(0) - top), a = xs[i] - w / 2;
      const m = el('path', { d: `M${a} ${y(0)}V${top + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z`, fill: color });
      marks[i] = m; svg.append(m);
    });
  }
  if (ref) svg.append(
    el('line', { x1: L, x2: W - R, y1: y(ref.v), y2: y(ref.v), class: 'ref' }),
    el('text', { x: W - R, y: y(ref.v) - 5, class: 'reflabel', 'text-anchor': 'end' }, `${ref.name} ${fmt(ref.v, digits)}`));
  if (type === 'line') {
    points.forEach((p, i) => { if (p.raw != null) svg.append(el('circle', { cx: xs[i], cy: y(p.raw), r: 3, class: 'raw' })); });
    svg.append(el('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${xs[i]} ${y(p.v)}`).join(''), class: 'line', stroke: color }));
    const n = points.length - 1;
    svg.append(el('circle', { cx: xs[n], cy: y(points[n].v), r: 5, class: 'dot', fill: color }));
  }
  const cross = el('line', { y1: T, y2: H - B, class: 'cross', visibility: 'hidden' });
  svg.append(cross);
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true;
  let cur = -1;
  const show = (i) => {
    cur = i;
    const p = points[i], b = document.createElement('b'), s = document.createElement('span');
    b.textContent = p.v == null ? 'kein Eintrag' : `${fmt(p.v, digits)} ${unit}`;
    s.textContent = `${names[0]}, ${dateLabel(p.date)}` + (p.raw != null ? ` · ${names[1]} ${fmt(p.raw, digits)}` : '');
    tip.replaceChildren(b, s); tip.hidden = false;
    tip.style.left = `${Math.max(0, Math.min(xs[i] - tip.offsetWidth / 2, W - tip.offsetWidth))}px`;
    marks.forEach((m, j) => m.setAttribute('opacity', j === i ? 1 : 0.45));
    if (type === 'line') { cross.setAttribute('x1', xs[i]); cross.setAttribute('x2', xs[i]); cross.setAttribute('visibility', 'visible'); }
  };
  const hide = () => { cur = -1; tip.hidden = true; cross.setAttribute('visibility', 'hidden'); marks.forEach((m) => m.removeAttribute('opacity')); };
  const at = (e) => {
    const px = (e.clientX - svg.getBoundingClientRect().left) * (W / svg.getBoundingClientRect().width);
    show(xs.reduce((best, v, i) => (Math.abs(v - px) < Math.abs(xs[best] - px) ? i : best), 0));
  };
  svg.addEventListener('pointermove', at);
  svg.addEventListener('pointerdown', at);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    show(cur < 0 ? points.length - 1 : Math.max(0, Math.min(points.length - 1, cur + step)));
  });

  const det = document.createElement('details'), sum = document.createElement('summary'), tab = document.createElement('table');
  sum.textContent = 'Werte als Tabelle';
  const row = (cells, tag) => { const tr = document.createElement('tr'); cells.forEach((c) => { const t = document.createElement(tag); t.textContent = c; tr.append(t); }); tab.append(tr); };
  const hasRaw = points.some((p) => p.raw != null);
  row(['Datum', `${names[0]} (${unit})`, ...(hasRaw ? [names[1]] : [])], 'th');
  [...points].reverse().forEach((p) => p.v != null && row([dateLabel(p.date), fmt(p.v, digits), ...(hasRaw ? [fmt(p.raw, digits)] : [])], 'td'));
  det.append(sum, tab);
  host.append(tip, svg, det);
}

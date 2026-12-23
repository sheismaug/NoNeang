/* NoNeang v1 — personal food & waist tracker (PWA, localStorage)
   หลักการ: เก็บข้อเท็จจริงดิบ แล้วคำนวณทุกอย่างทีหลังเสมอ */
'use strict';

/* ================= utils ================= */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const r1 = (n) => Math.round(n * 10) / 10;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const todayKey = () => dkey(new Date());
const TH_DAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const TH_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const thDate = (k) => { const d = parseKey(k); return TH_DAY[d.getDay()] + ' ' + d.getDate() + ' ' + TH_MON[d.getMonth()]; };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
const mondayOf = (k) => { const d = parseKey(k); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return dkey(d); };

const svgI = (key, px = 24) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true">${(ICONS[key] || ICONS.main)[1]}</svg>`;
const iconBox = (key, px = 26, box = 44, r = null) => `<span class="ic" style="width:${box}px;height:${box}px;border-radius:${r ?? box / 2}px;background:${(ICONS[key] || ICONS.main)[0]}">${svgI(key, px)}</span>`;
const slotSvg = (id, px = 22) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${SLOT_ICONS[id]}</svg>`;
const chev = (dir = 'l', px = 20) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${dir === 'l' ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'}"/></svg>`;
const xIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const pencil = (c = '#5E5E5E') => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>`;

/* ================= storage adapter ================= */
const KEY = 'noneang.v1';
let COACH = (() => { try { return JSON.parse(localStorage.getItem('noneang.coach')); } catch (e) { return null; } })();
function coachBase() { if (!db || !COACH || !COACH.base || !COACH.baseAt) return; if ((db.profile.coachBaseAt || '') >= COACH.baseAt) return; db.profile.flatGoal = COACH.base; db.profile.coachBaseAt = COACH.baseAt; Store.save(db); }
const Store = {
  load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
  save(d) { d.updatedAt = new Date().toISOString(); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { toast('บันทึกลงเครื่องไม่ได้ (พื้นที่เต็มหรือโหมดส่วนตัว)'); } if ((typeof Cloud !== 'undefined')) Cloud.queue(); }
};
let db = Store.load();
if (db) { db.skin = db.skin || []; db.sleep = db.sleep || {}; if (!db.sleepFrom) { db.sleepFrom = dkey(new Date()); window.__fixSave = true; } db.rewards = db.rewards || []; db.seenRecap = db.seenRecap || {}; db.plates = db.plates || []; db.periodEnds = db.periodEnds || {}; db.workouts = db.workouts || []; if (!db.fixUnitsV1) { (db.foods || []).forEach((f) => { if (f.kind === 'sized' && f.per100 && f.def === 100 && f.userId && f.sizes && f.sizes[0] && f.sizes[0][1] === 'ครึ่ง') { f.kind = 'item'; f.unit = 'หน่วย'; f.n = { ...f.per100 }; delete f.per100; delete f.sizes; delete f.def; } }); db.fixUnitsV1 = true; window.__fixSave = true; } db.exPrefs = db.exPrefs || { walkMin: 40, incline: 10, speed: 4.5 }; if (!db.walk40) { if (db.exPrefs.walkMin === 60) db.exPrefs.walkMin = 40; db.walk40 = true; window.__fixSave = true; } db.exGoal = db.exGoal || { weight: 3, walk: 180 }; if (db.profile && !db.profile.flatGoal) db.profile.flatGoal = 1500; const mk = db.foods.find((f) => f.id === 'milk'); if (mk && !mk.group) mk.group = 'นมโปรตีน'; }
try { coachBase(); } catch (e) {}
const save = () => Store.save(db);

/* ================= calculations ================= */
const PACE = { slow: { def: 250, name: 'สบายๆ', kg: 0.25 }, rec: { def: 500, name: 'แนะนำ', kg: 0.5 }, fast: { def: 750, name: 'เร่ง', kg: 0.75 } };
function ageOf(birth) { const b = parseKey(birth); const t = new Date(); let a = t.getFullYear() - b.getFullYear(); if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--; return a; }
const calcW = (p) => p.calcWeight || p.startWeight;
function bmr(p) { return 10 * calcW(p) + 6.25 * p.height - 5 * ageOf(p.birth) + (p.sex === 'm' ? 5 : -161); }
function baseTDEE(p) { return bmr(p) * 1.2; }
function targetBase(p) { const raw = baseTDEE(p) - PACE[p.pace].def; return { value: Math.max(p.sex === 'm' ? 1500 : 1200, Math.round(raw)), raw: Math.round(raw) }; }
const activeOf = (k) => db.activity[k] || 0;
const watchCredit = (k) => Math.round(activeOf(k) * db.profile.watchPct);
const BREAK_ADD = 350;
const breakOn = (k) => { const b = db.dietBreak; if (!b) return null; const d = k || todayKey(); const end = b.end || addDays(b.start, (b.days || 7) - 1); return d >= b.start && d <= end ? { ...b, end, day: daysBetween(b.start, d) + 1 } : null; };
const planOf = (k) => { const c = COACH && COACH.days && COACH.days[k]; return c && c.g ? c.g : (db.profile.flatGoal || 1500) + (c ? 0 : (shiftOn(k) && COACH && COACH.week === mondayOf(k) ? 200 : 0)); };
/* the week plan rebalances every day: what was really eaten on past days of the plan week comes out of
   (or goes back into) the days still left, split by their planned size. Each day moves at most −250/+150, floor 1,400. */
function weekAdj() {
  if (!COACH || !COACH.days || COACH.week !== mondayOf(todayKey())) return null;
  const t = todayKey(); const ds = [...Array(7)].map((_, i) => addDays(COACH.week, i));
  let W = 0, spent = 0, rest = 0, diff = 0, past = 0;
  ds.forEach((d) => { const pl = planOf(d); W += pl; if (d < t) { const has = entriesOn(d).length > 0 && db.dayStatus[d] !== 'skip'; const k = has ? totals(d).k : pl; spent += k; if (has) { diff += k - pl; past++; } } else rest += pl; });
  if (!rest) return null; return { f: (W - spent) / rest, diff: Math.round(diff), past, left: ds.filter((d) => d >= t).length };
}
const goalOf = (k) => { const pl = planOf(k); let g = pl;
  if (k >= todayKey()) { const a = weekAdj(); if (a && a.past && mondayOf(k) === COACH.week) g = Math.max(1400, Math.min(pl + 150, Math.max(pl - 250, Math.round(pl * a.f / 10) * 10))); }
  return g + (breakOn(k) ? BREAK_ADD : 0); };
const okOf = (k) => goalOf(k) + 100;
const protPerKg = () => db.profile.protPerKg ?? 1.6;
const proteinTarget = () => Math.round(protPerKg() * calcW(db.profile));
const FIBER = 25;
const entriesOn = (k) => db.entries.filter((e) => e.date === k);
function totals(k) { return entriesOn(k).reduce((a, e) => ({ k: a.k + e.k, p: a.p + e.p, f: a.f + e.f }), { k: 0, p: 0, f: 0 }); }
const foodById = (id) => db.foods.find((f) => f.id === id);
/* ---- prices: baht per 1 unit of a food (per 100 g when it is weighed). db.prices = what Cheese typed (wins), PRICES (prices.js) = Claude's table from receipts / estimates (e = estimate, shown with ≈) ---- */
const priceKey = (e) => e.foodId || e.name;
function priceFor(id, name) { const mine = db.prices || {}; const T = typeof PRICES === 'undefined' ? {} : PRICES;
  const x = (id && mine[id]) || (name && mine[name]) || (id && T[id]) || (name && T[name]); return x && x.b > 0 ? x : null; }
function priceBase(e) { const f = e.foodId ? resolveFood(e.foodId) : null;
  if (f && f.raw) return { mult: f.price1 * (f.kind === 'sized' ? (e.grams || f.def) / 100 : e.qty || 1), unit: e.unitLabel || f.unit };
  if (f && f.kind === 'sized') return { mult: (e.grams || f.def || 100) / 100, unit: '100 g' };
  if (f) return { mult: e.qty || 1, unit: f.unit || 'มื้อ' };
  if (e.part) return { mult: (e.qty || 1) * e.part, unit: e.grams ? Math.round(e.grams / (e.qty || 1) / e.part) + ' g' : r1(1 / e.part) + ' ' + String(e.unitLabel || '').replace(/^[\d.]+\s*/, '') };
  const q = e.qty || 1; return { mult: q, unit: q === 1 ? (e.unitLabel || 'ครั้ง') : (String(e.unitLabel || '').replace(/^[\d.]+\s*/, '') || 'ครั้ง') }; }
function costOf(e) { const p = priceFor(e.foodId, e.name); return p ? { b: p.b * priceBase(e).mult, est: !!p.e } : null; }
function costSum(list) { let b = 0, est = false, n = 0; list.forEach((e) => { const c = costOf(e); if (c) { b += c.b; n++; est = est || c.est; } }); return n ? { b, est, n } : null; }
const bt = (n) => (Math.round(n * 100) / 100).toLocaleString('en-US');
const baht = (c) => (c.est ? '≈ ' : '') + '฿' + fmt(c.b);
function nutr(food, opt = {}) {
  if (food.kind === 'sized') { const g = opt.grams || food.def; const m = g / 100 * (opt.qty || 1); return { k: food.per100.k * m, p: food.per100.p * m, f: food.per100.f * m }; }
  if (!food.n) return null;
  const q = opt.qty || 1; return { k: food.n.k * q, p: food.n.p * q, f: food.n.f * q };
}
function slotNow() { const h = new Date().getHours(); const hh = h < 5 ? h + 24 : h; return (SLOTS.find((s) => hh >= s.from && hh < s.to) || SLOTS[4]).id; }
function mealFoods() {
  const p = db.profile;
  return p.meats.map((m) => { const mt = MEATS[m]; const k = mt.per100.k * p.meatG / 100 + RICE100.k * p.riceG / 100; const pr = mt.per100.p * p.meatG / 100 + RICE100.p * p.riceG / 100; const f = RICE100.f * p.riceG / 100;
    return { id: 'meal-' + m, name: 'ข้าว+' + mt.name.replace('อก', ''), full: mt.name + ' ' + p.meatG + ' g + ข้าว ' + p.riceG + ' g', icon: mt.icon, kind: 'item', unit: 'มื้อ', n: { k, p: pr, f }, src: 'dict' }; });
}

/* chin level: waist (3-measure average) with fallback to weight % */
function bodySeries(field) { return db.body.filter((b) => b[field] != null).sort((a, b) => a.date.localeCompare(b.date)); }
function chinCompute() {
  const p = db.profile; const w = bodySeries('waist');
  if (w.length) {
    const start = w[0].waist; const last3 = w.slice(-3); const avg = last3.reduce((a, b) => a + b.waist, 0) / last3.length; const drop = start - avg;
    const target = p.height * 0.5;
    let lv = drop >= 6 || avg < target ? 3 : drop >= 4 ? 2 : drop >= 2 ? 1 : 0;
    return { lv, mode: 'waist', start, avg, cur: w[w.length - 1].waist, drop, target };
  }
  const wt = bodySeries('weight');
  if (!wt.length) return { lv: 0, mode: 'none' };
  const start = wt[0].weight; const last3 = wt.slice(-3); const avg = last3.reduce((a, b) => a + b.weight, 0) / last3.length; const pct = (start - avg) / start * 100;
  return { lv: pct >= 7.5 ? 3 : pct >= 5 ? 2 : pct >= 2.5 ? 1 : 0, mode: 'weight', start, avg, cur: wt[wt.length - 1].weight, pct };
}
function updateChin() {
  const c = chinCompute(); const s = db.chin || { level: 0, lower: 0 };
  if (c.lv >= s.level) { s.level = c.lv; s.lower = 0; } else { s.lower++; if (s.lower >= 3) { s.level = c.lv; s.lower = 0; } }
  db.chin = s;
}
const chinLevel = () => (db.chin ? db.chin.level : 0);

/* period → predicted pre-menstrual windows */
function lutealDays() {
  const ps = [...db.periods].sort(); const set = new Set();
  const mark = (start) => { for (let i = 1; i <= 7; i++) set.add(addDays(start, -i)); };
  ps.slice(1).forEach(mark);
  if (ps.length) {
    let len = 28; if (ps.length >= 2) { const gaps = []; for (let i = 1; i < ps.length; i++) gaps.push(daysBetween(ps[i - 1], ps[i])); len = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length); if (len < 21 || len > 40) len = 28; }
    mark(addDays(ps[ps.length - 1], len));
  }
  return set;
}

/* suggestion engine */
function suggestCombos(dateK, store) {
  const t = totals(dateK); const rem = goalOf(dateK) - t.k; const Pg = Math.max(0, proteinTarget() - t.p); const Fg = Math.max(0, FIBER - t.f);
  if (rem < 60) return { rem, Pg, Fg, combos: [] };
  const cands = [];
  db.foods.filter((f) => f.addon && !f.hidden && (store === 'all' || (f.stores || []).includes(store))).forEach((f) => {
    if (f.kind === 'sized') cands.push({ food: f, grams: f.def, qty: 1, n: nutr(f, { grams: f.def }) });
    else if (f.n) { cands.push({ food: f, qty: 1, n: nutr(f) }); if (f.n.k <= 120) cands.push({ food: f, qty: 2, n: nutr(f, { qty: 2 }) }); }
  });
  const res = []; const L = cands.length;
  const score = (items) => { const s = items.reduce((a, i) => ({ k: a.k + i.n.k, p: a.p + i.n.p, f: a.f + i.n.f }), { k: 0, p: 0, f: 0 }); if (s.k > rem) return null;
    const wp = Pg > 0 ? (Fg > 0 ? 0.55 : 0.9) : 0; const wf = Fg > 0 ? (Pg > 0 ? 0.35 : 0.9) : 0;
    const sc = (Pg > 0 ? wp * Math.min(1, s.p / Pg) : 0) + (Fg > 0 ? wf * Math.min(1, s.f / Fg) : 0) + 0.1 * (s.k / rem) - 0.02 * items.length; return { items, sum: s, sc }; };
  for (let a = 0; a < L; a++) { let r = score([cands[a]]); if (r) res.push(r);
    for (let b = a + 1; b < L; b++) { if (cands[b].food === cands[a].food) continue; r = score([cands[a], cands[b]]); if (r) res.push(r);
      for (let c = b + 1; c < L; c++) { if (cands[c].food === cands[a].food || cands[c].food === cands[b].food) continue; r = score([cands[a], cands[b], cands[c]]); if (r) res.push(r); } } }
  res.sort((x, y) => y.sc - x.sc);
  const seen = new Set(); const combos = res.filter((r) => { const k = r.items.map((i) => i.food.id).sort().join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  return { rem, Pg, Fg, combos };
}

/* ================= app state ================= */
const S = { view: 'today', obStep: 1, ob: null, date: null, logDate: null, ctx: null, q: '', store: 'all', comboIdx: 0, pick: {}, sheet: null, weekOff: 0, wsel: null, dsel: null, toast: null, comp: null, checked: false };

function go(view, extra = {}) { Object.assign(S, { view, sheet: null }, extra); if (!['today', 'log'].includes(view)) S.toast = null; render(); window.scrollTo(0, 0); }
function openSheet(sheet) { S.sheet = sheet; renderLayer(); }
function closeSheet() { S.sheet = null; renderLayer(); if (S.view === 'today') setTimeout(sleepNag, 600); }

let toastTimer = null;
function toast(msg, undoId = null, mood = 'yay') {
  S.toast = { msg, undoId, mood }; renderToast();
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = null; renderToast(); }, 4500);
}

/* ================= logging ================= */
function addEntry(food, opt = {}) {
  const n = opt.n || nutr(food, opt);
  if (!n) { openSheet({ type: 'label', foodId: food.id, then: opt }); return null; }
  const date = opt.date || (S.ctx && S.ctx.date) || todayKey(); const slot = opt.slot || (S.ctx && S.ctx.slot) || slotNow();
  const qty = opt.qty || 1;
  const unit = food.kind === 'sized' ? (opt.grams || food.def) + ' g' : qty + ' ' + (food.unit || 'หน่วย');
  const e = { id: uid(), userId: db.userId, date, slot, foodId: food.raw ? null : food.id, name: food.name, icon: food.icon, cat: food.cat, qty, grams: opt.grams || null, unitLabel: opt.label || unit, k: r1(n.k), p: r1(n.p), f: r1(n.f), src: opt.src || food.src || 'dict', createdAt: new Date().toISOString(), schemaVersion: 1 };
  if (food.raw) e.part = priceBase({ foodId: food.id, qty, grams: e.grams }).mult / qty;
  db.entries.push(e); food.lastUsed = e.createdAt; food.uses = (food.uses || 0) + 1; save();
  return e;
}
function afterLog(entries) {
  if (!entries.length) return;
  const date = entries[0].date; const left = goalOf(date) - totals(date).k;
  const label = entries.length === 1 ? entries[0].name + ' · ' + fmt(entries[0].k) + ' kcal' : entries.length + ' อย่าง · ' + fmt(entries.reduce((a, e) => a + e.k, 0)) + ' kcal';
  const ret = S.ctx && S.ctx.ret ? S.ctx.ret : 'today';
  S.ctx = ret === 'log' ? S.ctx : null;
  go(ret === 'log' ? 'log' : 'today');
  toast(label + (left >= 0 ? ' · เหลือ ' + fmt(left) : ' · เกินมา ' + fmt(-left)), entries.map((e) => e.id), left < 0 ? 'calm' : 'yay');
}
function undo(ids) { if (typeof ids === 'function') ids(); else db.entries = db.entries.filter((e) => !ids.includes(e.id)); save(); S.toast = null; renderToast(); render(); }

/* ================= components ================= */
function hero(title, sub, opts = {}) {
  const back = opts.back ? `<button class="back" data-act="back" data-to="${opts.back}" aria-label="กลับ">${chev('l')}</button>` : '';
  return `<div class="hero" style="padding-bottom:${opts.pb ?? 70}px">
    <span class="blob" style="width:160px;height:160px;right:-40px;top:-56px"></span><span class="blob" style="width:80px;height:80px;left:150px;bottom:-34px"></span>
    <div class="row">${back}<div style="flex:1;min-width:0"><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${opts.right || ''}</div></div>`;
}
function topBar(title, sub, back) { return `<div class="top"><button class="back" data-act="back" data-to="${back}" aria-label="กลับ">${chev('l')}</button><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`; }
function nav() {
  const b = (v, label, d) => `<button class="${S.view === v ? 'on' : ''}" data-act="nav" data-to="${v}"><span class="pill"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${d}</svg></span>${label}</button>`;
  return `<nav class="nav">${b('today', 'วันนี้', '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>')}${b('log', 'ย้อนหลัง', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>')}${b('week', 'ภาพรวม', '<path d="M5 20V10M12 20V4M19 20v-7"/>')}</nav>`;
}
function ring(pct, size, stroke, col, track, over = 0) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const d = Math.max(0, Math.min(1, pct)) * c;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/>${d > 0.5 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${d} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}${over > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#FF8A65" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${Math.min(1, over) * c} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}</svg>`;
}
const fillTile = (key, pct, col, tint) => `<span class="ic" style="width:46px;height:46px;border-radius:15px;background:linear-gradient(to top,${col} ${pct}%,${tint} ${pct}%)">${svgI(key, 28)}</span>`;

/* ================= views ================= */
/* the meal picked on Today: what the log button logs into. Goes back to "now" when the time of day moves on. */
const homeSlot = () => (S.homeSlot && S.homeSlotNow === slotNow() ? S.homeSlot : slotNow());
const setHomeSlot = (id) => { S.homeSlot = id; S.homeSlotNow = slotNow(); };
/* outfits for the girl on Today. Nothing picked yet = the seasonal one in December, stripes otherwise. */
const COSTUMES = [{ id: 'stripe', name: 'เสื้อลาย', src: 'w/today-girl.webp', right: -22 }, { id: 'santa', name: 'ซานต้า', xmas: true, src: 'w/girl-santa.webp', right: -8 }, { id: 'deer', name: 'กวางน้อย', xmas: true, src: 'w/girl-deer.webp', right: -14 }];
const costume = () => COSTUMES.find((c) => c.id === db.costume) || COSTUMES[todayKey().slice(5, 7) === '12' ? 1 : 0];
/* a string of small warm lights under the status bar, in December while she wears a Christmas outfit */
const LIGHTS_ON = () => !!costume().xmas && todayKey().slice(5, 7) === '12';
function xmasLights() {
  const at = (a, b, sag, t) => ({ x: a + (b - a) * t, y: 1 + sag * 4 * t * (1 - t), r: Math.atan(sag * 4 * (1 - 2 * t) / (b - a)) * 57.3 });
  const swags = [[-8, 128, 17], [128, 262, 20], [262, 398, 17]];
  const wire = swags.map(([a, b, sag]) => `M${a} 1Q${(a + b) / 2} ${1 + sag * 2} ${b} 1`).join('');
  const bulbs = swags.flatMap(([a, b, sag], i) => [0.14, 0.38, 0.62, 0.86].map((t, j) => { const p = at(a, b, sag, t); return `<g transform="translate(${r1(p.x)} ${r1(p.y)}) rotate(${r1(p.r * 0.6)})"><circle class="glow" cy="9" r="13" fill="url(#xg)" style="animation-delay:${-((i * 4 + j) * 7 % 12) / 3}s"/><rect x="-2" y="-1" width="4" height="4.5" rx="1" fill="#4B5A44"/><path d="M0 3C3.4 5 4.4 8 3.6 10.6C3 12.8 1.5 14.4 0 15.4C-1.5 14.4 -3 12.8 -3.6 10.6C-4.4 8 -3.4 5 0 3Z" fill="#FFC23D"/><ellipse cx="-0.9" cy="8" rx="1.1" ry="2.4" fill="#FFF3C9"/></g>`; })).join('');
  return `<svg class="xmas" viewBox="0 0 390 48" aria-hidden="true"><defs><radialGradient id="xg"><stop offset="0" stop-color="#FFC93D" stop-opacity=".6"/><stop offset="1" stop-color="#FFD76A" stop-opacity="0"/></radialGradient></defs><path d="${wire}" fill="none" stroke="#4B5A44" stroke-width="1.3"/>${bulbs}</svg>`;
}
const slotName = (id) => SLOTS.find((x) => x.id === id).name;
const PLUS = (px = 14) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
function vToday() {
  const k = todayKey(); const t = totals(k); const goal = goalOf(k); const rem = goal - t.k; const over = rem < 0; const br = breakOn(); const st = shiftType(k);
  const sub = `<div class="row" style="gap:8px;margin-top:3px;flex-wrap:wrap;font-size:14px">${st && SHIFT_T[st] ? `<button data-act="sheet" data-type="shiftTip" style="border:none;background:none;padding:4px 0;font-size:14px;color:var(--mut)">${SHIFT_T[st].label} เริ่ม ${hm(SHIFT_T[st].from)}</button>` : ''}${br ? `<button data-act="nav" data-to="me" style="border:none;background:#E3F3FD;border-radius:14px;padding:4px 10px;font-size:13px;font-weight:700">พักเครื่อง ${br.day}/7</button>` : waistPill()}</div>`;
  const lit = LIGHTS_ON(); const head = `${lit ? xmasLights() : ''}<div style="padding:calc(${lit ? 46 : 16}px + env(safe-area-inset-top)) 20px 0;display:flex;align-items:flex-start;gap:12px"><div style="flex:1;min-width:0"><h1 style="margin:0;font-size:24px;font-weight:700;line-height:1.25">${thDate(k)}</h1>${sub}</div>
    <span role="img" aria-label="จดติดต่อกัน ${streakInfo().cur} วัน" style="display:inline-flex;align-items:center;gap:3px;height:40px;font-size:15px;font-weight:700">${svgI('flame', 20)}${streakInfo().cur}</span>
    <button data-act="nav" data-to="me" aria-label="หน้าฉัน · ตั้งค่า" class="back" style="width:40px;height:40px;background:#F6F5F1"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></button></div>`;
  /* the ring fills with what is eaten: empty in the morning, full at the goal, orange past it. The number inside is what is left. */
  const pct = Math.min(1, t.k / goal); const col = over ? '#FF9F5A' : br ? '#4AA8E0' : '#FFD000';
  const nut = (ic, l, ate, goalG) => `<div class="row" style="gap:9px">${iconBox(ic, 21, 36)}<div style="line-height:1.3"><div class="mut" style="font-size:13px">${l}</div><b style="font-size:16px;white-space:nowrap">${Math.round(ate)}<span class="mut" style="font-weight:500">/${goalG} g</span></b></div></div>`;
  const hero = `<div style="position:relative;height:318px;overflow:hidden"><span style="position:absolute;right:-60px;bottom:-80px;width:280px;height:280px;border-radius:50%;background:${br ? '#E3F3FD' : '#FFF6D6'}"></span>
    <button data-act="sheet" data-type="costume" aria-label="เปลี่ยนชุด" style="position:absolute;right:${costume().right}px;bottom:0;width:176px;height:220px;border:none;background:none;padding:0"><img src="${costume().src}" alt="" width="176" height="220" style="display:block"></button>
    <button data-act="${COACH && COACH.week === mondayOf(k) ? 'sheet' : 'noop'}" data-type="coachWeek" aria-label="${over ? 'เกินมา ' + fmt(-rem) : 'กินได้อีก ' + fmt(rem)} kcal จาก ${fmt(goal)} · ดูงบของสัปดาห์" style="position:absolute;left:18px;top:12px;width:196px;height:196px;border:none;background:none;padding:0;border-radius:98px">${ring(pct, 196, 16, col, '#F0EEE8')}
      <span style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15"><span class="mut" style="font-size:15px">${over ? 'เกินมา' : 'กินได้อีก'}</span><b style="font-size:48px;letter-spacing:-.5px;${over ? 'color:#C2522E' : ''}">${fmt(Math.abs(rem))}</b><span class="mut" style="font-size:14px">จาก ${fmt(goal)} kcal</span></span></button>
    <div style="position:absolute;left:24px;bottom:4px;display:flex;flex-direction:column;gap:10px">${nut('chicken', 'โปรตีน', t.p, proteinTarget())}${nut('veg', 'ไฟเบอร์', t.f, FIBER)}</div></div>`;
  return head + hero + coachCheckCard() + `<div style="padding:14px 16px 0">${mealStrip(k)}<button data-act="openBuild" class="btn" style="margin-top:10px;height:58px;border-radius:29px;font-size:18px;gap:10px"><span class="ic" style="width:28px;height:28px;border-radius:14px;background:#fff">${PLUS(13)}</span>จดมื้อ${slotName(homeSlot())}</button></div>` + todayTiles(k) + `<div style="padding:24px 20px 0"><b style="font-size:18px;display:block;margin-bottom:4px">วันนี้กินอะไรไป</b>${mealList(k)}</div>` + `<div style="padding:0 4px">${finishDayCard()}</div>` + nav();
}
/* kcal per meal at a glance; tap = pick the meal the log button logs into */
function mealStrip(k) {
  const cur = homeSlot();
  return `<div role="radiogroup" aria-label="เลือกมื้อที่จะจด" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px">${SLOTS.map((s) => { const on = s.id === cur; const list = entriesOn(k).filter((e) => e.slot === s.id); const sum = fmt(list.reduce((a, e) => a + e.k, 0));
    return `<button role="radio" aria-checked="${on}" aria-label="${s.name}${list.length ? ' ' + sum + ' kcal' : ''}" data-act="homeSlotPick" data-v="${s.id}" style="border:none;background:none;padding:6px 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px"><span class="ic" style="width:46px;height:46px;border-radius:23px;background:${on ? '#FFF3B0;box-shadow:0 0 0 2px #FFD000' : '#F6F5F1'}">${slotSvg(s.id, 24)}</span><span style="font-size:13px;font-weight:${on ? 700 : 500};color:${on ? 'var(--ink)' : 'var(--mut)'};white-space:nowrap">${s.name}</span><span style="font-size:13px;font-weight:700;height:17px">${list.length ? sum : ''}</span></button>`; }).join('')}</div>`;
}
/* all five meals of a day in one list, folded until tapped. Drag a food by its grip (or hold the row) onto another meal to move it there. */
const GRIP = '<svg width="12" height="18" viewBox="0 0 12 18" fill="#B9B5AA" aria-hidden="true"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></svg>';
function mealList(k) {
  return SLOTS.map((s, si) => { const es = entriesOn(k).filter((e) => e.slot === s.id); const c = costSum(es); const fk = k + s.id; const open = !!(S.mopen || {})[fk];
    const head = `<div class="row" style="gap:10px;min-height:46px">${es.length ? `<button data-act="mealFold" data-k="${fk}" aria-expanded="${open}" style="flex:1;min-width:0;min-height:46px;border:none;background:none;padding:0;display:flex;align-items:center;gap:10px;text-align:left">` : '<span style="flex:1;display:flex;align-items:center;gap:10px">'}<span style="display:flex;width:26px;justify-content:center">${slotSvg(s.id, 24)}</span><b style="font-size:16px;white-space:nowrap;${es.length ? '' : 'font-weight:500;color:var(--mut)'}">${s.name}</b>${es.length ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8A867C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;transform:rotate(${open ? 180 : 0}deg)"><path d="M6 9l6 6 6-6"/></svg>` : ''}<span style="flex:1"></span>${c ? `<span class="mut" style="font-size:13px;white-space:nowrap">${baht(c)}</span>` : ''}${es.length ? `<b style="font-size:15px;white-space:nowrap">${fmt(es.reduce((a, e) => a + e.k, 0))}</b></button>` : '</span>'}<button data-act="logAdd" data-slot="${s.id}" data-date="${k}" aria-label="เพิ่มมื้อ${s.name}" style="width:34px;height:34px;border-radius:17px;border:none;background:#F6F5F1;display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0">${PLUS(13)}</button></div>`;
    const rows = !open ? '' : es.map((e) => `<div data-drag="${e.id}" class="food${S.moved === e.id ? ' moved' : ''}"><button data-act="sheet" data-type="edit" data-id="${e.id}" style="flex:1;min-width:0;border:none;background:none;padding:8px 0 8px 8px;display:flex;align-items:center;gap:10px;text-align:left">${iconBox(e.icon, 20, 34)}<span style="flex:1;min-width:0"><span style="font-size:15px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(e.name)}</span><span class="mut" style="font-size:13px">${esc(e.unitLabel)}</span></span><span style="font-size:15px">${fmt(e.k)}</span></button><span data-grip="1" aria-hidden="true" class="grip">${GRIP}</span></div>`).join('');
    return `<div data-slotzone="${s.id}" style="${si ? 'border-top:1px solid #F0EDE5;' : ''}">${head}${rows}</div>`; }).join('');
}
/* the three things logged once a day */
function todayTiles(k) {
  const s = sleepOf(k); const ex = exOn(k); const mins = ex.reduce((a, w) => a + (w.min || 0), 0); const sk = skinOn(k);
  const tile = (act, extra, ic, l, val, done) => `<button data-act="${act}" ${extra} aria-label="${l} ${val}" style="flex:1;min-width:0;border:none;text-align:left;border-radius:22px;background:${done ? '#F8F7F3' : '#fff;box-shadow:inset 0 0 0 1.5px #E8E5DC'};padding:12px"><span style="height:30px;display:flex;align-items:center;justify-content:space-between">${ic}${done ? '' : `<span class="ic" style="width:24px;height:24px;border-radius:12px;background:#F6F5F1">${PLUS(11)}</span>`}</span><span class="mut" style="font-size:13px;display:block;margin-top:6px">${l}</span><span style="font-size:15px;font-weight:700;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${val}</span></button>`;
  const face = skinFace(sk.length && sk[0].area !== 'ot' ? sk[0].area : 'jw', sk.length > 0).replace(/width="38" height="38"/, 'width="32" height="32"');
  const exIc = ex.length ? exIcon(ex[ex.length - 1].type) : 'shoe';
  return `<div style="display:flex;gap:8px;padding:18px 16px 0">${tile('sleepOpen', `data-d="${k}"`, SLEEP_IC(24), 'นอน', s ? durTxt(sleepMin(s)) : 'ยังไม่ได้จด', !!s)}${tile('sheet', 'data-type="move"', svgI(exIc, 26), 'ขยับ', ex.length ? (mins ? mins + ' นาที' : 'ทำแล้ว') : 'ยังไม่ได้จด', ex.length > 0)}${tile('sheet', 'data-type="skin"', face, 'สิว', sk.length ? (sk.length > 1 ? sk.length + ' จุด' : SKIN_AREA[sk[0].area].split('/')[0] + ' ' + SKIN_N[sk[0].count]) : 'ไม่มี', sk.length > 0)}</div>`;
}

/* KANN recipes that fit what is left today (kann.js is generated from KANN's library). Changes daily, skips dairy/cocoa. */
function kannCard(k, rem, bare) {
  if (rem < 80) return '';
  let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rot = (arr, n) => { const o = []; for (let i = 0; i < Math.min(n, arr.length); i++) o.push(arr[(h + i) % arr.length]); return o; };
  const r50 = (v) => Math.round(v / 50) * 50, r5 = (v) => Math.round(v / 5) * 5;
  /* her own go-to foods (logged ≥2 times in 45 days) that fit what is left */
  /* one main plate when there is room for it, plus one small add-on; each rotates daily among her 3 most frequent */
  let pool = []; try { pool = rescueFoods().filter((it) => it.n >= 2 && it.k >= 50 && it.k <= rem + 25).sort((a, b) => b.n - a.n || b.fill - a.fill); } catch (e) {}
  const mains = pool.filter((it) => it.k >= 250).slice(0, 3), smalls = pool.filter((it) => it.k < 250).slice(0, 3);
  let mine = rem >= 300 && mains.length ? [...rot(mains, 1), ...rot(smalls, 1)] : rot(smalls.length ? smalls : pool.slice(0, 3), 2);
  mine = mine.filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i).sort((a, b) => b.k - a.k);
  const fit = typeof KANN_RECIPES === 'undefined' ? [] : KANN_RECIPES.filter((r) => !r.a && r.k > 0 && r.k <= rem + 25);
  const kann = rot(fit.slice().sort((a, b) => b.p / b.k - a.p / a.k).slice(0, 8), mine.length ? 2 : 3).sort((a, b) => a.k - b.k);
  if (!mine.length && !kann.length) return '';
  const sec = (t) => `<span class="small mut" style="display:block;font-weight:700;font-size:12px;margin-top:10px">${t}</span>`;
  const rowM = (it, i) => `<div class="row" style="padding:9px 0;gap:12px;${i ? 'border-top:1px solid #F2EEE6' : ''}">${iconBox(it.icon, 20, 40)}<span style="flex:1;min-width:0"><b style="display:block;font-size:15px">${esc(it.name)}</b><span class="small mut">${fmt(it.k)} kcal · โปรตีน ${Math.round(it.p)} g</span></span><button data-act="rescueLog" data-n="${esc(it.name)}" style="border:none;border-radius:16px;background:#FFF3B0;height:32px;padding:0 12px;font-size:13px;font-weight:700;white-space:nowrap">+ จด</button></div>`;
  const rowK = (r, i) => `<button data-act="openKann" style="width:100%;border:none;background:none;padding:9px 0;display:flex;align-items:center;gap:12px;text-align:left;${i ? 'border-top:1px solid #F2EEE6' : ''}"><span class="ic" style="width:40px;height:40px;border-radius:14px;background:#FFF3B0;font-size:21px;flex-shrink:0">${esc(r.e)}</span><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">${esc(r.n)}</b><span class="small mut">${fmt(r50(r.k))} kcal · โปรตีน ${r5(r.p)} g${r.min ? ' · ' + r.min + ' นาที' : ''}</span></span>${chev('r', 16)}</button>`;
  return `<div ${bare ? '' : 'class="card" style="margin-top:14px;padding:14px 16px 8px"'}>
    ${bare ? '' : `<b style="font-size:16px">เหลือ ~${fmt(r50(rem))} kcal กินเพิ่มได้</b>`}
    ${mine.length ? sec('ที่กินประจำ') + mine.map(rowM).join('') : ''}
    ${kann.length ? sec('ลองทำจาก KANN') + kann.map(rowK).join('') : ''}</div>`;
}

function vSuggest() {
  const k = (S.ctx && S.ctx.date) || todayKey(); const s = suggestCombos(k, S.store); const back = S.ctx && S.ctx.ret === 'log' ? 'log' : 'today';
  const stores = ['all', '7-11', 'Lotus', 'ยิม'];
  const seg = `<div class="seg" style="margin:0 16px;margin-top:-30px;position:relative;background:#fff;box-shadow:0 10px 24px rgba(31,31,31,.10);padding:6px">${stores.map((x) => `<button class="${S.store === x ? 'on' : ''}" style="${S.store === x ? 'background:var(--yl)' : ''}" data-act="store" data-v="${x}">${x === 'all' ? 'ทุกที่' : x}</button>`).join('')}</div>`;
  let body = '';
  const missing = db.foods.filter((f) => f.addon && !f.hidden && f.kind !== 'sized' && !f.n);
  const miss = missing.length ? `<button class="card" data-act="sheet" data-type="label" data-id="${missing[0].id}" style="border:none;width:calc(100% - 32px);background:var(--g);box-shadow:none;display:flex;align-items:center;gap:10px;text-align:left">${iconBox(missing[0].icon, 22, 36)}<span style="flex:1;font-size:13px"><b>${esc(missing[0].name)}</b> ยังไม่มีค่าจากฉลาก กรอกครั้งเดียวจะได้ถูกแนะนำด้วย</span>${chev('r', 16)}</button>` : '';
  if (s.rem < 60) body = `<div class="empty">${mascot(s.rem < 0 ? 'calm' : 'proud', 140)}<b style="font-size:18px">${s.rem < 0 ? 'วันนี้เกินเป้าแล้ว' : 'วันนี้พอดีแล้ว!'}</b><span class="mut">${s.rem < 0 ? 'ไม่เป็นไร พรุ่งนี้ค่อยว่ากัน' : 'ไม่ต้องเติมอะไรแล้ว'}</span></div>`;
  else if (!s.combos.length) body = `<div class="empty">${mascot('huh', 140)}<b style="font-size:18px">ยังไม่มีของเติมที่ลงตัว</b><span class="mut">ลองเปลี่ยนร้าน หรือเพิ่มของเติมใน ฉัน → รายการอาหารของฉัน</span></div>`;
  else {
    const c = s.combos[S.comboIdx % s.combos.length];
    const rows = c.items.map((i, idx) => { const f = i.food; const size = f.kind === 'sized' ? (f.sizes.find((z) => z[0] === i.grams) || [])[2] : null;
      return `<button data-act="comboEdit" data-i="${idx}" style="border:none;background:none;padding:6px 0;display:flex;align-items:center;gap:12px;text-align:left;width:100%">${iconBox(f.icon, 34, 58, 20)}<span style="flex:1"><span style="display:block;font-size:16px;font-weight:700">${esc(f.name)}</span><span class="small mut">${f.kind === 'sized' ? i.grams + ' g' : i.qty + ' ' + esc(f.unit)}${size ? ` <span class="badge" style="background:var(--yl);color:var(--ink)">${size}</span>` : ''} ${(f.stores || []).length ? '· ' + esc(f.stores.join('/')) : ''}</span></span><span style="font-size:15px;font-weight:700">${fmt(i.n.k)}</span></button>`; }).join('');
    const gauge = (pct, col, track, key, label) => `<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="position:relative;width:52px;height:52px">${ring(pct, 52, 6, col, track)}<span class="ic" style="position:absolute;inset:0">${svgI(key, 18)}</span></span><span style="font-size:12px;font-weight:700">${label}</span></div>`;
    const pg = s.Pg ? Math.min(1, c.sum.p / s.Pg) : 1; const fg = s.Fg ? Math.min(1, c.sum.f / s.Fg) : 1;
    body = `<div class="card" style="margin-top:14px;display:flex;flex-direction:column;gap:6px">${rows}
      <div style="margin-top:8px;background:var(--g);border-radius:20px;padding:12px 8px" class="grid3">
        ${gauge(c.sum.k / s.rem, '#FFD000', '#FFF3B0', 'flame', fmt(c.sum.k) + '/' + fmt(s.rem))}
        ${gauge(pg, '#FF7A59', '#FFE6E0', 'chicken', s.Pg ? (pg >= 1 ? 'ครบ ✓' : r1(c.sum.p) + '/' + Math.round(s.Pg)) : 'ครบแล้ว')}
        ${gauge(fg, '#4FA374', '#D6EEDC', 'veg', s.Fg ? (fg >= 1 ? 'ครบ ✓' : r1(c.sum.f) + '/' + Math.round(s.Fg)) : 'ครบแล้ว')}
      </div></div>
      <div style="margin:14px 16px 0;display:grid;grid-template-columns:1fr 2fr;gap:10px"><button class="btn w" data-act="comboNext">↻ ชุดอื่น</button><button class="btn" data-act="comboEat">กินชุดนี้</button></div>`;
  }
  return hero('เติมอะไรดี?', s.rem >= 0 ? 'เหลือ ' + fmt(s.rem) + ' kcal' + (s.Pg || s.Fg ? ' · ยังขาด ' + [s.Pg ? 'protein' : '', s.Fg ? 'fiber' : ''].filter(Boolean).join(' และ ') : '') : 'เกินเป้าแล้ว', { back, pb: 56 }) + seg + miss + body + `<button class="link" data-act="nav" data-to="pick" style="margin-top:10px">หรือเลือกเองทีละอย่าง ›</button>`;
}

function vPick() {
  const k = (S.ctx && S.ctx.date) || todayKey(); const t = totals(k); const goal = goalOf(k); const pT = proteinTarget();
  const list = db.foods.filter((f) => f.addon && !f.hidden && (S.store === 'all' || (f.stores || []).includes(S.store)));
  const picked = Object.entries(S.pick).filter(([, q]) => q > 0).map(([id, q]) => { const f = foodById(id); const n = f.kind === 'sized' ? nutr(f, { grams: ((S.pickG || {})[id] || f.def) * q }) : nutr(f, { qty: q }); return { f, q, n: n || { k: 0, p: 0, f: 0 } }; });
  const sum = picked.reduce((a, x) => ({ k: a.k + x.n.k, p: a.p + x.n.p, f: a.f + x.n.f }), { k: 0, p: 0, f: 0 });
  const rem = goal - t.k; const Pg = Math.max(0, pT - t.p); const Fg = Math.max(0, FIBER - t.f);
  const sorted = list.map((f) => { const n = nutr(f); const sc = !n ? -1 : (n.k > rem ? -0.5 : (Pg ? Math.min(1, n.p / Math.max(Pg, 1)) * 0.6 : 0) + (Fg ? Math.min(1, n.f / Math.max(Fg, 1)) * 0.4 : 0)); return { f, n, sc }; }).sort((a, b) => b.sc - a.sc);
  const mini = (pct, col, track, label, val) => `<span class="row" style="gap:8px">${ring(pct, 38, 5, col, track)}<span><span class="small mut" style="display:block">${label}</span><b style="font-size:13px">${val}</b></span></span>`;
  const cards = sorted.map(({ f, n }) => { const q = S.pick[f.id] || 0; const tag = n ? (n.f >= 3 && n.f * 2 >= n.p ? `<span class="badge" style="background:var(--greenL)">Fb ${Math.round(n.f)}</span>` : n.p >= 5 ? `<span class="badge" style="background:var(--coralL)">P ${Math.round(n.p)}</span>` : '') : '';
    return `<div data-hold="${f.id}" style="border-radius:22px;padding:12px;${q ? 'background:#FFFBE6;box-shadow:0 0 0 2.5px #FFD000' : 'background:#fff;box-shadow:0 4px 14px rgba(31,31,31,.07)'};display:flex;flex-direction:column;gap:8px">
      <button data-act="${f.kind === 'sized' ? 'sizeSheet' : 'noop'}" data-id="${f.id}" style="border:none;background:none;padding:0;display:flex;align-items:center;gap:10px;text-align:left">${iconBox(f.icon, 30, 48, 16)}<span style="min-width:0"><span style="display:block;font-size:15px;font-weight:700">${esc(f.name)}</span><span class="small mut">${f.kind === 'sized' ? f.def + ' g' : '1 ' + esc(f.unit)}${(f.stores || []).length ? ' · ' + esc(f.stores[0]) : ''}</span></span></button>
      <div class="row" style="justify-content:space-between"><span class="row" style="gap:6px"><b style="font-size:15px;white-space:nowrap">${n ? fmt(n.k) : '?'} <span class="small mut" style="font-weight:600">kcal</span></b>${tag}</span>${q ? '' : `<button class="step" data-act="pickAdd" data-id="${f.id}" aria-label="เพิ่ม ${esc(f.name)}" style="width:34px;height:34px">+</button>`}</div>
      ${q ? `<div class="row" style="justify-content:space-between;background:#fff;border-radius:16px;padding:4px"><button class="step" data-act="pickDec" data-id="${f.id}" aria-label="ลด" style="width:36px;height:36px;border-radius:12px">−</button><b>${q}</b><button class="step y" data-act="pickAdd" data-id="${f.id}" aria-label="เพิ่ม" style="width:36px;height:36px;border-radius:12px">+</button></div>` : ''}
    </div>`; }).join('');
  return topBar('เลือกเติมเอง', 'เรียงจากที่ช่วยปิดช่องว่างได้มากสุด · กดค้างเพื่อจัดการ', 'suggest') +
    `<div class="card" style="display:flex;justify-content:space-between;padding:10px 14px">${mini((t.k + sum.k) / goal, '#FFD000', '#FFF3B0', 'kcal', fmt(t.k + sum.k) + '/' + fmt(goal))}${mini((t.p + sum.p) / pT, '#FF7A59', '#FFE6E0', 'Protein', Math.round(t.p + sum.p) + '/' + pT)}${mini((t.f + sum.f) / FIBER, '#4FA374', '#D6EEDC', 'Fiber', Math.round(t.f + sum.f) + '/' + FIBER)}</div>
    <div class="row" style="margin:12px 16px 0;gap:6px">${['all', '7-11', 'Lotus', 'ยิม'].map((x) => `<button class="chip ${S.store === x ? 'on' : ''}" data-act="store" data-v="${x}">${x === 'all' ? 'ทุกที่' : x}</button>`).join('')}</div>
    <div class="grid2" style="margin:12px 16px 0">${cards || '<span class="mut">ยังไม่มีของเติม</span>'}</div>
    <div style="position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:#fff;border-radius:28px 28px 0 0;padding:14px 16px calc(18px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:12px;box-shadow:0 -6px 20px rgba(31,31,31,.08);z-index:20">
      <span style="flex:1"><span class="small mut" style="display:block">เลือกแล้ว ${picked.length} อย่าง</span><b style="font-size:17px">${fmt(sum.k)} kcal</b> <span class="small mut">· เหลืออีก ${fmt(rem - sum.k)}</span></span>
      <button class="btn" style="width:auto;padding:0 26px" data-act="pickSave" ${picked.length ? '' : 'disabled style="opacity:.4"'}>บันทึก</button></div>`;
}

/* search & composite */
function parseComposite(q) {
  const s = q.replace(/\s+/g, ''); const qty = Number((q.match(/(\d+(?:\.\d+)?)\s*(ชิ้น|อัน|จาน|ถ้วย|ลูก|ฟอง|กล่อง|แก้ว)?/) || [])[1]) || 1;
  const base = BASES.find((b) => b.key.some((kk) => s.includes(kk)));
  const tops = TOPPINGS.filter((t) => t.key.some((kk) => s.includes(kk)));
  if (!base && !tops.length) return null;
  return { name: q.replace(/\d+(\.\d+)?\s*(ชิ้น|อัน|จาน|ถ้วย|ลูก|ฟอง|กล่อง|แก้ว)?/g, '').trim() || q.trim(), qty, parts: [...(base ? [{ ...base, base: true, q: 1 }] : []), ...tops.map((t) => ({ ...t, q: 1 }))] };
}
function searchFoods(q) {
  const s = q.trim().toLowerCase(); if (!s) return [];
  const norm = (x) => x.toLowerCase().replace(/[\s+]/g, ''); const sn = norm(s);
  const hit = (f) => f.name.toLowerCase().includes(s) || (sn && norm(f.name).includes(sn)) || (f.aliases || []).some((a) => a.includes(s) || (a.length >= 4 && s.startsWith(a)));
  const meals = mealFoods().filter((m) => hit(m) || (m.full && norm(m.full).includes(sn)));
  const mine = [...meals, ...db.foods.filter((f) => !f.deleted && hit(f)).sort((a, b) => (b.uses || 0) - (a.uses || 0))];
  const own = new Set(db.foods.map((f) => f.id));
  const dict = (typeof FOOD_DB === 'undefined' ? [] : FOOD_DB).filter((f) => !own.has(f.id) && hit(f)).map((f) => ({ ...f, _db: true }))
    .sort((a, b) => (a.name.startsWith(s) ? 0 : 1) - (b.name.startsWith(s) ? 0 : 1) || a.name.length - b.name.length);
  const pri = (f) => (f.name.toLowerCase().startsWith(s) || (f.aliases || []).some((a) => a.startsWith(s)) ? 0 : 1);
  return [...mine, ...dict].map((f, i) => ({ f, i })).sort((a, b) => pri(a.f) - pri(b.f) || a.i - b.i).map((x) => x.f);
}
/* "รายการอาหารของฉัน": the user's own foods only, filtered by name or alias (spaces and + ignored) */
function myFoodRows(q = '') {
  const norm = (x) => x.toLowerCase().replace(/[\s+]/g, ''); const sn = norm(q);
  const list = db.foods.filter((f) => !f.deleted && (!sn || norm(f.name).includes(sn) || (f.aliases || []).some((a) => norm(a).includes(sn)))).sort((a, b) => (b.addon - a.addon) || a.name.localeCompare(b.name, 'th'));
  const add = (name) => `<button class="btn g" data-act="addFood" data-name="${esc(name)}" style="height:48px;width:100%">+ ${name ? 'เพิ่ม "' + esc(name) + '"' : 'เพิ่มเมนูใหม่'}</button>`;
  if (!list.length && sn) return `<div class="mut" style="text-align:center;padding:26px 0 16px;font-size:14px">ไม่เจอเมนูนี้ในรายการของคุณ</div>${add(q.trim())}`;
  return (sn ? '' : add('')) + list.map((f) => { const n = nutr(f); return `<div class="row" style="padding:6px 0;border-bottom:1px solid #F2EEE6">${iconBox(f.icon, 22, 38, 13)}<span style="flex:1;min-width:0"><b style="font-size:14px">${esc(f.name)}</b><span class="small mut" style="display:block">${f.kind === 'sized' ? f.per100.k + ' kcal/100 g' : n ? fmt(n.k) + ' kcal/' + esc(f.unit) : 'ยังไม่มีค่าฉลาก'}${f.addon ? ' · ของเติม ' + (f.hidden ? '(ซ่อน)' : '') : ''}</span></span><button class="chip" style="height:34px" data-act="sheet" data-type="foodMenu" data-id="${f.id}">จัดการ</button></div>`; }).join('');
}
function refreshMyFoods() { const q = S.sheet.fq || ''; const r = document.getElementById('fq-res'); if (r) r.innerHTML = myFoodRows(q); const x = document.getElementById('fq-x'); if (x) x.style.display = q ? 'inline-flex' : 'none'; const sh = r && r.closest('.sheet'); if (sh) sh.scrollTop = 0; }
function vOther() {
  const q = S.q; const back = S.ctx && S.ctx.ret === 'log' ? 'log' : 'today';
  const head = hero('กินอะไรมา?', S.ctx && S.ctx.date && S.ctx.date !== todayKey() ? 'บันทึกลง ' + thDate(S.ctx.date) + ' · ' + SLOTS.find((x) => x.id === S.ctx.slot).name : 'พิมพ์ชื่อ หรือแตะของที่เคยกิน', { back, pb: 58 }) +
    `<div style="margin:-32px 16px 0;position:relative"><label class="sr" for="q">ค้นหาอาหาร</label><input id="q" class="search" placeholder="เช่น วาฟเฟิลไส้กรอกเนย 1 ชิ้น" value="${esc(q)}" autocomplete="off" data-input="q"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="2.2" stroke-linecap="round" style="position:absolute;left:18px;top:19px" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></div>`;
  return head + `<div id="results">${otherResults()}</div>`;
}
function otherResults() {
  const q = S.q.trim();
  const footer = (name) => `<div style="margin:22px 16px 0;display:flex;flex-direction:column;gap:6px"><button class="btn ghost" data-act="addFood" data-name="${esc(name || '')}">+ ${name ? 'เพิ่ม "' + esc(name) + '" เป็นเมนูของฉัน' : 'เพิ่มเมนูของฉัน'}</button><button class="link" data-act="sheet" data-type="bucket">ไม่รู้ว่ากี่ kcal? เลือกจานเล็ก/กลาง/ใหญ่ ›</button></div>`;
  if (!q) {
    const now = slotNow(); const recent = db.foods.filter((f) => !f.deleted && f.uses).map((f) => { const sameSlot = db.entries.filter((e) => e.foodId === f.id && e.slot === now).length; const days = f.lastUsed ? (Date.now() - new Date(f.lastUsed)) / 864e5 : 99; return { f, sc: (f.uses || 0) + sameSlot * 2 - days * 0.1, days }; }).filter((x) => x.days <= 30).sort((a, b) => b.sc - a.sc).slice(0, 6);
    const chips = recent.map(({ f }) => { const n = nutr(f); return `<button data-act="quickLog" data-id="${f.id}" style="height:52px;border:none;border-radius:26px;background:#fff;box-shadow:0 4px 14px rgba(31,31,31,.08);padding:0 14px 0 10px;display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:600">${iconBox(f.icon, 20, 32)}<span>${esc(f.name)}</span><span class="mut" style="font-size:13px;font-weight:700;${f.src === 'est' ? 'border-bottom:1.5px dashed #BDBDBD' : ''}">${n ? fmt(n.k) : '[ฉลาก]'}</span></button>`; }).join('');
    return `<div style="margin:24px 20px 0;display:flex;justify-content:space-between;align-items:baseline"><span><b style="font-size:18px">กินบ่อยช่วงนี้</b><span class="small mut" style="display:block">โชว์แค่ 6 อย่าง · เรียงตามที่กินบ่อย + เวลานี้</span></span></div>
      <div style="margin:12px 16px 0;display:flex;flex-wrap:wrap;gap:10px">${chips || '<span class="mut small">ยังไม่มี · บันทึกไปสักพักจะขึ้นตรงนี้</span>'}</div>
      <button class="card row" data-act="nav" data-to="browse" style="border:none;width:calc(100% - 32px);margin-top:18px;gap:12px;text-align:left"><span class="row" style="gap:0">${['main', 'drink', 'veg'].map((k, i) => `<span style="${i ? 'margin-left:-10px;' : ''}border:3px solid #fff;border-radius:22px">${iconBox(k, 22, 38)}</span>`).join('')}</span><span style="flex:1"><b style="font-size:15px">ดูเมนูทั้งหมด</b><span class="small mut" style="display:block">${typeof FOOD_DB === 'undefined' ? '' : FOOD_DB.length + ' รายการ · '}จานเดียว ก๋วยเตี๋ยว เซเว่น ขนม เครื่องดื่ม</span></span>${chev('r', 16)}</button>` + footer('');
  }
  const found = searchFoods(q);
  if (found.length) {
    const rows = found.slice(0, 12).map(foodRow).join('');
    return `<div class="small mut" style="margin:18px 20px 8px;font-weight:700">เจอ ${found.length} รายการ</div><div class="card" style="padding:0;overflow:hidden">${rows}</div>` + footer(q);
  }
  const comp = S.comp && S.comp.src === q ? S.comp : (() => { const c = parseComposite(q); if (c) S.comp = { ...c, src: q }; else S.comp = null; return S.comp; })();
  if (comp) {
    const sumOf = (c) => c.parts.reduce((a, p) => ({ k: a.k + p.n.k * p.q, p: a.p + p.n.p * p.q, f: a.f + p.n.f * p.q }), { k: 0, p: 0, f: 0 });
    const tot = sumOf(comp); const kk = S.comp.override ?? tot.k * comp.qty;
    const rows = comp.parts.map((p, i) => `<div class="row" style="border-radius:18px;padding:8px;${p.q ? 'background:#F6F6F4' : 'background:#fff;opacity:.55;border:1.5px dashed #E0E0DC'}">${iconBox(p.icon, 26, 42, 14)}<span style="flex:1;min-width:0"><b style="font-size:15px;${p.q ? '' : 'text-decoration:line-through'}">${esc(p.name)}</b><span class="small mut" style="display:block">${p.q ? (p.base ? 'ฐาน' : p.extra ? 'เพิ่มเอง' : 'ไส้') + ' · ' + p.n.k + ' × ' + p.q + ' = ' + p.n.k * p.q + ' kcal' : 'เอาออกแล้ว · แตะ + เพื่อใส่คืน'}</span></span><button class="step" style="width:34px;height:34px;background:#fff" data-act="compQ" data-i="${i}" data-d="-1" aria-label="ลด ${esc(p.name)}">−</button><b style="width:16px;text-align:center">${p.q}</b><button class="step y" style="width:34px;height:34px" data-act="compQ" data-i="${i}" data-d="1" aria-label="เพิ่ม ${esc(p.name)}">+</button></div>`).join('');
    const addable = TOPPINGS.filter((t) => !comp.parts.some((p) => p.name === t.name)).slice(0, 5).map((t) => `<button class="chip" style="background:#fff;border:1.5px dashed #D9D2BC;height:32px" data-act="compAdd" data-name="${esc(t.name)}">${esc(t.name)} +${t.n.k}</button>`).join('');
    return `<div class="row" style="margin:16px 20px 0;justify-content:space-between"><span class="small" style="font-weight:700;color:var(--mut)">แยกส่วนจากพจนานุกรม</span><span class="small mut">แตะ − + เพื่อแก้</span></div>
      <div class="card" style="margin-top:8px;display:flex;flex-direction:column;gap:8px">${rows}
        <div class="row" style="gap:6px;flex-wrap:wrap"><span class="small" style="font-weight:700;color:var(--mut)">+ เพิ่มส่วน</span>${addable}</div>
        <div class="row" style="justify-content:space-between;background:var(--yll);border-radius:18px;padding:10px 14px"><span style="font-size:13px;font-weight:600">${S.comp.override != null ? 'แก้เป็น' : 'รวม'} × ${comp.qty}</span><span><b style="font-size:30px">~${fmt(kk)}</b> <span class="small mut">kcal</span></span></div>
        ${S.comp.editing ? `<div class="row"><div class="inp" style="flex:1;height:50px"><label class="sr" for="comp-ov">ยอดรวมที่ถูกต้อง</label><input id="comp-ov" inputmode="numeric" placeholder="kcal ที่ถูกต้อง"><span class="small mut">kcal</span></div><button class="btn" style="width:auto;padding:0 20px;height:50px" data-act="compOvOk">ตกลง</button></div>` : ''}<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button class="btn g" style="height:50px" data-act="compOverride">แก้เลขรวม</button><button class="btn" style="height:50px" data-act="compSave">บันทึก + จำไว้</button></div>
      </div>` + footer(q);
  }
  return `<div class="empty">${mascot('huh', 150, -1, 'มาสคอตสงสัย')}<b style="font-size:19px">ยังไม่รู้จัก "${esc(q)}"</b><span class="mut" style="font-size:14px">เพิ่มเป็นเมนูของฉันครั้งเดียว ครั้งหน้าพิมพ์หาเจอเลย</span></div>` + footer(q);
}

function vAddFood() {
  const a = S.af; const cats = [['main', 'จานหลัก'], ['veg', 'ผัก/ผลไม้'], ['snack', 'ขนม'], ['drink', 'เครื่องดื่ม']];
  const units = ['ทัพพี', 'จาน', 'ถ้วย', 'ชิ้น', 'ฟอง', 'กล่อง', 'แก้ว', 'ซอง', 'กรัม'];
  const IG = [['ข้าว / เส้น / แป้ง', ['rice', 'main', 'noodle', 'bread', 'waffle', 'snack', 'corn', 'sweetpotato']], ['โปรตีน', ['chicken', 'fish', 'beef', 'pork', 'shrimp', 'egg', 'friedegg', 'tofu', 'sausage', 'cheese']], ['ผัก / ผลไม้', ['veg', 'salad', 'broc', 'peas', 'guava', 'apple', 'banana', 'orange', 'mango']], ['เครื่องดื่ม / ของว่าง', ['milk', 'shake', 'yogurt', 'coffee', 'boba', 'drink', 'soup', 'icecream', 'cake', 'nuts', 'butter']]].map(([g, ks]) => [g, ks.filter((k) => ICONS[k])]);
  const IL = {"rice": "ข้าวสวย", "main": "จานหลัก", "noodle": "ก๋วยเตี๋ยว", "bread": "ขนมปัง", "waffle": "วาฟเฟิล", "snack": "ขนม", "corn": "ข้าวโพด", "sweetpotato": "มันหวาน", "chicken": "ไก่", "fish": "ปลา", "beef": "เนื้อวัว", "pork": "หมู", "shrimp": "กุ้ง", "egg": "ไข่ต้ม", "friedegg": "ไข่ดาว", "tofu": "เต้าหู้", "sausage": "ไส้กรอก", "cheese": "ชีส", "veg": "ผัก", "salad": "สลัด/ยำ", "broc": "บรอกโคลี", "peas": "ถั่วลันเตา", "guava": "ฝรั่ง", "apple": "แอปเปิล", "banana": "กล้วย", "orange": "ส้ม", "mango": "มะม่วง", "milk": "นม", "shake": "เชค/ปั่น", "yogurt": "โยเกิร์ต", "coffee": "กาแฟ", "boba": "ชานม", "drink": "น้ำ/ชา", "soup": "ต้ม/ซุป", "icecream": "ไอศกรีม", "cake": "เค้ก", "nuts": "ถั่ว/นัท", "butter": "เนย"};
  const curIcon = a.icon || CAT_ICON[a.cat]; const isG = a.unit === 'กรัม'; const custom = a.unit && !units.includes(a.unit);
  const icBtn = (k) => `<button data-act="afIcon" data-v="${k}" aria-label="${IL[k] || k}" style="border:none;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0"><span style="width:44px;height:44px;border-radius:22px;background:${ICONS[k][0]};display:flex;align-items:center;justify-content:center;${k === curIcon ? 'box-shadow:0 0 0 2.5px #FFD000' : ''}"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k][1]}</svg></span><span style="font-size:10.5px;font-weight:${k === curIcon ? 700 : 500};color:${k === curIcon ? 'var(--ink)' : '#5E5E5E'};white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis">${IL[k] || ''}</span></button>`;
  const quick = [...new Set([curIcon, 'rice', 'chicken', 'egg', 'veg', 'milk'])].slice(0, 5);
  const allN = IG.reduce((t, [, ks]) => t + ks.length, 0);
  const num = (k, label, req) => `<div class="field"><label for="af-${k}" style="${req ? 'color:var(--ink)' : ''}">${label}${req ? ' <span style="color:#8A6D00">· ต้องใส่</span>' : ''}</label><input id="af-${k}" inputmode="decimal" data-input="af.${k}" value="${a[k] ?? ''}" placeholder="${req ? '0' : 'ถ้ารู้'}" style="height:52px;border-radius:16px;text-align:center;font-size:19px;font-weight:700;min-width:0;${req ? 'border:2px solid #FFD000;background:#FFFBE6' : 'border:1.5px dashed #CFCFCF;background:#fff'}"></div>`;
  const card = (n, title, inner, extra = '') => `<div class="card" style="display:flex;flex-direction:column;gap:12px"><div class="row"><span class="ic" style="width:26px;height:26px;border-radius:13px;background:var(--y);font-size:13px;font-weight:700">${n}</span><b style="font-size:16px">${title}</b>${extra}</div>${inner}</div>`;
  return `<div style="background:var(--g);min-height:100vh;padding-bottom:30px">` + topBar(a.id ? 'แก้เมนู' : 'เพิ่มเมนูของฉัน', 'กรอกครั้งเดียว ครั้งหน้าพิมพ์หาเจอเลย', a.back || 'other').replace('class="back"', 'class="back" style="background:#fff"') +
    card(1, 'ชื่อเมนู', `<input data-input="af.name" value="${esc(a.name)}" aria-label="ชื่อเมนู" style="height:52px;border-radius:16px;border:2px solid #FFD000;padding:0 14px;font-size:17px;font-weight:600">`) +
    card(2, 'ประเภท', `<div class="grid2" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${cats.map(([k, l]) => `<button data-act="afSet" data-k="cat" data-v="${k}" style="border:none;border-radius:18px;padding:10px 2px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:${a.cat === k ? 700 : 600};background:${a.cat === k ? '#FFF3B0;box-shadow:0 0 0 2px #FFD000' : 'var(--g)'}">${iconBox(CAT_ICON[k], 24, 40)}${l}</button>`).join('')}</div>`) +
    card(3, 'ไอคอน' + (IL[curIcon] ? ' · <span style="font-weight:600;color:#5E5E5E">' + IL[curIcon] + '</span>' : ''), a.allIcons ? IG.map(([g, ks]) => `<span class="small" style="font-weight:700;color:var(--mut)">${g}</span><div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px 6px;justify-items:center">${ks.map(icBtn).join('')}</div>`).join('') + '<button class="link" data-act="afAllIcons">ย่อ</button>'
      : `<div class="row" style="gap:6px;align-items:flex-start">${quick.slice(0, 4).map(icBtn).join('')}<button class="chip" data-act="afAllIcons" style="margin-left:auto;margin-top:6px">ทั้งหมด ${allN} ›</button></div>`) +
    (a.group ? card('·', 'อยู่ในกลุ่ม', `<span class="chip on" style="align-self:flex-start">${esc(a.group)}</span><span class="small mut">ค้นหา "${esc(a.group)}" แล้วเลือกยี่ห้อได้</span>`) : '') +
    card(4, 'นับเป็น', `<div class="row" style="gap:6px;flex-wrap:wrap">${units.map((u) => `<button class="chip ${a.unit === u ? 'on' : ''}" data-act="afSet" data-k="unit" data-v="${u}">${u}</button>`).join('')}<button class="chip ${custom ? 'on' : ''}" data-act="afCustomUnit">${custom ? esc(a.unit) + ' ✎' : '+ พิมพ์เอง'}</button></div>${a.unitTyping ? `<input data-input="af.unit" value="${custom ? esc(a.unit) : ''}" placeholder="เช่น ลูก, แท่ง, ไม้" aria-label="หน่วยเอง" style="height:46px;border-radius:14px;border:2px solid #FFD000;padding:0 12px;font-size:16px">` : ''}`) +
    card(5, isG ? 'กินกี่กรัม · ได้พลังงานเท่าไหร่' : 'พลังงาน ต่อ 1 ' + esc(a.unit), `${isG ? `<div class="row" style="gap:8px"><span style="font-size:14px;font-weight:700">ปริมาณ</span><input inputmode="decimal" data-input="af.g" value="${a.g ?? 100}" aria-label="กี่กรัม" style="width:90px;height:46px;border-radius:14px;border:2px solid #FFD000;text-align:center;font-size:18px;font-weight:700"><span style="font-size:14px;font-weight:700">กรัม</span><span class="small mut">ค่าด้านล่างคือของปริมาณนี้</span></div>` : ''}<div class="grid3" style="gap:8px">${num('k', 'kcal', true)}${num('p', 'Protein g')}${num('f', 'Fiber g')}</div>
      <div class="seg"><button class="${a.src === 'label' ? 'on' : ''}" data-act="afSet" data-k="src" data-v="label">จากฉลาก</button><button class="${a.src === 'est' ? 'on' : ''}" data-act="afSet" data-k="src" data-v="est">ใช้ค่าประมาณ</button></div>
      <span class="small mut">ไม่รู้ตัวเลข? ถามในแชทก่อน แล้วกรอกครั้งเดียว</span>`) +
    card(6, 'ใช้เป็นของเติม', `<span class="small mut">ขึ้นในชุดแนะนำและหน้าเลือกเติมเอง</span>${a.addon ? `<div class="row" style="gap:6px;flex-wrap:wrap"><span class="small" style="font-weight:700;color:var(--mut)">ซื้อได้ที่</span>${['7-11', 'Lotus', 'ยิม'].map((x) => `<button class="chip ${a.stores.includes(x) ? 'on' : ''}" data-act="afStore" data-v="${x}">${a.stores.includes(x) ? '✓ ' : ''}${x}</button>`).join('')}</div>` : ''}`,
      `<button role="switch" aria-checked="${a.addon}" aria-label="ใช้เป็นของเติม" data-act="afToggle" style="margin-left:auto;width:52px;height:32px;border-radius:16px;border:none;background:${a.addon ? '#FFD000' : '#DDD'};position:relative"><span style="position:absolute;${a.addon ? 'right' : 'left'}:3px;top:3px;width:26px;height:26px;border-radius:13px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2)"></span></button>`) +
    `<div id="af-err" class="small" style="color:#B3261E;margin:10px 20px 0;min-height:16px"></div><div style="margin:6px 16px 0;display:flex;flex-direction:column;gap:6px"><button class="btn" data-act="afSave" data-eat="1">${a.id ? 'บันทึกการแก้ไข' : (a.back === 'build' ? 'บันทึก + ใส่ในจาน' : 'บันทึกเมนู + กินเลย ' + (isG ? (a.g || 100) + ' กรัม' : '1 ' + esc(a.unit)))}</button>${a.id ? '' : '<button class="link" data-act="afSave" data-eat="0">บันทึกเมนูอย่างเดียว ยังไม่กิน</button>'}</div></div>`;
}

function vLog() {
  const T = todayKey(); const k = S.logDate || addDays(T, -1); const t = totals(k); const goal = goalOf(k);
  const st = db.dayStatus[k];
  const strip = [...Array(8)].map((_, i) => addDays(T, i - 7)).map((d) => { const on = d === k; const has = entriesOn(d).length || LOGGED(d);
    return `<button data-act="logPick" data-d="${d}" aria-label="${thDate(d)}" aria-pressed="${on}" style="flex:1;min-width:0;border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 0"><span style="font-size:12px;color:${on ? 'var(--ink)' : 'var(--mut)'};font-weight:${on ? 700 : 500};white-space:nowrap">${d === T ? 'วันนี้' : TH_DAY[parseKey(d).getDay()]}</span><span style="width:34px;height:34px;border-radius:17px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;${on ? 'background:var(--ink);color:#fff' : ''}">${parseKey(d).getDate()}</span><span style="width:6px;height:6px;border-radius:3px;background:${has ? '#FFB800' : 'transparent'}"></span></button>`; }).join('');
  const head = (title, right) => `<div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-size:17px">${title}</b>${right ? `<span style="font-size:14px">${right}</span>` : ''}</div>`;
  const eat = `<div class="card">${head('กิน', `<b>${fmt(t.k)}</b> <span class="mut">/ ${fmt(goal)} kcal</span>`)}${mealList(k)}</div>`;
  const bottom = !LOGGED(k) && entriesOn(k).length ? `<div class="grid2" style="margin:18px 16px 0;gap:8px"><button class="btn" data-act="dayDone" data-date="${k}">จดครบแล้ว ✓</button><button class="btn w" data-act="daySpecial" data-date="${k}" style="font-size:14px">${svgI('cake', 18)} วันมื้อพิเศษ</button></div>` : !LOGGED(k) && k < T ? `<div style="margin:18px 16px 0"><button class="btn w" data-act="daySpecial" data-date="${k}" style="font-size:14px;width:100%">${svgI('cake', 18)} วันมื้อพิเศษ · ไม่ได้จด</button></div>` : '';
  return `<div class="top"><div><h1>ย้อนหลัง</h1></div></div>
    <div class="card" style="display:flex;padding:6px 4px;margin-top:4px">${strip}</div>
    <div class="row" style="margin:18px 20px 0;justify-content:space-between;align-items:flex-end"><div><b style="font-size:26px;display:block;line-height:1.2">${k === T ? 'วันนี้' : k === addDays(T, -1) ? 'เมื่อวาน' : TH_DAYS[parseKey(k).getDay()]}</b><span class="small mut">${thDate(k)}</span></div>${st === 'done' ? '<span class="badge" style="background:var(--greenL)">ครบแล้ว ✓</span>' : st === 'special' ? `<span class="badge" style="background:#FFE8F3">${svgI('cake', 14)} มื้อพิเศษ</span>` : ''}</div>
    <div style="margin:10px 16px 0">${shiftChip(k)}</div>
    ${daySleepCard(k)}
    ${eat}
    ${dayExCard(k)}
    <div class="card" style="padding:12px 12px 8px">${skinRow(k, 'day')}</div>
    ${bottom}
    ${LOGGED(k) ? `<div style="margin:14px 16px 0;text-align:center"><button class="link" data-act="dayUndo" data-date="${k}">ยกเลิกสถานะ "${st === 'special' ? 'มื้อพิเศษ' : 'ครบแล้ว'}"</button></div>` : ''}` + nav();
}
/* sleep for day k (the night before it), edited right in the day page */
function daySleepCard(k) {
  const e = sleepOf(k); if (!S.dsl || S.dsl.date !== k) { const g = e ? null : sleepGuess(k); S.dsl = { date: k, bed: e ? e.bed : g.bed, wake: e ? e.wake : g.wake, woke: e ? !!e.woke : false }; }
  const d = S.dsl; const dirty = !e || e.bed !== d.bed || e.wake !== d.wake || !!e.woke !== !!d.woke;
  const col = (f, l) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><span class="small mut">${l}</span><div class="row" style="gap:6px"><button class="step" style="width:34px;height:34px;font-size:18px;background:#fff;border:1.5px solid #E8E2D0" data-act="dslStep" data-f="${f}" data-v="-15" aria-label="${l} ถอย 15 นาที">−</button><label style="position:relative;display:block;width:68px;text-align:center"><b style="font-size:22px">${d[f]}</b><input type="time" data-change="dslTime" data-f="${f}" value="${d[f]}" aria-label="เวลา${l}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;border:none;padding:0;margin:0"></label><button class="step" style="width:34px;height:34px;font-size:18px;background:#fff;border:1.5px solid #E8E2D0" data-act="dslStep" data-f="${f}" data-v="15" aria-label="${l} เพิ่ม 15 นาที">+</button></div></div>`;
  return `<div class="card" style="display:flex;flex-direction:column;gap:12px">${head2('นอน', e ? 'หลับ ' + durTxt(sleepMin(e)) : '')}
    <div class="row" style="gap:4px">${col('bed', 'เข้านอน')}${col('wake', 'ตื่น')}</div>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button class="chip" data-act="dslWoke" aria-pressed="${!!d.woke}" style="background:${d.woke ? '#FFF3B0' : '#fff'};box-shadow:inset 0 0 0 1.5px ${d.woke ? '#1F1F1F' : '#E8E2D0'}">${d.woke ? '✓ ' : ''}ตื่นกลางดึก หลับต่อไม่ได้</button>${dirty ? `<button class="chip" data-act="dslSave" style="background:var(--ink);color:#fff">บันทึก${e ? 'ที่แก้' : ' ' + durTxt(sleepMin(d))}</button>` : ''}</div></div>`;
}
const head2 = (title, right) => `<div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-size:17px">${title}</b>${right ? `<b style="font-size:14px">${right}</b>` : ''}</div>`;
/* exercise for day k: tap a row to log it right away, then − / + to fix the minutes */
function dayExCard(k) {
  const on = exOn(k); const walk = on.filter((w) => w.type === 'walk'); const wt = on.filter((w) => w.type === 'weight'); const oth = on.filter((w) => w.type !== 'walk' && w.type !== 'weight');
  const sum = (a) => a.reduce((x, w) => x + (w.min || 0), 0);
  const row = (key, ty, ic, name, list, step) => { const m = sum(list); const open = S.dex === key && list.length;
    const pill = list.length ? `<span style="background:#FFF3B0;border-radius:14px;padding:5px 12px;font-size:14px;font-weight:700;white-space:nowrap">${m ? m + ' นาที' : 'ทำแล้ว'}</span>` : `<span class="small mut" style="white-space:nowrap">แตะเพื่อจด</span>`;
    const ctl = open ? `<div class="row" style="gap:8px;padding:2px 0 8px 46px"><button class="step" style="width:36px;height:36px;font-size:18px" data-act="dexStep" data-k="${key}" data-v="${-step}" aria-label="ลด ${step} นาที">−</button><b style="font-size:20px;min-width:44px;text-align:center">${list[list.length - 1].min || 0}</b><button class="step" style="width:36px;height:36px;font-size:18px" data-act="dexStep" data-k="${key}" data-v="${step}" aria-label="เพิ่ม ${step} นาที">+</button><span class="small mut">นาที</span><span style="flex:1"></span><button class="link" data-act="dexDel" data-k="${key}" style="min-height:36px">ลบ</button></div>` : '';
    return `<div style="${key !== 'weight' ? 'border-top:1px solid #F2EEE6;' : ''}"><button data-act="dexTap" data-k="${key}" data-ty="${ty}" style="width:100%;border:none;background:none;min-height:52px;padding:0;display:flex;align-items:center;gap:12px;text-align:left">${iconBox(ic, 18, 34)}<b style="flex:1;font-size:15px">${esc(name)}</b>${pill}${list.length ? `<span class="mut" style="display:flex;transform:rotate(${open ? 90 : 0}deg)">${chev('r', 14)}</span>` : ''}</button>${ctl}</div>`; };
  const others = oth.map((w) => row('o:' + w.id, w.type, exIcon(w.type), w.name || EX_NAME[w.type] || 'อื่นๆ', [w], 5)).join('');
  const total = sum(on);
  return `<div class="card" style="display:flex;flex-direction:column;gap:2px">${head2('ขยับ', total ? total + ' นาที' : '')}
    ${row('weight', 'weight', 'dumbbell', 'เวท', wt, 15)}${row('walk', 'walk', 'shoe', 'เดินลู่', walk, 5)}${others}
    <button class="link" data-act="exOther" data-date="${k}" style="align-self:flex-start;min-height:40px;border-top:1px solid #F2EEE6;width:100%;text-align:left;padding:0">+ อย่างอื่น</button></div>`;
}

function vWeek() {
  if (S.ovMode === 'month') return vMonth();
  const mon = addDays(mondayOf(todayKey()), S.weekOff * 7); const days = [...Array(7)].map((_, i) => addDays(mon, i)); const today = todayKey();
  const lut = lutealDays();
  const dsel = S.dsel && days.includes(S.dsel) ? S.dsel : (days.includes(today) ? today : days[0]);
  const complete = days.filter((d) => d < today && entriesOn(d).length && db.dayStatus[d] !== 'skip');
  const avg = complete.length ? complete.reduce((a, d) => a + totals(d).k, 0) / complete.length : 0;
  const onT = complete.filter((d) => totals(d).k <= okOf(d)).length;
  const dots = days.map((d) => { const tt = totals(d).k; const sty = d > today || !entriesOn(d).length ? 'border:1.5px dashed #BDBDBD' : (d === today ? 'background:#FFE88A' : tt > okOf(d) ? 'background:#FF8A65' : 'background:#FFD000'); return `<span style="width:12px;height:12px;border-radius:6px;${sty};box-sizing:border-box"></span>`; }).join('');
  const chin = chinCompute(); const lv = chinLevel(); const p = db.profile;
  let progress = '';
  if (chin.mode === 'waist') {
    const total = chin.start - chin.target; const done = chin.start - chin.cur; const pct = total > 0 ? Math.max(0, Math.min(100, done / total * 100)) : 100;
    progress = `<div style="background:var(--g);border-radius:18px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px" role="img" aria-label="รอบเอวลดมาแล้ว ${r1(done)} จาก ${r1(total)} เซนติเมตร">
      <div class="row" style="justify-content:space-between;font-size:12px"><b>ทางไปเป้า</b><span class="mut">มาแล้ว <b style="color:var(--ink);font-size:14px">${r1(Math.max(0, done))}</b> จาก ${r1(Math.max(0, total))} cm</span></div>
      <div style="position:relative;height:14px;border-radius:7px;background:#fff"><span style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;border-radius:7px;background:#FFD000"></span><span style="position:absolute;left:calc(${pct}% - 10px);top:-3px;width:20px;height:20px;border-radius:10px;background:#1F1F1F;border:3px solid #fff;box-sizing:border-box"></span></div>
      <div class="row small mut" style="justify-content:space-between;font-size:11px"><span>เริ่ม ${r1(chin.start)}</span><b style="color:var(--ink)">ตอนนี้ ${r1(chin.cur)}</b><b style="color:#2F6B45">เป้า ${r1(chin.target)}</b></div>
      <span class="small mut" style="font-size:11px">เป้า = ส่วนสูง ${p.height} × 0.5 · เอวไม่เกินครึ่งหนึ่งของส่วนสูง</span></div>`;
  } else progress = `<button class="btn g" data-act="nav" data-to="weighin" style="height:48px;font-size:14px">วัดรอบเอวครั้งแรกเพื่อเริ่มดูเหนียง</button>`;
  const lvBars = [0, 1, 2, 3].map((i) => `<span style="flex:1;height:6px;border-radius:3px;background:${i <= lv ? '#FFD000' : '#EFEFEC'}"></span>`).join('');
  const chinCard = `<div class="card" style="display:flex;flex-direction:column;gap:10px">
    <div class="row" style="gap:12px"><span class="ic" style="width:84px;height:84px;border-radius:26px;background:var(--yll)">${mascot('happy', 76, lv, 'มาสคอตเหนียงระดับ ' + (lv + 1) + ' จาก 4')}</span>
      <div style="flex:1;display:flex;flex-direction:column;gap:4px"><span class="small" style="font-weight:700;color:var(--mut)">${chin.mode === 'weight' ? 'น้ำหนัก (ยังไม่มีรอบเอว)' : 'รอบเอว · ตัวแทนเหนียง'}</span>
        <span class="row" style="gap:6px;align-items:baseline"><b style="font-size:30px;line-height:1">${chin.mode === 'none' ? '–' : r1(chin.cur)}</b><span class="small mut">${chin.mode === 'weight' ? 'kg' : 'cm'}</span>${chin.mode !== 'none' && chin.start - chin.cur > 0 ? `<span class="badge" style="background:var(--greenL);color:#2F6B45">▼ ${r1(chin.start - chin.cur)}</span>` : ''}</span>
        <span class="row" style="gap:4px"><span class="small" style="font-weight:700;margin-right:4px;font-size:11px">เหนียง ${lv + 1}/4</span>${lvBars}</span></div></div>${progress}</div>`;
  // waist chart
  const wser = bodySeries(chin.mode === 'weight' ? 'weight' : 'waist'); const fld = chin.mode === 'weight' ? 'weight' : 'waist';
  const weeks = {}; wser.forEach((b) => { const m = mondayOf(b.date); (weeks[m] = weeks[m] || []).push(b[fld]); });
  const wk = Object.keys(weeks).sort().slice(-8).map((m) => ({ m, v: weeks[m].reduce((a, b) => a + b, 0) / weeks[m].length, lut: [...Array(7)].some((_, i) => lut.has(addDays(m, i))) }));
  let chart = '';
  if (wk.length >= 2) {
    const W = 330, H = 104; const vs = wk.map((x) => x.v); const mn = Math.min(...vs) - 0.5, mx = Math.max(...vs) + 0.5; const xs = wk.map((_, i) => 18 + i * (W - 36) / (wk.length - 1)); const ys = vs.map((v) => 12 + (mx - v) / (mx - mn) * (H - 28));
    const path = xs.map((x, i) => (i ? 'L' : 'M') + x.toFixed(1) + ',' + ys[i].toFixed(1)).join(' ');
    const ws = S.wsel != null && S.wsel < wk.length ? S.wsel : wk.length - 1; const sel = wk[ws]; const prev = ws > 0 ? wk[ws - 1].v : null;
    chart = `<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="row" style="justify-content:space-between"><b style="font-size:15px">${fld === 'waist' ? 'รอบเอว' : 'น้ำหนัก'} ${wk.length} สัปดาห์</b><span class="small mut">แตะจุดเพื่อดู</span></div>
      <div class="row" style="justify-content:space-between;background:var(--yll);border-radius:14px;padding:8px 12px;font-size:13px"><b>สัปดาห์ ${thDate(sel.m)}</b><span><b style="font-size:16px">${r1(sel.v)}</b> ${fld === 'waist' ? 'cm' : 'kg'} <span class="mut">${prev == null ? '' : (sel.v - prev > 0 ? '+' : '') + r1(sel.v - prev)}</span></span></div>
      ${sel.lut ? '<span class="small mut">ช่วงก่อนมีประจำเดือน บวมน้ำชั่วคราวได้ ไม่ต้องกังวล</span>' : ''}
      <div style="position:relative;width:${W}px;max-width:100%;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟ${fld === 'waist' ? 'รอบเอว' : 'น้ำหนัก'}">${wk.map((x, i) => x.lut ? `<rect x="${xs[i] - 18}" y="0" width="36" height="${H - 8}" rx="10" fill="#F6EEF1"/>` : '').join('')}<path d="${path} L${xs[xs.length - 1]},${H - 8} L${xs[0]},${H - 8} Z" fill="#FFD000" opacity=".18"/><path d="${path}" fill="none" stroke="#E8B800" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      ${wk.map((x, i) => `<button data-act="wsel" data-i="${i}" aria-label="สัปดาห์ ${thDate(x.m)} ${r1(x.v)}" style="position:absolute;left:${xs[i] - (i === ws ? 10 : 6)}px;top:${ys[i] - (i === ws ? 10 : 6)}px;width:${i === ws ? 20 : 12}px;height:${i === ws ? 20 : 12}px;border-radius:50%;padding:0;border:3px solid #fff;background:${i === ws ? '#1F1F1F' : x.lut ? '#E89AB0' : '#E8B800'};box-shadow:0 1px 4px rgba(31,31,31,.25)"></button>`).join('')}</div>
      <div class="row small mut" style="gap:12px;font-size:11px"><span class="row" style="gap:4px"><span style="width:12px;height:10px;border-radius:3px;background:#F6EEF1"></span>ก่อนมีประจำเดือน</span></div></div>`;
  }
  // kcal bars
  const N = Object.fromEntries(SLOTS.map((s) => [s.id, s.name]));
  const st = totals(dsel); const diff = st.k - goalOf(dsel); const isToday = dsel === today;
  const segs = SLOTS.map((s) => [s.name, entriesOn(dsel).filter((e) => e.slot === s.id).reduce((a, e) => a + e.k, 0)]).filter((x) => x[1] > 0);
  const maxK = Math.max(2000, ...days.map((d) => totals(d).k));
  const bars = days.map((d) => { const tt = totals(d).k; const h = Math.max(6, Math.round(tt / maxK * 112)); const col = d === today ? '#FFE88A' : !tt ? '#EFEFEC' : tt > okOf(d) ? '#FF8A65' : '#FFD000';
    return `<button data-act="dsel" data-d="${d}" aria-label="${thDate(d)} ${fmt(tt)} kcal" style="border:none;padding:0;width:100%;height:${h}px;border-radius:10px 10px 4px 4px;background:${col};${d === dsel ? 'box-shadow:0 0 0 2.5px #fff,0 0 0 4.5px #1F1F1F' : ''}"></button>`; }).join('');
  const tg = Math.round(goalOf(today) / maxK * 112);
  const kcalCard = `<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="justify-content:space-between"><b style="font-size:15px">กินต่อวัน</b><span class="small mut">เฉลี่ย <b style="color:var(--ink)">${avg ? fmt(avg) : '–'}</b> kcal</span></div>
    <div style="background:var(--g);border-radius:14px;padding:8px 12px;display:flex;flex-direction:column;gap:6px"><div class="row" style="justify-content:space-between;font-size:13px"><b>${TH_DAYS[parseKey(dsel).getDay()]} ${thDate(dsel).split(' ').slice(1).join(' ')}${isToday ? ' (วันนี้)' : ''}</b><span><b style="font-size:16px">${fmt(st.k)}</b> kcal <span class="badge" style="${!st.k ? 'background:var(--g)' : isToday ? 'background:#FFF3B0;color:#5C4700' : diff > 0 ? 'background:#FFE6E0;color:#A33A1E' : 'background:#FFF3B0;color:#5C4700'}">${!st.k ? 'ยังไม่มี' : isToday ? 'ยังไม่จบวัน' : diff > 0 ? 'เกิน ' + fmt(diff) : 'ตามเป้า ✓'}</span></span></div>
      ${segs.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${segs.map(([n, v]) => `<span style="font-size:11px;background:#fff;border-radius:8px;padding:2px 8px">${n} ${fmt(v)}</span>`).join('')}</div>` : ''}</div>
    <div style="position:relative;height:144px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;align-items:end;padding-bottom:22px"><div style="position:absolute;left:0;right:0;bottom:${22 + tg}px;border-top:2px dashed #BDBDBD"></div>${bars}
      <div style="position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;font-size:12px;text-align:center">${days.map((d) => `<span style="${d === dsel ? 'font-weight:700' : 'color:var(--mut)'}">${TH_DAY[parseKey(d).getDay()].replace('.', '')}</span>`).join('')}</div></div>
    <div class="row small mut" style="gap:12px;font-size:11px"><span class="row" style="gap:4px"><span style="width:10px;height:10px;border-radius:3px;background:#FFD000"></span>ตามเป้า</span><span class="row" style="gap:4px"><span style="width:10px;height:10px;border-radius:3px;background:#FF8A65"></span>เกินเป้า</span><span class="row" style="gap:4px"><span style="width:14px;border-top:2px dashed #BDBDBD"></span>เป้า</span></div></div>`;
  const wt = bodySeries('weight'); const wtNow = wt.length ? wt[wt.length - 1].weight : p.startWeight;
  const spark = wt.length >= 2 ? (() => { const v = wt.slice(-8).map((b) => b.weight); const mn = Math.min(...v), mx = Math.max(...v) || 1; return `<svg width="120" height="34" viewBox="0 0 120 34" aria-hidden="true" style="margin-left:auto"><polyline points="${v.map((x, i) => (4 + i * 112 / Math.max(1, v.length - 1)).toFixed(1) + ',' + (4 + (mx - x) / Math.max(0.1, mx - mn) * 26).toFixed(1)).join(' ')}" fill="none" stroke="#BDBDBD" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`; })() : '';
  return hero(ovToggle() + '<span style="display:block">' + (S.weekOff ? 'สัปดาห์ ' + thDate(days[0]) : 'สัปดาห์นี้') + '</span>', thDate(days[0]) + ' – ' + thDate(days[6]), { pb: 62, right: `<span class="row" style="gap:6px"><button class="back" data-act="weekOff" data-d="-1" aria-label="สัปดาห์ก่อน" style="width:36px;height:36px">${chev('l', 16)}</button><span role="img" aria-label="ตามเป้า ${onT} จาก ${complete.length} วัน" style="background:#fff;border-radius:16px;padding:8px 10px;display:flex;gap:4px;box-shadow:0 6px 14px rgba(140,100,0,.15)">${dots}</span>${S.weekOff < 0 ? `<button class="back" data-act="weekOff" data-d="1" aria-label="สัปดาห์ถัดไป" style="width:36px;height:36px">${chev('r', 16)}</button>` : ''}</span>` }) +
    (S.weekOff ? '' : goalCard()) + (reviewCard(days[0]) || (S.weekOff ? '' : reviewCard(addDays(days[0], -7)))) + weekKcalCard(days) + exWeekCard(days[0]) + periodCard() + chinCard +
    `<div style="margin:12px 16px 0"><button class="btn" data-act="nav" data-to="weighin">วัดรอบเอว + ชั่งน้ำหนัก</button></div>` + nav();
}

function vWeighIn() {
  const w = S.wi; const lastP = [...db.periods].sort().pop();
  return hero('บันทึกสัปดาห์นี้', thDate(todayKey()), { back: 'week', pb: 62 }) +
    `<div class="card lift" style="display:flex;flex-direction:column;gap:10px"><label for="wi-w" style="font-size:15px;font-weight:700">น้ำหนัก</label><div class="inp" style="background:var(--yll)"><input id="wi-w" inputmode="decimal" data-input="wi.weight" value="${w.weight ?? ''}" placeholder="${db.profile.startWeight}" style="text-align:center;font-size:30px"><span class="mut">kg</span></div><span class="small mut">ชั่งตอนเช้า หลังเข้าห้องน้ำ ก่อนกินอะไร</span></div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px"><label for="wi-ws" style="font-size:15px;font-weight:700">รอบเอว <span class="small mut" style="font-weight:500">(สำคัญสุด · ใช้วัดเหนียง)</span></label><div class="inp" style="background:var(--yll)"><input id="wi-ws" inputmode="decimal" data-input="wi.waist" value="${w.waist ?? ''}" placeholder="เช่น 88" style="text-align:center;font-size:30px"><span class="mut">cm</span></div>
      <div class="row" style="background:var(--g);border-radius:18px;padding:10px 12px"><svg width="54" height="62" viewBox="0 0 54 62" aria-hidden="true"><path d="M17 4c0 8-3 12-3 20 0 6 2 9 2 14 0 6-2 12-2 20M37 4c0 8 3 12 3 20 0 6-2 9-2 14 0 6 2 12 2 20" fill="none" stroke="#1F1F1F" stroke-width="1.6" stroke-linecap="round"/><circle cx="27" cy="30" r="1.4" fill="#1F1F1F"/><ellipse cx="27" cy="30" rx="13.5" ry="3.2" fill="none" stroke="#4FA374" stroke-width="2.4"/></svg><span class="small" style="line-height:1.55">วัด <b>ระดับสะดือ</b> ยืนตรง หายใจออกตามปกติ สายวัดแนบ ไม่รัด · <b>วัดจุดเดิมทุกครั้ง</b></span></div></div>
    <div class="card row" style="gap:12px"><span class="ic" style="width:40px;height:40px;border-radius:20px;background:#FBE3EA"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 4.5 6 8 6 11.5a6 6 0 0 1-12 0C6 11 9 7.5 12 3z" fill="#E89AB0" stroke="#1F1F1F" stroke-width="1.5" stroke-linejoin="round"/></svg></span><span style="flex:1"><b style="font-size:14px">ประจำเดือน</b><span class="small mut" style="display:block">${lastP ? 'ครั้งล่าสุด ' + thDate(lastP) : 'แตะวันแรกที่มา · ใช้แรเงาช่วงบวมน้ำในกราฟ'}</span></span><button class="chip ${lastP === todayKey() ? 'on' : ''}" data-act="period">${lastP === todayKey() ? 'บันทึกแล้ว ✓' : 'มาวันนี้'}</button></div>
    <div id="wi-err" class="small" style="color:#B3261E;margin:10px 20px 0;min-height:16px"></div>
    <div style="margin:4px 16px 0"><button class="btn" data-act="wiSave">บันทึก</button></div>`;
}

function vMe() {
  const p = db.profile; const tb = targetBase(p);
  const paceBtn = (k, label, icon) => `<button data-act="pace" data-v="${k}" style="border:none;border-radius:24px;padding:14px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;background:${p.pace === k ? '#FFF3B0;box-shadow:0 0 0 2.5px #E8B800' : 'var(--g)'}">${icon}<b style="font-size:15px">${label}</b><span class="small mut">${PACE[k].kg} kg/สัปดาห์</span></button>`;
  const stack = `<div role="img" aria-label="ใช้ต่อวัน ${fmt(baseTDEE(p))} กินได้ ${fmt(tb.value)}" style="align-self:stretch;display:flex;flex-direction:column;gap:6px;margin-top:4px"><div style="display:flex;height:16px;border-radius:8px;overflow:hidden"><span style="flex:${tb.value};background:#FFD000"></span><span style="flex:${Math.max(0, baseTDEE(p) - tb.value)};background:repeating-linear-gradient(135deg,#FFE6E0 0 5px,#fff 5px 10px);border:1.5px dashed #FF8A65;border-radius:0 8px 8px 0"></span></div><div class="row small mut" style="justify-content:space-between;font-size:11px"><span>กินได้ ${fmt(tb.value)}</span><span>ลด ${fmt(baseTDEE(p) - tb.value)}</span><span>ใช้ต่อวัน ${fmt(baseTDEE(p))}</span></div></div>`;
  return hero(esc(p.name || 'ฉัน'), (p.sex === 'm' ? 'ชาย' : 'หญิง') + ' · ' + ageOf(p.birth) + ' ปี · ' + p.height + ' cm · เริ่ม ' + p.startWeight + ' kg', { pb: 70, back: 'today', right: mascot('happy', 90, chinLevel()) }) +
    `<div class="card lift" style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px"><span class="mut" style="font-size:14px">เป้ากินต่อวัน · เท่ากันทุกวัน</span><span><b style="font-size:46px">${fmt(goalOf())}</b> <span class="mut">kcal</span></span><span class="small mut">เกินนิดหน่อยไม่ถึง ${fmt(okOf())} ก็ยังนับว่าโอเค</span>
      <div class="row" style="gap:8px">${[...new Set([1500, 1600, 1650, 1700, db.profile.flatGoal || 1500])].sort((a, b) => a - b).map((v) => `<button class="chip ${(db.profile.flatGoal || 1500) === v ? 'on' : ''}" data-act="flatGoal" data-v="${v}">${fmt(v)}</button>`).join('')}</div>
      <span class="small mut" style="text-align:center;line-height:1.5">น้ำหนักไม่ขยับ 3 สัปดาห์ → ลดลง 100 · เหนื่อย/แรงยกตก → เพิ่ม 50</span>
      <button class="link" data-act="sheet" data-type="formula" style="font-weight:700;color:var(--ink)">ตัวเลขนี้มาจากไหน ›</button></div>
    ${tdeeCard()}
    ${breakCard()}
    <div class="h2">เป้าออกกำลังต่อสัปดาห์</div>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="row" style="gap:8px">${iconBox('dumbbell', 20, 34)}<b style="flex:1;font-size:14px">เวท</b>${[2, 3, 4].map((v) => `<button class="chip ${db.exGoal.weight === v ? 'on' : ''}" data-act="exGoal" data-k="weight" data-v="${v}">${v} ครั้ง</button>`).join('')}</div>
      <div class="row" style="gap:8px">${iconBox('shoe', 20, 34)}<b style="flex:1;font-size:14px">เดินลู่</b>${[...new Set([120, 160, 200, 280, db.exGoal.walk])].sort((x, y) => x - y).map((v) => `<button class="chip ${db.exGoal.walk === v ? 'on' : ''}" data-act="exGoal" data-k="walk" data-v="${v}">${v}'</button>`).join('')}</div></div>
    <div class="h2">เป้าย่อยต่อวัน</div>
    <div class="grid3" style="margin:0 16px">${[['chicken', proteinTarget() + ' g', 'Protein'], ['veg', FIBER + ' g', 'Fiber'], ['dumbbell', exWeek(mondayOf(todayKey())).moved + ' วัน', 'ขยับสัปดาห์นี้']].map(([i, v, l]) => `<div style="background:var(--g);border-radius:20px;padding:12px">${svgI(i, 22)}<b style="display:block;font-size:19px">${v}</b><span class="small mut">${l}</span></div>`).join('')}</div>
    ${cloudCard()}
    <div class="card" style="padding:4px 0;margin-top:14px">${[['foods', 'รายการอาหารของฉัน'], ['meals', 'มื้อประจำ (เนื้อสัตว์ + ปริมาณ)'], ['profileEdit', 'แก้ข้อมูลร่างกาย']].map(([a, l]) => `<button data-act="sheet" data-type="${a}" style="width:100%;border:none;background:none;min-height:54px;padding:0 16px;display:flex;align-items:center;font-size:15px;font-weight:600;border-bottom:1px solid #F2EEE6;text-align:left"><span style="flex:1">${l}</span>${chev('r', 18)}</button>`).join('')}
      <button data-act="exportJson" style="width:100%;border:none;background:none;min-height:54px;padding:0 16px;display:flex;align-items:center;font-size:15px;font-weight:600;border-bottom:1px solid #F2EEE6"><span style="flex:1;text-align:left">สำรองข้อมูล (JSON)</span>${chev('r', 18)}</button>
      <button data-act="exportCsv" style="width:100%;border:none;background:none;min-height:54px;padding:0 16px;display:flex;align-items:center;font-size:15px;font-weight:600;border-bottom:1px solid #F2EEE6"><span style="flex:1;text-align:left">Export CSV (ไว้วิเคราะห์ต่อ)</span>${chev('r', 18)}</button>
      <label style="width:100%;min-height:54px;padding:0 16px;display:flex;align-items:center;font-size:15px;font-weight:600;cursor:pointer"><span style="flex:1">นำเข้าข้อมูลสำรอง</span><input type="file" accept="application/json" data-input="import" class="sr">${chev('r', 18)}</label></div>
    <p class="small mut" style="margin:14px 20px;line-height:1.6">เวอร์ชัน ${APP_VER} · ${(typeof Cloud !== 'undefined') && Cloud.user ? 'ข้อมูลอยู่ในเครื่องนี้ + สำรองบน Supabase อัตโนมัติ' : 'ข้อมูลเก็บในเครื่องนี้เท่านั้น ถ้าลบแอปหรือล้างข้อมูลเบราว์เซอร์จะหาย · สำรองไว้เป็นระยะ'}<br>ค่าโภชนาการเป็นค่าประมาณ ไม่ใช่คำแนะนำทางการแพทย์</p>` + nav();
}

/* onboarding */
function vOnboard() {
  const o = S.ob; const st = S.obStep;
  const dots = `<div class="row" style="gap:6px;justify-content:center;position:relative">${[1, 2, 3].map((i) => `<span style="width:${i === st ? 22 : 8}px;height:8px;border-radius:4px;background:${i === st ? '#1F1F1F' : '#E0D9C4'}"></span>`).join('')}</div>`;
  const head = (mood, t, s) => `<div class="hero" style="padding-bottom:24px;text-align:center"><span class="blob" style="width:160px;height:160px;right:-40px;top:-56px"></span>${dots}<div style="position:relative;display:flex;justify-content:center">${mascot(mood, 120)}</div><h1 style="position:relative">${t}</h1><div class="sub" style="position:relative">${s}</div></div>`;
  const f = (lbl, k, unit, ph = '', type = 'decimal') => `<div class="field"><label for="ob-${k}">${lbl}</label><div class="inp"><input id="ob-${k}" ${type === 'date' ? 'type="date"' : `inputmode="${type}"`} data-input="ob.${k}" value="${esc(o[k] ?? '')}" placeholder="${ph}"><span class="small mut">${unit}</span></div></div>`;
  let body = '';
  if (st === 1) body = head('wave', 'สวัสดี! เราคือเหนียง', 'บอกข้อมูลนิดหน่อย จะคำนวณเป้าให้') + `<div style="margin:18px;display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="ob-name">ชื่อเล่น</label><div class="inp"><input id="ob-name" data-input="ob.name" value="${esc(o.name || '')}" placeholder="เช่น Cheese"></div></div>
      <div class="grid2"><button class="btn ${o.sex === 'f' ? '' : 'g'}" style="height:50px" data-act="obSet" data-k="sex" data-v="f">หญิง</button><button class="btn ${o.sex === 'm' ? '' : 'g'}" style="height:50px" data-act="obSet" data-k="sex" data-v="m">ชาย</button></div>
      <div class="grid2">${f('วันเกิด', 'birth', '', '', 'date')}${f('ส่วนสูง', 'height', 'cm', '169')}</div>
      <div class="grid2">${f('น้ำหนัก', 'weight', 'kg', '77')}${f('รอบเอว (ไม่บังคับ)', 'waist', 'cm', '')}</div>
      <div id="ob-err" class="small" style="color:#B3261E;min-height:16px"></div><button class="btn" data-act="obNext">ถัดไป</button>${(typeof Cloud !== 'undefined') && Cloud.enabled ? '<button class="link" data-act="cloudOpen" style="margin-top:4px">เคยใช้แล้ว? เข้าสู่ระบบเพื่อดึงข้อมูลกลับมา</button>' : ''}</div>`;
  if (st === 2) body = head('happy', 'มื้อประจำของเธอ', 'เลือกที่กินบ่อย จะกลายเป็นปุ่มแตะเดียว') + `<div style="margin:18px;display:flex;flex-direction:column;gap:14px">
      <div class="grid2" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${Object.entries(MEATS).map(([k, m]) => `<button data-act="obMeat" data-v="${k}" style="border:none;border-radius:22px;padding:12px 4px;display:flex;flex-direction:column;align-items:center;gap:6px;background:${o.meats.includes(k) ? '#FFF8D6;box-shadow:0 0 0 2px #FFD000' : 'var(--g)'}">${iconBox(m.icon, 30, 50, 18)}<b style="font-size:14px">${m.name}</b></button>`).join('')}</div>
      <div class="card" style="margin:0;display:flex;flex-direction:column;gap:10px"><span class="small" style="font-weight:700;color:var(--mut)">1 มื้อกินประมาณ</span>
        ${[['meatG', 'เนื้อสุก', 10], ['riceG', 'ข้าวสวย', 25]].map(([k, l, step]) => `<div class="row"><b style="flex:1;font-size:14px">${l}</b><button class="step" data-act="obStep" data-k="${k}" data-d="-${step}" aria-label="ลด${l}">−</button><b style="width:64px;text-align:center">${o[k]} g</b><button class="step" data-act="obStep" data-k="${k}" data-d="${step}" aria-label="เพิ่ม${l}">+</button></div>`).join('')}</div>
      <div id="ob-err" class="small" style="color:#B3261E;min-height:16px"></div>
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px"><button class="btn g" data-act="obBack">ย้อน</button><button class="btn" data-act="obNext">ถัดไป</button></div></div>`;
  if (st === 3) body = head('yay', 'ของที่เติมได้', 'วันที่คิดไม่ออก เราจะเลือกจากพวกนี้ให้') + `<div style="margin:18px;display:flex;flex-direction:column;gap:10px">
      <div class="grid2" style="gap:8px">${STARTER_FOODS.map((x) => `<button data-act="obAddon" data-v="${x.id}" style="border:none;border-radius:20px;padding:10px;display:flex;align-items:center;gap:10px;text-align:left;background:${o.addons.includes(x.id) ? '#FFF8D6;box-shadow:0 0 0 2px #FFD000' : 'var(--g)'}">${iconBox(x.icon, 24, 40, 14)}<span style="flex:1"><b style="display:block;font-size:14px">${x.name}</b><span class="small mut">${x.stores.join('/') || '–'}</span></span><span class="ic" style="width:22px;height:22px;border-radius:11px;${o.addons.includes(x.id) ? 'background:#FFD000' : 'border:2px solid #CFCFCF'};font-size:12px;font-weight:700">${o.addons.includes(x.id) ? '✓' : ''}</span></button>`).join('')}</div>
      <span class="small mut">ของแพ็กเกจ เช่น นมโปรตีน จะให้กรอกจากฉลากตอนใช้ครั้งแรก</span>
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:8px"><button class="btn g" data-act="obBack">ย้อน</button><button class="btn" data-act="obFinish">เริ่มใช้เลย</button></div></div>`;
  return body;
}

/* ================= sheets ================= */
function priceRow(e, s) { const p = priceFor(e.foodId, e.name); const u = priceBase(e).unit;
  const line = 'border-top:1px solid #F2EEE6;border-bottom:1px solid #F2EEE6;padding:10px 0';
  const pill = (t) => `<span style="font-size:13px;font-weight:700;background:#FFF3B0;border-radius:14px;padding:5px 12px;white-space:nowrap">${t}</span>`;
  if (s.pe) return `<div class="row" style="${line};gap:10px"><label for="pe-b" style="flex:1;font-size:15px;font-weight:700">ราคา</label><div class="inp" style="width:124px;height:46px;box-shadow:inset 0 0 0 2px #FFD000"><span style="font-weight:700">฿</span><input id="pe-b" inputmode="decimal" data-input="pe.b" value="${esc(s.b ?? (p && !p.e ? p.b : ''))}" placeholder="${p ? bt(p.b) : ''}" style="width:100%;font-size:18px"></div><span class="mut" style="font-size:14px;white-space:nowrap">/ ${esc(u)}</span></div>`;
  return `<button data-act="priceEdit" aria-label="แก้ราคา" style="${line};border-left:none;border-right:none;background:none;display:flex;align-items:center;gap:8px;width:100%;text-align:left;min-height:52px"><b style="flex:1;font-size:15px">ราคา</b>${!p ? pill('ใส่ราคา') : p.e ? `<span class="mut" style="font-size:15px">≈ ฿${bt(p.b)}</span>${pill('ใส่ราคาจริง')}` : `<span style="font-size:15px"><b>฿${bt(p.b)}</b> <span class="mut">/ ${esc(u)}</span></span>${pencil()}`}</button>`; }
/* week spend: total, cheapest protein, what still has no price */
function costSheet(s, closeBtn) {
  const today = todayKey(); const days = [...Array(7)].map((_, i) => addDays(s.mon, i)).filter((d) => d <= today);
  const es = days.flatMap(entriesOn); const c = costSum(es) || { b: 0 }; const dn = Math.max(1, days.filter((d) => entriesOn(d).some(costOf)).length);
  const g = {}; es.forEach((e) => { const k = priceKey(e); const x = (g[k] = g[k] || { name: e.name, b: 0, p: 0, n: 0, est: false, priced: false }); const cc = costOf(e); x.n++; if (cc) { x.b += cc.b; x.p += e.p; x.est = x.est || cc.est; x.priced = true; } });
  const all = Object.values(g);
  const val = all.filter((x) => x.priced && x.p >= 5 * x.n).map((x) => ({ ...x, v: x.b / (x.p / 10) })).sort((a, b) => a.v - b.v).slice(0, 5);
  const miss = all.filter((x) => !x.priced).sort((a, b) => b.n - a.n).slice(0, 3);
  const isNow = s.mon === mondayOf(today);
  return `<div class="row"><span style="flex:1"><span class="small mut" style="display:block">ค่ากิน${isNow ? 'สัปดาห์นี้' : ''} · ${thDate(days[0])} – ${isNow ? 'วันนี้' : thDate(days[days.length - 1])}</span><b style="font-size:28px">฿${fmt(c.b)}</b> <span class="small mut">เฉลี่ย ฿${fmt(c.b / dn)}/วัน</span></span>${closeBtn}</div>
    ${val.length ? `<span style="font-size:12px;font-weight:700;color:#8A8A85;margin-top:4px">โปรตีน 10 g ละกี่บาท · ถูกสุดก่อน</span>
    <div>${val.map((x, i) => `<div class="row" style="padding:10px 0;${i ? 'border-top:1px solid #F4F1EA' : ''}"><b style="flex:1;font-size:15px;min-width:0">${esc(x.name)}</b><b style="font-size:15px;white-space:nowrap">${x.est ? '≈ ' : ''}฿${fmt(x.v)}</b></div>`).join('')}</div>` : ''}
    <span class="small mut" style="line-height:1.55">≈ คือราคาประมาณ แตะของนั้นในบันทึกการกินเพื่อใส่ราคาจริง${miss.length ? '<br>ยังไม่มีราคา: ' + miss.map((x) => esc(x.name)).join(', ') : ''}</span>
    <button class="btn g" data-act="close" style="height:48px">ปิด</button>`;
}
function weekCostLine(days) { const today = todayKey(); const ds = days.filter((d) => d <= today); const c = costSum(ds.flatMap(entriesOn)); if (!c) return '';
  const dn = Math.max(1, ds.filter((d) => entriesOn(d).some(costOf)).length);
  return `<button data-act="costOpen" data-m="${days[0]}" style="border:none;background:none;border-top:1px solid #F2EEE6;padding:12px 4px 2px;display:flex;align-items:center;gap:8px;width:100%;text-align:left;color:var(--ink)"><span style="flex:1;font-size:14px"><b>ค่ากิน ฿${fmt(c.b)}</b> <span class="mut">· ฿${fmt(c.b / dn)}/วัน</span></span>${chev('r', 16)}</button>`; }
function sheetHtml() {
  const s = S.sheet; if (!s) return '';
  if (s.type === 'celebrate') return celebrateHtml(s);
  const wrap = (inner, center = false) => `<div class="overlay ${center ? 'center' : ''}" data-act="overlay"><div class="${center ? 'modal' : 'sheet'}" role="dialog" aria-modal="true" data-stop="1">${center ? '' : '<span class="handle"></span>'}${inner}</div></div>`;
  const closeBtn = '<button class="back" data-act="close" aria-label="ปิด" style="width:40px;height:40px">' + xIcon + '</button>';
  if (s.type === 'rescue') return coachSheet(s, wrap, closeBtn);
  if (s.type === 'coachWeek') return COACH ? coachWeekSheet(wrap, closeBtn) : '';
  if (s.type === 'cloud') return wrap(cloudSheet(s, closeBtn));
  if (s.type === 'widget') return wrap(widgetSheet(closeBtn));
  if (s.type === 'cloudPick') return wrap(`<div class="row"><b style="flex:1;font-size:19px">มีข้อมูล 2 ชุด ใช้ชุดไหน?</b></div>
      <div class="grid2" style="gap:10px"><div style="background:var(--g);border-radius:20px;padding:12px"><b>ในเครื่องนี้</b><div class="small mut">${db.entries.length} รายการ · ล่าสุด ${db.updatedAt ? thDate(db.updatedAt.slice(0, 10)) : '-'}</div></div><div style="background:var(--yll);border-radius:20px;padding:12px"><b>บน cloud</b><div class="small mut">${s.remote.entries.length} รายการ · ล่าสุด ${s.remote.updatedAt ? thDate(s.remote.updatedAt.slice(0, 10)) : '-'}</div></div></div>
      <span class="small mut">ชุดที่ไม่เลือกจะถูกแทนที่ (cloud เก็บสำเนารายวันไว้ให้)</span>
      <button class="btn" data-act="pickRemote">ใช้ข้อมูลบน cloud</button><button class="btn w" data-act="pickLocal">ใช้ข้อมูลในเครื่องนี้</button>`);
  if (s.type === 'size') {
    const f = foodById(s.id); const g = s.grams ?? f.def; const q = s.qty ?? 1; const n = nutr(f, { grams: g, qty: q });
    const maxG = Math.max(...f.sizes.map((z) => z[0]));
    return wrap(`<div class="row">${iconBox(f.icon, 30, 48, 16)}<span style="flex:1"><b style="font-size:19px">${esc(f.name)} ขนาดไหน?</b><span class="small mut" style="display:block">${f.per100.k} kcal · fiber ${f.per100.f} g ต่อ 100 g</span></span>${closeBtn}</div>
      <div class="grid3">${f.sizes.map(([gg, l, ref]) => `<button class="size ${gg === g ? 'on' : ''}" data-act="sizePick" data-g="${gg}"><span style="width:${20 + gg / maxG * 36}px;height:${20 + gg / maxG * 36}px;border-radius:50%;background:${(ICONS[f.icon] || ICONS.veg)[0] === '#E7F4EA' ? '#A9D98B' : '#FFC75A'};border:1.5px solid #1F1F1F"></span><span style="flex:1"></span><b style="font-size:15px">${l}</b><span class="small mut" style="font-size:11px">${ref}</span><span style="font-size:12px;font-weight:600">${gg} g · ${fmt(f.per100.k * gg / 100)}</span></button>`).join('')}</div>
      <div class="row"><b style="flex:1;font-size:15px">จำนวน</b><button class="step" data-act="sizeQ" data-d="-1" aria-label="ลด">−</button><b style="width:36px;text-align:center;font-size:19px">${q}</b><button class="step" data-act="sizeQ" data-d="1" aria-label="เพิ่ม">+</button></div>
      <div class="row" style="gap:8px"><label class="small mut" for="sz-g" style="flex:1">รู้น้ำหนักจากแพ็ก? กรอกกรัมเอง</label><div class="inp" style="height:44px;width:120px"><input id="sz-g" inputmode="numeric" data-input="sizeG" placeholder="${g}"><span class="small mut">g</span></div></div>
      <button class="btn" data-act="sizeSave">เพิ่ม · ${fmt(n.k)} kcal · fiber ${r1(n.f)} g</button>`);
  }
  if (s.type === 'watch') {
    const k = s.date || todayKey(); const v = s.v ?? String(activeOf(k) || '');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((x) => x ? `<button data-act="key" data-v="${x}" style="height:52px;border-radius:18px;border:none;background:var(--g);font-size:22px;font-weight:600" aria-label="${x === '⌫' ? 'ลบ' : x}">${x}</button>` : '<span></span>').join('');
    const credit = Math.round((Number(v) || 0) * db.profile.watchPct);
    const dtab = [-2, -1, 0].map((o) => { const d = addDays(todayKey(), o); return `<button data-act="watchDay" data-d="${d}" style="border:none;padding:8px 0;border-radius:14px;font-size:13px;font-weight:700;${d === k ? 'background:#fff;box-shadow:0 2px 6px rgba(31,31,31,.08)' : 'background:none;color:var(--mut)'}">${o === 0 ? 'วันนี้' : o === -1 ? 'เมื่อวาน' : thDate(d)}</button>`; }).join('');
    return wrap(`<div class="grid3" style="gap:4px;background:var(--g);border-radius:18px;padding:4px">${dtab}</div><div class="row">${iconBox('watch', 28, 48, 16)}<span style="flex:1"><b style="font-size:19px">เผาผลาญจาก Watch ${k === todayKey() ? 'วันนี้' : k === addDays(todayKey(), -1) ? 'เมื่อวาน' : thDate(k)}</b><span class="small mut" style="display:block">ดูตัวเลข Active ในแอป Fitness แล้วกรอก</span></span>${closeBtn}</div>
      <div style="text-align:center"><b style="font-size:52px">${v || '0'}</b> <span class="mut">kcal</span></div>
      <div><div style="display:flex;height:14px;border-radius:7px;overflow:hidden;background:var(--g)"><span style="width:${db.profile.watchPct * 100}%;background:var(--y)"></span></div><div class="row small mut" style="justify-content:space-between;margin-top:6px"><span><b style="color:var(--ink)">+${credit}</b> เข้าโควต้าวันนี้ (${Math.round(db.profile.watchPct * 100)}%)</span><span>เผื่อ Watch นับเกิน</span></div></div>
      <div class="grid3" style="gap:8px">${keys}</div><button class="btn" data-act="watchSave">บันทึก</button>`);
  }
  if (s.type === 'cost') return wrap(costSheet(s, closeBtn));
  const ttl = (t) => `<div class="row"><b style="flex:1;font-size:20px">${t}</b>${closeBtn}</div>`;
  if (s.type === 'move') return wrap(ttl('วันนี้ขยับ') + `${exRow()}`);
  if (s.type === 'costume') return wrap(ttl('วันนี้ใส่ชุดไหนดี') + `<div role="radiogroup" aria-label="เลือกชุด" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">${COSTUMES.map((c) => { const on = c.id === costume().id;
    return `<button role="radio" aria-checked="${on}" data-act="costumePick" data-v="${c.id}" style="border:none;border-radius:22px;min-width:0;padding:10px 0 12px;background:${on ? '#FFF3B0;box-shadow:inset 0 0 0 2px #FFD000' : '#F8F7F3'};overflow:hidden"><img src="${c.src}" alt="" style="display:block;width:100%;aspect-ratio:4/5;object-fit:contain"><span style="display:block;margin-top:8px;font-size:15px;font-weight:${on ? 700 : 500}">${c.name}</span></button>`; }).join('')}</div>`);
  if (s.type === 'skin') return wrap(ttl('สิววันนี้') + skinRow(todayKey(), 'day').replace('>สิว</b>', '></b>'));
  if (s.type === 'shiftTip') { const st = shiftType(todayKey()); return st && SHIFT_T[st] ? wrap(ttl(SHIFT_T[st].label + ' · เริ่ม ' + hm(SHIFT_T[st].from)) + `<span style="font-size:16px;line-height:1.6">${esc(shiftTip(st))}</span>`) : ''; }
  if (s.type === 'ideas') { const rem = goalOf(todayKey()) - totals(todayKey()).k; return wrap(ttl('เหลือ ' + fmt(rem) + ' kcal กินอะไรได้บ้าง') + (kannCard(todayKey(), rem, true) || '<span class="mut">เหลือไม่มากแล้ว วันนี้พอแค่นี้ก็ได้</span>')); }
  if (s.type === 'pastMeals') return wrap(ttl('เอามื้อก่อนมาปรับ') + `<div>${pastMeals().map((m, i) => `<button data-act="pastPick" data-d="${m.date}" data-slot="${m.slot}" style="width:100%;border:none;background:none;text-align:left;display:flex;align-items:center;gap:12px;padding:12px 0;${i ? 'border-top:1px solid #F0EDE5' : ''}"><span class="ic" style="width:40px;height:40px;border-radius:20px;background:#F6F5F1">${slotSvg(m.slot)}</span><span style="flex:1;min-width:0"><b style="font-size:15px;display:block">${m.date === todayKey() ? 'วันนี้' : m.date === addDays(todayKey(), -1) ? 'เมื่อวาน' : thDate(m.date)} ${slotName(m.slot)}</b><span class="mut" style="font-size:13.5px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${m.es.map((e) => esc(partName(e.name))).join(', ')}</span></span><b style="font-size:15px">${fmt(m.es.reduce((a, e) => a + e.k, 0))}</b></button>`).join('')}</div>`);
  if (s.type === 'edit') {
    const e = db.entries.find((x) => x.id === s.id); if (!e) return '';
    const q = s.qty ?? e.qty; const slot = s.slot ?? e.slot;
    return wrap(`<div class="row">${iconBox(e.icon, 30, 52, 18)}<span style="flex:1"><b style="font-size:19px">${esc(e.name)}</b><span class="small mut" style="display:block">${esc(e.unitLabel)} · ${fmt(e.k)} kcal</span></span>${closeBtn}</div>
      ${priceRow(e, s)}
      <div class="row"><b style="flex:1;font-size:15px">จำนวน</b><button class="step" data-act="editQ" data-d="-0.5" aria-label="ลด">−</button><b style="width:44px;text-align:center;font-size:19px">${q}</b><button class="step" data-act="editQ" data-d="0.5" aria-label="เพิ่ม">+</button></div>
      <div><b style="font-size:15px">ช่วงเวลา</b><div class="grid3" style="grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:8px">${SLOTS.map((x) => `<button data-act="editSlot" data-v="${x.id}" style="border:none;border-radius:16px;padding:8px 0;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;font-weight:${slot === x.id ? 700 : 600};background:${slot === x.id ? '#FFF3B0;box-shadow:0 0 0 2px #FFD000' : 'var(--g)'}">${slotSvg(x.id)}${x.name}</button>`).join('')}</div></div>
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px"><button class="btn danger" data-act="editDel">ลบ</button><button class="btn" data-act="editSave">บันทึกการแก้ไข</button></div>`);
  }
  if (s.type === 'bucket') {
    return wrap(`<div class="row"><b style="flex:1;font-size:19px">ไม่รู้ kcal · เลือกขนาด</b>${closeBtn}</div><span class="small mut">ตั้งสูงไว้เล็กน้อย เพราะคนมักประเมินอาหารร้านต่ำกว่าจริง · บันทึกเป็นค่าประมาณ</span>
      ${[['out', 'มื้อนอกบ้าน', 'main'], ['snack', 'ขนม / ของว่าง', 'snack']].map(([k, l, ic]) => `<b style="font-size:14px">${l}</b><div class="grid3">${BUCKETS[k].map(([n, v], i) => `<button data-act="bucketLog" data-k="${k}" data-v="${v}" data-n="${n}" style="border:none;border-radius:18px;background:${['#FFF8D6', '#FFF3B0', '#FFE88A'][i]};padding:12px 4px;display:flex;flex-direction:column;align-items:center;gap:4px">${svgI(ic, 22 + i * 6)}<b>${n}</b><span class="small">${v}</span></button>`).join('')}</div>`).join('')}`);
  }
  if (s.type === 'ask') {
    const sel = s.sel || []; const extra = [...sel, (s.txt || '').trim()].filter(Boolean).join(' · ');
    const chip = ([v, ic]) => { const on = sel.includes(v); return `<button data-act="askChip" data-v="${v}" aria-pressed="${on}" style="border:none;height:42px;border-radius:21px;padding:0 12px 0 6px;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;background:${on ? '#FBEAE2' : '#fff'};box-shadow:${on ? 'inset 0 0 0 2px #D97757' : 'inset 0 0 0 1.5px #ECE7DB'}">${ic === 'moon' ? ASK_MOON.replace(/width="24" height="24"/, 'width="22" height="22"') : svgI(ic, 22)}${ASK_SHORT[v] || v}</button>`; };
    return wrap(`<div class="row" style="gap:10px"><b style="flex:1;font-size:20px">ถาม Claude</b>${closeBtn}</div>
      <span class="small mut" style="margin-top:-6px">วันนี้รู้สึกยังไง เลือกได้หลายอัน</span>
      <div style="display:flex;flex-wrap:wrap;gap:8px;flex-shrink:0">${ASK_CHIPS.map(chip).join('')}</div>
      <input data-input="sheet.txt" value="${esc(s.txt || '')}" placeholder="หรือพิมพ์เอง" aria-label="อาการหรือคำถาม" style="flex-shrink:0;height:46px;border-radius:16px;border:none;background:#F4F2EC;padding:0 14px;font-size:15px">
      ${s.prev ? `<pre style="flex-shrink:0;white-space:pre-wrap;font-family:inherit;font-size:12px;line-height:1.55;margin:0;color:#3D3D3D;background:#FBF3EE;border-radius:14px;padding:10px">${esc(askText(extra))}</pre>` : ''}
      <button class="btn" data-act="askSend" style="flex-shrink:0;background:#D97757;color:#fff;box-shadow:0 4px 0 #B85C3C;display:flex;align-items:center;justify-content:center;gap:8px">${ASK_IC}ส่งให้ Claude</button>
      <span class="small mut" style="text-align:center;font-size:11px">แนบข้อมูลวันนี้กับสัปดาห์นี้ให้อัตโนมัติ · <button data-act="askPreview" style="border:none;background:none;padding:0;font-size:11px;color:#A8502F;text-decoration:underline">${s.prev ? 'ซ่อนข้อความ' : 'ดูข้อความ'}</button></span>`);
  }
  if (s.type === 'goalW') {
    const g = s.v ?? (db.profile.goalWeight || 70);
    return wrap(`<div class="row"><b style="flex:1;font-size:19px">น้ำหนักเป้าหมาย</b>${closeBtn}</div>
      <div class="row" style="justify-content:center;gap:16px"><button class="step" data-act="goalWStep" data-d="-1" aria-label="ลด">−</button><b style="font-size:44px;min-width:110px;text-align:center">${g}<span style="font-size:18px;color:var(--mut)"> kg</span></b><button class="step" data-act="goalWStep" data-d="1" aria-label="เพิ่ม">+</button></div>
      <span class="small mut" style="text-align:center">กราฟจะมีจุดบอกทุก 1 kg</span><button class="btn" data-act="goalWSave">บันทึก</button>`);
  }
  if (s.type === 'walk') {
    const P = db.exPrefs; const m = s.min ?? P.walkMin; const opts = [30, 40, 50, 60]; const custom = !opts.includes(m);
    return wrap(`<div class="row">${iconBox('shoe', 28, 52)}<span style="flex:1"><b style="font-size:19px;display:block">เดินลู่${!S.exDate || S.exDate === todayKey() ? 'วันนี้' : ' ' + thDate(S.exDate)} กี่นาที?</b><span class="small mut">เลือกไว้ให้ตามครั้งล่าสุด</span></span>${closeBtn}</div>
      <div class="row" style="gap:10px;align-items:center"><button data-act="walkStep" data-v="-5" aria-label="ลด 5 นาที" style="width:56px;height:56px;border:none;border-radius:28px;background:var(--g);font-size:22px;font-weight:700;flex-shrink:0">−</button><label style="flex:1;display:flex;align-items:baseline;justify-content:center;gap:6px;background:var(--g);border-radius:18px;height:64px;padding-top:8px;box-sizing:border-box"><input id="walkMinIn" data-input="sheet.minTxt" inputmode="numeric" aria-label="กี่นาที" value="${m || ''}" style="width:76px;border:none;background:none;text-align:center;font-size:32px;font-weight:800;padding:0"><span class="small mut">นาที</span></label><button data-act="walkStep" data-v="5" aria-label="เพิ่ม 5 นาที" style="width:56px;height:56px;border:none;border-radius:28px;background:var(--g);font-size:22px;font-weight:700;flex-shrink:0">+</button></div>
      <div class="row" style="gap:8px;justify-content:center">${opts.map((v) => `<button class="chip ${m === v ? 'on' : ''}" data-act="walkMin" data-v="${v}">${v}</button>`).join('')}</div>
      ${s.edit ? `<div class="grid2" style="gap:8px"><div class="field"><label for="w-inc">ความชัน</label><input id="w-inc" inputmode="decimal" data-input="sheet.inc" value="${s.inc ?? P.incline ?? ''}" style="height:48px;border-radius:14px;border:2px solid #FFD000;text-align:center;font-size:17px;font-weight:700"></div><div class="field"><label for="w-sp">ความเร็ว</label><input id="w-sp" inputmode="decimal" data-input="sheet.sp" value="${s.sp ?? P.speed ?? ''}" style="height:48px;border-radius:14px;border:2px solid #FFD000;text-align:center;font-size:17px;font-weight:700"></div></div>`
        : `<div class="row" style="background:var(--g);border-radius:18px;padding:10px 14px"><span style="flex:1"><span class="small mut" style="display:block">ตั้งค่าลู่ · ใช้ค่าล่าสุด</span><b style="font-size:16px">${P.incline != null ? 'ชัน ' + P.incline + ' · ความเร็ว ' + P.speed : 'ยังไม่ได้ตั้ง'}</b></span><button class="chip" data-act="walkEdit" style="background:#fff">แก้</button></div>`}
      <span class="small mut" style="text-align:center">ไม่บังคับ · รีบก็กดบันทึกได้เลย</span>
      <button class="btn" id="walkSaveBtn" data-act="walkSave">บันทึก ${m || ''} นาที</button>`);
  }
  if (s.type === 'exOther') {
    const recent = [...new Set(['พิลาทีส', ...(db.workouts || []).filter((w) => w.type === 'other').map((w) => w.name)])].slice(0, 5);
    return wrap(`<div class="row">${iconBox('spa', 28, 52)}<span style="flex:1"><b style="font-size:19px;display:block">ทำอะไรมา${S.exDate && S.exDate !== todayKey() ? ' (' + thDate(S.exDate) + ')' : ''}?</b><span class="small mut">ไม่มีเป้า ไปเมื่อไหร่ก็บันทึกได้</span></span>${closeBtn}</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${recent.map((n) => `<button class="chip ${s.name === n ? 'on' : ''}" data-act="otherPick" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>
      <input data-input="sheet.name" value="${esc(s.name || '')}" placeholder="หรือพิมพ์เอง เช่น ว่ายน้ำ, โยคะ" aria-label="ชื่อกิจกรรม" style="height:50px;border-radius:16px;border:2px solid #FFD000;padding:0 14px;font-size:16px">
      <div class="row" style="gap:8px">${[30, 45, 60].map((v) => `<button class="chip ${s.min === v ? 'on' : ''}" data-act="otherMin" data-v="${v}">${v} นาที</button>`).join('')}<span class="small mut">(ไม่ใส่ก็ได้)</span></div>
      <button class="btn" data-act="otherSave">บันทึก</button>
      ${exOn(S.exDate || todayKey()).length ? '<button class="link" data-act="exManage">ดู/ลบที่บันทึกวันนั้น</button>' : ''}`);
  }
  if (s.type === 'exDone') {
    const w = db.workouts.find((x) => x.id === s.id); const wk = exWeek(mondayOf(w.date));
    const sub = w.type === 'walk' ? w.min + ' นาที' + (w.incline != null ? ' · ชัน ' + w.incline + ' · ' + w.speed : '') : w.type === 'weight' ? '1 ชั่วโมง' : esc(w.name || 'อื่นๆ') + (w.min ? ' · ' + w.min + ' นาที' : '');
    return wrap(`<div style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="position:relative;display:block">${mascot('proud', 116)}<span style="position:absolute;right:-16px;top:2px;transform:rotate(18deg)">${svgI(exIcon(w.type), 44)}</span></span><b style="font-size:23px;margin-top:6px">ชนะความขี้เกียจอีกวัน!</b>${w.date !== todayKey() ? '<span class="badge" style="background:var(--g);color:var(--ink)">บันทึกลง ' + thDate(w.date) + '</span>' : ''}<span class="small mut" style="font-size:14px">${w.type === 'weight' || w.type === 'walk' ? EX_NAME[w.type] : ''} ${sub}</span></div>
      <div style="background:#FFFBEB;border-radius:22px;padding:14px 16px;display:flex;flex-direction:column;gap:10px"><span class="small" style="font-weight:700;color:var(--mut)">${mondayOf(w.date) === mondayOf(todayKey()) ? 'สัปดาห์นี้' : 'สัปดาห์ ' + thDate(mondayOf(w.date))}</span>${exProgress(wk)}<span class="small" style="text-align:center;font-weight:700;color:#3E7A4E">${exDoneMsg(w, wk)}</span></div>
      <button class="btn" data-act="close">เย้ 🎉</button><button class="link" data-act="exUndo" data-id="${w.id}">กดผิด · ลบอันนี้</button>`);
  }
  if (s.type === 'exManage') {
    const md = s.date || todayKey(); const on = exOn(md);
    return wrap(`<div class="row"><b style="flex:1;font-size:19px">ขยับ${md === todayKey() ? 'วันนี้' : ' ' + thDate(md)}</b>${closeBtn}</div>
      <div style="border-radius:20px;border:1px solid #F2EEE6;overflow:hidden">${on.length ? on.map((w) => `<div class="row" style="padding:10px 12px;border-bottom:1px solid #F2EEE6">${iconBox(exIcon(w.type), 20, 36)}<span style="flex:1"><b style="font-size:14px">${esc(w.name || EX_NAME[w.type])}</b><span class="small mut" style="display:block">${w.min ? w.min + ' นาที' : ''}</span></span><button class="chip" data-act="exUndo" data-id="${w.id}">ลบ</button></div>`).join('') : '<p class="small mut" style="padding:12px">ยังไม่มี</p>'}</div>`);
  }
  if (s.type === 'group') {
    const fs = db.foods.filter((f) => !f.deleted && f.group === s.g).sort((a, b) => (b.lastUsed || '').localeCompare(a.lastUsed || ''));
    return wrap(`<div class="row">${iconBox(fs[0] ? fs[0].icon : 'milk', 26, 46, 23)}<span style="flex:1"><b style="font-size:19px;display:block">${esc(s.g)}</b><span class="small mut">เลือกยี่ห้อ/แบบ · อันที่ใช้ล่าสุดอยู่บน</span></span>${closeBtn}</div>
      <div style="border-radius:20px;overflow:hidden;border:1px solid #F2EEE6">${fs.map((f, i) => { const n = nutr(f); return `<button data-act="groupPick" data-id="${f.id}" style="border:none;background:${i === 0 ? '#FFF8D6' : '#fff'};width:100%;display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #F2EEE6;text-align:left"><span style="flex:1"><b style="font-size:15px">${esc(f.name)}</b>${i === 0 && f.lastUsed ? ' <span style="font-size:11px;background:var(--y);border-radius:8px;padding:1px 6px">ล่าสุด</span>' : ''}<span class="small mut" style="display:block">${n ? fmt(n.k) + ' kcal · P ' + Math.round(n.p) + ' g' : 'ยังไม่มีค่าฉลาก'}</span></span><span class="ic" style="width:36px;height:36px;border-radius:18px;background:var(--y);font-size:18px;font-weight:700">+</span></button>`; }).join('')}
        <button data-act="groupNew" data-g="${esc(s.g)}" style="border:none;background:#fff;width:100%;min-height:50px;font-size:14px;font-weight:700;color:#6B5A00">+ เพิ่มยี่ห้อใหม่ (กรอกจากฉลาก)</button></div>`);
  }
  if (s.type === 'periodDay') {
    const d = s.date; const p = periodSpans().find((x) => x.start <= d && x.end >= d); const len = p ? daysBetween(p.start, p.end) + 1 : 0;
    const big = (act, ic, t, sub, bg, sh) => `<button data-act="${act}" data-d="${d}" style="border:none;text-align:left;border-radius:20px;padding:12px 14px;background:${bg};box-shadow:0 4px 0 ${sh};display:flex;align-items:center;gap:12px"><span class="ic" style="width:40px;height:40px;border-radius:20px;background:#fff;flex-shrink:0">${ic}</span><span style="flex:1"><b style="font-size:15px;display:block">${t}</b><span class="small mut">${sub}</span></span></button>`;
    const X = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#C2522E" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    const STOP = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h10M15 6v12"/></svg>';
    return wrap(`<div class="row"><span class="ic" style="width:44px;height:44px;border-radius:22px;background:#FBE3EA">${DROP(22, '#FF8FA8')}</span><span style="flex:1"><b style="font-size:18px;display:block">${thDate(d)}</b><span class="small mut">${p ? 'มีประจำเดือน · รอบนี้ ' + thMonth(p.start) + ' – ' + thMonth(p.end) + ' (' + len + ' วัน)' : 'ยังไม่ได้บันทึกว่ามี'}</span></span>${closeBtn}</div>
      ${p ? big('periodDayOff', X, 'วันนี้ไม่มี', 'เอาออกแค่วันนี้วันเดียว', '#FFF0EA', '#F5CBBE') + (d < p.end ? big('periodEndAt', STOP, 'หมดวันนี้', 'วันหลังจากนี้ไม่นับแล้ว', '#F6F4EE', '#E4DFD2') : '')
        + `<button data-act="periodRemove" data-d="${d}" style="border:none;background:none;padding:6px;font-size:12px;color:#B0532E;text-decoration:underline;align-self:center">ลบทั้งรอบ (${len} วัน)</button>`
      : big('periodDayOn', DROP(20, '#FF8FA8'), 'วันนี้มี', 'ถ้าติดกับรอบเดิม จะต่อรอบให้เอง', '#FDE7EE', '#F3C2D1')}
      ${d <= todayKey() ? skinRow(d, true) : ''}
      <span class="small mut" style="text-align:center;font-size:11px">พลาดกด "เลิกทำ" ได้ทันที</span>`);
  }
  if (s.type === 'sleep') {
    const k = s.date; const t = todayKey(); const min = addDays(t, -13);
    const row = (f, ic, bg, l) => `<div class="row" style="gap:8px;background:var(--g);border-radius:22px;padding:10px 10px 10px 12px"><span class="ic" style="width:34px;height:34px;border-radius:17px;background:${bg}">${ic}</span><span style="font-size:15px;font-weight:600;flex:1;min-width:0">${l}</span><button class="step" style="background:#fff" data-act="sleepStep" data-f="${f}" data-v="-15" aria-label="${l} ถอย 15 นาที">−</button><label style="position:relative;display:block;width:96px;text-align:center"><b style="font-size:28px;letter-spacing:-.5px">${s[f]}</b><input type="time" data-change="sleepTime" data-f="${f}" value="${s[f]}" aria-label="เวลา${l}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;border:none;padding:0;margin:0"></label><button class="step" style="background:#fff" data-act="sleepStep" data-f="${f}" data-v="15" aria-label="${l} เพิ่ม 15 นาที">+</button></div>`;
    const nav = `<div class="row" style="gap:6px"><button class="back" data-act="sleepDay" data-d="-1" ${k <= min ? 'disabled style="opacity:.3"' : ''} aria-label="คืนก่อนหน้า">${chev('l', 18)}</button><div style="flex:1;min-width:0;text-align:center"><b style="font-size:18px;display:block">${k === t ? 'เมื่อคืนนอนยังไงบ้าง' : 'ตื่นวัน' + thDate(k)}</b><span class="small mut">${s.why ? s.why + ' · ' : ''}แตะที่เวลาเพื่อพิมพ์เอง</span></div><button class="back" data-act="sleepDay" data-d="1" ${k >= t ? 'disabled style="opacity:.3"' : ''} aria-label="คืนถัดไป">${chev('r', 18)}</button></div>`;
    const body = `      ${row('bed', SLEEP_IC(19), '#ECE9FC', 'เข้านอน')}${row('wake', SUN_IC(), '#FFF8D6', 'ตื่น')}
      <div style="text-align:center;font-size:15px">หลับไป <b style="font-size:18px">${durTxt(sleepMin(s))}</b></div>
      <div class="row" style="justify-content:center"><button class="chip" data-act="sleepWoke" aria-pressed="${!!s.woke}" style="background:${s.woke ? '#FFF3B0' : '#fff'};box-shadow:inset 0 0 0 1.5px ${s.woke ? '#1F1F1F' : '#E8E2D0'};font-weight:${s.woke ? 700 : 600}">${s.woke ? '✓ ' : ''}ตื่นกลางดึก แล้วหลับต่อไม่ได้</button></div>
      <button class="btn" data-act="sleepSave">บันทึก</button>${s.had ? '<button class="link" data-act="sleepDel" style="min-height:36px">ลบของคืนนี้</button>' : ''}${s.ask ? '<button class="link" data-act="close" style="min-height:36px">ไว้ทีหลัง</button>' : ''}`;
    if (s.ask) return wrap(`<div style="background:var(--y);padding:22px 20px 16px;display:flex;flex-direction:column;align-items:center;gap:6px">${mascot('calm', 80)}<b style="font-size:21px">เมื่อคืนนอนกี่โมง?</b>${s.why ? `<span class="small" style="font-weight:500">${s.why}</span>` : ''}</div><div style="padding:16px 18px 14px;display:flex;flex-direction:column;gap:12px">${body}</div>`, true);
    return wrap(nav + body);
  }
  if (s.type === 'rebase') {
    return wrap(`<div class="row">${mascot('proud', 56)}<span style="flex:1"><b style="font-size:19px;display:block">น้ำหนักเปลี่ยนไป ${r1(Math.abs(s.w - s.old))} kg</b><span class="small mut">คำนวณเป้าใหม่จากน้ำหนักล่าสุด</span></span>${closeBtn}</div>
      <div class="row" style="gap:10px;justify-content:center"><div style="text-align:center"><span class="small mut">เป้าเดิม</span><b style="display:block;font-size:24px;color:var(--mut)">${fmt(s.from)}</b></div><span style="font-size:22px">→</span><div style="text-align:center"><span class="small mut">เป้าใหม่</span><b style="display:block;font-size:32px">${fmt(s.to)}</b></div></div>
      <span class="small mut" style="text-align:center;line-height:1.5">โปรตีนเปลี่ยนเป็น ${Math.round(protPerKg() * s.w)} g/วัน · ยังบวก Watch ทุกวันเหมือนเดิม</span>
      <button class="btn" data-act="rebaseYes">ใช้เป้าใหม่</button><button class="link" data-act="close">ยังไม่เปลี่ยน</button>`);
  }
  if (s.type === 'label') {
    const f = foodById(s.id || s.foodId);
    return wrap(`<div class="row">${iconBox(f.icon, 28, 48, 16)}<span style="flex:1"><b style="font-size:19px">${esc(f.name)}</b><span class="small mut" style="display:block">กรอกจากฉลาก ต่อ 1 ${esc(f.unit)} · ครั้งเดียว</span></span>${closeBtn}</div>
      <div class="grid3" style="gap:8px">${[['k', 'kcal'], ['p', 'Protein g'], ['f', 'Fiber g']].map(([k, l]) => `<div class="field"><label for="lb-${k}">${l}</label><input id="lb-${k}" inputmode="decimal" data-input="lb.${k}" value="${s[k] ?? ''}" style="height:52px;border-radius:16px;border:2px solid ${k === 'k' ? '#FFD000' : '#EFEFEC'};text-align:center;font-size:19px;font-weight:700;min-width:0"></div>`).join('')}</div>
      <div id="lb-err" class="small" style="color:#B3261E;min-height:16px"></div><button class="btn" data-act="labelSave">บันทึกค่าฉลาก${s.then ? ' + กินเลย' : ''}</button>`);
  }
  if (s.type === 'check') {
    const y = s.date; const t = totals(y); const has = (id) => entriesOn(y).some((e) => e.slot === id);
    return wrap(`<div style="background:var(--y);padding:24px 20px 20px;display:flex;flex-direction:column;align-items:center;gap:8px">${mascot('happy', 90)}<b style="font-size:21px">เมื่อวานบันทึกครบไหม?</b></div>
      <div style="padding:16px 18px 20px;display:flex;flex-direction:column;gap:12px"><div style="background:var(--g);border-radius:20px;padding:12px 14px"><div class="row small mut" style="justify-content:space-between"><span>${thDate(y)}</span><span><b style="color:var(--ink)">${fmt(t.k)}</b> / ${fmt(goalOf(y))} kcal</span></div>
        <div class="grid3" style="grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin-top:8px;font-size:11px;font-weight:600;text-align:center">${SLOTS.map((x) => `<span style="border-radius:10px;padding:6px 0;background:${has(x.id) ? '#FFF3B0' : '#fff'};color:${has(x.id) ? 'var(--ink)' : 'var(--mut)'}">${x.name} ${has(x.id) ? '✓' : '–'}</span>`).join('')}</div></div>
        ${entriesOn(y).length ? `<button class="btn" data-act="checkFill">ยังไม่ครบ · เติมย้อนหลัง</button><button class="btn w" data-act="checkDone">ครบแล้ว กินแค่นี้จริง</button><button class="btn w" data-act="checkSpecial" style="font-size:14px">${svgI('cake', 18)} วันมื้อพิเศษ · จดคร่าวๆ แล้ว</button>` : `<button class="btn" data-act="checkFill">ยังไม่ได้จด · เติมย้อนหลัง</button><button class="btn w" data-act="checkSpecial" style="font-size:14px">${svgI('cake', 18)} วันมื้อพิเศษ · ไม่ได้จด</button>`}</div>`, true);
  }
  if (s.type === 'formula') {
    const p = db.profile; const tb = targetBase(p);
    return wrap(`<div class="row"><b style="flex:1;font-size:19px">เป้ามาจากไหน</b>${closeBtn}</div>
      ${[['BMR (Mifflin-St Jeor)', fmt(bmr(p))], ['× 1.2 นั่งทำงาน = ใช้ต่อวัน', fmt(baseTDEE(p))], ['− ' + PACE[p.pace].def + ' เพื่อลด ' + PACE[p.pace].kg + ' kg/สัปดาห์', fmt(tb.raw)], ['ขั้นต่ำเพื่อความปลอดภัย', p.sex === 'm' ? '1,500' : '1,200'], ['คำนวณแบบไม่นับออกกำลัง', fmt(tb.value)]].map(([l, v], i) => `<div class="row" style="${i === 4 ? 'background:var(--y);border-radius:16px;padding:10px 12px' : 'padding:0 4px'}"><span style="flex:1;font-size:14px">${l}</span><b style="font-size:${i === 4 ? 22 : 17}px">${v}</b></div>`).join('')}
      <div class="row" style="background:var(--yll);border-radius:16px;padding:10px 14px"><b style="flex:1;font-size:14px">ที่ใช้จริง (เลือกเอง)</b><b style="font-size:18px">${fmt(goalOf())}</b></div>
      <span class="small mut" style="line-height:1.6">ตัวเลขข้างบนคือการคำนวณแบบไม่นับออกกำลัง · เป้า ${fmt(goalOf())} รวมการออกกำลังเฉลี่ยของคุณไว้แล้ว จึงไม่ต้องกรอก Watch · ดูน้ำหนักทุก 2–3 สัปดาห์แล้วค่อยปรับ · protein ${protPerKg()} g/kg</span>
      <div class="row"><b style="flex:1;font-size:14px">Protein g/kg</b>${[1.2, 1.4, 1.6, 2.0].map((v) => `<button class="chip ${protPerKg() === v ? 'on' : ''}" data-act="protKg" data-v="${v}">${v}</button>`).join('')}</div>
`);
  }
  if (s.type === 'foods') {
    return wrap(`<div style="position:sticky;top:-10px;z-index:2;background:#fff;margin:0 -18px;padding:4px 18px 10px;display:flex;flex-direction:column;gap:12px"><div class="row"><b style="flex:1;font-size:19px">รายการอาหารของฉัน</b>${closeBtn}</div>
      <div style="position:relative"><label class="sr" for="fq">ค้นหาเมนู</label><input id="fq" class="search" data-input="sheet.fq" value="${esc(s.fq || '')}" placeholder="ค้นหาเมนู" autocomplete="off" enterkeyhint="search" style="height:50px;background:var(--g);box-shadow:none;padding-right:52px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="2.2" stroke-linecap="round" style="position:absolute;left:18px;top:15px;pointer-events:none" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><button id="fq-x" data-act="fqClear" aria-label="ลบคำที่พิมพ์" style="position:absolute;right:3px;top:3px;width:44px;height:44px;border:none;background:none;font-size:20px;color:var(--mut);align-items:center;justify-content:center;display:${s.fq ? 'inline-flex' : 'none'}">×</button></div></div>
      <div id="fq-res" style="min-height:70vh">${myFoodRows(s.fq)}</div>`);
  }
  if (s.type === 'foodMenu') {
    const f = foodById(s.id);
    return wrap(`<div class="row">${iconBox(f.icon, 26, 44, 15)}<b style="flex:1;font-size:18px">${esc(f.name)}</b>${closeBtn}</div>
      ${f.addon ? `<button class="btn g" data-act="foodHide" data-id="${f.id}">${f.hidden ? 'แสดงในของเติมอีกครั้ง' : 'ไม่แสดงในของเติม · ยังพิมพ์หาได้'}</button>` : `<button class="btn g" data-act="foodAddon" data-id="${f.id}">ใช้เป็นของเติม</button>`}
      ${f.kind !== 'sized' ? `<button class="btn g" data-act="foodEdit" data-id="${f.id}">แก้ไข</button>` : ''}
      <button class="btn danger" data-act="foodDel" data-id="${f.id}">ลบเมนูนี้ · บันทึกเก่ายังอยู่ครบ</button>`);
  }
  if (s.type === 'meals') {
    const p = db.profile;
    return wrap(`<div class="row"><b style="flex:1;font-size:19px">มื้อประจำ</b>${closeBtn}</div>
      <div class="grid2" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${Object.entries(MEATS).map(([k, m]) => `<button data-act="mealToggle" data-v="${k}" style="border:none;border-radius:20px;padding:10px 4px;display:flex;flex-direction:column;align-items:center;gap:6px;background:${p.meats.includes(k) ? '#FFF8D6;box-shadow:0 0 0 2px #FFD000' : 'var(--g)'}">${iconBox(m.icon, 26, 44, 16)}<b style="font-size:13px">${m.name}</b></button>`).join('')}</div>
      ${[['meatG', 'เนื้อสุก', 10], ['riceG', 'ข้าวสวย', 25]].map(([k, l, st]) => `<div class="row"><b style="flex:1;font-size:14px">${l}</b><button class="step" data-act="mealStep" data-k="${k}" data-d="-${st}" aria-label="ลด${l}">−</button><b style="width:64px;text-align:center">${p[k]} g</b><button class="step" data-act="mealStep" data-k="${k}" data-d="${st}" aria-label="เพิ่ม${l}">+</button></div>`).join('')}
      <button class="btn" data-act="close">เสร็จ</button>`);
  }
  if (s.type === 'profileEdit') {
    const p = db.profile;
    return wrap(`<div class="row"><b style="flex:1;font-size:19px">ข้อมูลร่างกาย</b>${closeBtn}</div>
      <div class="field"><label for="pe-name">ชื่อเล่น</label><div class="inp"><input id="pe-name" data-input="pe.name" value="${esc(s.name ?? p.name ?? '')}"></div></div>
      <div class="grid2"><div class="field"><label for="pe-birth">วันเกิด</label><div class="inp"><input id="pe-birth" type="date" data-input="pe.birth" value="${esc(s.birth ?? p.birth)}"></div></div><div class="field"><label for="pe-h">ส่วนสูง</label><div class="inp"><input id="pe-h" inputmode="decimal" data-input="pe.height" value="${esc(s.height ?? p.height)}"><span class="small mut">cm</span></div></div></div>
      <div class="field"><label for="pe-w">น้ำหนักตั้งต้น (ใช้คำนวณเป้า)</label><div class="inp"><input id="pe-w" inputmode="decimal" data-input="pe.startWeight" value="${esc(s.startWeight ?? p.startWeight)}"><span class="small mut">kg</span></div></div>
      <button class="btn" data-act="peSave">บันทึก</button><button class="link" data-act="resetAll" style="color:#B3261E">ล้างข้อมูลทั้งหมด</button>`);
  }
  if (s.type === 'confirm') return wrap(`<b style="font-size:18px;line-height:1.5">${esc(s.msg)}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn g" data-act="close">ยกเลิก</button><button class="btn danger" data-act="${s.yes}">${esc(s.label)}</button></div>`);
  return '';
}

/* ================= rescue: หิวมาก / อยากหวาน survival plan ================= */
const SWEET_IC = new Set(['icecream', 'cake', 'boba', 'waffle', 'yogurt', 'milk', 'shake', 'guava', 'apple', 'mango', 'banana', 'orange']);
const FRUIT_IC = new Set(['guava', 'apple', 'mango', 'banana', 'orange']);
const TREAT_IC = new Set(['icecream', 'cake', 'boba', 'waffle']);
const SWEET_RX = /หวาน|ขนม|เค้ก|ไอติม|ไอศ|ช็อก|ช๊อก|ชอค|โกโก้|นม|โยเกิร์ต|ผลไม้|กล้วย|ส้ม|ฝรั่ง|แอปเปิ้ล|แอปเปิล|มะม่วง|แตงโม|สับปะรด|มะละกอ|องุ่น|เยลลี่|เจลลี่|บิงซู|ชาไทย|ชานม|ไข่หวาน|ลูกชุบ|ทองหยิบ|ฝอยทอง|บราวนี่|คุกกี้|โดนัท|วาฟเฟิล|พุดดิ้ง|ไอซ์|ice|cake|choc|milk|yogurt/i;
const VEG_RX = /ผัก|สลัด|ต้มจืด|ซุป|แกงจืด|เห็ด|บร็อค|บรอค|กะหล่ำ|แตงกวา/;
/* foods Cheese actually logged lately, grouped by name with their usual portion */
function rescueFoods() {
  const since = addDays(todayKey(), -45); const by = new Map();
  db.entries.filter((e) => e.date >= since && e.k > 0).forEach((e) => { const g = by.get(e.name) || { name: e.name, icon: e.icon || CAT_ICON[e.cat] || 'main', cat: e.cat, es: [] }; g.es.push(e); by.set(e.name, g); });
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  return [...by.values()].map((g) => { const last = g.es[g.es.length - 1];
    const it = { name: g.name, icon: g.icon, cat: g.cat, n: g.es.length, k: Math.round(med(g.es.map((e) => e.k))), p: Math.round(med(g.es.map((e) => e.p))), f: med(g.es.map((e) => e.f)), unit: last.unitLabel || '' };
    it.veg = g.icon === 'veg' || g.icon === 'salad' || g.icon === 'broc' || g.cat === 'veg' || VEG_RX.test(g.name);
    it.sweet = SWEET_IC.has(g.icon) || SWEET_RX.test(g.name); it.fruit = FRUIT_IC.has(g.icon); it.treat = TREAT_IC.has(g.icon);
    it.fill = (it.p * 4 + it.f * 10 + (it.veg ? 40 : 0)) / Math.max(it.k, 25); return it; });
}
function rescueCtx() {
  const k = todayKey(); const t = totals(k); const rem = Math.round(goalOf(k) - t.k);
  const now = new Date(); const h = now.getHours() + now.getMinutes() / 60; const shift = !!shiftType(k) && shiftType(k) !== 'เช้า';
  const bed = shift ? 25 : 23; const hrs = Math.max(0, bed - h);
  let bank = 0; for (let d = mondayOf(k); d < k; d = addDays(d, 1)) { const td = totals(d); if (td.k > 0) bank += goalOf(d) - td.k; }
  const pn = periodNow(); const nx = periodNext(); const dn = nx ? daysBetween(k, nx) : null;
  const phase = pn ? 'period' : (dn != null && dn >= 0 && dn <= 7 ? 'pms' : null);
  return { k, t, rem, h, hrs, shift, bank: Math.round(bank), phase, dn, Pg: Math.max(0, proteinTarget() - t.p), Fg: Math.max(0, FIBER - t.f) };
}
const rFood = (it, tag = '') => `<div class="row" style="padding:9px 10px;border-bottom:1px solid #F2EEE6;gap:10px">${iconBox(it.icon, 20, 36)}<span style="flex:1;min-width:0"><b style="font-size:14px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}</b><span class="small mut">${esc(it.unit)}${it.p >= 5 ? ' · P ' + it.p + ' g' : ''}${tag ? ' · ' + tag : ''}</span></span><b style="font-size:14px;white-space:nowrap">${fmt(it.k)}</b><button class="chip" data-act="rescueLog" data-n="${esc(it.name)}" style="height:32px">จด</button></div>`;
const rStep = (n, ic, title, body, inner = '') => `<div style="background:#fff;border:1.5px solid #F2EEE6;border-radius:20px;padding:12px 14px;display:flex;flex-direction:column;gap:8px"><div class="row" style="gap:10px;align-items:flex-start"><span class="ic" style="width:26px;height:26px;border-radius:13px;background:#FFD000;font-size:13px;font-weight:700;flex-shrink:0">${n}</span><span style="flex:1;min-width:0"><b style="font-size:15px;display:block;line-height:1.4">${title}</b><span class="small mut" style="line-height:1.55;display:block">${body}</span></span>${ic ? iconBox(ic, 18, 32) : ''}</div>${inner ? '<div style="border-radius:14px;border:1px solid #F2EEE6;overflow:hidden">' + inner + '</div>' : ''}</div>`;
function pickFit(list, budget, max = 3) { const out = []; let left = budget;
  for (const it of list) { if (out.length >= max) break; if (it.k <= left && !out.some((o) => o.name === it.name)) { out.push(it); left -= it.k; } } return out; }
/* ================= coach: diagnose → decide → follow up · weekly plan from Claude ================= */
const SHIFT_T = { 'เช้า': { from: 8.5, to: 16.5, label: 'เวรเช้า' }, 'บ่าย': { from: 16.5, to: 24.5, label: 'เวรบ่าย' }, 'ช/บ': { from: 8.5, to: 24.5, label: 'เวร ช/บ' } };
const coachDay = (k) => (COACH && COACH.days && COACH.days[k]) || null;
const shiftType = (k) => { const c = coachDay(k); if (c && c.shift) return c.shift; return shiftOn(k) ? 'บ่าย' : null; };
const hrOf = (iso) => { const d = new Date(iso); return d.getHours() + d.getMinutes() / 60; };
const hm = (h) => { const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm === 60 ? 0 : mm).padStart(2, '0'); };
const avoidFood = (n) => ((COACH && COACH.avoid) || []).some((a) => n.includes(a));
/* why is this day hard? checked on today and on her past หิวมาก / อยากหวาน days */
function dayFactors(k, uptoH = 24) {
  const es = entriesOn(k).filter((e) => e.createdAt).map((e) => ({ h: hrOf(e.createdAt), e })).filter((x) => x.h <= uptoH).sort((a, b) => a.h - b.h);
  let gap = 0, gapFrom = null; for (let i = 1; i < es.length; i++) { const g = es[i].h - es[i - 1].h; if (es[i - 1].h >= 10 && g > gap) { gap = g; gapFrom = es[i - 1].h; } }
  const pAft = es.filter((x) => x.h < 15).reduce((a, x) => a + x.e.p, 0);
  const y = addDays(k, -1); const ty = totals(y); const lut = lutealDays();
  return { es, gap, gapFrom, lowP: pAft < proteinTarget() * 0.35, shift: shiftType(k), pms: lut.has(k), under: ty.k > 0 && ty.k < goalOf(y) - 300 };
}
function coachPattern(mode) {
  const f = mode === 'hungry' ? 'hungry' : 'sweet'; const t = todayKey();
  const days = Object.keys(db.dayFlags || {}).filter((d) => d < t && d >= addDays(t, -60) && db.dayFlags[d][f]);
  if (days.length < 2) return null; const fs = days.map((d) => dayFactors(d));
  const c = { gap: fs.filter((x) => x.gap >= 5).length, lowP: fs.filter((x) => x.lowP).length, shift: fs.filter((x) => x.shift).length, pms: fs.filter((x) => x.pms).length, under: fs.filter((x) => x.under).length };
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (best[1] < 2 || best[1] / days.length < 0.5) return null;
  const txt = { gap: 'มีช่วงไม่ได้กินนานเกิน 5 ชม.', lowP: 'ช่วงก่อนบ่ายสามได้โปรตีนน้อย', shift: 'เป็นวันมีเวร', pms: 'อยู่ช่วงก่อนเมนส์', under: 'เมื่อวานกินน้อยกว่างบมาก' }[best[0]];
  return { key: best[0], n: best[1], of: days.length, txt };
}
function coachRead(mode) {
  const c = rescueCtx(); const f = dayFactors(c.k, c.h); const last = f.es.length ? f.es[f.es.length - 1].h : null;
  const since = last != null ? c.h - last : null; const why = []; let lead = null;
  if (since != null && since >= 4.5) { why.push(`ตั้งแต่ ${hm(last)} ชีส<b class="hl">ไม่ได้กินอะไรเลย ${Math.floor(since)} ชม.</b> ร่างกายเลยทวงคืนตอนนี้`); lead = 'ช่วงหลัง ' + hm(last) + ' ไม่ได้กินอะไรเลย'; }
  else if (f.gap >= 5) { why.push(`วันนี้มีช่วงเว้นยาว <b class="hl">${Math.round(f.gap)} ชม.</b> หลัง ${hm(f.gapFrom)}`); lead = 'มีช่วงเว้นมื้อยาว ' + Math.round(f.gap) + ' ชม.'; }
  if (c.t.p < proteinTarget() * 0.5 && c.h >= 16) { why.push(`โปรตีนวันนี้ยังได้แค่ ${Math.round(c.t.p)} g จาก ${proteinTarget()} โปรตีนน้อยทำให้หิวเร็ว`); lead = lead || 'โปรตีนวันนี้ยังน้อย'; }
  if (mode === 'sweet' && c.rem > 500 && c.h >= 18) { why.push(`วันนี้กินไปแค่ ${fmt(c.t.k)} kcal ร่างกายที่ได้พลังงานน้อยจะอยากของหวานเพื่อเติมเร็วๆ`); lead = lead || 'วันนี้กินน้อยไปหน่อย'; }
  const pat = coachPattern(mode); if (pat) why.push(`${pat.n} ใน ${pat.of} ครั้งที่ผ่านมาที่กด${mode === 'hungry' ? 'หิวมาก' : 'อยากหวาน'} <b>${pat.txt}</b> เหมือนกัน`);
  if (f.under) why.push('เมื่อวานกินน้อยกว่างบค่อนข้างเยอะ วันนี้เลยหิวง่ายขึ้น');
  const st = shiftType(c.k); if (st) why.push(`วันนี้มี${SHIFT_T[st] ? SHIFT_T[st].label : 'เวร'} เวลากินเลยไม่ปกติ`);
  if (c.phase === 'pms') why.push(`อีก ${c.dn} วันน่าจะเป็นเมนส์ ช่วงนี้${mode === 'hungry' ? 'หิวง่าย' : 'อยากหวาน'}กว่าปกติ`);
  if (c.phase === 'period') why.push('อยู่ช่วงเมนส์ ร่างกายเหนื่อยและต้องการพลังงานมากกว่าปกติ');
  return { c, f, why: why.slice(0, 3), lead, last };
}
function coachTimeline(r) {
  const pts = r.f.es.map((x) => x.h); const now = r.c.h; if (!pts.length) return '';
  const a = Math.min(6, Math.floor(pts[0])), b = Math.max(now, pts[pts.length - 1]) + 0.3; const X = (h) => ((h - a) / (b - a) * 100).toFixed(1);
  const all = [...pts, now]; let gi = -1, gv = 0; for (let i = 1; i < all.length; i++) if (all[i] - all[i - 1] > gv) { gv = all[i] - all[i - 1]; gi = i; }
  const merged = []; pts.filter((h) => now - h > 0.6).forEach((h) => { if (!merged.length || h - merged[merged.length - 1] > 0.75) merged.push(h); });
  const gap = gv >= 4 ? `<div style="position:absolute;left:${X(all[gi - 1])}%;width:${(X(all[gi]) - X(all[gi - 1])).toFixed(1)}%;top:16px;height:14px;border-radius:7px;background:repeating-linear-gradient(45deg,#FFE6D6 0 6px,#FFD3B8 6px 12px)"></div><span style="position:absolute;left:${((+X(all[gi - 1]) + +X(all[gi])) / 2).toFixed(1)}%;top:-4px;transform:translateX(-50%);font-size:11px;font-weight:700;color:#C2552E;white-space:nowrap">ไม่ได้กิน ${Math.floor(gv)} ชม.</span>` : '';
  const dot = (h, now) => `<div style="position:absolute;left:${X(h)}%;top:0;transform:translateX(-50%);text-align:center"><span style="display:block;width:14px;height:14px;margin:16px auto 0;border-radius:7px;background:${now ? '#FF7A59' : '#1F1F1F'};border:2px solid #fff"></span><span style="font-size:11px;font-weight:700;white-space:nowrap">${now ? 'ตอนนี้' : hm(h)}</span></div>`;
  return `<div style="position:relative;height:50px;margin:8px 14px 0"><div style="position:absolute;left:0;right:0;top:20px;height:6px;border-radius:3px;background:#F2EEE6"></div>${gap}${merged.map((h) => dot(h)).join('')}${dot(now, true)}</div>`;
}
const hlCss = '<style>.hl{background:linear-gradient(transparent 60%,#FFE066 60%);padding:0 2px}</style>';
const coachSay = (m, txt, bg = '#FFF6CF') => `<div class="row" style="gap:10px;align-items:flex-end"><span class="ic" style="width:44px;height:44px;border-radius:22px;background:${bg};flex-shrink:0">${mascot(m, 38)}</span><div style="background:${bg};border-radius:20px 20px 20px 6px;padding:11px 14px;font-size:14.5px;line-height:1.6;flex:1">${txt}</div></div>`;
const cBox = (inner, bd = '1.5px solid #F2EEE6', bg = '#fff') => `<div style="background:${bg};border:${bd};border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:8px">${inner}</div>`;
const cSec = (t) => `<span style="font-size:12px;font-weight:700;color:#8A8A85">${t}</span>`;
const cFood = (it, sub) => `<div class="row" style="gap:10px;padding:6px 0">${iconBox(it.icon, 20, 38)}<span style="flex:1;min-width:0"><b style="font-size:14px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}</b><span class="small mut">${sub != null ? sub : esc(it.unit) + (it.p >= 5 ? ' · P ' + it.p + ' g' : '')}</span></span><b style="font-size:14px">${fmt(it.k)}</b></div>`;
/* basket: she picks from foods she keeps in stock; kcal left counts down live */
const VEG_IC = new Set(['veg', 'salad', 'broc', 'peas']);
const bNutr = (it) => { const f = foodById(it.id); if (!f) return { k: 0, p: 0, f: 0 }; return (f.kind === 'sized' ? nutr(f, { grams: Math.round(f.def * it.q) }) : nutr(f, { qty: it.q })) || { k: 0, p: 0, f: 0 }; };
const bUnit = (it) => { const f = foodById(it.id); return f.kind === 'sized' ? Math.round(f.def * it.q) + ' g' : String(it.q); };
function coachBasketHtml(s, rem) {
  const b = s.basket || []; const sum = b.reduce((a, it) => { const n = bNutr(it); return { k: a.k + n.k, p: a.p + n.p, f: a.f + n.f }; }, { k: 0, p: 0, f: 0 });
  const left = Math.round(rem - sum.k); const over = left < 0; const pct = rem > 0 ? Math.min(100, sum.k / rem * 100) : 100;
  const c = rescueCtx(); const late = c.h >= 20 || c.hrs <= 2.5; const keep = s.mode === 'hungry' && rem > 250 && c.hrs > 1 ? 90 : 0;
  const hasP = b.some((it) => bNutr(it).p >= 12); const hasV = b.some((it) => { const f = foodById(it.id); return f && (VEG_IC.has(f.icon) || f.cat === 'veg'); });
  let hint;
  if (over) hint = `เกินงบวันนี้ ${fmt(-left)} kcal ลองลดข้าวลงครึ่งหนึ่ง หรือ${c.bank >= -left ? ' ใช้แต้มสัปดาห์ (เก็บไว้ ' + fmt(c.bank) + ')' : 'เปลี่ยนเป็นผัก'}`;
  else if (s.mode === 'sweet') hint = b.length ? 'กินใส่จาน นั่งกินช้าๆ ให้ได้รสชาติเต็มที่' : 'ดื่มน้ำเย็นแล้วรอ 10–15 นาทีก่อน ถ้ายังอยาก เลือกหวานที่มีไฟเบอร์หรือโปรตีน';
  else if (!b.length) hint = 'ดื่มน้ำอุ่นสักแก้วระหว่างเตรียม แล้วเริ่มจากโปรตีน 1 อย่าง อิ่มนานที่สุด';
  else if (!hasP) hint = 'ใส่โปรตีนสักอย่าง จะอิ่มนานกว่านี้มาก';
  else if (!hasV) hint = 'เติมผักอีกนิด อิ่มท้องขึ้นโดยแคลแทบไม่เพิ่ม';
  else if (keep && left < keep) hint = `ลองเหลือไว้สัก ${keep} kcal เผื่อหิวอีกรอบก่อนนอน`;
  else hint = keep ? `ดีเลย ยังเหลือไว้ ${fmt(left)} kcal เผื่อหิวก่อนนอน` : 'ดีเลย กินช้าๆ แล้วรอ 20 นาทีให้รู้สึกอิ่ม';
  const row = (it, i) => { const f = foodById(it.id); const n = bNutr(it); return `<div class="row" style="gap:8px;padding:6px 0">${iconBox(f.icon || 'main', 16, 32)}<span style="flex:1;min-width:0"><b style="font-size:14px;display:block;line-height:1.4;word-break:break-word">${esc(f.name)}</b><span class="small mut">${fmt(n.k)} kcal${n.p >= 5 ? ' · P ' + Math.round(n.p) + ' g' : ''}</span></span>${(it.q <= (f.kind === 'sized' ? 0.5 : 1)) ? `<button data-act="cbQ" data-i="${i}" data-d="-1" aria-label="ลบออก" style="width:30px;height:30px;border-radius:15px;border:none;background:#FDECEA;display:inline-flex;align-items:center;justify-content:center"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#D9534F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>` : `<button data-act="cbQ" data-i="${i}" data-d="-1" aria-label="ลด" style="width:30px;height:30px;border-radius:15px;border:none;background:var(--g);font-size:17px;font-weight:700">−</button>`}<b style="font-size:15px;min-width:44px;text-align:center;white-space:nowrap">${bUnit(it)}</b><button data-act="cbQ" data-i="${i}" data-d="1" aria-label="เพิ่ม" style="width:30px;height:30px;border-radius:15px;border:none;background:var(--g);font-size:17px;font-weight:700">+</button></div>`; };
  return `<div style="display:flex;flex-direction:column;gap:6px"><div class="row" style="align-items:baseline;gap:8px"><span style="font-size:13px;font-weight:700;flex:1">${over ? 'เกินงบวันนี้' : 'ยังเติมได้อีก'}</span><span style="font-size:30px;font-weight:700;color:${over ? '#D9534F' : '#1F1F1F'};letter-spacing:-.5px">${fmt(Math.abs(left))}</span><span class="small mut" style="font-weight:600">kcal</span></div>
    <div style="height:10px;border-radius:5px;background:#FFF3B0;position:relative;overflow:hidden"><div style="position:absolute;left:0;top:0;bottom:0;width:${pct.toFixed(1)}%;background:${over ? '#FF9B8A' : '#FFD000'};border-radius:5px;transition:width .2s"></div>${keep && rem > 0 ? `<div style="position:absolute;top:0;bottom:0;left:${((rem - keep) / rem * 100).toFixed(1)}%;width:2px;background:#1F1F1F;opacity:.35"></div>` : ''}</div>
    <div class="small mut">${fmt(rem)} kcal ที่เหลือวันนี้${sum.k ? ' · ใส่แล้ว ' + fmt(sum.k) + (sum.p >= 5 ? ' · P ' + Math.round(sum.p) + ' g' : '') : ''}</div></div>
    <div class="row" style="gap:8px;align-items:flex-start;background:#FFFBEB;border-radius:14px;padding:9px 12px">${mascot(over ? 'huh' : 'calm', 26)}<span class="small" style="line-height:1.55;flex:1">${hint}</span></div>
    <div style="position:relative"><input data-input="sheet.cq" value="${esc(s.cq || '')}" placeholder="พิมพ์ชื่อเมนูเพื่อเพิ่ม เช่น ไข่ข้น" aria-label="ค้นหาเมนู" style="width:100%;box-sizing:border-box;height:46px;border-radius:14px;border:none;background:#F4F2EC;padding:0 46px 0 14px;font-size:15px"><button id="cq-x" data-act="cbClear" aria-label="ลบคำที่พิมพ์" style="position:absolute;right:7px;top:7px;width:32px;height:32px;border-radius:16px;border:none;background:#E4E0D6;display:${s.cq ? 'inline-flex' : 'none'};align-items:center;justify-content:center"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div id="cq-res">${coachSearch(s.cq)}</div>
    ${b.length ? `<div style="border-top:1px solid #F2EEE6">${b.map(row).join('')}</div>` : ''}`;
}
function coachSearch(q) { q = (q || '').trim(); if (!q) return '';
  const hit = db.foods.filter((f) => !f.deleted && (f.kind === 'sized' || f.n) && (f.name.includes(q) || (f.aliases || []).some((a) => a.includes(q)))).sort((a, b) => (b.uses || 0) - (a.uses || 0)).slice(0, 6);
  return hit.length ? `<div style="border-radius:14px;border:1px solid #F2EEE6;overflow:hidden">${hit.map((f) => { const n = nutr(f, f.kind === 'sized' ? { grams: f.def } : {}) || { k: 0 }; return `<button data-act="cbAdd" data-id="${f.id}" class="row" style="width:100%;border:none;border-bottom:1px solid #F2EEE6;background:#fff;padding:8px 10px;gap:10px;text-align:left">${iconBox(f.icon || 'main', 16, 30)}<span style="flex:1;font-size:14px;font-weight:600">${esc(f.name)}</span><span class="small mut">${fmt(n.k)} kcal</span><span style="background:#FFD000;border-radius:12px;padding:3px 10px;font-size:12.5px;font-weight:700">เพิ่ม</span></button>`; }).join('')}</div>` : '<span class="small mut">ไม่เจอ ลองคำอื่น</span>'; }
function coachSheet(s, wrap, closeBtn) {
  const r = coachRead(s.mode); const rem = Math.max(0, r.c.rem); const hungry = s.mode === 'hungry'; const bg = hungry ? '#FFE6D6' : '#FFE8F3';
  const intro = r.lead ? `ชีส วันนี้${hungry ? 'หิว' : 'อยากหวาน'}เพราะ<b class="hl">${r.lead}</b> มาดูกันว่าจะไปต่อยังไง` : `ชีส ${hungry ? 'หิวมาก' : 'อยากหวาน'}ตอนนี้ ยังเหลือ ${fmt(rem)} kcal มาวางแผนกัน`;
  const b = s.basket || []; const k = Math.round(b.reduce((a, it) => a + bNutr(it).k, 0));
  return wrap(`${hlCss}<div class="row" style="justify-content:flex-end;margin-bottom:-8px">${closeBtn}</div>
    ${coachSay(hungry ? 'calm' : 'wave', intro, bg)}
    ${r.why.length ? cBox(`${cSec(hungry ? 'ทำไมถึงหิว' : 'ทำไมถึงอยากหวาน')}${coachTimeline(r)}<div style="font-size:14px;line-height:1.65">${r.why.map((w) => '• ' + w).join('<br>')}</div>`) : ''}
    ${cBox(coachBasketHtml(s, rem), '2px solid #1F1F1F')}
    <button class="btn" data-act="coachGo" data-m="${s.mode}" ${b.length ? '' : 'style="opacity:.45"'}>${b.length ? 'จด ' + b.length + ' อย่าง · ' + fmt(k) + ' kcal' : 'เลือกเมนูด้านบนก่อน'}</button>
    <button class="link" data-act="rescueAsk" data-m="${s.mode}">อยากคุยกับ Claude ต่อ ›</button>`);
}
/* 30-minute check-in, shown on Today when she comes back */
function coachCheckCard() {
  const c = db.coachCheck; if (!c || c.date !== todayKey() || Date.now() < c.at || Date.now() > c.at + 4 * 3600e3) return '';
  return `<div class="card" style="display:flex;flex-direction:column;gap:12px">${coachSay('happy', c.mode === 'hungry' ? 'ผ่านมาสักพักแล้ว อิ่มขึ้นไหมชีส?' : 'ความอยากหวานเบาลงหรือยัง?')}
    <div class="row" style="gap:8px"><button class="chip" data-act="coachOk" style="flex:1;justify-content:center;height:44px;background:#E7F4EA">ดีขึ้นแล้ว</button><button class="chip" data-act="coachStill" style="flex:1;justify-content:center;height:44px;background:${c.mode === 'hungry' ? '#FFE6D6' : '#FFE8F3'}">${c.mode === 'hungry' ? 'ยังหิวอยู่' : 'ยังอยากอยู่'}</button></div></div>`;
}
/* shift-day nudge before the shift starts */
function shiftTip(st) {
  const def = { 'เช้า': 'ก่อนเริ่มเวร กินมื้อเช้าที่มีโปรตีนให้อิ่มถึงเที่ยง แล้วพกฝรั่งหรือนมจืดติดไปด้วย', 'บ่าย': 'ก่อนเริ่มเวร กินมื้อหลักราวบ่ายสามครึ่ง แล้วเก็บงบไว้ 150–200 kcal สำหรับกลางเวร', 'ช/บ': 'วันนี้ยาว 16 ชม. แบ่งกินเป็น 4 ช่วง เช้า เที่ยง ราวห้าโมงเย็น และกลางคืน พกของว่างโปรตีนไปด้วย' }[st];
  return (COACH && COACH.shiftTips && COACH.shiftTips[st]) || def;
}
function adjNote() {
  const a = weekAdj(); if (!a || !a.past || Math.abs(a.diff) < 30) return '';
  const t = todayKey(); const ds = [...Array(7)].map((_, i) => addDays(COACH.week, i)); const rest = ds.filter((d) => d >= t);
  const moved = rest.reduce((x, d) => x + (goalOf(d) - (breakOn(d) ? BREAK_ADD : 0)) - planOf(d), 0); const per = Math.round(Math.abs(moved) / rest.length / 10) * 10;
  const left = Math.abs(a.diff) - Math.abs(moved);
  const head = a.diff > 0 ? `${a.past} วันที่ผ่านมากินเกินแผนรวม <b>${fmt(a.diff)} kcal</b>` : `${a.past} วันที่ผ่านมากินน้อยกว่าแผนรวม <b>${fmt(-a.diff)} kcal</b>`;
  const act = a.diff > 0 ? `เลยหักจากอีก ${rest.length} วันที่เหลือ วันละราว ${fmt(per)} kcal` : `เลยคืนให้อีก ${rest.length} วันที่เหลือ วันละราว ${fmt(per)} kcal`;
  return `${head} ${act}${a.diff > 0 && left > 50 ? ` ส่วนที่เหลืออีก ${fmt(left)} kcal ไม่ต้องตามชดเชย ปล่อยไปได้` : ''} ตัวเลขด้านบนปรับให้แล้ว`;
}
function coachWeekSheet(wrap, closeBtn) {
  const P = COACH; const mon = P.week; const ds = [...Array(7)].map((_, i) => addDays(mon, i)); const TH = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
  const t0 = todayKey(); const val = (d) => (d < t0 && entriesOn(d).length ? Math.round(totals(d).k) : goalOf(d));
  const mx = Math.max(...ds.map(val)); const tot = ds.reduce((a, d) => a + val(d), 0); const note = adjNote();
  const bar = (d, i) => { const st = shiftType(d); const g = val(d); const ate = d < t0 && entriesOn(d).length; const cd = coachDay(d) || {}; return `<div style="flex:1;text-align:center;display:flex;flex-direction:column;gap:4px;align-items:center;min-width:0"><span style="font-size:11px;font-weight:700;color:${d === todayKey() ? '#1F1F1F' : '#8A8A85'}">${TH[i]}</span><span style="width:100%;height:${Math.round(56 + 34 * g / mx)}px;border-radius:14px;background:${st ? '#ECE9FC' : '#FFF6CF'};${d === todayKey() ? 'box-shadow:inset 0 0 0 2px #1F1F1F;' : ''}display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;padding-bottom:6px;box-sizing:border-box">${cd.train ? svgI('dumbbell', 14) : ''}<b style="font-size:11.5px;${ate ? 'color:#8A8A85' : ''}">${fmt(g)}</b></span><span style="font-size:10px;color:#8A8A85;white-space:nowrap">${ate ? 'กินจริง' : st || ''}</span></div>`; };
  const num = (n) => `<span class="ic" style="width:24px;height:24px;border-radius:12px;background:#FFD000;font-size:12px;font-weight:700;flex-shrink:0">${n}</span>`;
  return wrap(`<div class="row" style="gap:12px"><span style="flex:1;min-width:0"><span class="small mut" style="font-weight:700">${thDate(mon)} – ${thDate(addDays(mon, 6))}</span><b style="font-size:19px;display:block;line-height:1.35">งบ kcal แต่ละวัน</b></span>${closeBtn}</div>
    ${cBox(`<div class="row"><span style="flex:1">${cSec('อัปเดตทุกวันตามที่กินจริง')}</span><span class="small mut">รวม ${fmt(tot)}</span></div>${note ? `<div style="background:#FFFBEB;border-radius:14px;padding:9px 12px;font-size:13.5px;line-height:1.55">${note}</div>` : ''}<div class="row" style="gap:5px;align-items:flex-end">${ds.map(bar).join('')}</div>`)}
    <button class="btn" data-act="close">โอเค</button>`);
}

/* ================= habits: streak · stickers · reward · recap ================= */
const LOGGED = (k) => db.dayStatus[k] === 'done' || db.dayStatus[k] === 'special';
/* streak = days in a row with anything logged; forgetting to tap "ครบแล้ว" must not reset it */
function streakInfo() {
  const today = todayKey(); const days = new Set([...db.entries.map((e) => e.date), ...Object.keys(db.dayStatus).filter(LOGGED)].filter((d) => d <= today));
  let d = days.has(today) ? today : addDays(today, -1); let cur = 0;
  while (days.has(d)) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  [...days].sort().forEach((k) => { run = prev && addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; });
  return { cur, best: Math.max(best, cur) };
}
const faceDot = (px, bg = '#FFE680') => `<span class="ic" style="width:${px}px;height:${px}px;border-radius:${px / 2}px;background:${bg}">${mascot('happy', Math.round(px * 0.84))}</span>`;
const cakeDot = (px) => `<span class="ic" style="width:${px}px;height:${px}px;border-radius:${px / 2}px;background:#FFE8F3">${svgI('cake', Math.round(px * 0.6))}</span>`;
function dayDot(k, px = 38) {
  const today = todayKey(); const st = db.dayStatus[k];
  if (st === 'special') return cakeDot(px);
  if (st === 'done') return faceDot(px);
  if (k === today) return `<span class="ic" style="width:${px}px;height:${px}px;border-radius:${px / 2}px;border:2.5px solid #1F1F1F;box-sizing:border-box;font-size:12px;font-weight:700">วันนี้</span>`;
  if (k > today || k < db.profile.startDate) return `<span class="ic" style="width:${px}px;height:${px}px;font-size:13px;color:#9A9A96">${parseKey(k).getDate()}</span>`;
  return `<span class="ic" style="width:${px}px;height:${px}px"><span style="width:10px;height:10px;border-radius:5px;background:#DDDDD8"></span></span>`;
}
function waistDue() { const w = bodySeries('waist'); const last = w.length ? w[w.length - 1].date : null; const t = todayKey();
  if (!last) return { due: true, first: true }; const gap = daysBetween(last, t); const mon = parseKey(t).getDay() === 1;
  return { due: gap >= 7 || (mon && last < mondayOf(t)), gap, first: false }; }
const waistPill = () => { const d = waistDue(); if (!d.due) return '';
  return `<button data-act="nav" data-to="weighin" aria-label="ถึงวันวัดรอบเอว" style="border:none;background:#fff;border-radius:20px;padding:4px 12px 4px 4px;display:inline-flex;align-items:center;gap:6px;box-shadow:0 0 0 2px #1F1F1F inset"><span class="ic" style="width:28px;height:28px;border-radius:14px;background:#FFF3B0">${svgI('tape', 18)}</span><b style="font-size:13px">${d.first ? 'วัดรอบเอว' : 'ถึงวันวัดเอว'}</b>${chev('r', 12)}</button>`; };
const flameChip = (n) => `<span role="img" aria-label="จดติดต่อกัน ${n} วัน" style="border:none;background:#fff;border-radius:20px;padding:4px 10px 4px 4px;display:inline-flex;align-items:center;gap:4px;box-shadow:0 4px 12px rgba(160,120,0,.18);margin-top:6px"><span class="ic" style="width:26px;height:26px;border-radius:13px;background:#FFE6E0">${svgI('flame', 18)}</span><b style="font-size:15px">${n}</b><span style="font-size:12px;font-weight:600">วัน</span></span>`;
const shiftOn = (k) => !!(db.shifts && db.shifts[k]);
const flagOn = (k, f) => !!(db.dayFlags && db.dayFlags[k] && db.dayFlags[k][f]);
const CHECK14 = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
const dayPill = (act, k, f, on, ic, label, bg) => `<button data-act="${act}" data-d="${k}" data-f="${f}" aria-pressed="${on}" style="flex:1;min-width:0;height:40px;border-radius:20px;${on ? 'border:none;background:' + bg : 'border:1.5px solid #E8E2D0;background:#fff'};display:inline-flex;align-items:center;justify-content:center;gap:3px;font-size:12.5px;font-weight:700;white-space:nowrap;padding:0 3px">${ic}${label}</button>`;
const rescueLink = (k) => { const m = flagOn(k, 'hungry') ? 'hungry' : flagOn(k, 'sweet') ? 'sweet' : null; if (!m || k !== todayKey()) return ''; return `<button data-act="rescueOpen" data-m="${m}" style="margin-top:8px;width:100%;border:none;background:#FFFBEB;border-radius:16px;min-height:42px;padding:6px 12px;display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:var(--ink)">${iconBox(m === 'hungry' ? 'soup' : 'icecream', 14, 26)}<span style="flex:1;text-align:left">${m === 'hungry' ? 'หิวมาก' : 'อยากหวาน'} · ดูวิธีผ่านวันนี้ไปให้รอด</span>›</button>`; };
const shiftChip = (k) => `<div class="row" style="gap:6px">${dayPill('shiftToggle', k, 'shift', !!shiftType(k), '<span class="ic" style="width:22px;height:22px;border-radius:11px;background:#fff"><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4a8 8 0 1 0 5 13A6.5 6.5 0 0 1 15 4z" fill="#B9B1F0" stroke="#1F1F1F" stroke-width="1.5" stroke-linejoin="round"/></svg></span>', (shiftType(k) && SHIFT_T[shiftType(k)] ? SHIFT_T[shiftType(k)].label : 'เวรบ่าย'), '#ECE9FC')}${dayPill('flagToggle', k, 'hungry', flagOn(k, 'hungry'), iconBox('soup', 14, 22), 'หิวมาก', '#FFE6D6')}${dayPill('flagToggle', k, 'sweet', flagOn(k, 'sweet'), iconBox('icecream', 14, 22), 'อยากหวาน', '#FFE8F3')}</div>`;

function markDay(k, status) { db.dayStatus[k] = status; save(); S.sheet = null; render(); toast(status === 'special' ? 'บันทึกเป็นวันมื้อพิเศษแล้ว' : 'จดครบ ' + (k === todayKey() ? 'วันนี้' : thDate(k)) + ' แล้ว', null, 'yay'); }

/* --- today helpers --- */
function sameAsYesterday() {
  const k = todayKey(); const slot = slotNow(); const y = addDays(k, -1);
  if (entriesOn(k).some((e) => e.slot === slot)) return null;
  const es = entriesOn(y).filter((e) => e.slot === slot); if (!es.length) return null;
  return { slot, es, k: es.reduce((a, e) => a + e.k, 0), p: es.reduce((a, e) => a + e.p, 0), f: es.reduce((a, e) => a + e.f, 0) };
}
function slotFavs(exclude = []) {
  const slot = slotNow(); const since = addDays(todayKey(), -30); const cnt = {};
  db.entries.filter((e) => e.slot === slot && e.date >= since && !String(e.foodId).startsWith('meal')).forEach((e) => { cnt[e.foodId] = (cnt[e.foodId] || 0) + 1; });
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([id]) => foodById(id)).filter((f) => f && !f.deleted && !exclude.includes(f.id) && nutr(f)).slice(0, 3);
}
function todayExtras() {
  const k = todayKey(); const slotName = SLOTS.find((s) => s.id === slotNow()).name; let html = '';
  const same = sameAsYesterday();
  if (same) {
    const ic = same.es.slice(0, 3).map((e, i) => `<span style="${i ? 'margin-left:-12px;' : ''}transform:rotate(${i % 2 ? 6 : -6}deg);border:3px solid #FFF8D6;border-radius:20px">${iconBox(e.icon, 26, 44, 16)}</span>`).join('');
    html += `<div class="card" style="margin-top:12px;background:var(--yll);box-shadow:none;display:flex;flex-direction:column;gap:10px">
      <div class="row" style="gap:8px"><span class="ic" style="width:30px;height:30px;border-radius:15px;background:#fff">${slotSvg(same.slot, 20)}</span><b style="flex:1;font-size:15px">${slotName}เมื่อวานกินแบบนี้</b></div>
      <div class="row" style="gap:10px"><span class="row" style="gap:0">${ic}</span><span style="flex:1;min-width:0"><b style="display:block;font-size:14px;line-height:1.35">${esc(same.es.map((e) => e.name).join(' + '))}</b><span class="small mut">${fmt(same.k)} kcal · P ${Math.round(same.p)} g · Fb ${Math.round(same.f)} g</span></span></div>
      <div class="grid2" style="grid-template-columns:1.4fr 1fr;gap:8px"><button class="btn" data-act="sameLog" style="height:50px">✓ กินเหมือนเดิม</button><button class="btn w" data-act="nav" data-to="other" style="height:50px;font-size:14px">ปรับนิดหน่อย</button></div></div>`;
  }
  const favs = slotFavs([...(same ? same.es.map((e) => e.foodId) : []), ...entriesOn(k).filter((e) => e.slot === slotNow()).map((e) => e.foodId)]);
  if (favs.length) html += `<div class="row" style="margin:14px 20px 0;align-items:baseline"><b style="flex:1;font-size:16px">ของประจำช่วง${slotName}</b><span class="small mut">แตะ = บันทึกเลย</span></div>
    <div class="grid3" style="margin:10px 18px 0;gap:10px">${favs.map((f) => { const n = nutr(f); return `<button data-act="quickLog" data-id="${f.id}" aria-label="บันทึก ${esc(f.name)}" style="border:none;border-radius:22px;background:#fff;box-shadow:0 6px 18px rgba(31,31,31,.07);padding:10px 4px;display:flex;flex-direction:column;align-items:center;gap:3px;position:relative">${iconBox(f.icon, 28, 46, 16)}<span style="font-size:13px;font-weight:700;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px">${esc(f.name)}</span><span class="small mut" style="font-size:11px">${fmt(n.k)} kcal</span><span class="ic" style="position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:11px;background:var(--y);font-size:14px;font-weight:700">+</span></button>`; }).join('')}</div>`;
  return html;
}
function finishDayCard() {
  const k = todayKey(); const h = new Date().getHours();
  if (LOGGED(k)) return `<div class="card row" style="margin-top:12px;background:var(--yll);box-shadow:none;gap:10px">${db.dayStatus[k] === 'special' ? cakeDot(40) : faceDot(40)}<span style="flex:1"><b style="font-size:14px">วันนี้จดครบแล้ว</b><span class="small mut" style="display:block">ได้สติกเกอร์แล้ว · กินเพิ่มก็บันทึกต่อได้</span></span></div>`;
  if (!entriesOn(k).length || (h < 17 && h >= 4)) return '';
  return `<div class="card" style="margin-top:12px;display:flex;flex-direction:column;gap:10px"><div class="row" style="gap:10px">${mascot('plate', 46)}<span style="flex:1"><b style="font-size:15px">วันนี้จดครบแล้วหรือยัง?</b><span class="small mut" style="display:block">กดแล้วได้สติกเกอร์</span></span></div>
    <div class="grid2" style="gap:8px"><button class="btn" data-act="markToday" data-v="done" style="height:48px">ครบแล้ว</button><button class="btn w" data-act="markToday" data-v="special" style="height:48px;font-size:14px">${svgI('cake', 18)} วันมื้อพิเศษ</button></div></div>`;
}

/* --- celebrate --- */
function weekRow(anchor, px = 38) {
  const mon = mondayOf(anchor); const names = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
  return `<div class="row" style="justify-content:space-between">${[...Array(7)].map((_, i) => { const d = addDays(mon, i); return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px">${dayDot(d, px)}<span style="font-size:11px;font-weight:600;color:var(--mut)">${names[i]}</span></div>`; }).join('')}</div>`;
}
function celebrateHtml(s) {
  const st = streakInfo(); const special = db.dayStatus[s.date] === 'special'; const isToday = s.date === todayKey();
  const conf = '<svg width="100%" height="100%" viewBox="0 0 390 560" preserveAspectRatio="none" style="position:absolute;inset:0" aria-hidden="true"><circle cx="350" cy="40" r="80" fill="#FFE04D"/><circle cx="20" cy="300" r="56" fill="#FFE04D"/><rect x="60" y="90" width="4" height="16" fill="#FF7A59" transform="rotate(20 62 98)"/><rect x="320" y="250" width="4" height="16" fill="#8FCB9F" transform="rotate(-30 322 258)"/><rect x="250" y="110" width="4" height="14" fill="#fff" transform="rotate(-15 252 117)"/><circle cx="300" cy="170" r="5" fill="#FF9C85"/><circle cx="80" cy="200" r="4" fill="#fff"/></svg>';
  return `<div class="overlay center" data-act="overlay"><div class="modal" role="dialog" aria-modal="true" data-stop="1" style="background:var(--y);padding:0;overflow:hidden;position:relative">${conf}
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 20px 0">
      <span style="font-size:14px;font-weight:700;background:#fff;border-radius:16px;padding:6px 14px">${special ? 'วันมื้อพิเศษ ก็นับนะ' : (isToday ? 'จดครบวันนี้แล้ว!' : 'จด' + thDate(s.date) + 'ครบแล้ว!')}</span>
      <span class="ic" style="margin-top:8px;width:150px;height:150px;border-radius:75px;background:#fff;box-shadow:0 14px 30px rgba(160,120,0,.28);transform:rotate(-6deg)">${special ? `<span style="position:relative">${mascot('yay', 128)}<span style="position:absolute;right:-8px;bottom:0">${svgI('cake', 44)}</span></span>` : mascot('yay', 128)}</span>
      <b style="margin-top:8px;font-size:23px">ได้สติกเกอร์อีกใบ</b>
      <span style="font-size:13px;font-weight:600;text-align:center;line-height:1.5">นับแค่ว่าจดครบ กินเกินเป้าก็ได้นะ</span></div>
    <div style="position:relative;margin:16px 14px 0;background:#fff;border-radius:26px;padding:14px;display:flex;flex-direction:column;gap:12px">
      <div class="row" style="gap:10px"><span class="ic" style="width:48px;height:48px;border-radius:16px;background:#FFE6E0">${svgI('flame', 30)}</span><span style="flex:1"><b style="font-size:22px;display:block;line-height:1.1">${st.cur} วันติด</b><span class="small mut">${st.cur >= st.best ? 'สถิติใหม่ของเธอ!' : 'ยาวสุด ' + st.best + ' วัน · อีก ' + (st.best - st.cur + 1) + ' วันทำลายสถิติ'}</span></span></div>
      ${weekRow(s.date, 36)}</div>
    <div class="grid2" style="position:relative;margin:14px 14px 18px;gap:10px"><button class="btn" data-act="celebSheet" style="background:rgba(255,255,255,.55);box-shadow:none">ดูแผ่นสติกเกอร์</button><button class="btn" data-act="close" style="background:#fff">เก็บเลย</button></div>
  </div></div>`;
}

/* --- sticker month --- */
function vStickers() {
  const today = todayKey(); const ym = S.mon || today.slice(0, 7); const [Y, M] = ym.split('-').map(Number);
  const first = `${ym}-01`; const nDays = new Date(Y, M, 0).getDate(); const off = (parseKey(first).getDay() + 6) % 7;
  const cells = [...Array(off)].map(() => '<span></span>').join('') + [...Array(nDays)].map((_, i) => { const d = `${ym}-${pad(i + 1)}`; const past = d < today && d >= db.profile.startDate;
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:1px">${dayDot(d, 38)}<span style="font-size:10px;color:var(--mut)">${past || LOGGED(d) ? i + 1 : '&#160;'}</span></div>`; }).join('');
  const inMon = Object.keys(db.dayStatus).filter((d) => d.startsWith(ym));
  const logged = inMon.filter(LOGGED).length; const special = inMon.filter((d) => db.dayStatus[d] === 'special').length; const st = streakInfo();
  const prevYm = (() => { const d = new Date(Y, M - 2, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); })(); const nextYm = (() => { const d = new Date(Y, M, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); })();
  const canPrev = prevYm >= db.profile.startDate.slice(0, 7); const canNext = nextYm <= today.slice(0, 7);
  const tile = (bg, ic, v, l) => `<div style="background:${bg};border-radius:20px;padding:10px 12px;display:flex;flex-direction:column;gap:2px"><span class="ic" style="width:30px;height:30px;border-radius:15px;background:#fff">${ic}</span><b style="font-size:20px">${v}</b><span style="font-size:11px;color:var(--mut)">${l}</span></div>`;
  return topBar('สติกเกอร์ ' + TH_MON[M - 1], 'จดครบ 1 วัน = สติกเกอร์ 1 ใบ', 'today') +
    `<div class="grid3" style="margin:4px 16px 0;gap:8px">${tile('#FFF3B0', mascot('happy', 26), logged, 'วันที่จดครบ')}${tile('#FFE6E0', svgI('flame', 20), st.best, 'ติดยาวสุด')}${tile('#FFE8F3', svgI('cake', 18), special, 'วันมื้อพิเศษ')}</div>
    <div class="card" style="padding:12px 8px 14px;display:flex;flex-direction:column;gap:10px">
      <div class="row" style="padding:0 6px"><button class="back" data-act="mon" data-v="${prevYm}" ${canPrev ? '' : 'disabled style="opacity:.3"'} aria-label="เดือนก่อน" style="width:36px;height:36px">${chev('l', 16)}</button><b style="flex:1;text-align:center">${TH_MON[M - 1]} ${Y + 543}</b><button class="back" data-act="mon" data-v="${nextYm}" ${canNext ? '' : 'disabled style="opacity:.3"'} aria-label="เดือนถัดไป" style="width:36px;height:36px">${chev('r', 16)}</button></div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));font-size:12px;font-weight:700;color:var(--mut);text-align:center">${['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:8px">${cells}</div></div>
    ${rewardMini()}
    <div class="row small mut" style="margin:12px 22px 0;gap:14px;font-size:12px;flex-wrap:wrap"><span class="row" style="gap:5px">${faceDot(18)}จดครบ</span><span class="row" style="gap:5px">${cakeDot(18)}มื้อพิเศษ</span><span class="row" style="gap:5px"><span style="width:9px;height:9px;border-radius:5px;background:#DDDDD8"></span>ยังไม่ได้กดครบ</span></div>` + nav();
}

/* --- reward --- */
const RW_TYPES = { waist: { name: 'รอบเอวลด', unit: 'cm', step: 0.5, min: 0.5, max: 20, def: 4, icon: 'tape' }, logged: { name: 'จดครบ', unit: 'วัน', step: 5, min: 5, max: 120, def: 30, icon: 'flame' }, protein: { name: 'Protein ถึงเป้า', unit: 'วัน', step: 5, min: 5, max: 120, def: 20, icon: 'chicken' } };
const RW_ICONS = [['pants', 'เสื้อผ้า'], ['spa', 'นวด/สปา'], ['shoe', 'รองเท้า'], ['plane', 'เที่ยว'], ['gift', 'อื่นๆ']];
const activeReward = () => (db.rewards || []).find((r) => r.status === 'active');
const latestWaist = (upTo) => { const s = bodySeries('waist').filter((b) => !upTo || b.date <= upTo); return s.length ? s[s.length - 1].waist : null; };
function rewardProgress(r) {
  let v = 0;
  if (r.type === 'waist') { const cur = latestWaist(); v = r.start != null && cur != null ? Math.max(0, r.start - cur) : 0; }
  else if (r.type === 'logged') v = Object.keys(db.dayStatus).filter((d) => d >= r.startDate && LOGGED(d)).length;
  else { const pT = proteinTarget(); const ds = [...new Set(db.entries.filter((e) => e.date >= r.startDate).map((e) => e.date))]; v = ds.filter((d) => totals(d).p >= pT).length; }
  return { v: r1(v), pct: Math.min(1, v / r.target), done: v >= r.target };
}
function rewardMini() {
  const r = activeReward();
  if (!r) return `<button data-act="nav" data-to="reward" class="card row" style="border:none;width:calc(100% - 32px);background:var(--yll);box-shadow:none;gap:12px;text-align:left"><span class="ic" style="width:50px;height:50px;border-radius:18px;background:#fff">${svgI('gift', 32)}</span><span style="flex:1"><b style="font-size:15px">ตั้งรางวัลให้ตัวเอง</b><span class="small mut" style="display:block">เช่น เอวลด 4 cm → ซื้อกางเกงตัวใหม่</span></span>${chev('r', 16)}</button>`;
  const pr = rewardProgress(r); const T = RW_TYPES[r.type];
  return `<button data-act="nav" data-to="reward" class="card row" style="border:none;width:calc(100% - 32px);background:var(--yll);box-shadow:none;gap:12px;text-align:left"><span class="ic" style="width:50px;height:50px;border-radius:18px;background:#fff;transform:rotate(-5deg)">${svgI(r.icon, 34)}</span><span style="flex:1;display:flex;flex-direction:column;gap:5px;min-width:0"><b style="font-size:15px">${esc(r.name)}</b><span class="small mut">${pr.done ? 'ถึงเป้าแล้ว! ไปรับรางวัลได้เลย' : T.name + ' ' + pr.v + ' จาก ' + r.target + ' ' + T.unit}</span><span style="height:8px;border-radius:4px;background:#fff;display:flex;overflow:hidden"><span style="width:${pr.pct * 100}%;background:#FFB547"></span></span></span>${chev('r', 16)}</button>`;
}
function vReward() {
  const r = activeReward(); const f = S.rw || (S.rw = { type: 'waist', target: RW_TYPES.waist.def, icon: 'pants', name: '' }); const T = RW_TYPES[f.type];
  let cur = '';
  if (r) { const pr = rewardProgress(r); const RT = RW_TYPES[r.type];
    cur = `<div class="card" style="background:var(--y);box-shadow:none;display:flex;flex-direction:column;gap:10px;position:relative;overflow:hidden"><svg width="140" height="140" viewBox="0 0 140 140" style="position:absolute;right:-40px;top:-50px" aria-hidden="true"><circle cx="70" cy="70" r="70" fill="#FFE04D"/></svg>
      <span style="font-size:12px;font-weight:700;position:relative">${pr.done ? 'ถึงเป้าแล้ว!' : 'กำลังไปถึง'}</span>
      <div class="row" style="gap:12px;position:relative"><span class="ic" style="width:68px;height:68px;border-radius:24px;background:#fff;transform:rotate(-5deg)">${svgI(r.icon, 44)}</span><span style="flex:1"><b style="font-size:20px;line-height:1.2;display:block">${esc(r.name)}</b><span style="font-size:13px;font-weight:600">เมื่อ${RT.name} ${r.target} ${RT.unit}</span></span></div>
      <div style="position:relative;background:#fff;border-radius:18px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:10px">
        <div class="row" style="gap:8px">${svgI(RT.icon, 20)}<span style="flex:1;font-size:13px"><b>${pr.v}</b> จาก ${r.target} ${RT.unit}</span><span class="small mut">${pr.done ? 'ครบแล้ว' : 'อีก ' + r1(r.target - pr.v)}</span></div>
        <div style="height:12px;border-radius:6px;background:#FFF3B0;position:relative"><span style="position:absolute;left:0;top:0;bottom:0;width:${pr.pct * 100}%;border-radius:6px;background:#FFB547"></span><span class="ic" style="position:absolute;left:max(-4px,calc(${pr.pct * 100}% - 13px));top:-7px;width:26px;height:26px;border-radius:13px;background:#fff;border:2px solid #1F1F1F;box-sizing:border-box">${mascot('happy', 22)}</span></div>
        ${r.type === 'waist' && r.start == null ? '<span class="small mut">ยังไม่มีรอบเอวตั้งต้น · วัดรอบเอวครั้งถัดไปจะเริ่มนับ</span>' : ''}</div>
      ${pr.done ? '<button class="btn" data-act="rwClaim" style="background:#fff;position:relative">ได้รับรางวัลแล้ว ✓</button>' : ''}</div>`; }
  else cur = `<div class="card row" style="background:var(--yll);box-shadow:none;gap:12px">${mascot('wave', 64)}<span style="flex:1"><b style="font-size:16px">ยังไม่มีรางวัล</b><span class="small mut" style="display:block;line-height:1.5">ตั้งเป้าที่อยากทำ + ของที่อยากได้ แอปจะนับให้เอง</span></span></div>`;
  const done = (db.rewards || []).filter((x) => x.status === 'done');
  const typeBtn = (k) => { const t = RW_TYPES[k]; const on = f.type === k; return `<button data-act="rwType" data-v="${k}" style="border:none;border-radius:20px;padding:10px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;background:${on ? '#FFD000' : 'var(--g)'};font-weight:${on ? 700 : 500}">${svgI(t.icon, 26)}${t.name}</button>`; };
  const iconBtn = ([k, l]) => `<button data-act="rwIcon" data-v="${k}" style="border:none;border-radius:18px;padding:8px 2px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;background:${f.icon === k ? '#fff;box-shadow:0 0 0 3px #FFD000' : 'var(--g)'}">${svgI(k, 28)}${l}</button>`;
  return topBar('รางวัลของฉัน', '', S.rwBack || 'stickers') + cur +
    `<div class="h2" style="margin-top:18px">${r ? 'เปลี่ยนรางวัล' : 'ตั้งรางวัลใหม่'}</div>
    <div style="margin:0 16px;display:flex;flex-direction:column;gap:8px"><b style="font-size:13px">1 · เป้า</b>
      <div class="grid3" style="gap:8px">${Object.keys(RW_TYPES).map(typeBtn).join('')}</div>
      <div class="row" style="background:var(--g);border-radius:20px;padding:6px 6px 6px 14px;gap:8px"><span style="flex:1;font-size:14px">${T.name}</span><button class="step" data-act="rwStep" data-d="-1" aria-label="ลด" style="background:#fff">−</button><b style="font-size:20px;min-width:70px;text-align:center">${f.target} ${T.unit}</b><button class="step" data-act="rwStep" data-d="1" aria-label="เพิ่ม" style="background:#fff">+</button></div>
      <b style="font-size:13px;margin-top:6px">2 · รางวัล</b>
      <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px">${RW_ICONS.map(iconBtn).join('')}</div>
      <label class="small mut" for="rw-name">ชื่อรางวัล</label><div class="inp"><input id="rw-name" data-input="rwName" placeholder="เช่น กางเกงยีนส์ตัวใหม่" value="${esc(f.name)}" maxlength="40"></div>
      <div id="rw-err" class="small" style="color:#B3261E;min-height:16px"></div>
      <button class="btn" data-act="rwSave">${r ? 'เปลี่ยนเป็นรางวัลนี้' : 'ตั้งเป็นรางวัล'}</button></div>
    ${done.length ? `<div class="h2" style="margin-top:18px">ได้มาแล้ว</div><div style="margin:0 16px;display:flex;flex-direction:column;gap:8px">${done.slice(-5).reverse().map((x) => `<div class="row" style="background:var(--g);border-radius:18px;padding:8px 12px;gap:10px">${svgI(x.icon, 26)}<span style="flex:1;font-size:14px"><b>${esc(x.name)}</b> <span class="small mut">· ${thDate(x.doneAt)}</span></span>✓</div>`).join('')}</div>` : ''}` + nav();
}

/* --- sunday recap (single SVG: shown inline and saved as PNG) --- */
function recapData(mon) {
  const days = [...Array(7)].map((_, i) => addDays(mon, i)); const pT = proteinTarget();
  const prot = days.map((d) => ({ d, v: entriesOn(d).length ? Math.round(totals(d).p) : null, special: db.dayStatus[d] === 'special' }));
  const logged = days.filter(LOGGED).length; const protDays = prot.filter((x) => x.v != null && x.v >= pT).length;
  const wEnd = latestWaist(days[6]); const wStart = latestWaist(addDays(mon, -1));
  const waist = wEnd != null && wStart != null && bodySeries('waist').some((b) => b.date >= mon && b.date <= days[6]) ? r1(wEnd - wStart) : null;
  return { mon, days, prot, logged, protDays, waist, pT };
}
function recapSVG(R) {
  const W = 354, H = 560; const F = "font-family=\"Google Sans, Anuphan, sans-serif\"";
  const head = R.logged >= 6 ? ['สัปดาห์นี้', 'เก่งมาก!'] : R.logged >= 4 ? ['สัปดาห์นี้', 'ไปได้สวย!'] : ['สัปดาห์หน้า', 'เอาใหม่นะ'];
  const mood = R.logged >= 6 ? 'proud' : R.logged >= 4 ? 'yay' : 'calm';
  const nest = (svg, x, y) => svg.replace('<svg ', `<svg x="${x}" y="${y}" `);
  const stat = (x, icon, bg, num, unit, label) => `<rect x="${x + 22}" y="216" width="46" height="46" rx="16" fill="${bg}"/>${nest(icon, x + 29, 223)}
    <text x="${x + 45}" y="294" text-anchor="middle" ${F} font-size="28" font-weight="700" fill="#1F1F1F">${num}<tspan font-size="13" font-weight="600" fill="#5E5E5E">${unit}</tspan></text>
    <text x="${x + 45}" y="314" text-anchor="middle" ${F} font-size="12" font-weight="600" fill="#5E5E5E">${label}</text>`;
  const icon = (k, px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24">${ICONS[k][1]}</svg>`;
  // bars
  const cx0 = 34, cw = (W - 68) / 7, base = 488, Hb = 96, MAXV = Math.max(R.pT * 1.15, ...R.prot.map((x) => x.v || 0));
  const gy = base - R.pT / MAXV * Hb; const names = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
  const bars = R.prot.map((x, i) => { const cx = cx0 + cw * i + cw / 2; let s = '';
    if (x.v == null) s = `<circle cx="${cx}" cy="${base - 4}" r="4" fill="#DDDDD8"/>`;
    else if (x.v >= R.pT) { const h = Math.max(8, x.v / MAXV * Hb); s = `<rect x="${cx - 13}" y="${base - h}" width="26" height="${h}" rx="12" fill="#FFD000"/>` + (x.special ? '' : `<path transform="translate(${cx} ${base - h - 12})" d="M0 -7 c.8 4.4 2.7 6.3 7 7 -4.3.8 -6.2 2.7 -7 7 -.8 -4.3 -2.7 -6.2 -7 -7 4.3 -.7 6.2 -2.6 7 -7z" fill="#FFD000" stroke="#1F1F1F" stroke-width="1.6" stroke-linejoin="round"/>`); }
    else { const h = Math.max(6, x.v / MAXV * Hb); s = `<rect x="${cx - 13}" y="${base - h}" width="26" height="${h}" rx="8" fill="#E4E4DF"/><rect x="${cx - 12}" y="${gy}" width="24" height="${base - h - gy}" rx="10" fill="none" stroke="#C9C9C3" stroke-width="1.6" stroke-dasharray="4 3"/>` + (base - h - gy > 16 ? `<text x="${cx}" y="${(gy + base - h) / 2 + 4}" text-anchor="middle" ${F} font-size="10" font-weight="700" fill="#5E5E5E">−${R.pT - x.v}</text>` : ''); }
    if (x.special) { const top = x.v == null ? base - 10 : base - Math.max(x.v, x.v >= R.pT ? x.v : R.pT) / MAXV * Hb; s += nest(icon('cake', 20), cx - 10, top - 24); }
    return s + `<text x="${cx}" y="${base + 20}" text-anchor="middle" ${F} font-size="12" font-weight="700" fill="${x.v != null && x.v >= R.pT ? '#1F1F1F' : '#5E5E5E'}">${names[i]}</text>`; }).join('');
  const waistTxt = R.waist == null ? '–' : (R.waist > 0 ? '+' : R.waist < 0 ? '−' : '') + Math.abs(R.waist);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="สรุปสัปดาห์ จดครบ ${R.logged} จาก 7 วัน protein ถึงเป้า ${R.protDays} วัน">
    <rect width="${W}" height="${H}" rx="32" fill="#FFD000"/><clipPath id="rc"><rect width="${W}" height="${H}" rx="32"/></clipPath><circle cx="${W - 20}" cy="20" r="100" fill="#FFE04D" clip-path="url(#rc)"/>
    <text x="22" y="40" ${F} font-size="13" font-weight="700" fill="#1F1F1F">${thDate(R.days[0])} – ${thDate(R.days[6])}</text>
    <text x="22" y="84" ${F} font-size="30" font-weight="700" fill="#1F1F1F">${head[0]}</text><text x="22" y="122" ${F} font-size="30" font-weight="700" fill="#1F1F1F">${head[1]}</text>
    ${nest(mascot(mood, 116), W - 136, 24)}
    <rect x="16" y="196" width="${W - 32}" height="136" rx="24" fill="#FFFFFF"/>
    <line x1="${16 + (W - 32) / 3}" y1="216" x2="${16 + (W - 32) / 3}" y2="312" stroke="#EEEEEA"/><line x1="${16 + 2 * (W - 32) / 3}" y1="216" x2="${16 + 2 * (W - 32) / 3}" y2="312" stroke="#EEEEEA"/>
    ${stat(16 + (W - 32) / 6 - 45, mascot('happy', 32), '#FFF3B0', R.logged, '/7', 'วันที่จดครบ')}
    ${stat(16 + (W - 32) / 2 - 45, icon('chicken', 32), '#FFE6D6', R.protDays, '/7', 'Protein ถึงเป้า')}
    ${stat(16 + 5 * (W - 32) / 6 - 45, icon('tape', 32), '#FFF3B0', waistTxt, R.waist == null ? '' : ' cm', R.waist == null ? 'ยังไม่ได้วัด' : 'รอบเอว')}
    <rect x="16" y="344" width="${W - 32}" height="196" rx="24" fill="#FFFFFF"/>
    <text x="32" y="372" ${F} font-size="13" font-weight="700" fill="#1F1F1F">Protein รายวัน</text><text x="${W - 32}" y="372" text-anchor="end" ${F} font-size="12" fill="#5E5E5E">เป้า ${R.pT} g</text>
    <line x1="30" y1="${gy}" x2="${W - 30}" y2="${gy}" stroke="#E6C200" stroke-width="2" stroke-dasharray="6 4"/>
    ${bars}
    <text x="${W - 22}" y="${H - 8}" text-anchor="end" ${F} font-size="10" font-weight="700" fill="#1F1F1F" opacity="0.8">NoNeang</text>
  </svg>`;
}
function vRecap() {
  const mon = S.recapMon || mondayOf(todayKey()); const R = recapData(mon);
  db.seenRecap = db.seenRecap || {}; if (!db.seenRecap[mon]) { db.seenRecap[mon] = 1; save(); }
  return topBar('สรุปประจำสัปดาห์', '', S.recapBack || 'week') +
    `<div style="margin:6px 18px 0">${recapSVG(R).replace('<svg ', '<svg style="width:100%;height:auto;display:block" ')}</div>
    <div class="row small mut" style="margin:10px 22px 0;gap:12px;justify-content:center;font-size:12px"><span class="row" style="gap:5px"><span style="width:12px;height:12px;border-radius:4px;background:#FFD000"></span>ถึงเป้า</span><span class="row" style="gap:5px"><span style="width:12px;height:12px;border-radius:4px;background:#E4E4DF"></span>ยังไม่ถึง</span><span class="row" style="gap:5px"><span style="width:12px;height:12px;border-radius:4px;border:2px dashed #C9C9C3;box-sizing:border-box"></span>ส่วนที่ขาด</span><span class="row" style="gap:4px">${svgI('cake', 15)}มื้อพิเศษ</span></div>
    ${activeReward() ? rewardMini() : ''}
    <div class="grid2" style="margin:14px 16px 0;grid-template-columns:1.3fr 1fr;gap:10px"><button class="btn" data-act="recapSave"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>บันทึกเป็นรูป</button><button class="btn w" data-act="nav" data-to="week">ดูกราฟ</button></div>` + nav();
}
async function recapSave() {
  try {
    const svg = recapSVG(recapData(S.recapMon || mondayOf(todayKey())));
    const img = new Image(); await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const c = document.createElement('canvas'); c.width = 354 * 3; c.height = 560 * 3; const x = c.getContext('2d'); x.scale(3, 3); x.drawImage(img, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png')); const name = 'noneang-' + (S.recapMon || mondayOf(todayKey())) + '.png';
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { if (e && e.name === 'AbortError') return; toast('บันทึกรูปไม่ได้ในเบราว์เซอร์นี้ ลองแคปหน้าจอแทนนะ', null, 'huh'); }
}

/* --- browse dictionary --- */
function foodRow(f) {
  const n = nutr(f); const act = f._db ? 'dbLog' : (f.kind === 'sized' ? 'sizeSheet' : 'quickLog');
  return `<button data-act="${act}" data-id="${f.id}" style="border:none;background:#fff;width:100%;display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #F2EEE6;text-align:left">${iconBox(f.icon, 30, 50, 17)}<span style="flex:1;min-width:0"><b style="display:block;font-size:16px">${esc(f.name)}</b><span class="small mut">${f.kind === 'sized' ? fmt(f.per100.k) + ' kcal ต่อ 100 g' : (n ? fmt(n.k) + ' kcal · 1 ' + esc(f.unit) + (n.p >= 10 ? ' · P ' + Math.round(n.p) : '') : 'ยังไม่มีค่าฉลาก')}${f.src === 'est' || f._db ? ' · ประมาณ' : ''}</span></span>${f.kind === 'sized' ? '<span class="badge" style="background:var(--greenL)">เลือกขนาด ›</span>' : '<span class="ic" style="width:40px;height:40px;border-radius:20px;background:var(--y);font-size:20px;font-weight:700">+</span>'}</button>`;
}
function vBrowse() {
  const g = S.grp || FOOD_GROUPS[0].id; const own = new Set(db.foods.map((f) => f.id));
  const list = FOOD_DB.filter((f) => f.grp === g).map((f) => own.has(f.id) ? foodById(f.id) : { ...f, _db: true }).filter((f) => f && !f.deleted);
  return topBar('เมนูทั้งหมด', FOOD_DB.length + ' รายการ · ค่าประมาณต่อ 1 ที่', 'other') +
    `<div style="margin:6px 0 0;padding:0 16px 4px;display:flex;gap:8px;overflow-x:auto;-webkit-overflow-scrolling:touch">${FOOD_GROUPS.map((x) => `<button class="chip ${x.id === g ? 'on' : ''}" data-act="grp" data-v="${x.id}" style="flex-shrink:0;display:inline-flex;align-items:center;gap:6px;padding-left:6px">${iconBox(x.icon, 16, 26)}${x.name}</button>`).join('')}</div>
    <div class="card" style="padding:0;overflow:hidden;margin-top:10px">${list.map(foodRow).join('')}</div>
    <div style="margin:14px 16px 0"><button class="btn ghost" data-act="addFood" data-name="">+ ไม่มีในนี้ · เพิ่มเมนูของฉัน</button></div>`;
}

/* --- cloud UI --- */
const CLOUD_ICON = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7 18.5z" fill="#FFFFFF" stroke="#1F1F1F" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 15.5v-5M9.8 12.5l2.2-2.2 2.2 2.2" fill="none" stroke="#1F1F1F" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function cloudCard() {
  if (!(typeof Cloud !== 'undefined')) return '';
  if (!Cloud.enabled) return `<div class="card row" style="margin-top:14px;background:var(--g);box-shadow:none;gap:12px"><span class="ic" style="width:48px;height:48px;border-radius:16px;background:#fff">${CLOUD_ICON}</span><span style="flex:1"><b style="font-size:15px">สำรองขึ้น cloud</b><span class="small mut" style="display:block;line-height:1.5">ยังไม่ได้ตั้งค่า Supabase ใน config.js</span></span></div>`;
  if (!Cloud.user) return `<button class="card row" data-act="cloudOpen" style="border:none;width:calc(100% - 32px);margin-top:14px;background:var(--yll);box-shadow:none;gap:12px;text-align:left"><span class="ic" style="width:48px;height:48px;border-radius:16px;background:#fff">${CLOUD_ICON}</span><span style="flex:1"><b style="font-size:15px">เปิดสำรองข้อมูลขึ้น cloud</b><span class="small mut" style="display:block;line-height:1.5">ใส่อีเมล รับรหัส 6 หลัก · ข้อมูลไม่หาย + ใช้ widget ได้</span></span>${chev('r', 16)}</button>`;
  const st = { ok: ['#E7F4EA', 'สำรองแล้ว'], syncing: ['#FFF3B0', 'กำลังซิงก์…'], error: ['#FFE6E0', 'ซิงก์ไม่สำเร็จ'], offline: ['#F4F4F2', 'ออฟไลน์ · จะซิงก์เมื่อมีเน็ต'], signedout: ['#F4F4F2', '-'] }[Cloud.state] || ['#F4F4F2', Cloud.state];
  const t = Cloud.lastSync ? pad(Cloud.lastSync.getHours()) + ':' + pad(Cloud.lastSync.getMinutes()) : '-';
  return `<div class="card" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">
    <div class="row" style="gap:12px"><span class="ic" style="width:48px;height:48px;border-radius:16px;background:var(--yll)">${CLOUD_ICON}</span><span style="flex:1;min-width:0"><b style="font-size:15px">Cloud backup</b><span class="small mut" style="display:block;overflow:hidden;text-overflow:ellipsis">${esc(Cloud.user.email || '')}</span></span><span class="badge" style="background:${st[0]}">${st[1]}</span></div>
    <div class="row small mut" style="justify-content:space-between"><span>ซิงก์ล่าสุด ${t}</span><button class="link" data-act="cloudSync" style="font-weight:700;color:var(--ink)">ซิงก์ตอนนี้</button></div>
    <button class="btn" data-act="widgetOpen" style="height:50px">${svgI('watch', 20)} ตั้งค่า widget หน้าจอ</button>
    <button class="link" data-act="cloudOut">ออกจากระบบ</button></div>`;
}
function cloudSheet(s, closeBtn) {
  const err = `<div class="small" style="color:#B3261E;min-height:16px;line-height:1.5">${esc(s.err || '')}</div>`;
  return `<div class="row">${mascot('wave', 56)}<span style="flex:1"><b style="font-size:19px">สำรองข้อมูลขึ้น cloud</b><span class="small mut" style="display:block">ครั้งแรกจะสร้างบัญชีให้อัตโนมัติ</span></span>${closeBtn}</div>
    <div class="field"><label for="cl-email">อีเมล</label><div class="inp"><input id="cl-email" type="email" inputmode="email" autocomplete="username" data-input="clEmail" placeholder="you@email.com" value="${esc(s.clEmail || '')}"></div></div>
    <div class="field"><label for="cl-pw">รหัสผ่าน (อย่างน้อย 6 ตัว)</label><div class="inp"><input id="cl-pw" type="password" autocomplete="current-password" data-input="clPw" value="${esc(s.clPw || '')}"></div></div>${err}
    <button class="btn" data-act="cloudLogin" ${s.busy ? 'disabled style="opacity:.5"' : ''}>${s.busy ? 'กำลังเชื่อม…' : 'เข้าสู่ระบบ / สร้างบัญชี'}</button>
    <span class="small mut" style="line-height:1.5">ล็อกอินครั้งเดียวต่อเครื่อง · ข้อมูลของเธออ่านได้แค่บัญชีนี้ · จดรหัสผ่านไว้ด้วย ใช้ตอนเปลี่ยนเครื่อง</span>`;
}
function widgetSheet(closeBtn) {
  const step = (n, t, d) => `<div class="row" style="align-items:flex-start;gap:10px"><span class="ic" style="width:28px;height:28px;border-radius:14px;background:var(--y);font-weight:700;font-size:14px;flex-shrink:0">${n}</span><span style="flex:1"><b style="font-size:14px">${t}</b><span class="small mut" style="display:block;line-height:1.5">${d}</span></span></div>`;
  const k = todayKey(); const t = totals(k); const g = goalOf(k); const pT = proteinTarget(); const need = Math.max(0, pT - Math.round(t.p));
  const left = Math.round(g - t.k);
  const prev = `<div style="align-self:center;width:160px;height:160px;border-radius:28px;background:#fff;padding:8px 12px 12px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;position:relative;box-shadow:0 10px 24px rgba(0,0,0,.14);border:1px solid #F1EEE6">
    <span style="position:absolute;right:6px;top:4px">${mascot('happy', 34)}</span>
    <div style="position:relative;width:104px;height:104px">${ring(t.k / g, 104, 12, '#FFD000', '#FFF3B0')}<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center"><span style="font-size:10px;font-weight:700;color:#8A8A8A">${left < 0 ? 'เกินมา' : 'กินได้อีก'}</span><b style="font-size:28px;line-height:1.05;letter-spacing:-1px">${fmt(Math.abs(left))}</b><span style="font-size:10px;font-weight:700;color:#8A8A8A">kcal</span></div></div>
    <div class="row" style="margin-top:auto;gap:5px">${svgI('chicken', 17)}${need ? `<span style="font-size:11px;font-weight:700;color:#8A8A8A">เติมโปรตีนอีก</span><b style="font-size:16px">${need}</b><span style="font-size:11px;font-weight:700;color:#8A8A8A">g</span>` : '<b style="font-size:14px">โปรตีนครบ ✓</b>'}</div></div>`;
  return `<div class="row"><b style="flex:1;font-size:19px">Widget หน้าจอ</b>${closeBtn}</div>${prev}
    ${step(1, 'โหลดแอป Scriptable', 'ฟรีใน App Store · ใช้สร้าง widget ด้วยสคริปต์')}
    ${step(2, 'คัดลอกสคริปต์ของเธอ', 'มีรหัส widget ส่วนตัวอยู่ข้างใน อ่านได้แค่ตัวเลขสรุปของวันนี้')}
    <button class="btn" data-act="widgetCopy">คัดลอกสคริปต์</button>
    <textarea id="wg-script" readonly style="display:none;width:100%;height:120px;font-size:11px;border-radius:12px;border:1px solid #E0E0DC;padding:8px;box-sizing:border-box">${esc(Cloud.widgetScript())}</textarea>
    ${step(3, 'วางใน Scriptable', 'เปิด Scriptable → + → วาง → ตั้งชื่อ NoNeang')}
    ${step(4, 'เพิ่ม widget', 'กดค้างหน้าจอ → แก้ไข → เพิ่ม widget → Scriptable เลือกขนาดเล็กหรือกลาง → แตะ widget → Script: NoNeang · ใช้สคริปต์เดียวกันได้ทั้ง 2 ขนาด')}
    <span class="small mut" style="line-height:1.5">widget อัปเดตเองทุก 20–60 นาที (iOS เป็นคนกำหนด) · ตัวเลขมาจากครั้งล่าสุดที่แอปซิงก์</span>`;
}

/* ================= v6: plates · builder · groups · overview · period ================= */
const resolveFood = (id) => (String(id).startsWith('entry:') ? entryFood(id.slice(6)) : foodById(id) || mealFoods().find((m) => m.id === id) || null);
/* meals Claude logged have no food record: treat the entry itself as a one-off food so it can go on a plate again */
function entryFood(id) { const e = db.entries.find((x) => x.id === id); if (!e) return null; const base = { id: 'entry:' + id, raw: true, name: e.name, icon: e.icon || 'main', cat: e.cat, src: e.src }; const pm = priceBase({ ...e, foodId: null }).mult; // price1 = how many priced portions one unit (or 100 g) is
  const m = String(e.unitLabel || '').match(/^(\d+(?:\.\d+)?)\s*(.*)$/); const unit = m ? m[2] : e.unitLabel; const g = e.grams || (m && unit === 'g' ? Number(m[1]) : null);
  if (g) return { ...base, kind: 'sized', unit: 'g', def: g, price1: pm / g * 100, per100: { k: e.k / g * 100, p: e.p / g * 100, f: e.f / g * 100 } };
  const q = entryQty(e); return { ...base, kind: 'item', unit: unit || 'จาน', price1: pm / q, n: { k: e.k / q, p: e.p / q, f: e.f / q } }; }
/* "5 แท่ง" is stored as qty 1 with the count in its label */
const entryQty = (e) => { const m = String(e.unitLabel || '').match(/^(\d+(?:\.\d+)?)/); return (m && Number(m[1])) || e.qty || 1; };
/* "คะน้าต้ม 200 g" = one serving weighs 200 g, so it can be logged by gram. "ไข่ข้น 30 g" is protein, not weight. */
function gramsPer(f) { if (!f || f.kind === 'sized' || !f.n) return null; const u = String(f.unit || '').match(/^(\d+)\s*(g|กรัม)$/); if (u) return Number(u[1]); if (/P\s*\d/.test(f.name)) return null; const m = f.name.match(/(\d+)\s*g(?![a-z])/); const g = m && Number(m[1]); return g && g >= 20 && Math.abs(f.n.p - g) > g * 0.15 && f.n.k <= g * 9 ? g : null; }
const partName = (n) => shortName(n).replace(/\s+\d+\s*(g|mL)$/, '');
const trayG = (t, f) => (f.kind === 'sized' ? t.grams : gramsPer(f) ? Math.round(t.qty * gramsPer(f)) : null);
const amtText = (t, f) => { const g = trayG(t, f); return g != null ? g + ' g' : r1(t.qty) + ' ' + (f.unit || ''); };
/* what she has been eating lately, newest and most often first, each with the amount used last time */
function recentParts(n = 8) {
  const T = todayKey(); const since = addDays(T, -21); const by = new Map();
  [...db.entries].filter((e) => e.date >= since && e.k > 0).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((e) => {
    const f = e.foodId ? resolveFood(e.foodId) : null; if (f ? f.deleted : e.name.length > 30 || String(e.foodId || '').startsWith('bucket')) return;
    const key = partName(f ? f.name : e.name); const x = by.get(key) || { s: 0 }; x.s += Math.exp(-daysBetween(e.date, T) / 7); if (f || !x.known) Object.assign(x, { known: !!f, id: f ? f.id : 'entry:' + e.id, qty: f ? e.qty || 1 : entryQty(e), grams: e.grams || null }); by.set(key, x); });
  return [...by.values()].filter((x) => { const f = resolveFood(x.id); return f && (f.kind === 'sized' || nutr(f)); }).map((x) => { const f = resolveFood(x.id); if (f.kind === 'sized' && !x.grams) x.grams = f.def; return x; }).sort((a, b) => b.s - a.s).slice(0, n);
}
function pastMeals(n = 8) {
  const by = new Map(); const since = addDays(todayKey(), -14); db.entries.filter((e) => e.date >= since).forEach((e) => { const key = e.date + e.slot; const m = by.get(key) || { date: e.date, slot: e.slot, es: [] }; m.es.push(e); by.set(key, m); });
  const ord = (m) => m.date + SLOTS.findIndex((s) => s.id === m.slot); return [...by.values()].sort((a, b) => ord(b).localeCompare(ord(a))).slice(0, n);
}
/* "ข้าว 150 คะน้า 200" → several foods at once. A number belongs to the name before it. */
const UNIT_RX = /^(g|กรัม|ml|จาน|ชิ้น|อัน|ฟอง|ถ้วย|ลูก|กล่อง|แก้ว|ซอง|ทัพพี|มื้อ|แผ่น|กระป๋อง)$/i;
const sameName = (f, q) => { const n = (x) => x.toLowerCase().replace(/[\s+]/g, ''); return n(f.name).includes(n(q)) || (f.aliases || []).some((a) => n(a) === n(q)); };
function bestFood(name, g) {
  const lately = new Map(recentParts(60).map((x, i) => [x.id, 60 - i])); const c = searchFoods(name).filter((f) => sameName(f, name)).filter((f) => name.includes('+') || !String(f.id).startsWith('meal-')); if (!c.length) return null;
  const q = name.toLowerCase(); const sc = (f) => (f.name.toLowerCase().startsWith(q) ? 100 : 0) + (lately.get(f.id) || 0) + (g > 10 && (f.kind === 'sized' || gramsPer(f)) ? 80 : 0) + (f._db ? -90 : 0);
  return c.slice(0, 40).sort((a, b) => sc(b) - sc(a))[0];
}
function parseMany(q) {
  const toks = q.replace(/(\d)([^\d\s.])/g, '$1 $2').replace(/([^\d\s.])(\d)/g, '$1 $2').split(/[\s,]+/).filter(Boolean); const segs = [];
  toks.forEach((t) => { const last = segs[segs.length - 1];
    if (/^\d+(\.\d+)?$/.test(t)) { if (last && last.num == null) last.num = Number(t); return; }
    if (last && last.num != null && UNIT_RX.test(t)) return;
    if (last && last.num == null && searchFoods(last.name + ' ' + t).some((f) => sameName(f, last.name + ' ' + t))) last.name += ' ' + t; else segs.push({ name: t, num: null }); });
  return segs.map((s) => { const f = bestFood(s.name, s.num || 0); if (!f) return { ...s, f: null }; const t = { foodId: f.id, qty: 1, grams: f.kind === 'sized' ? f.def : null }; const gp = gramsPer(f); let miss = false;
    if (s.num) { if (f.kind === 'sized') t.grams = Math.min(3000, s.num <= 10 ? f.def * s.num : s.num); else if (s.num <= 10) t.qty = s.num; else if (gp) t.qty = s.num / gp; else miss = true; }
    return { ...s, f, t, miss }; });
}
function ensureFood(f) { if (f._db && !foodById(f.id)) { const d = FOOD_DB.find((x) => x.id === f.id); db.foods.push({ ...JSON.parse(JSON.stringify(d)), addon: false, userId: db.userId }); save(); } }
const PLATE_POS = { 1: [[50, 50, 32]], 2: [[33, 50, 24], [67, 50, 24]], 3: [[50, 31, 21], [31, 65, 21], [69, 65, 21]], 4: [[32, 32, 19], [68, 32, 19], [32, 68, 19], [68, 68, 19]] };
function plateSvg(icons, px = 62) {
  const n = Math.min(4, icons.length); const pos = PLATE_POS[n] || PLATE_POS[1];
  const inner = pos.map(([cx, cy, sz], i) => { const s = sz * px / 64; const ic = ICONS[icons[i]] || ICONS.main; return `<svg width="${s.toFixed(0)}" height="${s.toFixed(0)}" viewBox="0 0 24 24" style="position:absolute;left:${(cx * px / 100 - s / 2).toFixed(0)}px;top:${(cy * px / 100 - s / 2).toFixed(0)}px" aria-hidden="true">${ic[1]}</svg>`; }).join('');
  return `<span style="position:relative;width:${px}px;height:${px}px;border-radius:${px / 2}px;background:#fff;box-shadow:inset 0 0 0 4px #FFF3B0,0 3px 8px rgba(160,120,0,.18);flex-shrink:0;display:block">${inner}</span>`;
}
const plateKey = (items) => items.map((i) => i.foodId + 'x' + (i.grams || i.qty)).sort().join('|');
function plateNutr(items) { return items.reduce((a, i) => { const f = resolveFood(i.foodId); const n = f ? (f.kind === 'sized' ? nutr(f, { grams: i.grams }) : nutr(f, { qty: i.qty })) : null; return n ? { k: a.k + n.k, p: a.p + n.p, f: a.f + n.f } : a; }, { k: 0, p: 0, f: 0 }); }
function savePlate(items, slot) {
  if (!items.length || items.some((i) => String(i.foodId).startsWith('entry:'))) return; db.plates = db.plates || []; const key = plateKey(items);
  let pl = db.plates.find((x) => x.key === key);
  if (!pl) { pl = { id: uid(), userId: db.userId, key, items: items.map((i) => ({ foodId: i.foodId, qty: i.qty, grams: i.grams || null })), uses: 0, slots: {}, createdAt: new Date().toISOString(), schemaVersion: 1 }; db.plates.push(pl); }
  pl.uses++; pl.slots[slot] = (pl.slots[slot] || 0) + 1; pl.lastUsed = new Date().toISOString();
}
const shortName = (n) => n.replace(/\s*\(.*?\)\s*/g, ' ').trim();
function logItems(items, slot, date) {
  const miss = items.map((i) => resolveFood(i.foodId)).find((f) => f && f.kind !== 'sized' && !nutr(f)); if (miss) { openSheet({ type: 'label', foodId: miss.id }); return null; }
  const out = []; for (const i of items) { const f = resolveFood(i.foodId); if (!f) continue; const e = addEntry(f, { qty: Math.round(i.qty * 1000) / 1000, grams: i.grams || undefined, slot, date, label: f.kind !== 'sized' ? (gramsPer(f) ? amtText(i, f) : r1(i.qty) + ' ' + (f.unit || 'หน่วย')) : undefined }); if (e) out.push(e); else return null; }
  return out;
}

/* ---- builder ---- */
function trayAdd(id) { const f = resolveFood(id); if (!f) return; if (!nutr(f) && f.kind !== 'sized') { openSheet({ type: 'label', foodId: f.id, thenTray: true }); return; } S.tray = S.tray || []; const t = S.tray.find((x) => x.foodId === id); if (t) { if (f.kind === 'sized') t.grams += f.def; else t.qty++; } else S.tray.push({ foodId: id, qty: 1, grams: f.kind === 'sized' ? f.def : null }); }
function searchGrouped(q) {
  const found = searchFoods(q); const groups = {}; const singles = [];
  found.forEach((f) => { if (f.group) (groups[f.group] = groups[f.group] || []).push(f); else singles.push(f); });
  const gs = Object.entries(groups).map(([g, fs]) => fs.length > 1 ? { group: g, foods: fs } : null).filter(Boolean);
  Object.values(groups).forEach((fs) => { if (fs.length === 1) singles.unshift(fs[0]); });
  db.foods.filter((f) => f.group && !f.deleted && f.group.toLowerCase().includes(q.trim().toLowerCase()) && !gs.some((g) => g.group === f.group)).forEach((f) => { const g = gs.find((x) => x.group === f.group); if (g) g.foods.push(f); else gs.push({ group: f.group, foods: [f] }); });
  return { groups: gs, singles: singles.filter((f) => !gs.some((g) => g.foods.includes(f))) };
}
function builderResults() {
  const q = (S.bq || '').trim(); const tray = S.tray || [];
  if (!q) {
    const rp = recentParts(8).map((x) => { const f = resolveFood(x.id); const on = tray.some((t) => t.foodId === x.id);
      return `<button data-act="partAdd" data-id="${esc(x.id)}" aria-label="ใส่ ${esc(f.name)}" style="border:none;background:none;padding:0;min-width:0;display:flex;flex-direction:column;align-items:center"><span style="position:relative">${iconBox(f.icon, 32, 60).replace(/background:[^;"]+/, 'background:' + (on ? '#FFF3B0;box-shadow:0 0 0 2px #FFD000' : '#FFF8D6'))}<span class="ic" style="position:absolute;right:-4px;bottom:-2px;width:22px;height:22px;border-radius:13px;background:#FFD000;border:2px solid #fff;box-sizing:content-box">${on ? CHECK14 : PLUS(11)}</span></span><span style="font-size:13px;font-weight:600;margin-top:6px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(partName(f.name))}</span><span class="mut" style="font-size:12px">${amtText(x, f)}</span></button>`; }).join('');
    const link = (act, extra, ic, t) => `<button data-act="${act}" ${extra} style="border:none;border-top:1px solid #F0EDE5;background:none;width:100%;min-height:58px;padding:0;display:flex;align-items:center;gap:12px;text-align:left;font-size:15px;font-weight:600">${ic}<span style="flex:1">${t}</span>${chev('r', 16)}</button>`;
    const isT = !S.bdate || S.bdate === todayKey(); const rem = goalOf(todayKey()) - totals(todayKey()).k;
    return `${rp ? `<span class="mut" style="font-size:14px">ของที่กินช่วงนี้</span><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 6px;padding:4px 0 10px">${rp}</div>` : ''}<div>${link('sheet', 'data-type="pastMeals"', iconBox('main', 20, 38), 'เอามื้อก่อนมาปรับ')}${isT && rem >= 80 ? link('sheet', 'data-type="ideas"', iconBox('fish', 20, 38), 'เหลือ ' + fmt(rem) + ' กินอะไรได้บ้าง') : ''}${isT ? link('askOpen', '', `<span class="ic" style="width:38px;height:38px;border-radius:19px;background:#FBEAE2">${ASK_IC}</span>`, 'ถาม Claude') : ''}</div>`;
  }
  const many = parseMany(q); const hits = many.filter((m) => m.f);
  if (hits.length && (many.length > 1 || (many[0].num && !searchFoods(q).length))) return `<div>${many.map((m, i) => `<div class="row" style="gap:12px;padding:9px 0;${i ? 'border-top:1px solid #F0EDE5' : ''}">${m.f ? iconBox(m.f.icon, 21, 38) : '<span class="ic" style="width:38px;height:38px;border-radius:19px;background:#F6F5F1">?</span>'}<span style="flex:1;min-width:0"><b style="font-size:15px;display:block">${esc(m.f ? m.f.name : m.name)}</b><span class="mut" style="font-size:13px">${!m.f ? 'ไม่เจอ ค้นทีละอย่างเพื่อสร้างใหม่' : m.miss ? 'ชิ้นนี้ไม่มีน้ำหนัก ใส่เป็น 1 ' + esc(m.f.unit || 'หน่วย') : amtText(m.t, m.f)}</span></span>${m.f ? `<b style="font-size:15px">${fmt(m.f.kind === 'sized' ? nutr(m.f, { grams: m.t.grams }).k : nutr(m.f) ? nutr(m.f, { qty: m.t.qty }).k : 0)}</b>` : ''}</div>`).join('')}</div><button class="btn" data-act="manyAdd" style="height:52px">ใส่จาน ${hits.length} อย่าง</button>`;
  const { groups, singles } = searchGrouped(q);
  const row = (f) => { const n = nutr(f, f.kind === 'sized' ? { grams: f.def } : {}); return `<button data-act="${f._db ? 'dbTray' : 'trayAdd'}" data-id="${esc(f.id)}" style="border:none;background:#fff;width:100%;display:flex;align-items:center;gap:12px;padding:10px 12px;border-bottom:1px solid #F2EEE6;text-align:left">${iconBox(f.icon, 26, 44, 22)}<span style="flex:1;min-width:0"><b style="display:block;font-size:15px">${esc(f.name)}</b><span class="small mut">${n ? fmt(n.k) + ' kcal · ' + (f.kind === 'sized' ? f.def + ' g' : '1 ' + esc(f.unit || '')) : 'ยังไม่มีค่าฉลาก'}${f._db || f.src === 'est' ? ' · ประมาณ' : ''}</span></span><span class="ic" style="width:36px;height:36px;border-radius:18px;background:var(--y);font-size:18px;font-weight:700">+</span></button>`; };
  const grow = (g) => `<button data-act="groupOpen" data-g="${esc(g.group)}" style="border:none;background:#fff;width:100%;display:flex;align-items:center;gap:12px;padding:10px 12px;border-bottom:1px solid #F2EEE6;text-align:left">${iconBox(g.foods[0].icon, 26, 44, 22)}<span style="flex:1"><b style="display:block;font-size:15px">${esc(g.group)}</b><span class="small mut">เลือกยี่ห้อ/แบบ</span></span><span class="badge" style="background:var(--yl);font-size:12px">${g.foods.length} แบบ ›</span></button>`;
  const create = `<button data-act="buildCreate" style="border:1.5px dashed #D8D2BE;background:#fff;border-radius:18px;min-height:44px;font-size:13px;font-weight:700;color:#6B5A00">+ ไม่เจอ? สร้าง "${esc(q)}" ใหม่ (ครั้งเดียว)</button>`;
  if (!groups.length && !singles.length) { const comp = parseComposite(q); return (comp ? `<button data-act="buildComp" style="border:none;border-radius:18px;background:var(--yll);min-height:48px;padding:0 14px;font-size:14px;font-weight:700;text-align:left">แยกเป็นเมนูผสม: ${comp.parts.map((p) => esc(p.name)).join(' + ')} ›</button>` : '<span class="small mut">ยังไม่มีในระบบ</span>') + create; }
  return (groups.length ? `<span class="small" style="font-weight:700;color:var(--mut)">กลุ่ม</span><div class="card" style="margin:0;padding:0;overflow:hidden">${groups.map(grow).join('')}</div>` : '') +
    (singles.length ? `<div class="card" style="margin:0;padding:0;overflow:hidden">${singles.slice(0, 10).map(row).join('')}</div>` : '') + create;
}
function vBuild() {
  const tray = S.tray || []; const slot = S.bslot || slotNow(); const n = plateNutr(tray); const tc = costSum(tray.map((t) => ({ foodId: t.foodId, qty: t.qty, grams: t.grams, name: (resolveFood(t.foodId) || {}).name }))); const left = goalOf(S.bdate || todayKey()) - totals(S.bdate || todayKey()).k - n.k;
  const rows = tray.map((t, i) => { const f = resolveFood(t.foodId); const g = trayG(t, f); const kc = plateNutr([t]).k;
    const step = (d, l) => `<button data-act="trayQ" data-i="${i}" data-d="${d}" aria-label="${l} ${esc(f.name)}" style="border:none;background:none;width:40px;height:44px;font-size:21px;font-weight:600;padding:0">${d < 0 ? '−' : '+'}</button>`;
    return `<div class="row" style="gap:10px;padding:8px 0;${i ? 'border-top:1px solid #F0EDE5' : ''}">${iconBox(f.icon, 21, 38)}<span style="flex:1;min-width:0"><span style="font-size:15px;font-weight:600;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(g != null ? partName(f.name) : f.name)}</span><span class="mut" style="font-size:13px">${fmt(kc)} kcal</span></span>
      <span style="display:flex;align-items:center;background:#F6F5F1;border-radius:22px;flex-shrink:0">${step(-1, 'ลด')}${g != null ? `<label style="display:flex;align-items:center;justify-content:center;background:#fff;border-radius:11px;height:32px;padding:0 7px;font-size:15px;font-weight:700"><input inputmode="numeric" data-change="trayG" data-i="${i}" value="${g}" aria-label="กรัม ${esc(f.name)}" onfocus="this.select()" style="width:34px;border:none;background:none;font:inherit;font-size:16px;text-align:right;padding:0;outline:none">&nbsp;g</label>` : `<b style="font-size:15px;min-width:52px;text-align:center;white-space:nowrap">${r1(t.qty)} ${esc((f.unit || '').slice(0, 6))}</b>`}${step(1, 'เพิ่ม')}</span></div>`; }).join('');
  const slots = SLOTS.map((s) => { const on = s.id === slot; return `<button role="radio" aria-checked="${on}" data-act="bslot" data-v="${s.id}" style="border:none;height:38px;border-radius:19px;font-size:13px;white-space:nowrap;padding:0;font-weight:${on ? 700 : 500};${on ? 'background:var(--y)' : 'background:none;color:var(--mut)'}">${s.name}</button>`; }).join('');
  return topBar('จดมื้อ' + slotName(slot), S.bdate && S.bdate !== todayKey() ? 'บันทึกลง ' + thDate(S.bdate) : '', S.bback || 'today') +
    `<div role="radiogroup" aria-label="เลือกมื้อ" style="margin:14px 16px 0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;background:#F6F5F1;border-radius:22px;padding:3px">${slots}</div>
    ${tray.length ? `<div style="margin:12px 20px 0">${rows}</div>` : ''}
    <div style="margin:14px 16px 0;position:relative"><span style="position:absolute;left:17px;top:16px;display:flex;pointer-events:none"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span><label class="sr" for="bq">พิมพ์อาหาร</label><input id="bq" class="search" style="height:52px;box-shadow:none;background:#F6F5F1;font-size:16px;padding-left:46px" placeholder="พิมพ์ เช่น ข้าว 150 คะน้า 200" value="${esc(S.bq || '')}" autocomplete="off" data-input="bq"></div>
    <div id="bres" style="margin:16px 20px 0;display:flex;flex-direction:column;gap:8px;padding-bottom:110px">${builderResults()}</div>
    <div style="position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:#fff;border-radius:28px 28px 0 0;padding:12px 16px calc(18px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:12px;box-shadow:0 -6px 20px rgba(31,31,31,.08);z-index:20">
      <span style="flex:1;min-width:0"><b style="font-size:18px;display:block">${fmt(n.k)} kcal${tc ? ' · ' + baht(tc) : ''}</b><span class="small mut">${!tray.length ? 'แตะของที่กินเพื่อใส่จาน' : left >= 0 ? 'กินจานนี้แล้ว วันนี้ยังกินได้อีก ' + fmt(left) + ' kcal' : 'กินจานนี้แล้ว จะเกินเป้าวันนี้ ' + fmt(-left) + ' kcal'}</span></span>
      <button class="btn" style="width:auto;padding:0 28px${tray.length ? '' : ';opacity:.4'}" data-act="traySave" ${tray.length ? '' : 'disabled'}>บันทึก</button></div>`;
}
function refreshBuild() { const r = document.getElementById('bres'); if (r) r.innerHTML = builderResults(); }

/* ---- period ---- */
function periodSpans() { const now = periodNow(); const ends = db.periodEnds || {}; return [...db.periods].sort().map((s) => ({ start: s, end: ends[s] || (now && now.start === s ? todayKey() : addDays(s, 4)) })); }
function periodEdit(msg, fn) { const snap = JSON.stringify({ p: db.periods, e: db.periodEnds }); fn(); save(); if (S.sheet) closeSheet(); render();
  toast(msg, () => { const o = JSON.parse(snap); db.periods = o.p; db.periodEnds = o.e; }, 'period'); }
function periodDays() { const set = new Set(); const ends = db.periodEnds || {}; [...db.periods].sort().forEach((s) => { const now = periodNow(); const e = ends[s] || (now && now.start === s ? todayKey() : addDays(s, 4)); let d = s; for (let i = 0; i < 10 && d <= e; i++) { set.add(d); d = addDays(d, 1); } }); return set; }
function periodNow() { const t = todayKey(); const last = [...db.periods].sort().filter((s) => s <= t).pop(); if (!last) return null; if ((db.periodEnds || {})[last]) return null; const n = daysBetween(last, t); return n >= 0 && n <= 6 ? { start: last, day: n + 1 } : null; }
function periodNext() { const ps = [...db.periods].sort(); if (!ps.length) return null; const gaps = ps.slice(1).map((d, i) => daysBetween(ps[i], d)).filter((g) => g >= 21 && g <= 40); const cyc = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 28; return addDays(ps[ps.length - 1], cyc); }
const DROP = (px = 12, c = '#FF5C85') => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 3-6.5 6-11z" fill="${c}"/></svg>`;
function periodCard() {
  const now = periodNow(); const last = [...db.periods].sort().pop(); const nx = periodNext();
  const sub = (last ? 'รอบล่าสุด ' + thDate(last) : 'ยังไม่เคยบันทึก') + (nx ? ' · รอบหน้า ~' + thDate(nx) : '');
  const head = `<div class="row" style="gap:10px"><span class="ic" style="width:40px;height:40px;border-radius:20px;background:#FBE3EA">${DROP(20, '#FF8FA8')}</span><span style="flex:1"><b style="font-size:15px;display:block">${now ? 'ประจำเดือน วันที่ ' + now.day : 'ประจำเดือน'}</b><span class="small mut">${sub}</span></span>${now ? '<button data-act="periodEnd" style="height:40px;padding:0 14px;border:none;border-radius:20px;background:#FBE3EA;color:#A33A5A;font-size:13px;font-weight:700">หมดแล้ว</button>' : ''}</div>`;
  const btns = now ? '' : `<div class="grid2" style="grid-template-columns:1.3fr 1fr;gap:8px"><button data-act="periodStart" style="height:44px;border:none;border-radius:22px;background:#FF8FA8;color:#fff;font-size:14px;font-weight:700">มาวันนี้</button><label style="height:44px;border-radius:22px;background:#FBE3EA;color:#A33A5A;font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">เลือกวันที่มา<input type="date" data-change="periodPick" max="${todayKey()}" style="position:absolute;inset:0;opacity:0"></label></div>`;
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px">${head}${btns}<span class="small mut" style="text-align:center;font-size:11px">แตะวันในกราฟเพื่อแก้วันที่มีประจำเดือน</span></div>`;
}

/* ---- overview: week ---- */
function ovToggle() { const m = S.ovMode === 'month'; return `<div class="row" style="background:#fff;border-radius:18px;padding:3px;gap:2px;align-self:flex-start;position:relative;margin-bottom:6px"><button data-act="ovMode" data-v="week" style="border:none;padding:6px 14px;border-radius:15px;font-size:13px;font-weight:700;${m ? 'background:none;color:#5E5E5E' : 'background:rgba(31,31,31,.07)'}">สัปดาห์</button><button data-act="ovMode" data-v="month" style="border:none;padding:6px 14px;border-radius:15px;font-size:13px;font-weight:700;${m ? 'background:rgba(31,31,31,.07)' : 'background:none;color:#5E5E5E'}">เดือน</button></div>`; }
function weekKcalCard(days) {
  const today = todayKey(); const pdays = periodDays(); const H = 140;
  const done = days.filter((d) => d < today && entriesOn(d).length); const inT = done.filter((d) => totals(d).k <= okOf(d)).length;
  const avg = done.length ? done.reduce((a, d) => a + totals(d).k, 0) / done.length : 0;
  const mx = Math.max(1800, ...days.map((d) => totals(d).k));
  const names = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
  const cols = days.map((d, i) => { const k = totals(d).k; const has = entriesOn(d).length > 0; const over = has && d < today && k > okOf(d); const isT = d === today; const per = pdays.has(d);
    const col = !has ? 'transparent' : isT ? '#FFE88A' : over ? '#FF8A65' : '#FFD000'; const h = has ? Math.max(6, Math.round(k / mx * H)) : 0;
    return `<button data-act="dayPeriod" data-d="${d}" aria-label="${thDate(d)} ${has ? fmt(k) + ' kcal' : 'ไม่ได้จด'}" style="flex:1;border:none;background:${per ? '#FDE7EE' : 'none'};border-radius:12px;padding:6px 0;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0">
      <span style="height:12px;display:flex;align-items:center;gap:2px">${per ? DROP() : ''}${skinOn(d).length ? SKIN_DOT(7) : ''}</span>
      <span style="height:${H}px;width:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center"><span style="position:relative;z-index:1;width:24px;height:${h}px;border-radius:9px 9px 5px 5px;background:${col}"></span></span>
      <span style="font-size:12px;font-weight:700;color:${isT ? 'var(--ink)' : 'var(--mut)'}">${names[i]}</span>
      <span style="font-size:10px;font-weight:600;height:13px;color:${over ? '#C2522E' : '#5E5E5E'}">${has ? fmt(k) : (d < today && d >= db.profile.startDate ? '–' : '')}</span>
      <span style="height:16px;display:flex;gap:1px">${[...new Set(exOn(d).map((w) => exIcon(w.type)))].map((ic) => svgI(ic, 15)).join('')}</span></button>`; }).join('');
  const lineY = 12 + 3 + 6 + H - Math.round(goalOf(today) / mx * H);
  const stat = (big, small, bg) => `<div style="flex:1;background:${bg};border-radius:18px;padding:10px 12px"><b style="font-size:22px;display:block;line-height:1.1">${big}</b><span class="small mut" style="font-size:11px">${small}</span></div>`;
  const leg = (c, t) => `<span class="row" style="gap:5px"><span style="width:12px;height:12px;border-radius:4px;background:${c}"></span>${t}</span>`;
  return `<div class="card" style="padding:12px 10px;display:flex;flex-direction:column;gap:10px">
    <div class="row" style="gap:8px;padding:0 2px">${stat(avg ? fmt(avg) : '–', 'kcal เฉลี่ย/วัน' + (avg ? (avg <= okOf(today) ? ' · ในเป้า ✓' : ' · เกินนิด') : ''), 'var(--yll)')}${stat(exWeek(days[0]).moved + ' วัน', 'ที่ได้ขยับ 💪', 'var(--g)')}</div>
    <div class="row" style="gap:2px;align-items:stretch;position:relative"><span style="position:absolute;left:0;right:0;top:${lineY}px;border-top:2px dashed #E6B800"></span><span style="position:absolute;right:0;top:${lineY - 14}px;font-size:10px;font-weight:700;color:#B38F00;background:#fff;padding:0 3px;z-index:2">${fmt(goalOf(today))}</span>${cols}</div>
    <div class="row small mut" style="gap:12px;font-size:11px;padding:8px 4px 0;border-top:1px solid #F2EEE6;flex-wrap:wrap">${leg('#FFD000', 'ไม่เกิน ' + fmt(okOf(today)))}${leg('#FF8A65', 'เกิน')}${leg('#FDE7EE', 'มีประจำเดือน')}<span class="row" style="gap:5px">${SKIN_DOT(8)}มีสิว</span></div>${weekCostLine(days)}</div>`;
}

/* ---- overview: month ---- */
function vMonth() {
  const today = todayKey(); const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + (S.monOff || 0));
  const Y = base.getFullYear(), M = base.getMonth() + 1; const ym = Y + '-' + pad(M); const first = ym + '-01'; const nDays = new Date(Y, M, 0).getDate(); const last = ym + '-' + pad(nDays);
  const off = (parseKey(first).getDay() + 6) % 7; const pdays = periodDays();
  const all = [...Array(nDays)].map((_, i) => ym + '-' + pad(i + 1));
  const done = all.filter((d) => d < today && entriesOn(d).length); const inT = done.filter((d) => totals(d).k <= okOf(d)).length;
  const avg = done.length ? done.reduce((a, d) => a + totals(d).k, 0) / done.length : 0;
  const wIn = bodySeries('waist').filter((b) => b.date >= first && b.date <= last); const wBefore = bodySeries('waist').filter((b) => b.date < first);
  const startW = wBefore.length ? wBefore[wBefore.length - 1].waist : (wIn[0] && wIn[0].waist); const endW = wIn.length ? wIn[wIn.length - 1].waist : null;
  const wd = endW != null && startW != null && (wBefore.length || wIn.length > 1) ? r1(endW - startW) : null;
  const cells = '<span></span>'.repeat(off) + all.map((d, i) => { const has = entriesOn(d).length > 0; const isT = d === today;
    const st = d > today || d < db.profile.startDate ? 'background:transparent;color:#B0ABA0' : isT ? 'background:#FFE88A;box-shadow:inset 0 0 0 2px #1F1F1F' : !has ? 'background:#F1EEE6;color:#8A8A8A' : totals(d).k > okOf(d) ? 'background:#FF8A65;color:#fff' : 'background:#FFD000';
    return `<button data-act="dayPeriod" data-d="${d}" aria-label="${thDate(d)}" style="border:none;width:38px;height:38px;border-radius:12px;${st};font-size:13px;font-weight:700;justify-self:center;position:relative;padding:0">${i + 1}${pdays.has(d) ? `<span class="ic" style="position:absolute;top:-5px;right:-5px;width:18px;height:18px;border-radius:9px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.15)">${DROP(12)}</span>` : ''}${skinOn(d).length ? `<span style="position:absolute;left:50%;bottom:4px;transform:translateX(-50%);line-height:0">${SKIN_DOT(5)}</span>` : ''}</button>`; }).join('');
  // weeks
  const weeks = []; let wk = mondayOf(first); while (wk <= last) { weeks.push(wk); wk = addDays(wk, 7); }
  const tiles = weeks.slice(0, 5).map((m, i) => { const ds = [...Array(7)].map((_, j) => addDays(m, j)).filter((d) => d >= first && d <= last && d < today && entriesOn(d).length);
    if (!ds.length) return `<div style="flex:1;border:2px dashed #E8E4D8;border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#B0ABA0;font-size:11px;font-weight:700;min-height:120px"><span>W${i + 1}</span>${m > today ? 'ยังไม่ถึง' : 'ไม่มีข้อมูล'}</div>`;
    const a = ds.reduce((s, d) => s + totals(d).k, 0) / ds.length; const g = ds.reduce((s, d) => s + okOf(d), 0) / ds.length; const over = a > g;
    return `<div style="flex:1;background:${over ? '#FFE6E0' : '#FFF3B0'};border-radius:20px;padding:10px 2px;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0"><span style="font-size:11px;font-weight:700;color:var(--mut)">W${i + 1}</span><span class="ic" style="width:50px;height:50px;border-radius:25px;background:#fff;margin:2px 0">${mascot(over ? 'calm' : 'yay', 42)}</span><b style="font-size:16px">${fmt(a)}</b><span style="font-size:10px;font-weight:700;color:${over ? '#C2522E' : '#2F6B45'}">${over ? 'เกิน ' + fmt(a - g) : 'ในเป้า ✓'}</span></div>`; }).join('');
  const stat = (big, small, bg) => `<div style="flex:1;background:${bg};border-radius:18px;padding:10px 12px;min-width:0"><b style="font-size:19px;display:block;line-height:1.15">${big}</b><span class="small mut" style="font-size:11px">${small}</span></div>`;
  const leg = (sw, t) => `<span class="row" style="gap:5px">${sw}${t}</span>`; const sq = (c) => `<span style="width:12px;height:12px;border-radius:4px;background:${c}"></span>`;
  const canPrev = ym > db.profile.startDate.slice(0, 7); const canNext = (S.monOff || 0) < 0;
  return hero(ovToggle() + '<span style="display:block">' + ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][M - 1] + '</span>', String(Y + 543), { pb: 40, right: `<span class="row" style="gap:6px"><button class="back" data-act="monOff" data-d="-1" ${canPrev ? '' : 'disabled style="opacity:.35"'} aria-label="เดือนก่อน">${chev('l', 18)}</button><button class="back" data-act="monOff" data-d="1" ${canNext ? '' : 'disabled style="opacity:.35"'} aria-label="เดือนถัดไป">${chev('r', 18)}</button></span>` }) +
    `<div class="row" style="margin:-22px 16px 0;gap:8px;position:relative">${stat(done.length ? inT + ' / ' + done.length : '–', 'วันที่อยู่ในเป้า', '#FFF8D6;box-shadow:0 6px 18px rgba(31,31,31,.07)')}${stat(avg ? fmt(avg) : '–', 'kcal เฉลี่ย/วัน', '#fff;box-shadow:0 6px 18px rgba(31,31,31,.07)')}${stat(wd == null ? '–' : (wd > 0 ? '+' : wd < 0 ? '−' : '') + Math.abs(wd), wd == null ? 'ยังไม่ได้วัดเอว' : 'cm รอบเอว', '#E7F4EA;box-shadow:0 6px 18px rgba(31,31,31,.07)')}</div>
    <div class="card" style="padding:12px 10px;display:flex;flex-direction:column;gap:8px">
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));font-size:11px;font-weight:700;color:#8A8A8A;text-align:center">${['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));row-gap:6px">${cells}</div>
      <div class="row small mut" style="flex-wrap:wrap;gap:6px 12px;font-size:11px;padding:8px 4px 0;border-top:1px solid #F2EEE6">${leg(sq('#FFD000'), 'ในเป้า')}${leg(sq('#FF8A65'), 'เกินเป้า')}${leg(sq('#F1EEE6'), 'ไม่ได้จด')}${leg(DROP(13), 'มีประจำเดือน')}${leg(SKIN_DOT(8), 'มีสิว')}</div></div>
    <div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="row" style="justify-content:space-between"><b style="font-size:14px">แต่ละสัปดาห์คุมได้ไหม</b><span class="small mut" style="font-size:11px">kcal เฉลี่ย/วัน</span></div><div class="row" style="gap:8px;align-items:stretch">${tiles}</div></div>
    ${periodCard()}` + nav();
}

/* ---- skin log (acne): date + where + how many, synced in hist.skin for the weekly summary ---- */
const SKIN_AREA = { fh: 'หน้าผาก', ck: 'แก้ม', jw: 'คาง/กราม', ot: 'ที่อื่น' };
const SKIN_N = { 1: '1 เม็ด', 2: '2-3 เม็ด', 4: 'เยอะ' };
function skinFace(area, on) {
  const Y = '#FFD000', L = on ? '#1F1F1F' : '#9A9A9A';
  const z = { fh: `<path d="M9 11.5c1.5-4 4.3-6 7-6s5.5 2 7 6z" fill="${Y}"/>`, ck: `<circle cx="10.6" cy="18" r="2.6" fill="${Y}"/><circle cx="21.4" cy="18" r="2.6" fill="${Y}"/>`, jw: `<path d="M9.6 21.5c1.4 4.4 3.8 6.5 6.4 6.5s5-2.1 6.4-6.5c-2 1.3-4.2 2-6.4 2s-4.4-.7-6.4-2z" fill="${Y}"/>` }[area] || '';
  if (area === 'ot') return `<svg width="38" height="38" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11" fill="${on ? Y : 'none'}" stroke="${L}" stroke-width="2"/><path d="M16 11v10M11 16h10" stroke="${L}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  return `<svg width="38" height="38" viewBox="0 0 32 32" aria-hidden="true">${on ? z : ''}<path d="M16 4.5c-5.6 0-9 4.6-9 11.2 0 7.3 4.3 12.8 9 12.8s9-5.5 9-12.8c0-6.6-3.4-11.2-9-11.2z" fill="none" stroke="${L}" stroke-width="2"/><circle cx="12.6" cy="15" r="1.1" fill="${L}"/><circle cx="19.4" cy="15" r="1.1" fill="${L}"/></svg>`;
}
/* one tap per area: none → 1 → 2-3 → เยอะ → none */
const skinOn = (k) => (db.skin || []).filter((x) => x.date === k);
const SKIN_DOT = (sz = 8) => `<span aria-hidden="true" style="display:inline-block;width:${sz}px;height:${sz}px;border-radius:50%;background:#1F1F1F;flex-shrink:0"></span>`;
function skinRow(k = todayKey(), bare = false) {
  const on = skinOn(k); const isT = k === todayKey();
  const btn = ([v, l]) => { const e = on.find((x) => x.area === v); return `<button data-act="skinTap" data-v="${v}" data-d="${k}" aria-label="${l}${e ? ' ' + SKIN_N[e.count] : ''}" style="flex:1;min-width:0;border:none;border-radius:18px;padding:8px 2px 6px;background:${e ? '#FFF3B0' : 'transparent'};display:flex;flex-direction:column;align-items:center;gap:3px;position:relative">${skinFace(v, !!e)}<span style="font-size:12px;font-weight:${e ? 700 : 500};color:${e ? '#1F1F1F' : '#8A8A8A'};white-space:nowrap">${l}</span>${e ? `<span style="position:absolute;top:2px;right:6px;background:#1F1F1F;color:#fff;border-radius:9px;font-size:10px;font-weight:700;padding:1px 6px">${e.count === 1 ? '1' : e.count === 2 ? '2-3' : 'เยอะ'}</span>` : ''}</button>`; };
  const day = bare === 'day';
  return `<div ${day ? '' : bare ? 'style="border-top:1px solid #F2EEE6;padding-top:12px"' : 'class="card" style="margin-top:10px;padding:10px 12px 8px"'}>${day ? '' : sleepLine(k)}<div class="row" style="justify-content:space-between;align-items:baseline;padding:0 4px"><b style="font-size:${day ? 17 : 14}px">${day ? 'สิว' : isT ? 'สิววันนี้' : 'สิว' + (bare ? '' : ' ' + thDate(k))}</b><span class="small mut">${on.length ? 'แตะซ้ำเพื่อเพิ่ม · แตะจนหายเพื่อลบ' : 'มีสิวขึ้น แตะตรงที่ขึ้น'}</span></div>
    <div class="row" style="gap:4px;margin-top:6px">${Object.entries(SKIN_AREA).map(btn).join('')}</div></div>`;
}

/* ---- sleep log: keyed by the wake-up date. bed/wake 'HH:MM', woke = woke in the night and couldn't fall back asleep ---- */
const SLEEP_IC = (s = 17) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4a8 8 0 1 0 5 13A6.5 6.5 0 0 1 15 4z" fill="#B9B1F0" stroke="#1F1F1F" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const SUN_IC = (s = 19) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="#FFD000" stroke="#1F1F1F" stroke-width="1.5"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" stroke="#1F1F1F" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const sleepOf = (k) => (db.sleep || {})[k] || null;
const hmMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const minHm = (m) => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const sleepMin = (s) => { let d = hmMin(s.wake) - hmMin(s.bed); if (d <= 0) d += 1440; return d; };
const durTxt = (m) => Math.floor(m / 60) + ' ชม.' + (m % 60 ? ' ' + (m % 60) + ' น.' : '');
const lateShift = (k) => { const st = shiftType(k); return st === 'บ่าย' || st === 'ช/บ' ? st : null; };
/* nights not logged yet in the last 7 days (never before the day this feature arrived) */
function sleepMissing() { const t = todayKey(); const out = []; for (let i = 0; i < 7; i++) { const d = addDays(t, -i); if (d < (db.sleepFrom || t)) break; if (!sleepOf(d)) out.push(d); } return out; }
function sleepGuess(k) {
  const pool = Object.keys(db.sleep || {}).filter((d) => d < k).sort().reverse();
  const lastAny = pool[0] ? db.sleep[pool[0]] : null; const plain = pool.find((d) => !lateShift(addDays(d, -1)));
  const wake = lastAny ? lastAny.wake : '07:00'; const st = lateShift(addDays(k, -1));
  if (st) return { bed: '01:30', wake, why: 'เดาจาก' + SHIFT_T[st].label + 'เมื่อวาน' };
  if (plain) return { bed: db.sleep[plain].bed, wake, why: 'ใช้เวลาเดียวกับครั้งก่อน' };
  return { bed: '23:00', wake, why: '' };
}
function openSleep(k, ask = false) { const e = sleepOf(k); const g = e ? null : sleepGuess(k);
  openSheet({ type: 'sleep', ask, date: k, bed: e ? e.bed : g.bed, wake: e ? e.wake : g.wake, woke: e ? !!e.woke : false, why: e ? '' : g.why, had: !!e }); }
function sleepLine(k = todayKey()) {
  const s = sleepOf(k); const isT = k === todayKey(); const miss = isT ? sleepMissing().filter((d) => d !== k).length : 0;
  const ic = `<span class="ic" style="width:30px;height:30px;border-radius:15px;background:#ECE9FC;position:relative">${SLEEP_IC()}${s ? '' : '<span style="position:absolute;top:-1px;right:-1px;width:9px;height:9px;border-radius:5px;background:#1F1F1F;border:2px solid #fff"></span>'}</span>`;
  const body = s ? `<span style="flex:1;min-width:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>หลับ ${durTxt(sleepMin(s))}</b> <span class="mut">· ${s.bed}–${s.wake}${s.woke ? ' · ตื่นกลางดึก' : ''}</span></span>${pencil()}`
    : `<b style="flex:1;min-width:0;font-size:14px">${isT ? 'เมื่อคืนนอนกี่โมง' : 'คืนก่อนหน้านอนกี่โมง'}</b><span class="small mut" style="white-space:nowrap">${miss ? 'ค้างอีก ' + miss + ' คืน' : 'แตะเพื่อจด'}</span><span class="mut" style="display:flex">${chev('r', 14)}</span>`;
  return `<button data-act="sleepOpen" data-d="${k}" aria-label="${s ? 'แก้การนอน' : 'จดการนอน'}" style="width:100%;border:none;background:none;display:flex;align-items:center;gap:10px;padding:2px 4px 10px;margin-bottom:8px;border-bottom:1px solid #F2EEE6;text-align:left">${ic}${body}</button>`;
}
/* once a day, the first time Today opens after 5am with last night not logged: ask in a popup like the yesterday check */
let sleepNagT = null;
function sleepNag() {
  if (!db || S.view !== 'today' || S.sheet) return; if (S.toast) { clearTimeout(sleepNagT); sleepNagT = setTimeout(sleepNag, 1500); return; } const t = todayKey();
  if (new Date().getHours() < 5 || sleepOf(t)) return; let seen = null; try { seen = localStorage.getItem('noneang.sleepNag'); } catch (e) {}
  if (seen === t) return; try { localStorage.setItem('noneang.sleepNag', t); } catch (e) {}
  openSleep(t, true);
}

/* ---- exercise (v8) ---- */
const EX_NAME = { weight: 'เวท', walk: 'เดินลู่', pilates: 'พิลาทีส' };
const exIcon = (t) => (t === 'weight' ? 'dumbbell' : t === 'walk' ? 'shoe' : 'spa');
const exOn = (d) => (db.workouts || []).filter((w) => w.date === d);
function exWeek(mon) {
  const end = addDays(mon, 6); const ws = (db.workouts || []).filter((w) => w.date >= mon && w.date <= end);
  return { weight: ws.filter((w) => w.type === 'weight').length, walk: ws.filter((w) => w.type === 'walk').reduce((a, w) => a + (w.min || 0), 0), other: ws.filter((w) => w.type !== 'weight' && w.type !== 'walk'), moved: new Set(ws.map((w) => w.date)).size, list: ws };
}
function exRow() {
  const t = todayKey(); const on = exOn(t); const has = (ty) => on.some((w) => w.type === ty); const wm = on.filter((w) => w.type === 'walk').reduce((a, w) => a + (w.min || 0), 0);
  const otherN = on.filter((w) => w.type !== 'weight' && w.type !== 'walk').length;
  const btn = (act, ty, label, done) => `<button data-act="${act}" style="flex:1;height:48px;border-radius:24px;${done ? 'border:none;background:#FFE6D6' : 'border:1.5px solid #E8E2D0;background:#fff'};display:flex;align-items:center;justify-content:center;gap:5px;font-size:13px;font-weight:700;min-width:0;white-space:nowrap;padding:0 6px">${iconBox(exIcon(ty), 17, 26)}${label}${done ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>' : ''}</button>`;
  return `<div class="row" style="gap:8px">
    ${btn('exWeight', 'weight', 'เวท', has('weight'))}${btn('exWalk', 'walk', wm ? 'เดิน ' + wm + "'" : 'เดินลู่', wm > 0)}
    <button data-act="exOther" aria-label="ออกกำลังอย่างอื่น" style="width:48px;height:48px;border-radius:24px;border:none;background:${otherN ? '#E7F4EA' : 'var(--g)'};display:flex;align-items:center;justify-content:center;flex-shrink:0">${otherN ? svgI('spa', 20) : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1F1F1F" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'}</button></div>`;
}
function exDots(n, t) { return [...Array(Math.max(t, n))].map((_, i) => `<span style="width:22px;height:22px;border-radius:11px;${i < n ? 'background:#FF9C85' : 'background:#fff;border:2px dashed #F5C2B3;box-sizing:border-box'};display:flex;align-items:center;justify-content:center">${i < n ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>' : ''}</span>`).join(''); }
function exProgress(w) {
  const g = db.exGoal; const pct = Math.min(100, w.walk / g.walk * 100);
  return `<div class="row" style="gap:10px">${iconBox('dumbbell', 20, 34)}<b style="font-size:14px;width:52px">เวท</b><span class="row" style="gap:6px;flex:1;flex-wrap:wrap">${exDots(w.weight, g.weight)}</span><b style="font-size:13px;white-space:nowrap">${w.weight}/${g.weight} ครั้ง</b></div>
    <div class="row" style="gap:10px">${iconBox('shoe', 20, 34)}<b style="font-size:14px;width:52px">เดินลู่</b><span style="flex:1;height:14px;border-radius:7px;background:#E3F2E7;position:relative;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;background:#8FCB9F;border-radius:7px"></span></span><b style="font-size:13px;white-space:nowrap">${w.walk}/${g.walk} นาที</b></div>`;
}
function exWeekCard(mon) {
  const w = exWeek(mon); const g = db.exGoal; const isNow = mon === mondayOf(todayKey());
  const empty = !w.list.length;
  const others = w.other.length ? `<div class="row" style="gap:10px">${iconBox('spa', 20, 34)}<span class="small">${[...new Set(w.other.map((x) => x.name || EX_NAME[x.type] || 'อื่นๆ'))].map(esc).join(', ')} · ${w.other.length} ครั้ง ✨</span></div>` : '';
  const head = empty && isNow ? `<div class="row" style="gap:12px">${mascot('calm', 52)}<span><b style="font-size:15px;display:block">สัปดาห์นี้ยังไม่ได้ขยับ ไม่เป็นไรนะ</b><span class="small mut">เดิน 20 นาทีก็นับแล้ว · เริ่มใหม่ได้ทุกวัน</span></span></div>`
    : `<div class="row" style="justify-content:space-between"><b style="font-size:15px">ออกกำลัง${isNow ? 'สัปดาห์นี้' : ''}</b><span class="small mut">เป้า เวท ${g.weight} · เดิน ${g.walk} นาที</span></div>`;
  const done = w.weight >= g.weight && w.walk >= g.walk ? '<span class="small" style="text-align:center;font-weight:700;color:#3E7A4E">ครบเป้าสัปดาห์นี้แล้ว เก่งมาก! 🎉</span>' : '';
  return `<div class="card" style="display:flex;flex-direction:column;gap:12px">${head}${exProgress(w)}${others}${done}</div>`;
}
function logExCard(d) {
  const on = exOn(d); const chip = (act, ic, l) => `<button data-act="${act}" data-date="${d}" style="flex:1;height:42px;border-radius:21px;border:1.5px solid #E8E2D0;background:#fff;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:700">${iconBox(ic, 17, 26)}${l}</button>`;
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="row"><b style="flex:1;font-size:15px;white-space:nowrap">ออกกำลัง</b>${on.length ? `<button class="chip" data-act="exManageAt" data-date="${d}">แก้/ลบ</button>` : '<span class="small mut">ยังไม่ได้บันทึก</span>'}</div>
    ${on.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${on.map((w) => `<span class="badge" style="background:#FFE6D6;color:var(--ink);display:inline-flex;align-items:center;gap:4px">${svgI(exIcon(w.type), 14)}${esc(w.name || EX_NAME[w.type])}${w.min ? ' ' + w.min + "'" : ''}</span>`).join('')}</div>` : ''}
    <div class="row" style="gap:8px">${chip('exWeight', 'dumbbell', 'เวท')}${chip('exWalk', 'shoe', 'เดินลู่')}${chip('exOther', 'spa', 'อื่นๆ')}</div></div>`;
}
function trendOf(field) {
  const all = bodySeries(field); if (all.length < 3) return null;
  const lastD = all[all.length - 1].date; let pts = all.filter((b) => daysBetween(b.date, lastD) <= 28);
  if (pts.length < 3) pts = all.slice(-3);
  const t0 = pts[0].date; const xs = pts.map((b) => daysBetween(t0, b.date)); const ys = pts.map((b) => b[field]);
  const span = xs[xs.length - 1]; if (span < 10) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length; const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
  const slope = sxx ? sxy / sxx : 0; const icpt = my - slope * mx;
  const at = (d) => icpt + slope * daysBetween(t0, d);
  const when = (v) => (slope < -0.005 && at(lastD) > v ? addDays(lastD, Math.round((at(lastD) - v) / -slope)) : null);
  return { slope, perWeek: slope * 7, at, when, t0, lastD, pts: all };
}
const thMonth = (d) => { const dt = parseKey(d); const m = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][dt.getMonth()]; return dt.getDate() + ' ' + m; };
function trendChart(field, goal, opt) {
  const T = trendOf(field); const pts = bodySeries(field); if (!pts.length) return '';
  const W = 330, H = opt.h, L = 6, R = 34, Tp = 14, B = 22;
  const first = pts[0].date; const cur = pts[pts.length - 1][field];
  const goalD = T && goal != null ? T.when(goal) : null;
  const endD = goalD ? addDays(goalD, 4) : addDays(todayKey(), 21);
  const span = Math.max(14, daysBetween(first, endD));
  const vmax = Math.ceil(Math.max(...pts.map((b) => b[field])) + 0.5); const vmin = Math.floor(Math.min(goal ?? cur, ...pts.map((b) => b[field])) - 0.5);
  const X = (d) => L + daysBetween(first, d) / span * (W - L - R); const Y = (v) => Tp + (vmax - v) / (vmax - vmin) * (H - Tp - B);
  let g = '';
  for (let v = vmin + 1; v < vmax; v++) { const isG = v === goal; g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${isG ? '#1FAA9A' : '#EEEAE0'}" stroke-width="${isG ? 2 : 1}" ${isG ? 'stroke-dasharray="4 4"' : ''}/><text x="${W - R + 6}" y="${Y(v) + 4}" font-size="11" font-weight="${isG ? 700 : 500}" fill="${isG ? '#1FAA9A' : '#8A8A8A'}">${v}${isG ? '' : ''}</text>`; }
  const tx = X(todayKey()); g += `<line x1="${tx}" x2="${tx}" y1="${Tp - 6}" y2="${H - B}" stroke="#D8D2BE" stroke-width="1.5" stroke-dasharray="2 3"/><text x="${tx}" y="${H - 6}" font-size="10.5" fill="#5E5E5E" text-anchor="middle">วันนี้</text>`;
  g += `<text x="${L}" y="${H - 6}" font-size="10.5" fill="#8A8A8A">${thMonth(first)}</text>`;
  if (T) {
    const a = T.t0, b = T.lastD; g += `<line x1="${X(a)}" y1="${Y(T.at(a))}" x2="${X(b)}" y2="${Y(T.at(b))}" stroke="${opt.col}" stroke-width="3" stroke-linecap="round"/>`;
    const e = goalD || endD; if (T.slope < 0) g += `<line x1="${X(b)}" y1="${Y(T.at(b))}" x2="${X(e)}" y2="${Y(T.at(e))}" stroke="${opt.col}" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>`;
    for (let v = Math.ceil(Math.min(cur, T.at(b)) - 1e-9) - 1; v > (goal ?? vmin) - 0.5 && v > vmin; v--) { const d = T.when(v); if (!d || d > e) break; g += `<circle cx="${X(d)}" cy="${Y(v)}" r="4.5" fill="#fff" stroke="${opt.col}" stroke-width="2.5"/>`; }
    if (goalD) g += `<circle cx="${X(goalD)}" cy="${Y(goal)}" r="8" fill="#1FAA9A" stroke="#1F1F1F" stroke-width="2"/><path d="M${X(goalD) - 3.5} ${Y(goal)} l2.5 2.5 l4.5 -5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
  }
  pts.forEach((p) => { g += `<circle cx="${X(p.date)}" cy="${Y(p[field])}" r="5" fill="${opt.col}" stroke="#1F1F1F" stroke-width="2"/>`; });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="กราฟ${opt.name}">${g}</svg>`;
}
const ASK_IC = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5C4 4.1 5.1 3 6.5 3h11C18.9 3 20 4.1 20 5.5v8c0 1.4-1.1 2.5-2.5 2.5H10l-4.5 4v-4H6.5C5.1 16 4 14.9 4 13.5z" fill="#F2B49B" stroke="#1F1F1F" stroke-width="1.5" stroke-linejoin="round"/><circle cx="8.6" cy="9.6" r="1.2" fill="#1F1F1F"/><circle cx="12" cy="9.6" r="1.2" fill="#1F1F1F"/><circle cx="15.4" cy="9.6" r="1.2" fill="#1F1F1F"/></svg>';
const ASK_MOON = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="#B3A6F2" stroke="#1F1F1F" stroke-width="1.4" stroke-linejoin="round"/><circle cx="17.5" cy="7" r="1" fill="#FFD000"/></svg>';
const ASK_CHIPS = [['หิวมาก', 'main'], ['อยากกินของหวาน', 'cake'], ['กินเกินไปแล้ว', 'snack'], ['ไม่อยากออกกำลัง', 'dumbbell'], ['เหนื่อย ล้า', 'spa'], ['นอนน้อย', 'moon']];
const ASK_SHORT = { 'อยากกินของหวาน': 'อยากของหวาน', 'ไม่อยากออกกำลัง': 'ขี้เกียจออก', 'กินเกินไปแล้ว': 'กินเกินแล้ว' };
function weekReview(mon) {
  const k = todayKey(); const days = [...Array(7)].map((_, i) => addDays(mon, i)).filter((d) => d < k && d >= db.profile.startDate);
  const full = days.filter((d) => entriesOn(d).length); if (full.length < 3) return null;
  const g = goalOf(k); const avg = (f) => full.reduce((a, d) => a + totals(d)[f], 0) / full.length;
  const ak = avg('k'), ap = avg('p'), af = avg('f'); const inT = full.filter((d) => totals(d).k <= okOf(d)).length;
  const wd = full.filter((d) => parseKey(d).getDay() % 6 !== 0), we = full.filter((d) => parseKey(d).getDay() % 6 === 0);
  const av = (a) => (a.length ? a.reduce((x, d) => x + totals(d).k, 0) / a.length : null);
  const wk = exWeek(mon); const exMin = wk.list.reduce((a, w) => a + (w.min || 0), 0); const goalMin = db.exGoal.weight * 60 + db.exGoal.walk; const exPct = Math.max(exMin / goalMin, wk.moved / 4);
  const T = trendOf('weight'); const pT = proteinTarget();
  const kOk = Math.round(ak) <= okOf(k) ? 2 : Math.round(ak) <= okOf(k) + 150 ? 1 : 0; const tOk = inT / full.length >= 0.65 ? 2 : inT / full.length >= 0.45 ? 1 : 0; const eOk = exPct >= 0.9 ? 2 : exPct >= 0.5 ? 1 : 0;
  const score = kOk + tOk + eOk; const level = score >= 5 ? ['ดีมาก', 'yay', '#E4F4E8', '#2F7A4A'] : score >= 4 ? ['ดี', 'happy', '#FFF6CF', '#8A6D00'] : score >= 2 ? ['พอใช้', 'calm', '#FFF0DE', '#A0611E'] : ['เริ่มหลุด', 'calm', '#FFE9DE', '#B0532E'];
  const rows = [
    [kOk, 'main', 'กินเฉลี่ย ' + fmt(Math.round(ak)) + ' kcal', kOk === 2 ? 'อยู่ในเป้า' : kOk === 1 ? 'เกินนิดหน่อย' : 'เกินไปเยอะ'],
    [tOk, 'flame', 'อยู่ในเป้า ' + inT + '/' + full.length + ' วัน', tOk === 2 ? 'สม่ำเสมอ' : tOk === 1 ? 'ครึ่งต่อครึ่ง' : 'หลุดบ่อย'],
    [ap >= pT ? 2 : ap >= pT * 0.85 ? 1 : 0, 'chicken', 'โปรตีนเฉลี่ย ' + Math.round(ap) + ' g', ap >= pT ? 'ถึงเป้า' : 'ขาดอีก ' + Math.round(pT - ap) + ' g'],
    [af >= FIBER ? 2 : af >= FIBER * 0.75 ? 1 : 0, 'veg', 'ไฟเบอร์เฉลี่ย ' + Math.round(af) + ' g', af >= FIBER ? 'ถึงเป้า' : 'ขาดอีก ' + Math.round(FIBER - af) + ' g'],
    [eOk, 'dumbbell', 'เวท ' + wk.weight + '/' + db.exGoal.weight + ' · เดิน ' + wk.walk + '/' + db.exGoal.walk + "'", eOk === 2 ? 'ขยับ ' + wk.moved + ' วัน · ' + fmt(exMin) + "'" : 'ขยับ ' + wk.moved + ' วัน'],
  ];
  if (T) { const pw = -T.perWeek; rows.push([pw >= 0.25 && pw <= 1 ? 2 : pw > 1 ? 1 : 1, 'scale', 'น้ำหนัก ' + (T.perWeek < 0 ? '−' : '+') + r1(Math.abs(T.perWeek)) + ' kg/สัปดาห์', pw > 1 ? 'ลดเร็วไปนิด' : pw >= 0.25 ? 'กำลังดี' : 'ทรงตัว']); }
  const acts = [];
  if (pw_fast(T)) acts.push(['main', 'กินเพิ่มวันละ ~150 kcal', 'น้ำหนักลดเร็วเกิน 1 kg/สัปดาห์ ช้าลงนิดจะยั่งยืนกว่า']);
  if (kOk === 0) acts.push(['spa', 'ลองสัปดาห์พักเครื่อง', 'สัปดาห์นี้หิวจนเกินเป้าบ่อย พักสัก 7 วันแล้วค่อยกลับมา']);
  if (tOk === 0) acts.push(['flame', 'วางมื้อหลักไว้ล่วงหน้าทุกเช้า', 'สัปดาห์นี้หลุดเป้าหลายวัน รู้ก่อนว่าจะกินอะไรช่วยได้มาก']);
  if (eOk < 2) acts.push(['dumbbell', 'ล็อกวันออกกำลังไว้ 4 วัน', 'สัปดาห์นี้ขยับ ' + wk.moved + ' วัน ใส่ปฏิทินไว้ล่วงหน้าจะไม่หลุด']);
  if (af < FIBER * 0.8) acts.push(['veg', 'เพิ่มผักหรือผลไม้วันละ 1 อย่าง', 'ไฟเบอร์ยังขาดราว ' + Math.round(FIBER - af) + ' g/วัน ช่วยให้อิ่มนานขึ้นด้วย']);
  if (ap < pT * 0.85) acts.push(['chicken', 'เพิ่มไข่หรือนมโปรตีนวันละ 1 อย่าง', 'โปรตีนยังขาดราว ' + Math.round(pT - ap) + ' g/วัน']);
  if (we.length && wd.length && av(we) - av(wd) > 150) acts.push(['main', 'คิดมื้อเสาร์อาทิตย์ไว้ก่อน', 'วันหยุดกินมากกว่าวันธรรมดา ~' + fmt(Math.round((av(we) - av(wd)) / 10) * 10) + ' kcal']);
  if (wk.walk >= db.exGoal.walk * 1.5) acts.push(['shoe', 'เดินลู่แค่ให้ครบเป้าพอ', 'เดินเกินเป้าไปเยอะ ทำให้หิวง่ายขึ้นโดยไม่ช่วยเพิ่มมาก']);
  const act = acts[0] || ['flame', 'ทำแบบเดิมต่อเลย', 'ทุกอย่างอยู่ในเกณฑ์ดี ไม่ต้องเปลี่ยนอะไร'];
  const kcalS = Math.min(kOk, tOk); const wS = T ? (-T.perWeek >= 0.25 && -T.perWeek <= 1 ? 2 : 1) : null;
  return { level, rows, act, stat: [['main', 'การกิน', kcalS], ['dumbbell', 'ออกกำลัง', eOk], ['scale', 'น้ำหนัก', wS]], n: full.length };
}
const pw_fast = (T) => T && -T.perWeek > 1;
function reviewCard(mon) {
  const r = weekReview(mon); if (!r) return '';
  const [lv, mood, bg, ink] = r.level; const isNow = mon === mondayOf(todayKey());
  const C = { 2: ['#E4F4E8', '#6BC48A', 'ดี'], 1: ['#FFF4D6', '#F2C14E', 'พอใช้'], 0: ['#FFE9DE', '#F08A6C', 'ต้องดู'] };
  const st = r.stat.filter((x) => x[2] != null).map(([ic, l, v]) => { const [b, c, t] = C[v]; return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px"><span style="position:relative;width:52px;height:52px;border-radius:26px;background:${b};box-shadow:inset 0 0 0 3px ${c};display:flex;align-items:center;justify-content:center">${svgI(ic, 28)}</span><span style="font-size:12px;font-weight:700">${l}</span><span style="font-size:11px;color:var(--mut);margin-top:-4px">${t}</span></div>`; }).join('');
  const [aic, at, aw] = r.act;
  return `<div class="card" style="display:flex;flex-direction:column;gap:14px;background:#FFFDF6">
    <div class="row" style="gap:12px">${mascot(mood, 50)}<b style="flex:1;font-size:21px;line-height:1.3">${isNow ? 'สัปดาห์นี้' : mon === addDays(mondayOf(todayKey()), -7) ? 'สัปดาห์ที่แล้ว' : 'สัปดาห์นั้น'} <span style="background:linear-gradient(transparent 58%, ${bg === '#FFF6CF' ? '#FFE066' : bg} 58%);padding:0 3px;color:${ink}">${lv}</span></b></div>
    <div class="row" style="gap:6px">${st}</div>
    <div style="background:#FFF6CF;border-radius:20px;padding:14px;box-shadow:0 4px 0 #F2DE85;display:flex;flex-direction:column;gap:8px">
      <span style="font-size:12px;font-weight:700;color:#8A6D00">${isNow || mon === addDays(mondayOf(todayKey()), -7) ? (isNow ? 'สัปดาห์หน้า' : 'สัปดาห์นี้') : 'สัปดาห์ถัดไป'} ทำแค่อย่างเดียว</span>
      <div class="row" style="gap:12px"><span class="ic" style="width:46px;height:46px;border-radius:23px;background:#fff;flex-shrink:0">${svgI(aic, 28)}</span><span style="flex:1"><b style="font-size:17px;display:block;line-height:1.3">${at}</b><span class="small mut" style="line-height:1.45">${aw}</span></span></div></div>
    <button data-act="reviewMore" style="border:none;background:none;padding:0;font-size:12px;color:var(--mut);text-decoration:underline;align-self:center">${S.reviewMore ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'}</button>
    ${S.reviewMore ? `<div style="display:flex;flex-direction:column;background:#fff;border-radius:18px;padding:4px 12px">${r.rows.map(([v, ic, a, b], i) => `<div class="row" style="gap:10px;padding:8px 0;${i ? 'border-top:1px solid #F4F0E6' : ''}">${svgI(ic, 20)}<span style="flex:1;font-size:13px;font-weight:600">${a}</span><span style="font-size:12px;color:var(--mut);white-space:nowrap">${b}</span><span style="width:9px;height:9px;border-radius:5px;background:${C[v][1]}"></span></div>`).join('')}</div>` : ''}</div>`;
}
function weekText() {
  const k = todayKey(); const mon = parseKey(k).getDay() === 1 ? addDays(mondayOf(k), -7) : mondayOf(k); const end = addDays(mon, 6);
  const days = [...Array(7)].map((_, i) => addDays(mon, i)).filter((d) => d <= k && d >= db.profile.startDate);
  const nm = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']; const pT = proteinTarget(); const L = [];
  L.push('ข้อมูลจากแอป NoNeang ของฉัน · สรุปสัปดาห์ ' + thMonth(mon) + ' – ' + thMonth(end), '');
  L.push('เป้า: กิน ' + fmt(db.profile.flatGoal || 1500) + ' kcal/วัน (ไม่เกิน ' + fmt((db.profile.flatGoal || 1500) + 100) + ' ถือว่าโอเค) · โปรตีน ' + pT + ' g · ไฟเบอร์ ' + FIBER + ' g · เวท ' + db.exGoal.weight + ' ครั้ง + เดินลู่ ' + db.exGoal.walk + ' นาที/สัปดาห์', '');
  L.push('รายวัน');
  days.forEach((d) => { const t = totals(d); const ex = exOn(d).map((w) => (w.name || EX_NAME[w.type]) + (w.min ? ' ' + w.min + "'" : '')).join(' + ');
    L.push(nm[parseKey(d).getDay()] + ' ' + thMonth(d) + ': ' + (entriesOn(d).length ? fmt(t.k) + ' kcal · P ' + Math.round(t.p) + ' · F ' + Math.round(t.f) : 'ไม่ได้จด') + (db.dayStatus[d] === 'special' ? ' (มื้อพิเศษ)' : '') + (d === k ? ' (วันนี้ ยังไม่จบวัน)' : '') + (ex ? ' · ' + ex : '') + (periodDays().has(d) ? ' · มีประจำเดือน' : '') + (breakOn(d) ? ' · พักเครื่อง' : '')); });
  const full = days.filter((d) => d < k && entriesOn(d).length); const avg = (f) => (full.length ? full.reduce((a, d) => a + totals(d)[f], 0) / full.length : 0);
  const wd = full.filter((d) => parseKey(d).getDay() % 6 !== 0), we = full.filter((d) => parseKey(d).getDay() % 6 === 0); const av = (a) => (a.length ? Math.round(a.reduce((x, d) => x + totals(d).k, 0) / a.length) : null);
  const pm = addDays(mon, -7); const prev = [...Array(7)].map((_, i) => addDays(pm, i)).filter((d) => entriesOn(d).length); const pav = av(prev);
  const wk = exWeek(mon);
  L.push('', 'สรุป');
  L.push('kcal เฉลี่ย ' + fmt(Math.round(avg('k'))) + '/วัน' + (pav ? ' (สัปดาห์ก่อน ' + fmt(pav) + ')' : '') + ' · ในเป้า ' + full.filter((d) => totals(d).k <= okOf(d)).length + '/' + full.length + ' วัน');
  if (wd.length && we.length) L.push('วันธรรมดาเฉลี่ย ' + fmt(av(wd)) + ' · เสาร์อาทิตย์ ' + fmt(av(we)));
  L.push('โปรตีนเฉลี่ย ' + Math.round(avg('p')) + ' g (ถึงเป้า ' + full.filter((d) => totals(d).p >= pT).length + ' วัน) · ไฟเบอร์เฉลี่ย ' + Math.round(avg('f')) + ' g');
  L.push('ออกกำลัง: เวท ' + wk.weight + '/' + db.exGoal.weight + ' · เดินลู่ ' + wk.walk + '/' + db.exGoal.walk + ' นาที' + (wk.other.length ? ' · อื่นๆ ' + wk.other.length + ' ครั้ง' : ''));
  const w = bodySeries('weight'); const T = trendOf('weight'); const ws = bodySeries('waist');
  L.push('น้ำหนัก: ' + (w.length ? w.slice(-4).map((b) => thMonth(b.date) + ' ' + b.weight).join(' → ') : 'ยังไม่ได้ชั่ง') + (T ? ' · แนวโน้ม ' + (T.perWeek < 0 ? '−' : '+') + r1(Math.abs(T.perWeek)) + ' kg/สัปดาห์' + (T.when(db.profile.goalWeight || 70) ? ' · คาดถึง ' + (db.profile.goalWeight || 70) + ' kg ราว ' + thMonth(T.when(db.profile.goalWeight || 70)) : '') : ''));
  if (ws.length) L.push('รอบเอว: ' + ws.slice(-3).map((b) => thMonth(b.date) + ' ' + b.waist).join(' → ') + ' cm');
  L.push('คุมมา ' + (daysBetween(db.profile.startDate, k) + 1) + ' วัน · หญิง ' + ageOf(db.profile.birth) + ' ปี ' + db.profile.height + ' cm');
  L.push('', 'ช่วยประเมินสัปดาห์นี้ให้หน่อย: โดยรวมดี / พอใช้ / เริ่มหลุด · อะไรทำได้ดี · ควรปรับอะไร 1–2 ข้อสำหรับสัปดาห์หน้า (ขอแบบไม่กดดัน)');
  return L.join('\n');
}
function askText(extra) {
  const k = todayKey(); const t = totals(k); const pT = proteinTarget(); const mon = mondayOf(k); const wk = exWeek(mon);
  const lines = [];
  const thW = (d) => ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][parseKey(d).getDay()] + ' ' + thMonth(d);
  lines.push('ข้อมูลจากแอป NoNeang ของฉัน', '', 'วันนี้ ' + thW(k) + (new Date().getHours() ? ' · ' + String(new Date().getHours()).padStart(2, '0') + ':' + String(new Date().getMinutes()).padStart(2, '0') + ' น.' : ''));
  lines.push('กินไป ' + fmt(t.k) + '/' + fmt(goalOf(k)) + ' kcal · โปรตีน ' + Math.round(t.p) + '/' + pT + ' g · ไฟเบอร์ ' + Math.round(t.f) + '/' + FIBER + ' g');
  const bySlot = SLOTS.map((s) => { const es = entriesOn(k).filter((e) => e.slot === s.id); return es.length ? s.name + ': ' + es.map((e) => e.name + (e.qty && e.qty !== 1 ? ' ×' + e.qty : '')).join(', ') : null; }).filter(Boolean);
  if (bySlot.length) lines.push('กินอะไรไปแล้ว — ' + bySlot.join(' · '));
  const exT = exOn(k); lines.push('ออกกำลังวันนี้: ' + (exT.length ? exT.map((w) => (w.name || EX_NAME[w.type]) + (w.min ? ' ' + w.min + ' นาที' : '')).join(', ') : 'ยังไม่ได้ออก'));
  let streak = 0; for (let d = k; exOn(d).some((w) => w.type === 'walk'); d = addDays(d, -1)) streak++;
  const walkDays = new Set(wk.list.filter((w) => w.type === 'walk').map((w) => w.date)).size;
  const doneDays = [...Array(7)].map((_, i) => addDays(mon, i)).filter((d) => d < k && entriesOn(d).length); const avg = doneDays.length ? Math.round(doneDays.reduce((a, d) => a + totals(d).k, 0) / doneDays.length) : null;
  lines.push('', 'สัปดาห์นี้ (' + thMonth(mon) + ' – ' + thMonth(addDays(mon, 6)) + ')');
  lines.push('เวท ' + wk.weight + '/' + db.exGoal.weight + ' ครั้ง · เดินลู่ ' + wk.walk + '/' + db.exGoal.walk + ' นาที (' + walkDays + ' วัน' + (streak >= 2 ? ', ติดกัน ' + streak + ' วันล่าสุด' : '') + ')' + (wk.other.length ? ' · อื่นๆ ' + wk.other.length + ' ครั้ง' : ''));
  if (avg) lines.push('kcal เฉลี่ย ' + fmt(avg) + '/วัน');
  const w = bodySeries('weight'); const st = db.profile.startDate; const pn = periodNow(); const br = breakOn();
  lines.push('', 'ภาพรวม');
  lines.push('คุมมา ' + (daysBetween(st, k) + 1) + ' วัน' + (w.length ? ' · น้ำหนัก ' + w[w.length - 1].weight + ' kg (' + (w[w.length - 1].weight - w[0].weight <= 0 ? '−' : '+') + r1(Math.abs(w[w.length - 1].weight - w[0].weight)) + ' kg)' : '') + ' · เป้า ' + (db.profile.goalWeight || 70) + ' kg');
  lines.push((pn ? 'ประจำเดือนวันที่ ' + pn.day : 'ไม่ได้มีประจำเดือน') + (br ? ' · อยู่ในสัปดาห์พักเครื่อง วันที่ ' + br.day : ''));
  lines.push('ข้อมูลตัว: หญิง ' + ageOf(db.profile.birth) + ' ปี · ' + db.profile.height + ' cm · เป้ากิน ' + fmt(db.profile.flatGoal || 1500) + ' kcal/วัน');
  lines.push('', 'ตอนนี้: ' + (extra || '…'), '', 'ช่วยแนะนำหน่อยว่าควรทำยังไงดี');
  return lines.join('\n');
}
function goalCard() {
  const goal = db.profile.goalWeight || 70; const T = trendOf('weight'); const w = bodySeries('weight'); const cur = w.length ? w[w.length - 1].weight : null;
  if (!T && !(cur != null && cur <= goal)) return '';
  const gd = T ? T.when(goal) : null; const st = db.profile.startDate;
  const logged = Object.keys(db.dayStatus).filter((d) => d >= st && LOGGED(d)).length; const wo = (db.workouts || []).filter((x) => x.date >= st).length;
  let head;
  if (cur != null && cur <= goal) head = `<b style="font-size:20px">ถึง ${goal} kg แล้ว</b>`;
  else if (gd) head = `<span class="small mut">ถึง ${goal} kg ราว</span><b style="font-size:26px;display:block;line-height:1.2"><span style="background:linear-gradient(transparent 58%, #FFE066 58%);padding:0 3px">${thMonth(gd)}</span></b><span class="small mut">ลดอาทิตย์ละ ${r1(-T.perWeek)} kg · เหลืออีก ${r1(cur - goal)} kg</span>`;
  else if (T) head = `<b style="font-size:17px;display:block">น้ำหนักทรงตัวมาสักพัก</b><span class="small mut">เป็นเรื่องปกติ ดูรอบเอวประกอบได้</span>`;
  else { const need = Math.max(1, 3 - w.length); const span = w.length ? daysBetween(w[0].date, w[w.length - 1].date) : 0; const wait = w.length && span < 10 ? addDays(w[0].date, 10) : null;
    head = `<b style="font-size:17px;display:block">ยังบอกวันถึงเป้าไม่ได้</b><span class="small mut">ชั่งเพิ่มอีก ${need} ครั้ง${wait && wait > todayKey() ? ' (ครั้งสุดท้ายหลัง ' + thMonth(wait) + ')' : ''} แล้วจะเห็นวันที่</span>`; }
  const next = T && cur > goal ? Math.ceil(Math.min(cur, T.at(T.lastD)) - 1e-9) - 1 : null; const nd = next != null ? T.when(next) : null;
  const WT = trendOf('waist'); const ws = bodySeries('waist'); const wcur = ws.length ? ws[ws.length - 1].waist : null; const wnext = WT && wcur != null ? Math.ceil(Math.min(wcur, WT.at(WT.lastD)) - 1e-9) - 1 : null; const wnd = wnext != null ? WT.when(wnext) : null;
  const pill = (bg, ink, ic, t1, t2) => `<div style="flex:1;background:${bg};border-radius:16px;padding:9px 10px;display:flex;align-items:center;gap:8px;min-width:0">${svgI(ic, 22)}<span style="min-width:0"><b style="font-size:13px;color:${ink};display:block">${t1}</b><span style="font-size:11px;color:var(--mut)">${t2}</span></span></div>`;
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px;background:#FFFDF6">
    <div class="row" style="gap:10px;align-items:flex-start"><span style="flex:1">${head}</span><button class="chip" data-act="sheet" data-type="goalW" style="flex-shrink:0">เป้า ${goal} kg</button></div>
    ${trendChart('weight', goal, { h: 170, col: '#FFC21A', name: 'น้ำหนัก' })}
    <div class="row" style="gap:8px">${nd ? pill('#FFF6CF', '#8A6D00', 'scale', 'ต่อไป ' + next + ' kg', 'ราว ' + thMonth(nd)) : ''}${ws.length ? pill('#EEEBFC', '#5B4FCF', 'tape', 'รอบเอว ' + wcur + ' cm', wnd ? wnext + ' cm ราว ' + thMonth(wnd) : (ws.length > 1 ? (ws[ws.length - 1].waist - ws[0].waist <= 0 ? '▼ ' : '▲ ') + r1(Math.abs(ws[ws.length - 1].waist - ws[0].waist)) + ' cm จากครั้งแรก' : 'วัดอีกครั้งเพื่อเทียบ')) : ''}</div>
    ${ws.length >= 2 ? `<div style="border-top:1px solid #F2EEE6;padding-top:8px"><span class="small" style="font-weight:700;color:#5B4FCF">รอบเอว</span>${trendChart('waist', null, { h: 96, col: '#B3A6F2', name: 'รอบเอว' })}</div>` : ''}
    <span class="small mut" style="text-align:center;font-size:11px">เริ่ม ${thDate(st)} · จดครบ ${logged} วัน · ออกกำลัง ${wo} ครั้ง</span></div>`;
}
function sinceCard() {
  const st = db.profile.startDate; const t = todayKey(); const days = daysBetween(st, t) + 1;
  const logged = Object.keys(db.dayStatus).filter((d) => d >= st && LOGGED(d)).length;
  const w = bodySeries('weight'); const ws = bodySeries('waist');
  const dw = w.length > 1 ? w[w.length - 1].weight - w[0].weight : null; const dws = ws.length > 1 ? ws[ws.length - 1].waist - ws[0].waist : null;
  const wo = (db.workouts || []).filter((x) => x.date >= st); const walkMin = wo.filter((x) => x.type === 'walk').reduce((a, x) => a + (x.min || 0), 0);
  const P = { y: ['#FFF6CF', '#F2DE85', '#8A6D00'], g: ['#E4F4E8', '#B5DCC0', '#2F7A4A'], o: ['#FFE9DE', '#F5C4AC', '#B0532E'], b: ['#E4F0FC', '#B7D3EF', '#2E6AA3'] };
  const chip = (v, unit, c) => v == null ? '' : `<span style="background:#fff;border-radius:10px;padding:2px 7px;font-size:11px;font-weight:700;color:${v <= 0 ? '#2F7A4A' : '#B0532E'}">${v < 0 ? '▼' : v > 0 ? '▲' : '•'} ${r1(Math.abs(v))} ${unit}</span>`;
  const tile = (k, ic, label, big, unit, foot, extra = '') => { const [bg, sh, ink] = P[k];
    return `<div style="background:${bg};border-radius:22px;padding:12px 12px 11px;box-shadow:0 4px 0 ${sh};display:flex;flex-direction:column;gap:8px;min-width:0">
      <div class="row" style="gap:8px"><span class="ic" style="width:38px;height:38px;border-radius:19px;background:#fff;flex-shrink:0">${svgI(ic, 24)}</span><span style="font-size:12.5px;font-weight:700;color:${ink}">${label}</span></div>
      <div style="line-height:1"><b style="font-size:30px;letter-spacing:-.5px">${big}</b><span style="font-size:13px;font-weight:600;color:var(--mut)"> ${unit}</span></div>
      ${extra}<span style="margin-top:auto;font-size:11px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${foot}</span></div>`; };
  const pct = Math.round(logged / days * 100);
  const logBar = `<span style="display:block;height:8px;border-radius:4px;background:#fff;overflow:hidden"><span style="display:block;height:100%;width:${pct}%;background:#FFD000;border-radius:4px"></span></span>`;
  const abs = (v) => (v == null ? '–' : (v < 0 ? '−' : v > 0 ? '+' : '') + r1(Math.abs(v)));
  return `<div class="card" style="display:flex;flex-direction:column;gap:14px;background:#FFFDF6">
    <div class="row" style="gap:10px">${mascot('proud', 46)}<span style="flex:1"><b style="font-size:18px;display:block">มาไกลแล้ว <span style="background:linear-gradient(transparent 55%, #FFE066 55%);padding:0 2px">${days} วัน</span></b><span class="small mut">เริ่ม ${thDate(st)} · เก่งมากเลยนะ</span></span></div>
    <div class="grid2" style="gap:10px">
      ${tile('y', 'flame', 'จดครบ', logged, 'วัน', 'จาก ' + days + ' วัน · ' + pct + '%', logBar)}
      ${tile('g', 'scale', 'น้ำหนัก', abs(dw), 'kg', w.length ? w[0].weight + ' → ' + w[w.length - 1].weight + ' kg' : 'ยังไม่ได้ชั่ง')}
      ${tile('o', 'dumbbell', 'ออกกำลัง', wo.length, 'ครั้ง', 'เดินรวม ' + fmt(walkMin) + ' นาที')}
      ${tile('b', 'tape', 'รอบเอว', abs(dws), 'cm', ws.length ? ws[0].waist + ' → ' + ws[ws.length - 1].waist + ' cm' : 'ยังไม่ได้วัด')}
    </div></div>`;
}
function realTDEE() {
  const st = db.profile.startDate; const t = todayKey(); const T = trendOf('weight'); if (!T) return null;
  const from = addDays(t, -42) > st ? addDays(t, -42) : st;
  const ds = Object.keys(db.dayStatus).filter((d) => d >= from && d < t && LOGGED(d) && entriesOn(d).length); if (ds.length < 14) return { need: 14 - ds.length };
  const intake = ds.reduce((a, d) => a + totals(d).k, 0) / ds.length;
  const tdee = intake - T.slope * 7700; const weeks = daysBetween(st, t) / 7;
  return { tdee: Math.round(tdee / 10) * 10, intake: Math.round(intake), weeks, firm: weeks >= 6, firmOn: addDays(st, 42), formula: Math.round(baseTDEE(db.profile) / 10) * 10, perWeek: T.perWeek };
}
function tdeeCard() {
  const r = realTDEE(); if (!r) return '';
  if (r.need) return '';
  const lo = Math.min(r.formula, r.tdee) - 200, hi = Math.max(r.formula, r.tdee) + 200; const X = (v) => ((v - lo) / (hi - lo) * 100).toFixed(1);
  const sugg = Math.round((r.tdee - 550) / 50) * 50;
  return `<div class="card" style="display:flex;flex-direction:column;gap:12px;background:#FFFDF6">
    <div class="row" style="gap:10px;align-items:flex-start">${iconBox('flame', 24, 44)}<span style="flex:1"><span class="small mut">ร่างกายคุณใช้พลังงานจริงราว</span><b style="display:block;font-size:28px;line-height:1.15"><span style="background:linear-gradient(transparent 58%, #FFE066 58%);padding:0 3px">${fmt(r.tdee)}</span> <span style="font-size:14px;color:var(--mut);font-weight:600">kcal/วัน</span></b></span>
      <span style="flex-shrink:0;font-size:11px;font-weight:700;border-radius:10px;padding:3px 8px;${r.firm ? 'background:#E4F4E8;color:#2F7A4A' : 'background:#F4F4F2;color:#5E5E5E'}">${r.firm ? 'ค่อนข้างแม่น' : 'ยังหยาบ'}</span></div>
    <div style="position:relative;height:46px;margin:0 6px">
      <span style="position:absolute;left:0;right:0;top:20px;height:6px;border-radius:3px;background:#F1EDE2"></span>
      <span style="position:absolute;left:${X(r.formula)}%;top:12px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px"><span style="width:4px;height:22px;border-radius:2px;background:#C9C3B3"></span><span style="font-size:10.5px;color:var(--mut);white-space:nowrap">สูตร (ไม่นับออกกำลัง) ${fmt(r.formula)}</span></span>
      <span style="position:absolute;left:${X(r.tdee)}%;top:8px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px"><span style="width:18px;height:18px;border-radius:9px;background:#FFC21A;border:2.5px solid #1F1F1F;margin-top:3px"></span><span style="font-size:10.5px;font-weight:700;white-space:nowrap">ตัวจริงคุณ</span></span>
    </div>
    <span class="small" style="line-height:1.55;color:var(--mut)">จากที่กินจริงเฉลี่ย ${fmt(r.intake)} kcal และน้ำหนักลด ${r1(-r.perWeek)} kg/อาทิตย์</span>
    ${r.firm ? `<div class="row" style="gap:8px;background:#FFF6CF;border-radius:16px;padding:10px 12px"><span style="flex:1;font-size:13px;line-height:1.5">อยากลดอาทิตย์ละ 0.5 kg<br><b>กินราว ${fmt(sugg)} kcal/วัน</b></span><button class="chip" data-act="flatGoalSet" data-v="${sugg}" style="background:#fff">ใช้เป้านี้</button></div>`
      : `<span style="font-size:12px;background:#F6F6F4;border-radius:14px;padding:9px 12px;line-height:1.5">ช่วงแรกน้ำหนักที่ลดมีน้ำปนเยอะ ตัวเลขจะนิ่งขึ้นราว <b>${thMonth(r.firmOn)}</b> ถึงตอนนั้นจะบอกว่าควรกินเท่าไหร่</span>`}</div>`;
}
function breakCard() {
  const b = breakOn(); const base = db.profile.flatGoal || 1500;
  if (b) return `<div class="card" style="display:flex;flex-direction:column;gap:10px;background:#EEF6FF"><div class="row" style="gap:10px">${iconBox('palm', 30, 48)}<span style="flex:1"><b style="font-size:16px;display:block">พักเครื่อง วันที่ ${b.day}/${b.days || 7}</b><span class="small mut">เป้า ${fmt(base + BREAK_ADD)} ถึง ${thDate(b.end)} แล้วกลับเป็น ${fmt(base)} เอง</span></span></div>
    <div style="display:flex;gap:4px">${[...Array(b.days || 7)].map((_, i) => `<span style="flex:1;height:8px;border-radius:4px;background:${i < b.day ? '#4AA8E0' : '#DCEEFB'}"></span>`).join('')}</div>
    <button class="link" data-act="breakStop" style="align-self:center">จบก่อนกำหนด</button></div>`;
  const last = db.dietBreak && (db.dietBreak.end || db.dietBreak.start); const since = daysBetween(last || db.profile.startDate, todayKey()); const ready = since >= 27;
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="gap:10px">${iconBox('umbrella', 30, 48)}<span style="flex:1"><b style="font-size:16px;display:block">สัปดาห์พักเครื่อง</b><span class="small mut">กินระดับคงน้ำหนัก ${fmt(base + BREAK_ADD)} kcal 7 วัน · ยังจดและออกกำลังตามปกติ</span></span></div>
    <span class="small" style="line-height:1.5;color:#3E6A93">${ready ? 'คุมมาครบ 4 สัปดาห์แล้ว พักได้เลย ✓' : 'แนะนำทุก 4 สัปดาห์ · อีก ' + (27 - since) + ' วัน'}</span>
    <button class="btn ${ready ? '' : 'w'}" data-act="breakStart">เริ่มพัก 7 วัน</button></div>`;
}
function dexList(k, key) { return key.startsWith('o:') ? exOn(k).filter((w) => w.id === key.slice(2)) : exOn(k).filter((w) => w.type === key); }
function exLog(type, extra = {}) {
  const w = { id: uid(), userId: db.userId, date: S.exDate || todayKey(), type, createdAt: new Date().toISOString(), schemaVersion: 1, ...extra };
  db.workouts.push(w); save(); S.exDate = null; S.sheet = null; render(); if (S.view === 'log') { toast('จด' + (w.name || EX_NAME[w.type]) + ' ลง' + (w.date === todayKey() ? 'วันนี้' : thDate(w.date))); return; } openSheet({ type: 'exDone', id: w.id });
}
function exDoneMsg(w, wk) {
  const g = db.exGoal; const leftW = g.walk - wk.walk; const leftL = g.weight - wk.weight;
  if (wk.weight >= g.weight && wk.walk >= g.walk) return 'ครบเป้าสัปดาห์นี้แล้ว! 🎉';
  if (w.type === 'walk' && leftW > 0 && leftW <= 45) return 'อีกนิดเดียว! เดินอีก ' + leftW + ' นาทีครบเป้าคาร์ดิโอ';
  if (w.type === 'weight' && leftL === 1) return 'อีก 1 ครั้งครบเป้าเวทสัปดาห์นี้';
  return ['ทุกนาทีนับหมด', 'มาแล้วก็ชนะแล้ว', 'ร่างกายขอบคุณนะ'][wk.list.length % 3];
}

/* ================= render ================= */
const app = document.getElementById('app'); const layer = document.getElementById('layer');
function render() {
  let html = '';
  document.body.classList.toggle('vacay', !!(db && db.profile && breakOn()));
  if (!db) html = vOnboard();
  else html = ({ today: vToday, suggest: vSuggest, pick: vPick, other: vOther, addfood: vAddFood, log: vLog, week: vWeek, weighin: vWeighIn, me: vMe, stickers: vStickers, reward: vReward, recap: vRecap, browse: vBrowse, build: vBuild }[S.view] || vToday)();
  app.innerHTML = html; renderLayer(); renderToast();
  // the iPhone status bar takes the page background, so match it to whatever is at the top of this page
  const hero = document.querySelector('#app .hero'); const bar = hero && hero.getBoundingClientRect().top + window.scrollY < 4 ? getComputedStyle(hero).backgroundColor : '#FFFFFF';
  document.documentElement.style.setProperty('--bar', bar); const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = bar;
  if (S.view === 'today' || !S.view) setTimeout(sleepNag, 900);
}
function renderLayer() { const t = layer.querySelector('.toast'); layer.innerHTML = sheetHtml(); if (t) layer.appendChild(t); renderToast(); }
function renderToast() {
  const old = layer.querySelector('.toast'); if (old) old.remove();
  if (!S.toast) return;
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status');
  d.innerHTML = `<span class="ic" style="width:52px;height:52px;border-radius:18px;background:var(--y)">${mascot(S.toast.mood === 'period' ? 'calm' : S.toast.mood, 48)}</span><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">${S.toast.mood === 'calm' ? 'บันทึกแล้ว ไม่เป็นไรน้า' : S.toast.mood === 'huh' ? 'อุ๊ย' : S.toast.mood === 'period' ? esc(S.toast.msg) : 'เย้ บันทึกแล้ว!'}</b>${S.toast.mood === 'period' ? '<span style="font-size:12px;color:#D6D6D6">กดเลิกทำได้ถ้าพลาด</span>' : `<span style="font-size:12px;color:#D6D6D6">${esc(S.toast.msg)}</span>`}</span>${S.toast.undoId ? '<button data-act="undo" style="height:36px;padding:0 12px;border-radius:18px;border:none;background:#333;color:#FFE680;font-size:13px;font-weight:700">เลิกทำ</button>' : ''}`;
  layer.appendChild(d);
}

/* ================= actions ================= */
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const A = {
  nav: (el) => { if (el.dataset.to === 'suggest') S.comboIdx = 0; if (el.dataset.to === 'pick') S.pick = {}; if (el.dataset.to === 'other') { S.q = ''; S.comp = null; } if (el.dataset.to === 'weighin') S.wi = {}; if (['today', 'week', 'me', 'log'].includes(el.dataset.to)) S.ctx = null; if (el.dataset.to === 'log' && el.closest('nav')) { S.logDate = addDays(todayKey(), -1); S.dex = null; S.dsl = null; } go(el.dataset.to); },
  back: (el) => { const to = el.dataset.to; if (['today', 'week', 'me'].includes(to)) S.ctx = null; go(to); },
  close: () => closeSheet(),
  overlay: (el, ev) => { if (ev.target === el) closeSheet(); },
  sleepOpen: (el) => { S.toast = null; renderToast(); openSleep(el.dataset.d || todayKey()); },
  sleepDay: (el) => { const k = addDays(S.sheet.date, +el.dataset.d); if (k > todayKey() || k < addDays(todayKey(), -13)) return; openSleep(k); },
  sleepStep: (el) => { const f = el.dataset.f; S.sheet[f] = minHm(hmMin(S.sheet[f]) + Number(el.dataset.v)); renderLayer(); },
  sleepWoke: () => { S.sheet.woke = !S.sheet.woke; renderLayer(); },
  sleepSave: () => { const s = S.sheet; db.sleep = db.sleep || {}; db.sleep[s.date] = { bed: s.bed, wake: s.wake, woke: s.woke ? 1 : 0, at: new Date().toISOString() }; save(); closeSheet(); render();
    const left = sleepMissing().length; toast('หลับ ' + durTxt(sleepMin(s)) + (left ? ' · ค้างอีก ' + left + ' คืน' : '')); },
  sleepDel: () => { if (db.sleep) delete db.sleep[S.sheet.date]; save(); closeSheet(); render(); },

  noop: () => {},
  sheet: (el) => { const t = el.dataset.type; const sh = { type: t, id: el.dataset.id }; if (t === 'watch') sh.date = todayKey(); openSheet(sh); },
  skinTap: (el) => { const k = el.dataset.d || todayKey(); if (k > todayKey()) return; const v = el.dataset.v; db.skin = db.skin || []; const e = db.skin.find((x) => x.date === k && x.area === v);
    if (!e) db.skin.push({ id: uid(), date: k, area: v, count: 1, createdAt: new Date().toISOString() });
    else if (e.count < 4) e.count = e.count === 1 ? 2 : 4; else db.skin = db.skin.filter((x) => x !== e);
    save(); render(); },
  openKann: () => { window.open(KANN_URL, '_blank', 'noopener'); },
  logMeal: (el) => { const m = mealFoods().find((x) => x.id === el.dataset.id); const e = addEntry(m); if (e) afterLog([e]); },
  quickLog: (el) => { const f = foodById(el.dataset.id); if (f.kind === 'sized') return openSheet({ type: 'size', id: f.id }); const e = addEntry(f); if (e) afterLog([e]); },
  sizeSheet: (el) => openSheet({ type: 'size', id: el.dataset.id, fromPick: S.view === 'pick' }),
  sizePick: (el) => { S.sheet.grams = Number(el.dataset.g); renderLayer(); },
  sizeQ: (el) => { S.sheet.qty = Math.max(1, (S.sheet.qty ?? 1) + Number(el.dataset.d)); renderLayer(); },
  sizeSave: () => { const s = S.sheet; const f = foodById(s.id); const g = s.customG || s.grams || f.def; const q = s.qty || 1;
    if (s.fromPick) { S.pick[f.id] = q; S.pickG = S.pickG || {}; S.pickG[f.id] = g; closeSheet(); render(); return; }
    const e = addEntry(f, { grams: g * q }); closeSheet(); if (e) afterLog([e]); },
  store: (el) => { S.store = el.dataset.v; S.comboIdx = 0; render(); },
  comboNext: () => { S.comboIdx++; render(); },
  comboEdit: (el) => { const k = (S.ctx && S.ctx.date) || todayKey(); const cs = suggestCombos(k, S.store).combos; const c = cs[S.comboIdx % Math.max(1, cs.length)]; const it = c && c.items[Number(el.dataset.i)]; if (!it) return; if (it.food.kind === 'sized') openSheet({ type: 'size', id: it.food.id }); },
  comboEat: () => { const k = (S.ctx && S.ctx.date) || todayKey(); const s = suggestCombos(k, S.store); const c = s.combos[S.comboIdx % s.combos.length]; const es = c.items.map((i) => addEntry(i.food, i.food.kind === 'sized' ? { grams: i.grams } : { qty: i.qty })).filter(Boolean); afterLog(es); },
  pickAdd: (el) => { const f = foodById(el.dataset.id); if (!f.n && f.kind !== 'sized') return openSheet({ type: 'label', id: f.id }); S.pick[f.id] = (S.pick[f.id] || 0) + 1; render(); },
  pickDec: (el) => { S.pick[el.dataset.id] = Math.max(0, (S.pick[el.dataset.id] || 0) - 1); render(); },
  pickSave: () => { const es = Object.entries(S.pick).filter(([, q]) => q > 0).map(([id, q]) => { const f = foodById(id); return f.kind === 'sized' ? addEntry(f, { grams: ((S.pickG || {})[id] || f.def) * q }) : addEntry(f, { qty: q }); }).filter(Boolean); S.pick = {}; S.pickG = {}; afterLog(es); },
  compQ: (el) => { const p = S.comp.parts[Number(el.dataset.i)]; p.q = Math.max(p.base ? 1 : 0, Math.min(5, p.q + Number(el.dataset.d))); S.comp.override = null; refreshResults(); },
  compAdd: (el) => { const t = TOPPINGS.find((x) => x.name === el.dataset.name); S.comp.parts.push({ ...t, q: 1, extra: true }); S.comp.override = null; refreshResults(); },
  compOverride: () => { S.comp.editing = true; refreshResults(); const i = document.getElementById('comp-ov'); if (i) i.focus(); },
  compOvOk: () => { const v = num((document.getElementById('comp-ov') || {}).value); if (v != null && v > 0) S.comp.override = v; S.comp.editing = false; refreshResults(); },
  compSave: () => { const c = S.comp; const sum = c.parts.reduce((a, p) => ({ k: a.k + p.n.k * p.q, p: a.p + p.n.p * p.q, f: a.f + p.n.f * p.q }), { k: 0, p: 0, f: 0 });
    const k1 = c.override != null ? c.override / c.qty : sum.k; const ratio = sum.k ? k1 / sum.k : 1;
    const base = c.parts.find((p) => p.base); const f = { id: uid(), name: c.name, aliases: [], cat: base && base.icon === 'main' ? 'main' : 'snack', icon: base ? base.icon : 'snack', kind: 'item', unit: 'ชิ้น', n: { k: r1(k1), p: r1(sum.p * ratio), f: r1(sum.f * ratio) }, addon: false, stores: [], src: 'est', userId: db.userId, createdAt: new Date().toISOString() };
    db.foods.push(f); const e = addEntry(f, { qty: c.qty }); S.comp = null; S.q = ''; if (e) afterLog([e]); },
  addFood: (el) => { closeSheet(); S.af = { name: el.dataset.name || '', cat: 'main', unit: 'ชิ้น', k: '', p: '', f: '', src: 'est', addon: false, stores: [], back: S.view === 'me' ? 'me' : 'other' }; go('addfood'); },
  afSet: (el) => { S.af[el.dataset.k] = el.dataset.v; render(); },
  afToggle: () => { S.af.addon = !S.af.addon; render(); },
  afCustomUnit: () => { S.af.unitTyping = true; if (['ทัพพี', 'จาน', 'ถ้วย', 'ชิ้น', 'ฟอง', 'กล่อง', 'แก้ว', 'ซอง', 'กรัม'].includes(S.af.unit)) S.af.unit = ''; render(); setTimeout(() => { const i = document.querySelector('[data-input="af.unit"]'); if (i) i.focus(); }, 30); },
  afStore: (el) => { const v = el.dataset.v; const a = S.af.stores; S.af.stores = a.includes(v) ? a.filter((x) => x !== v) : [...a, v]; render(); },
  afSave: (el) => { const a = S.af; const k = num(a.k); const err = document.getElementById('af-err');
    if (!a.name.trim()) { err.textContent = 'ใส่ชื่อเมนูก่อน'; return; } if (k == null || k <= 0) { err.textContent = 'ใส่ kcal ก่อน (ถ้าไม่รู้ ประมาณเอาได้)'; return; }
    const nn = { k, p: num(a.p) || 0, f: num(a.f) || 0 }; const unit = (a.unit || '').trim() || 'ชิ้น';
    const gg = Math.max(1, num(a.g) || 100); const sc = 100 / gg; const per = { k: nn.k * sc, p: nn.p * sc, f: nn.f * sc };
    const data = unit === 'กรัม' ? { name: a.name.trim(), cat: a.cat, icon: a.icon || CAT_ICON[a.cat], kind: 'sized', unit: 'g', per100: per, def: gg, sizes: [[Math.round(gg / 2), 'ครึ่ง', 'S'], [gg, gg + ' g', 'M'], [Math.round(gg * 1.5), Math.round(gg * 1.5) + ' g', 'L']], addon: a.addon, stores: a.stores, src: a.src }
      : { name: a.name.trim(), cat: a.cat, icon: a.icon || CAT_ICON[a.cat], kind: 'item', unit, n: nn, addon: a.addon, stores: a.stores, src: a.src };
    if (a.group) data.group = a.group;
    let f; if (a.id) { f = foodById(a.id); Object.assign(f, data); } else { f = { id: uid(), aliases: [], userId: db.userId, createdAt: new Date().toISOString(), ...data }; db.foods.push(f); }
    save(); if (a.back === 'build' && !a.id) { trayAdd(f.id); S.bq = ''; toast('ใส่ ' + f.name + ' ในจานแล้ว'); return go('build'); }
    if (el.dataset.eat === '1' && !a.id) { const e = f.kind === 'sized' ? addEntry(f, { grams: f.def }) : addEntry(f); if (e) return afterLog([e]); }
    toast(a.id ? 'แก้ ' + f.name + ' แล้ว' : 'เพิ่ม ' + f.name + ' แล้ว'); go(a.back === 'me' ? 'me' : 'other', { q: '' }); },
  bucketLog: (el) => { const k = el.dataset.k; const v = Number(el.dataset.v); const f = { id: 'bucket-' + k, name: (k === 'out' ? 'มื้อนอกบ้าน ' : 'ขนม ') + el.dataset.n, icon: k === 'out' ? 'main' : 'snack', cat: k === 'out' ? 'main' : 'snack', kind: 'item', unit: 'มื้อ', n: { k: v, p: k === 'out' ? 20 : 4, f: k === 'out' ? 3 : 1 }, src: 'est' }; closeSheet(); const e = addEntry(f); if (e) afterLog([e]); },
  labelSave: () => { const s = S.sheet; const f = foodById(s.id || s.foodId); const k = num(s.k); if (k == null || k <= 0) { document.getElementById('lb-err').textContent = 'ใส่ kcal จากฉลากก่อน'; return; }
    f.n = { k, p: num(s.p) || 0, f: num(s.f) || 0 }; f.src = 'label'; save(); closeSheet(); if (s.thenTray) { trayAdd(f.id); render(); return; } if (s.then) { const e = addEntry(f, s.then); if (e) afterLog([e]); } else render(); },
  key: (el) => { let v = S.sheet.v ?? String(activeOf(S.sheet.date) || ''); v = el.dataset.v === '⌫' ? v.slice(0, -1) : (v + el.dataset.v).replace(/^0+/, '').slice(0, 4); S.sheet.v = v; renderLayer(); },
  watchSave: () => { const v = Number(S.sheet.v ?? activeOf(S.sheet.date)) || 0; db.activity[S.sheet.date] = v; save(); closeSheet(); render(); },
  protKg: (el) => { db.profile.protPerKg = Number(el.dataset.v); save(); renderLayer(); render(); },
  watchPct: (el) => { db.profile.watchPct = Number(el.dataset.v); save(); renderLayer(); render(); },
  openLog: (el) => { S.logDate = el.dataset.date; go('log'); },
  homeSlotPick: (el) => { setHomeSlot(el.dataset.v); render(); },
  costumePick: (el) => { db.costume = el.dataset.v; save(); closeSheet(); render(); },
  mealFold: (el) => { const id = el.dataset.k; S.mopen = { ...S.mopen, [id]: !(S.mopen || {})[id] }; render(); },
  openBuild: () => { S.tray = []; S.bq = ''; S.bslot = homeSlot(); S.bdate = null; S.bback = 'today'; go('build'); },
  partAdd: (el) => { const id = el.dataset.id; const x = recentParts(8).find((p) => p.id === id); S.tray = S.tray || []; const i = S.tray.findIndex((t) => t.foodId === id); if (i >= 0) S.tray.splice(i, 1); else if (x) S.tray.push({ foodId: id, qty: x.qty, grams: x.grams }); render(); },
  manyAdd: () => { const hit = parseMany(S.bq || '').filter((m) => m.f); hit.forEach((m) => ensureFood(m.f)); S.tray = [...(S.tray || []), ...hit.filter((m) => m.f.kind === 'sized' || nutr(m.f)).map((m) => m.t)]; S.bq = ''; render(); },
  pastPick: (el) => { const m = pastMeals().find((x) => x.date === el.dataset.d && x.slot === el.dataset.slot); if (!m) return; S.tray = m.es.map((e) => { const f = e.foodId ? resolveFood(e.foodId) : null; const same = f && (f.kind === 'sized' ? e.grams : nutr(f)); const id = same ? f.id : 'entry:' + e.id; const x = resolveFood(id); return { foodId: id, qty: x.kind === 'sized' ? 1 : same ? e.qty || 1 : entryQty(e), grams: x.kind === 'sized' ? e.grams || x.def : null }; }); closeSheet(); render(); },
  trayAdd: (el) => { trayAdd(el.dataset.id); render(); const i = document.getElementById('bq'); },
  dbTray: (el) => { let f = foodById(el.dataset.id); if (!f) { const d = FOOD_DB.find((x) => x.id === el.dataset.id); f = { ...JSON.parse(JSON.stringify(d)), addon: false, userId: db.userId }; db.foods.push(f); save(); } trayAdd(f.id); S.bq = ''; render(); },
  trayQ: (el) => { const t = S.tray[Number(el.dataset.i)]; const f = resolveFood(t.foodId); const d = Number(el.dataset.d);
    if (f.kind === 'sized') { const st = (f.def || 100) >= 150 ? 50 : Math.max(10, Math.round((f.def || 100) / 40) * 10); t.grams = Math.max(0, Math.round((t.grams + d * st) / st) * st); if (!t.grams) S.tray.splice(Number(el.dataset.i), 1); } else if (gramsPer(f)) { const gp = gramsPer(f); t.qty = Math.max(0, Math.round((t.qty * gp + d * 25) / 25) * 25) / gp; if (!t.qty) S.tray.splice(Number(el.dataset.i), 1); } else { t.qty += d; if (t.qty <= 0) S.tray.splice(Number(el.dataset.i), 1); } render(); },
  traySave: () => { const tray = S.tray || []; if (!tray.length) return; const slot = S.bslot || slotNow(); const date = S.bdate || todayKey();
    const out = logItems(tray, slot, date); if (!out) return; savePlate(tray, slot); save(); S.tray = []; if (date === todayKey()) setHomeSlot(slot); S.ctx = S.bback === 'log' ? { date, slot, ret: 'log' } : null; afterLog(out); },
  bslot: (el) => { S.bslot = el.dataset.v; render(); },
  buildCreate: () => { A.addFood({ dataset: { name: (S.bq || '').trim() } }); S.af.back = 'build'; render(); },
  buildComp: () => { S.q = S.bq; S.comp = null; S.ctx = { date: S.bdate || todayKey(), slot: S.bslot || slotNow(), ret: S.bback === 'log' ? 'log' : 'today' }; go('other', { q: S.bq }); },
  groupOpen: (el) => openSheet({ type: 'group', g: el.dataset.g }),
  groupPick: (el) => { closeSheet(); if (S.view === 'build') { trayAdd(el.dataset.id); S.bq = ''; render(); } else A.quickLog({ dataset: { id: el.dataset.id } }); },
  groupNew: (el) => { const g = el.dataset.g; closeSheet(); const back = S.view === 'build' ? 'build' : 'other'; A.addFood({ dataset: { name: '' } }); Object.assign(S.af, { group: g, cat: 'drink', icon: 'milk', unit: 'กล่อง', src: 'label', back }); render(); },
  exWeight: (el) => { const d = el.dataset.date || todayKey(); S.exDate = d; const on = exOn(d).find((w) => w.type === 'weight'); if (on) return openSheet({ type: 'exManage', date: d }); exLog('weight', { min: 60 }); },
  exWalk: (el) => { S.exDate = el.dataset.date || todayKey(); openSheet({ type: 'walk' }); },
  exOther: (el) => { S.exDate = el.dataset.date || todayKey(); openSheet({ type: 'exOther', name: 'พิลาทีส' }); },
  exManageAt: (el) => { S.exDate = el.dataset.date; openSheet({ type: 'exManage', date: el.dataset.date }); },
  exManage: () => openSheet({ type: 'exManage', date: S.exDate || todayKey() }),
  walkMin: (el) => { S.sheet.min = Number(el.dataset.v); S.sheet.minTxt = ''; renderLayer(); },
  walkStep: (el) => { const s = S.sheet; s.min = Math.min(300, Math.max(5, (s.min ?? db.exPrefs.walkMin ?? 40) + Number(el.dataset.v))); s.minTxt = ''; renderLayer(); },
  walkEdit: () => { S.sheet.edit = true; renderLayer(); },
  walkSave: () => { const s = S.sheet; const P = db.exPrefs; const m = s.min || num(s.minTxt) || P.walkMin; if (!m || m <= 0 || m > 300) return;
    if (s.edit) { const inc = num(s.inc ?? P.incline); const sp = num(s.sp ?? P.speed); P.incline = inc; P.speed = sp; }
    P.walkMin = m; exLog('walk', { min: m, incline: P.incline ?? null, speed: P.speed ?? null }); },
  otherPick: (el) => { S.sheet.name = el.dataset.v; renderLayer(); },
  otherMin: (el) => { const v = Number(el.dataset.v); S.sheet.min = S.sheet.min === v ? null : v; renderLayer(); },
  otherSave: () => { const s = S.sheet; const n = (s.name || '').trim() || 'อื่นๆ'; exLog(n === 'พิลาทีส' ? 'pilates' : 'other', { name: n, min: s.min || null }); },
  exUndo: (el) => { db.workouts = db.workouts.filter((w) => w.id !== el.dataset.id); save(); closeSheet(); render(); toast('ลบแล้ว'); },
  askOpen: () => openSheet({ type: 'ask', sel: [] }),
  reviewMore: () => { S.reviewMore = !S.reviewMore; render(); },
  askWeek: async () => { const txt = weekText(); try { await navigator.clipboard.writeText(txt); toast('คัดลอกแล้ว'); } catch (e) {} window.open('https://claude.ai/new?q=' + encodeURIComponent(txt), '_blank'); },
  askPreview: () => { S.sheet.prev = !S.sheet.prev; renderLayer(); },
  askChip: (el) => { const s = S.sheet; s.sel = s.sel || []; const v = el.dataset.v; s.sel = s.sel.includes(v) ? s.sel.filter((x) => x !== v) : [...s.sel, v]; renderLayer(); },
  askSend: async () => { const s = S.sheet; const extra = [...(s.sel || []), (s.txt || '').trim()].filter(Boolean).join(' · '); const txt = askText(extra);
    try { await navigator.clipboard.writeText(txt); toast('คัดลอกแล้ว'); } catch (e) {}
    window.open('https://claude.ai/new?q=' + encodeURIComponent(txt), '_blank'); },
  goalWStep: (el) => { S.sheet.v = Math.max(35, (S.sheet.v ?? (db.profile.goalWeight || 70)) + Number(el.dataset.d)); renderLayer(); },
  goalWSave: () => { db.profile.goalWeight = S.sheet.v ?? (db.profile.goalWeight || 70); save(); closeSheet(); render(); },
  flagToggle: (el) => { const d = el.dataset.d, f = el.dataset.f; db.dayFlags = db.dayFlags || {}; const o = db.dayFlags[d] || {}; const turnOn = !o[f]; if (o[f]) delete o[f]; else o[f] = 1; if (Object.keys(o).length) db.dayFlags[d] = o; else delete db.dayFlags[d]; save(); render(); if (turnOn && d === todayKey()) openSheet({ type: 'rescue', mode: f }); },
  coachGo: (el) => { const m = el.dataset.m; const b = (S.sheet && S.sheet.basket) || []; if (!b.length) return; const es = b.map((it) => { const f = foodById(it.id); if (!f) return null; return addEntry(f, f.kind === 'sized' ? { grams: Math.round(f.def * it.q), date: todayKey(), slot: slotNow() } : { qty: it.q, date: todayKey(), slot: slotNow() }); }).filter(Boolean);
    db.coachCheck = { date: todayKey(), at: Date.now() + (m === 'hungry' ? 30 : 15) * 60e3, mode: m }; save(); closeSheet(); render(); toast('จดให้แล้ว เดี๋ยวกลับมาถามนะ'); },
  cbAdd: (el) => { const s = S.sheet; s.basket = s.basket || []; const ex = s.basket.find((x) => x.id === el.dataset.id); if (ex) ex.q += foodById(ex.id).kind === 'sized' ? 0.5 : 1; else s.basket.push({ id: el.dataset.id, q: 1 }); s.cq = ''; const sc = document.querySelector('.sheet') && document.querySelector('.sheet').scrollTop; renderLayer(); const n = document.querySelector('.sheet'); if (n && sc != null) n.scrollTop = sc; },
  fqClear: () => { S.sheet.fq = ''; const i = document.getElementById('fq'); if (i) { i.value = ''; i.focus(); } refreshMyFoods(); },
  cbClear: () => { S.sheet.cq = ''; const i = document.querySelector('[data-input="sheet.cq"]'); if (i) { i.value = ''; i.focus(); } const r = document.getElementById('cq-res'); if (r) r.innerHTML = ''; const x = document.getElementById('cq-x'); if (x) x.style.display = 'none'; },
  cbQ: (el) => { const s = S.sheet; const it = s.basket[Number(el.dataset.i)]; const st = foodById(it.id).kind === 'sized' ? 0.5 : 1; it.q = Math.round((it.q + st * Number(el.dataset.d)) * 2) / 2; if (it.q <= 0) s.basket.splice(Number(el.dataset.i), 1); const sc = document.querySelector('.sheet').scrollTop; renderLayer(); const n = document.querySelector('.sheet'); if (n) n.scrollTop = sc; },
  coachOk: () => { delete db.coachCheck; save(); render(); toast('เก่งมาก ผ่านไปได้แล้ว'); },
  coachStill: () => { const m = db.coachCheck.mode; delete db.coachCheck; save(); render(); openSheet({ type: 'rescue', mode: m }); },
  coachSeen: (el) => { db.coachSeen = db.coachSeen || {}; db.coachSeen[el.dataset.k] = 1; save(); render(); },
  rescueOpen: (el) => openSheet({ type: 'rescue', mode: el.dataset.m }),
  rescueAsk: (el) => openSheet({ type: 'ask', sel: [el.dataset.m === 'hungry' ? 'หิวมาก' : 'อยากกินของหวาน'] }),
  rescueLog: (el) => { const nm = el.dataset.n; const e = [...db.entries].reverse().find((x) => x.name === nm); if (!e) return; const f = foodById(e.foodId) || { id: e.foodId, name: e.name, icon: e.icon, cat: e.cat, kind: 'item', unit: '' }; const ne = addEntry(f, { n: { k: e.k, p: e.p, f: e.f }, qty: e.qty, grams: e.grams, date: todayKey(), slot: slotNow(), src: e.src }); if (!ne) return; ne.unitLabel = e.unitLabel; save(); closeSheet(); render(); toast('จด ' + nm + ' แล้ว'); },
  shiftToggle: (el) => { const d = el.dataset.d; const cd = coachDay(d); if (cd && cd.shift && !(db.shifts && db.shifts[d])) { toast('วันนี้มี' + (SHIFT_T[cd.shift] ? SHIFT_T[cd.shift].label : 'เวร') + 'ตามปฏิทิน ถ้าเปลี่ยน แก้ในปฏิทินได้เลย', null, 'calm'); return; } db.shifts = db.shifts || {}; if (db.shifts[d]) delete db.shifts[d]; else db.shifts[d] = true; save(); render(); },
  breakStart: () => { db.dietBreak = { start: todayKey(), days: 7 }; save(); render(); toast('เริ่มพักเครื่อง · เป้า ' + fmt(goalOf()) + ' kcal', null, 'yay'); },
  breakStop: () => { if (db.dietBreak) db.dietBreak.end = addDays(todayKey(), -1); save(); render(); toast('กลับสู่เป้า ' + fmt(goalOf())); },
  flatGoalSet: (el) => { db.profile.flatGoal = Number(el.dataset.v); save(); render(); toast('เป้าใหม่ ' + fmt(goalOf()) + ' kcal'); },
  flatGoal: (el) => { db.profile.flatGoal = Number(el.dataset.v); save(); render(); },
  exGoal: (el) => { db.exGoal[el.dataset.k] = Number(el.dataset.v); save(); render(); },
  ovMode: (el) => { S.ovMode = el.dataset.v; render(); },
  monOff: (el) => { S.monOff = Math.min(0, (S.monOff || 0) + Number(el.dataset.d)); render(); },
  dayPeriod: (el) => openSheet({ type: 'periodDay', date: el.dataset.d }),

  periodEnd: () => { const n = periodNow(); if (!n) return; periodEdit('จบรอบวันนี้แล้ว', () => { db.periodEnds[n.start] = todayKey(); }); },

  periodDayOn: (el) => { const d = el.dataset.d; periodEdit('เพิ่ม ' + thDate(d) + ' แล้ว', () => {
      const P = periodSpans(); const prev = P.find((p) => p.end === addDays(d, -1)); const next = P.find((p) => p.start === addDays(d, 1));
      if (prev && next) { db.periodEnds[prev.start] = next.end; db.periods = db.periods.filter((x) => x !== next.start); delete db.periodEnds[next.start]; }
      else if (prev) db.periodEnds[prev.start] = d;
      else if (next) { db.periods = db.periods.filter((x) => x !== next.start); delete db.periodEnds[next.start]; db.periods.push(d); db.periodEnds[d] = next.end; }
      else { db.periods.push(d); db.periodEnds[d] = d; } }); },
  periodDayOff: (el) => { const d = el.dataset.d; periodEdit('เอา ' + thDate(d) + ' ออกแล้ว', () => {
      const p = periodSpans().find((x) => x.start <= d && x.end >= d); if (!p) return;
      db.periods = db.periods.filter((x) => x !== p.start); delete db.periodEnds[p.start];
      if (p.start < d) { db.periods.push(p.start); db.periodEnds[p.start] = addDays(d, -1); }
      if (p.end > d) { const ns = addDays(d, 1); db.periods.push(ns); db.periodEnds[ns] = p.end; } }); },
  periodEndAt: (el) => { const d = el.dataset.d; periodEdit('ให้จบ ' + thDate(d) + ' แล้ว', () => { const p = periodSpans().find((x) => x.start <= d && x.end >= d); if (p) db.periodEnds[p.start] = d; }); },
  periodRemove: (el) => { const d = el.dataset.d; periodEdit('ลบรอบนี้แล้ว', () => { const p = periodSpans().find((x) => x.start <= d && x.end >= d); if (p) { db.periods = db.periods.filter((x) => x !== p.start); delete db.periodEnds[p.start]; } }); },
  periodStart: () => { const t = todayKey(); periodEdit('บันทึกประจำเดือนแล้ว', () => { if (!db.periods.includes(t)) db.periods.push(t); }); },
  watchOpen: (el) => openSheet({ type: 'watch', date: el.dataset.date }),
  watchDay: (el) => { S.sheet.date = el.dataset.d; S.sheet.v = undefined; renderLayer(); },
  hideWatch: () => { S.hideWatch = true; render(); },
  rebaseYes: () => { const s = S.sheet; db.profile.calcWeight = s.w; save(); closeSheet(); render(); toast('เป้าใหม่ ' + fmt(s.to) + ' kcal', null, 'yay'); },
  afIcon: (el) => { S.af.icon = el.dataset.v; render(); },
  afAllIcons: () => { S.af.allIcons = !S.af.allIcons; render(); },
  logPick: (el) => { S.logDate = el.dataset.d; S.dex = null; S.dsl = null; render(); },
  dslStep: (el) => { const f = el.dataset.f; S.dsl[f] = minHm(hmMin(S.dsl[f]) + Number(el.dataset.v)); render(); },
  dslWoke: () => { S.dsl.woke = !S.dsl.woke; render(); },
  dslSave: () => { const d = S.dsl; db.sleep = db.sleep || {}; db.sleep[d.date] = { bed: d.bed, wake: d.wake, woke: d.woke ? 1 : 0, at: new Date().toISOString() }; save(); render(); toast('บันทึกการนอนแล้ว · หลับ ' + durTxt(sleepMin(d))); },
  dexTap: (el) => { const k = S.logDate || addDays(todayKey(), -1); const key = el.dataset.k; const list = dexList(k, key);
    if (list.length) { S.dex = S.dex === key ? null : key; render(); return; }
    const ty = el.dataset.ty; const min = ty === 'walk' ? (db.exPrefs.walkMin || 40) : 60;
    db.workouts.push({ id: uid(), userId: db.userId, date: k, type: ty, min, createdAt: new Date().toISOString(), schemaVersion: 1, ...(ty === 'walk' ? { incline: db.exPrefs.incline ?? null, speed: db.exPrefs.speed ?? null } : {}) });
    save(); S.dex = key; render(); toast('จด' + EX_NAME[ty] + ' ' + min + ' นาที ลง' + (k === todayKey() ? 'วันนี้' : thDate(k))); },
  dexStep: (el) => { const k = S.logDate || addDays(todayKey(), -1); const list = dexList(k, el.dataset.k); const w = list[list.length - 1]; if (!w) return; w.min = Math.min(300, Math.max(5, (w.min || 0) + Number(el.dataset.v))); if (w.type === 'walk') db.exPrefs.walkMin = w.min; save(); render(); },
  dexDel: (el) => { const k = S.logDate || addDays(todayKey(), -1); const ids = dexList(k, el.dataset.k).map((w) => w.id); db.workouts = db.workouts.filter((w) => !ids.includes(w.id)); save(); S.dex = null; render(); toast('ลบแล้ว'); },
  logDay: (el) => { S.logDate = addDays(S.logDate || todayKey(), Number(el.dataset.d)); render(); },
  logAdd: (el) => { S.tray = []; S.bq = ''; S.bslot = el.dataset.slot; S.bdate = el.dataset.date; S.bback = S.view === 'log' ? 'log' : 'today'; go('build'); },
  dayDone: (el) => markDay(el.dataset.date, 'done'),
  daySpecial: (el) => markDay(el.dataset.date, 'special'),
  dayUndo: (el) => { delete db.dayStatus[el.dataset.date]; save(); render(); },
  markToday: (el) => markDay(todayKey(), el.dataset.v),
  celebSheet: () => { S.sheet = null; S.mon = null; go('stickers'); },
  sameLog: () => { const sm = sameAsYesterday(); if (!sm) return; const out = sm.es.map((e) => { const f = foodById(e.foodId) || { id: e.foodId, name: e.name, icon: e.icon, cat: e.cat, kind: 'item', unit: '' }; const ne = addEntry(f, { n: { k: e.k, p: e.p, f: e.f }, qty: e.qty, grams: e.grams, slot: sm.slot, date: todayKey(), src: e.src }); if (ne) ne.unitLabel = e.unitLabel; return ne; }).filter(Boolean); save(); afterLog(out); },
  mon: (el) => { S.mon = el.dataset.v; render(); },
  grp: (el) => { S.grp = el.dataset.v; render(); },
  dbLog: (el) => { let f = foodById(el.dataset.id); if (!f) { const d = FOOD_DB.find((x) => x.id === el.dataset.id); f = { ...JSON.parse(JSON.stringify(d)), addon: false, userId: db.userId }; db.foods.push(f); save(); } A.quickLog({ dataset: { id: f.id } }); },
  rwType: (el) => { S.rw.type = el.dataset.v; S.rw.target = RW_TYPES[el.dataset.v].def; render(); },
  rwStep: (el) => { const T = RW_TYPES[S.rw.type]; S.rw.target = Math.min(T.max, Math.max(T.min, r1(S.rw.target + T.step * Number(el.dataset.d)))); render(); },
  rwIcon: (el) => { S.rw.icon = el.dataset.v; const nm = document.getElementById('rw-name'); if (nm) S.rw.name = nm.value; render(); },
  rwSave: () => { const f = S.rw; const name = (f.name || '').trim(); if (!name) { const e = document.getElementById('rw-err'); if (e) e.textContent = 'ตั้งชื่อรางวัลก่อนนะ'; return; }
    (db.rewards || []).forEach((r) => { if (r.status === 'active') r.status = 'cancelled'; });
    db.rewards.push({ id: uid(), userId: db.userId, type: f.type, target: f.target, icon: f.icon, name, startDate: todayKey(), start: f.type === 'waist' ? latestWaist() : null, status: 'active', createdAt: new Date().toISOString(), schemaVersion: 1 });
    save(); S.rw = null; render(); toast('ตั้งรางวัลแล้ว · ' + name, null, 'yay'); },
  rwClaim: () => { const r = activeReward(); if (!r) return; r.status = 'done'; r.doneAt = todayKey(); save(); render(); toast('ยินดีด้วย! ได้ ' + r.name + ' แล้ว', null, 'yay'); },
  recapSave: () => recapSave(),
  cloudOpen: () => openSheet({ type: 'cloud', clEmail: ((typeof Cloud !== 'undefined') && Cloud.user && Cloud.user.email) || '' }),
  cloudLogin: async () => { const sh = S.sheet; const em = (sh.clEmail || '').trim(); const pw = sh.clPw || '';
    if (!/^\S+@\S+\.\S+$/.test(em)) { sh.err = 'อีเมลไม่ถูกต้อง'; return renderLayer(); }
    if (pw.length < 6) { sh.err = 'รหัสผ่านอย่างน้อย 6 ตัว'; return renderLayer(); }
    sh.busy = true; sh.err = ''; renderLayer();
    try { await Cloud.login(em, pw); if (S.sheet && S.sheet.type === 'cloud') S.sheet = null; render(); toast('เชื่อม cloud แล้ว ข้อมูลสำรองอัตโนมัติ', null, 'yay'); }
    catch (e) { sh.busy = false; const m = e && e.message;
      sh.err = m === 'WRONG_PW' ? 'อีเมลนี้มีบัญชีแล้ว แต่รหัสผ่านไม่ถูก' : m === 'CONFIRM_ON' ? 'Supabase ยังเปิด "Confirm email" อยู่ ไปปิดใน Authentication → Sign In / Providers → Email ก่อนนะ' : 'เชื่อมไม่สำเร็จ: ' + (m || e); renderLayer(); } },
  cloudOut: () => openSheet({ type: 'confirm', msg: 'ออกจากระบบ? ข้อมูลในเครื่องนี้ยังอยู่ แต่จะไม่สำรองขึ้น cloud จนกว่าจะเข้าใหม่', yes: 'cloudOutYes', label: 'ออกจากระบบ' }),
  cloudOutYes: async () => { closeSheet(); await Cloud.signOut(); render(); },
  cloudSync: async () => { await Cloud.push(); await Cloud.pull(); toast(Cloud.state === 'ok' ? 'ซิงก์แล้ว' : 'ซิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง', null, Cloud.state === 'ok' ? 'yay' : 'huh'); },
  widgetOpen: async () => { if (!Cloud.token) await Cloud.push(); openSheet({ type: 'widget' }); },
  widgetCopy: async () => { try { await navigator.clipboard.writeText(Cloud.widgetScript()); toast('คัดลอกสคริปต์แล้ว ไปวางใน Scriptable', null, 'yay'); } catch (e) { const t = document.getElementById('wg-script'); if (t) { t.style.display = 'block'; t.select(); } toast('คัดลอกเองจากกล่องด้านล่างนะ', null, 'huh'); } },
  pickRemote: () => { const r = S.sheet.remote; S.sheet = null; Cloud.adopt(r); },
  pickLocal: async () => { closeSheet(); db.userId = Cloud.user.id; save(); await Cloud.push(); render(); },
  openRecap: (el) => { S.recapMon = el.dataset.mon; S.recapBack = 'week'; go('recap'); },
  checkSpecial: () => { const d = S.sheet.date; markDay(d, 'special'); },
  editQ: (el) => { const e = db.entries.find((x) => x.id === S.sheet.id); S.sheet.qty = Math.max(0.5, (S.sheet.qty ?? e.qty) + Number(el.dataset.d)); renderLayer(); },
  editSlot: (el) => { S.sheet.slot = el.dataset.v; renderLayer(); },
  priceEdit: () => { S.sheet.pe = true; renderLayer(); const i = document.getElementById('pe-b'); if (i) i.focus(); },
  costOpen: (el) => openSheet({ type: 'cost', mon: el.dataset.m }),
  editSave: () => { const e0 = db.entries.find((x) => x.id === S.sheet.id); if (e0 && S.sheet.pe && S.sheet.b != null) { const v = num(S.sheet.b); db.prices = db.prices || {}; if (v > 0) db.prices[priceKey(e0)] = { b: v, at: todayKey() }; else if (String(S.sheet.b).trim() === '') delete db.prices[priceKey(e0)]; }
    const e = db.entries.find((x) => x.id === S.sheet.id); const q = S.sheet.qty ?? e.qty; const ratio = q / e.qty; Object.assign(e, { qty: q, k: r1(e.k * ratio), p: r1(e.p * ratio), f: r1(e.f * ratio), slot: S.sheet.slot ?? e.slot, unitLabel: e.grams ? Math.round(e.grams * ratio) + ' g' : q + ' ' + e.unitLabel.split(' ').slice(1).join(' '), grams: e.grams ? Math.round(e.grams * ratio) : null, editedAt: new Date().toISOString() }); save(); closeSheet(); render(); },
  editDel: () => { db.entries = db.entries.filter((x) => x.id !== S.sheet.id); save(); closeSheet(); render(); },
  undo: () => undo(S.toast.undoId),
  dsel: (el) => { S.dsel = el.dataset.d; render(); },
  wsel: (el) => { S.wsel = Number(el.dataset.i); render(); },
  weekOff: (el) => { S.weekOff = Math.min(0, S.weekOff + Number(el.dataset.d)); S.dsel = null; render(); },
  period: () => { const t = todayKey(); if (!db.periods.includes(t)) db.periods.push(t); save(); render(); },
  wiSave: () => { const w = num(S.wi.weight); const ws = num(S.wi.waist); const err = document.getElementById('wi-err');
    if (w == null && ws == null) { err.textContent = 'ใส่น้ำหนักหรือรอบเอวอย่างน้อยหนึ่งค่า'; return; }
    if ((w != null && (w < 25 || w > 300)) || (ws != null && (ws < 40 || ws > 200))) { err.textContent = 'ตัวเลขดูไม่ปกติ ลองตรวจอีกครั้ง'; return; }
    db.body.push({ id: uid(), userId: db.userId, date: todayKey(), weight: w, waist: ws, createdAt: new Date().toISOString(), schemaVersion: 1 }); if (ws != null) updateChin(); save(); toast('บันทึกแล้ว · ' + [w != null ? w + ' kg' : '', ws != null ? ws + ' cm' : ''].filter(Boolean).join(' · ')); go('week');
    const old = calcW(db.profile); if (false && w != null && Math.abs(w - old) >= 2) { const from = targetBase(db.profile).value; const to = targetBase({ ...db.profile, calcWeight: w }).value; if (from !== to) openSheet({ type: 'rebase', w, old, from, to }); } },
  pace: (el) => { db.profile.pace = el.dataset.v; save(); render(); },
  mealToggle: (el) => { const p = db.profile; const v = el.dataset.v; p.meats = p.meats.includes(v) ? (p.meats.length > 1 ? p.meats.filter((x) => x !== v) : p.meats) : [...p.meats, v].slice(0, 4); save(); renderLayer(); },
  mealStep: (el) => { const p = db.profile; p[el.dataset.k] = Math.max(0, Math.min(400, p[el.dataset.k] + Number(el.dataset.d))); save(); renderLayer(); },
  peSave: () => { const s = S.sheet; const p = db.profile; const h = num(s.height ?? p.height); const w = num(s.startWeight ?? p.startWeight); if (!h || !w) return; Object.assign(p, { name: (s.name ?? p.name ?? '').trim(), birth: s.birth ?? p.birth, height: h, startWeight: w }); save(); closeSheet(); render(); },
  resetAll: () => openSheet({ type: 'confirm', msg: 'ล้างข้อมูลทั้งหมดในเครื่องนี้? กู้คืนไม่ได้ถ้าไม่ได้สำรองไว้', yes: 'resetYes', label: 'ล้างข้อมูล' }),
  resetYes: () => { try { localStorage.removeItem(KEY); } catch (e) {} db = null; S.obStep = 1; closeSheet(); initOb(); render(); },
  foodHide: (el) => { const f = foodById(el.dataset.id); f.hidden = !f.hidden; save(); closeSheet(); render(); },
  foodAddon: (el) => { const f = foodById(el.dataset.id); f.addon = true; f.hidden = false; save(); closeSheet(); render(); },
  foodEdit: (el) => { const f = foodById(el.dataset.id); closeSheet(); S.af = { id: f.id, name: f.name, cat: f.cat || 'main', unit: f.unit || 'ชิ้น', k: f.n ? f.n.k : '', p: f.n ? f.n.p : '', f: f.n ? f.n.f : '', src: f.src === 'label' ? 'label' : 'est', addon: !!f.addon, stores: f.stores || [], icon: f.icon, group: f.group, back: 'me' }; go('addfood'); },
  foodDel: (el) => { const f = foodById(el.dataset.id); openSheet({ type: 'confirm', msg: 'ลบ ' + f.name + '? บันทึกเก่ายังอยู่ครบ', yes: 'foodDelYes', id: f.id, label: 'ลบเมนู' }); },
  foodDelYes: () => { const f = foodById(S.sheet.id); f.deleted = true; f.addon = false; save(); closeSheet(); render(); },
  importYes: () => { db = S.sheet.data; save(); closeSheet(); render(); toast('นำเข้าข้อมูลแล้ว', null, 'happy'); },
  exportJson: () => download('noneang-backup-' + todayKey() + '.json', JSON.stringify(db, null, 2), 'application/json'),
  exportCsv: () => { const rows = [['date', 'slot', 'name', 'qty', 'unit', 'kcal', 'protein_g', 'fiber_g', 'source']].concat(db.entries.map((e) => [e.date, e.slot, e.name, e.qty, e.unitLabel, e.k, e.p, e.f, e.src])); const body = [['date', 'weight_kg', 'waist_cm']].concat(db.body.map((b) => [b.date, b.weight ?? '', b.waist ?? '']));
    const csv = (r) => r.map((x) => x.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n'); download('noneang-food-' + todayKey() + '.csv', '﻿' + csv(rows), 'text/csv'); setTimeout(() => download('noneang-body-' + todayKey() + '.csv', '﻿' + csv(body), 'text/csv'), 400); },
  checkFill: () => { const d = S.sheet.date; closeSheet(); S.logDate = d; go('log'); },
  checkDone: () => { const d = S.sheet.date; markDay(d, 'done'); },
  /* onboarding */
  obSet: (el) => { S.ob[el.dataset.k] = el.dataset.v; render(); },
  obMeat: (el) => { const v = el.dataset.v; const m = S.ob.meats; S.ob.meats = m.includes(v) ? m.filter((x) => x !== v) : [...m, v]; render(); },
  obStep: (el) => { S.ob[el.dataset.k] = Math.max(0, Math.min(400, S.ob[el.dataset.k] + Number(el.dataset.d))); render(); },
  obAddon: (el) => { const v = el.dataset.v; const a = S.ob.addons; S.ob.addons = a.includes(v) ? a.filter((x) => x !== v) : [...a, v]; render(); },
  obBack: () => { S.obStep--; render(); },
  obNext: () => { const o = S.ob; const err = document.getElementById('ob-err');
    if (S.obStep === 1) { const h = num(o.height), w = num(o.weight); if (!o.birth) { err.textContent = 'ใส่วันเกิดก่อน'; return; } if (!h || h < 120 || h > 220) { err.textContent = 'ส่วนสูงควรอยู่ระหว่าง 120–220 cm'; return; } if (!w || w < 30 || w > 250) { err.textContent = 'น้ำหนักควรอยู่ระหว่าง 30–250 kg'; return; } }
    if (S.obStep === 2 && !o.meats.length) { err.textContent = 'เลือกอย่างน้อย 1 อย่าง'; return; }
    S.obStep++; render(); window.scrollTo(0, 0); },
  obFinish: () => { const o = S.ob; const userId = uid();
    db = { schemaVersion: 1, userId, createdAt: new Date().toISOString(), profile: { name: (o.name || '').trim(), sex: o.sex, birth: o.birth, height: num(o.height), startWeight: num(o.weight), pace: 'rec', watchPct: 0.6, protPerKg: 1.6, meats: o.meats, meatG: o.meatG, riceG: o.riceG, startDate: todayKey() },
      foods: STARTER_FOODS.map((f) => ({ ...JSON.parse(JSON.stringify(f)), addon: o.addons.includes(f.id), userId })), entries: [], body: [{ id: uid(), userId, date: todayKey(), weight: num(o.weight), waist: num(o.waist), createdAt: new Date().toISOString(), schemaVersion: 1 }], activity: {}, periods: [], dayStatus: {}, chin: { level: 0, lower: 0 }, rewards: [], seenRecap: {} };
    save(); S.view = 'today'; render(); }
};
function initOb() { S.ob = { name: '', sex: 'f', birth: '', height: '', weight: '', waist: '', meats: ['chicken', 'fish', 'beef'], meatG: 100, riceG: 150, addons: STARTER_FOODS.filter((f) => f.addon).map((f) => f.id) }; }
function refreshResults() { const r = document.getElementById('results'); if (r) r.innerHTML = otherResults(); }
function download(name, text, type) { const b = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

let dragT = null, drag = null;
function dragStart(el, y) {
  dragT = null; const r = el.getBoundingClientRect(); const g = el.cloneNode(true); g.classList.add('ghost');
  Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px' });
  document.body.appendChild(g); el.classList.add('lifted'); document.body.classList.add('dragging'); if (navigator.vibrate) navigator.vibrate(20);
  drag = { id: el.dataset.drag, el, ghost: g, dy: y - r.top, from: el.closest('[data-slotzone]').dataset.slotzone, zone: null };
}
function dragMove(y) {
  drag.ghost.style.top = (y - drag.dy) + 'px';
  const z = document.elementFromPoint(window.innerWidth / 2, y); const zone = z && z.closest('[data-slotzone]'); const id = zone ? zone.dataset.slotzone : null;
  if (id !== drag.zone) { document.querySelectorAll('[data-slotzone]').forEach((x) => x.classList.toggle('drop', x.dataset.slotzone === id && id !== drag.from)); drag.zone = id; if (id && id !== drag.from) drag.ghost.dataset.to = 'วางที่มื้อ' + slotName(id); else delete drag.ghost.dataset.to; }
}
function dragEnd(commit) {
  clearTimeout(dragT); dragT = null; if (!drag) return; const d = drag; drag = null;
  d.ghost.remove(); d.el.classList.remove('lifted'); document.body.classList.remove('dragging'); document.querySelectorAll('.drop').forEach((z) => z.classList.remove('drop'));
  if (commit && d.zone && d.zone !== d.from) { const e = db.entries.find((x) => x.id === d.id); if (e) { const to = (slot) => { e.slot = slot; e.updatedAt = new Date().toISOString(); };
    to(d.zone); save(); S.mopen = { ...S.mopen, [e.date + d.zone]: true }; S.moved = e.id; render(); S.moved = null; const nm = partName(e.name); toast('ย้าย' + (nm.length > 22 ? nm.slice(0, 22) + '…' : nm) + 'ไปมื้อ' + slotName(d.zone) + 'แล้ว', () => to(d.from)); } }
  pressed = true; setTimeout(() => { pressed = false; }, 400);
}
document.addEventListener('pointerdown', (ev) => { const el = ev.target.closest('[data-drag]'); if (!el || drag) return; const sx = ev.clientX, sy = ev.clientY; clearTimeout(dragT);
  if (ev.target.closest('[data-grip]')) { ev.preventDefault(); return dragStart(el, sy); }
  dragT = setTimeout(() => dragStart(el, sy), 380);
  const early = (e) => { if (!dragT) return; if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(dragT); dragT = null; } };
  document.addEventListener('pointermove', early, { once: false }); setTimeout(() => document.removeEventListener('pointermove', early), 600); });
document.addEventListener('touchmove', (ev) => { if (drag) ev.preventDefault(); }, { passive: false });
document.addEventListener('pointermove', (ev) => { if (!drag) return; dragMove(ev.clientY); if (ev.clientY < 80) window.scrollBy(0, -12); else if (ev.clientY > window.innerHeight - 110) window.scrollBy(0, 12); });
document.addEventListener('pointerup', () => dragEnd(true));
document.addEventListener('pointercancel', () => dragEnd(false));
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('[data-drag]')) ev.preventDefault(); });
let pressT = null, pressed = false;
document.addEventListener('pointerdown', (ev) => { const el = ev.target.closest('[data-press]'); pressed = false; if (!el) return; const sx = ev.clientX, sy = ev.clientY;
  pressT = setTimeout(() => { pressed = true; pressT = null; if (navigator.vibrate) navigator.vibrate(15); A[el.dataset.press](el); }, 480);
  const cancel = (e) => { if (e.type === 'pointermove' && Math.hypot(e.clientX - sx, e.clientY - sy) < 10) return; clearTimeout(pressT); pressT = null; document.removeEventListener('pointermove', cancel); document.removeEventListener('pointerup', cancel); document.removeEventListener('pointercancel', cancel); };
  document.addEventListener('pointermove', cancel); document.addEventListener('pointerup', cancel); document.addEventListener('pointercancel', cancel); });
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('[data-press]')) ev.preventDefault(); });
document.addEventListener('click', (ev) => {
  if (pressed) { pressed = false; ev.preventDefault(); ev.stopPropagation(); return; }
  const el = ev.target.closest('[data-act]'); if (!el || el.disabled) return;
  const act = el.dataset.act; if (A[act]) { if (act !== 'overlay') ev.stopPropagation(); A[act](el, ev); }
});
document.addEventListener('change', (ev) => { const el = ev.target; if (el.dataset && el.dataset.change === 'trayG' && S.tray) { const t = S.tray[Number(el.dataset.i)]; const g = Math.round(num(el.value) || 0); if (t && g > 0 && g <= 3000) { const f = resolveFood(t.foodId); if (f.kind === 'sized') t.grams = g; else t.qty = g / gramsPer(f); } render(); return; } if (el.dataset && el.dataset.change === 'dslTime' && el.value && S.dsl) { S.dsl[el.dataset.f] = el.value.slice(0, 5); render(); return; } if (el.dataset && el.dataset.change === 'sleepTime' && el.value && S.sheet) { S.sheet[el.dataset.f] = el.value.slice(0, 5); renderLayer(); return; } if (el.dataset && el.dataset.change === 'periodPick' && el.value) { const v = el.value; periodEdit('บันทึกประจำเดือน ' + thDate(v), () => { if (!db.periods.includes(v)) db.periods.push(v); }); } });
document.addEventListener('input', (ev) => {
  const el = ev.target; const k = el.dataset && el.dataset.input; if (!k) return;
  if (k === 'q') { S.q = el.value; S.comp = null; refreshResults(); return; }
  if (k === 'sizeG') { S.sheet.customG = num(el.value); return; }
  if (k === 'rwName') { S.rw.name = el.value; return; }
  if (k === 'bq') { S.bq = el.value; refreshBuild(); return; }
  if (k === 'sheet.name') { S.sheet.name = el.value; return; }
  if (k === 'sheet.fq') { S.sheet.fq = el.value; refreshMyFoods(); return; }
  if (k === 'sheet.cq') { S.sheet.cq = el.value; const r = document.getElementById('cq-res'); if (r) r.innerHTML = coachSearch(el.value); const x = document.getElementById('cq-x'); if (x) x.style.display = el.value ? 'inline-flex' : 'none'; return; }
  if (k === 'sheet.txt') { S.sheet.txt = el.value; const pre = document.querySelector('.sheet pre'); if (pre) pre.textContent = askText([...(S.sheet.sel || []), el.value.trim()].filter(Boolean).join(' · ')); return; }
  if (k === 'sheet.minTxt') { S.sheet.minTxt = el.value; const v = num(el.value); if (v > 0) S.sheet.min = v;
    document.querySelectorAll('[data-act=walkMin]').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === S.sheet.min));
    const btn = document.getElementById('walkSaveBtn'); if (btn) btn.textContent = 'บันทึก ' + (S.sheet.min || '') + ' นาที'; return; }
  if (k === 'sheet.inc' || k === 'sheet.sp') { S.sheet[k.slice(6)] = el.value; return; }
  if (k === 'clEmail' || k === 'clPw') { S.sheet[k] = k === 'clPw' ? el.value : el.value.trim(); return; }
  const [obj, field] = k.split('.');
  if (obj === 'ob') S.ob[field] = el.value; else if (obj === 'af') S.af[field] = el.value; else if (obj === 'wi') S.wi[field] = el.value; else if (obj === 'lb' || obj === 'pe') S.sheet[field] = el.value;
});
document.addEventListener('change', (ev) => {
  const el = ev.target; if (el.dataset && el.dataset.input === 'import' && el.files[0]) {
    const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (!d.profile || !Array.isArray(d.entries)) throw new Error('bad'); openSheet({ type: 'confirm', msg: 'แทนที่ข้อมูลในเครื่องด้วยไฟล์สำรองนี้?', yes: 'importYes', data: d, label: 'นำเข้า' }); } catch (e) { toast('ไฟล์นี้ไม่ใช่ข้อมูลสำรองของ NoNeang', null, 'huh'); } }; r.readAsText(el.files[0]);
  }
});
/* long-press on add-on cards → manage */
let holdT = null;
document.addEventListener('pointerdown', (ev) => { const c = ev.target.closest('[data-hold]'); if (!c) return; holdT = setTimeout(() => { holdT = null; openSheet({ type: 'foodMenu', id: c.dataset.hold }); }, 550); });
['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach((t) => document.addEventListener(t, () => { clearTimeout(holdT); holdT = null; }, true));
document.addEventListener('contextmenu', (ev) => { const c = ev.target.closest('[data-hold]'); if (c) { ev.preventDefault(); openSheet({ type: 'foodMenu', id: c.dataset.hold }); } });

/* ================= boot ================= */
if (!db) initOb();
else {
  const y = addDays(todayKey(), -1);
  if (db.profile.startDate <= y && !db.dayStatus[y]) S.sheet = { type: 'check', date: y };
  else {
    const now = new Date(); const thisMon = mondayOf(todayKey()); const lastMon = addDays(thisMon, -7);
    const pick = now.getDay() === 0 && now.getHours() >= 17 ? thisMon : (now.getDay() >= 1 && now.getDay() <= 2 ? lastMon : null);
    if (false && pick && !db.seenRecap[pick] && pick >= mondayOf(db.profile.startDate) && [...Array(7)].some((_, i) => entriesOn(addDays(pick, i)).length)) { S.view = 'recap'; S.recapMon = pick; S.recapBack = 'today'; }
  }
}
render();
if (window.__fixSave) setTimeout(() => { try { save(); } catch (e) {} }, 300);
if ((typeof Cloud !== 'undefined')) Cloud.init();
const APP_VER = 'v55';
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const had = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
}

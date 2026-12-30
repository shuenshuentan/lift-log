/* Lift Log: a workout tracker that runs entirely in the browser. Hand-built look:
   one grotesk, sentences as headlines, a live caption bar and pen marks.
   All data is stored on the device in localStorage under one key. */
'use strict';

const STORE_KEY = 'liftlog.v1';
const app = document.getElementById('app');

/* ---------- helpers ---------- */
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmt = (n) => (n == null ? '' : (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }));
const DAY = 86400000;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dateShort = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const dateLong = (t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0');
};
const minutes = (ms) => Math.max(1, Math.round(ms / 60000)) + ' min';
const relDay = (t) => {
  const days = Math.round((startOfDay(Date.now()) - startOfDay(t)) / DAY);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return new Date(t).toLocaleDateString('en-GB', { weekday: 'short' });
  if (days < 14) return 'last week';
  return Math.floor(days / 7) + ' weeks ago';
};
// Epley estimate of one-rep max
const e1rm = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));

const icon = {
  play: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  plus: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  down: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  back: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  gear: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  dumbbell: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>',
  up: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>',
  chev: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  x: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- data ---------- */
const ex = (name, sets, reps, rest) => ({ name, sets, reps, rest });
function seed() {
  return {
    version: 1,
    settings: { unit: 'kg' },
    routines: [
      { id: uid(), name: 'Push Day A', folder: 'Push / Pull / Legs', exercises: [ex('Bench Press', 4, 8, 120), ex('Incline DB Press', 3, 10, 90), ex('Overhead Press', 3, 8, 120), ex('Lateral Raise', 3, 12, 60), ex('Triceps Pushdown', 3, 12, 60)] },
      { id: uid(), name: 'Pull Day B', folder: 'Push / Pull / Legs', exercises: [ex('Deadlift', 3, 5, 180), ex('Pull-up', 3, 8, 120), ex('Barbell Row', 3, 8, 120), ex('Face Pull', 3, 15, 60), ex('Hammer Curl', 3, 12, 60)] },
      { id: uid(), name: 'Legs', folder: 'Push / Pull / Legs', exercises: [ex('Back Squat', 4, 6, 180), ex('Romanian Deadlift', 3, 8, 120), ex('Leg Press', 3, 10, 120), ex('Leg Curl', 3, 12, 60), ex('Calf Raise', 4, 12, 60)] }
    ],
    workouts: [],
    active: null
  };
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY));
    if (d && Array.isArray(d.routines) && Array.isArray(d.workouts)) return d;
  } catch (e) { /* fall through */ }
  return seed();
}
const APP_VERSION = 63; // matches the cache name in sw.js
let db = load();
// one-off changes to routines already on the phone, each applied once
const ROUTINE_UPDATES = [
  // Day 4 circuit: lower-impact moves instead of the swing and skater hops (matched loosely, in case a name was edited)
  // Day 2: direct arm work after the rows
  ['day2-arms', { day: /\bday\s*2\b/i, after: /\blow row\b/i, skip: /\bcurl\b/i, add: [{ name: 'Dumbbell biceps curl', sets: 2, reps: '12', rest: 60 }, { name: 'Cable triceps pushdown', sets: 2, reps: '12', rest: 60 }] }, 'Day 2 updated: biceps curl and triceps pushdown added'],
  ['swap-swing-skater-2', [[/\bswings?\b/i, { name: 'Dumbbell Romanian deadlift', bw: false }], [/\bskaters?\b/i, { name: 'Dumbbell lateral lunge (alternating)', bw: false }]], 'Day 4 updated: Romanian deadlift and lateral lunge']
];
db.updates = db.updates || [];
let updateNote = '';
ROUTINE_UPDATES.forEach(([id, swaps, note]) => {
  if (db.updates.includes(id)) return;
  let changed = 0;
  if (!Array.isArray(swaps)) {
    db.routines.forEach((r) => {
      if (!swaps.day.test(r.name) || r.exercises.some((e) => swaps.skip.test(e.name))) return;
      const at = r.exercises.findIndex((e) => swaps.after.test(e.name));
      r.exercises.splice(at < 0 ? r.exercises.length : at + 1, 0, ...swaps.add.map((x) => ({ ...x })));
      changed++;
    });
    db.updates.push(id); if (changed) updateNote = note; return;
  }
  db.routines.forEach((r) => { r.exercises = r.exercises.map((e) => { const hit = swaps.find(([re]) => re.test(e.name)); if (hit) changed++; return hit ? { ...e, ...hit[1] } : e; }); });
  db.updates.push(id);
  if (changed) updateNote = note;
});
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
  catch (e) { toast('Could not save. Storage may be full.'); }
}
save();
// Ask the browser not to clear our data under storage pressure (best effort).
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const unit = () => db.settings.unit || 'kg';

/* ---------- derived data ---------- */
const doneSets = (w) => w.exercises.flatMap((e) => e.sets.filter((s) => s.done));
const volume = (w) => doneSets(w).reduce((t, s) => t + (num(s.kg) || 0) * (num(s.reps) || 0), 0);

function exerciseNames() {
  const names = new Set();
  db.routines.forEach((r) => r.exercises.forEach((e) => names.add(e.name)));
  db.workouts.forEach((w) => w.exercises.forEach((e) => names.add(e.name)));
  return [...names].filter(Boolean).sort((a, b) => a.localeCompare(b));
}
// Most recent completed sets for an exercise (used for "Previous" column)
// Names match ignoring case and any "(…)" detail, so "Lat pulldown (neutral)" finds "Lat pulldown"
const sameExercise = (a, b) => a.toLowerCase() === b.toLowerCase() || shortName(a).toLowerCase() === shortName(b).toLowerCase();
function lastPerformance(name) {
  for (let i = db.workouts.length - 1; i >= 0; i--) {
    const e = db.workouts[i].exercises.find((x) => sameExercise(x.name, name));
    if (e) { const s = e.sets.filter((x) => x.done); if (s.length) return s; }
  }
  return [];
}
// Per-session stats for one exercise, oldest first
function exerciseSessions(name) {
  const out = [];
  db.workouts.forEach((w) => {
    const e = w.exercises.find((x) => sameExercise(x.name, name));
    if (!e) return;
    const sets = e.sets.filter((s) => s.done && num(s.kg) != null && num(s.reps));
    if (!sets.length) return;
    let best = 0, heavy = 0, vol = 0, bestSet = null;
    sets.forEach((s) => {
      const kg = num(s.kg), r = num(s.reps), est = e1rm(kg, r);
      vol += kg * r;
      if (kg > heavy) heavy = kg;
      if (est > best) { best = est; bestSet = s; }
    });
    out.push({ date: w.end || w.start, best, heavy, vol, bestSet, sets });
  });
  return out;
}

/* ---------- muscle recovery ---------- */
// [muscle, base recovery hours after a hard session, group]
const MUSCLES = [
  ['Chest', 72, 'Push'], ['Shoulders', 48, 'Push'], ['Triceps', 48, 'Push'],
  ['Lats', 72, 'Pull'], ['Upper back', 72, 'Pull'], ['Rear delts', 36, 'Pull'], ['Biceps', 48, 'Pull'], ['Forearms', 36, 'Pull'],
  ['Quads', 72, 'Legs'], ['Hamstrings', 72, 'Legs'], ['Glutes', 72, 'Legs'], ['Calves', 36, 'Legs'],
  ['Lower back', 72, 'Core'], ['Abs', 36, 'Core']
];
const MUSCLE_NAMES = MUSCLES.map((m) => m[0]);
// Keyword rules, checked in order: [words to look for, primary muscles, secondary muscles]
const MUSCLE_RULES = [
  [['swing'], ['Glutes', 'Hamstrings'], ['Lower back', 'Shoulders', 'Abs']],
  [['thruster'], ['Quads', 'Shoulders'], ['Glutes', 'Triceps', 'Abs']],
  [['skater'], ['Glutes', 'Quads'], ['Calves', 'Abs']],
  [['mountain climber'], ['Abs'], ['Shoulders', 'Quads']],
  [['dead bug'], ['Abs'], []],
  [['pallof'], ['Abs'], ['Shoulders']],
  [['adduction', 'adductor'], ['Quads'], ['Glutes']],
  [['romanian', 'rdl', 'stiff leg', 'stiff-leg', 'good morning'], ['Hamstrings', 'Glutes'], ['Lower back']],
  [['back extension', 'hyperextension'], ['Lower back'], ['Glutes', 'Hamstrings']],
  [['leg extension'], ['Quads'], []],
  [['leg curl', 'hamstring curl', 'nordic'], ['Hamstrings'], []],
  [['face pull', 'reverse fly', 'reverse flye', 'rear delt'], ['Rear delts'], ['Upper back']],
  [['hip thrust', 'glute bridge', 'kickback', 'abduct'], ['Glutes'], ['Hamstrings']],
  [['deadlift'], ['Hamstrings', 'Glutes', 'Lower back'], ['Upper back', 'Quads', 'Forearms']],
  [['squat', 'leg press', 'lunge', 'step up', 'step-up', 'hack'], ['Quads', 'Glutes'], ['Hamstrings']],
  [['calf'], ['Calves'], []],
  [['dip'], ['Chest', 'Triceps'], ['Shoulders']],
  [['incline'], ['Chest', 'Shoulders'], ['Triceps']],
  [['bench', 'chest press', 'push-up', 'push up', 'pushup', 'floor press'], ['Chest'], ['Triceps', 'Shoulders']],
  [['fly', 'flye', 'pec deck', 'crossover'], ['Chest'], ['Shoulders']],
  [['lateral raise', 'side raise', 'upright row'], ['Shoulders'], ['Upper back']],
  [['overhead press', 'shoulder press', 'military', 'ohp', 'arnold', 'front raise', 'push press'], ['Shoulders'], ['Triceps']],
  [['pullover'], ['Lats'], ['Chest']],
  [['pull-up', 'pull up', 'pullup', 'chin-up', 'chin up', 'chinup', 'pulldown', 'pull down', 'pull-down'], ['Lats'], ['Biceps', 'Upper back']],
  [['row'], ['Upper back', 'Lats'], ['Biceps', 'Rear delts']],
  [['shrug'], ['Upper back'], []],
  [['tricep', 'pushdown', 'push down', 'skull', 'close grip', 'close-grip', 'extension', 'kick back'], ['Triceps'], []],
  [['hammer'], ['Biceps', 'Forearms'], []],
  [['curl'], ['Biceps'], ['Forearms']],
  [['wrist', 'farmer', 'grip'], ['Forearms'], []],
  [['crunch', 'plank', 'sit-up', 'sit up', 'situp', 'leg raise', 'ab wheel', 'rollout', 'core', 'abs', 'russian twist', 'hollow'], ['Abs'], []]
];
function guessMuscles(name) {
  const n = ' ' + name.toLowerCase() + ' ';
  for (const [words, p, s] of MUSCLE_RULES) if (words.some((w) => n.includes(w))) return { p: [...p], s: [...s] };
  return { p: [], s: [] };
}
function musclesFor(name) {
  const own = db.muscles && db.muscles[name.toLowerCase().trim()];
  return own || guessMuscles(name);
}
// Estimate how recovered each muscle is (0–100%) from the sets logged in the last week.
// Each session adds fatigue in proportion to its effective sets (primary = 1, secondary = 0.5),
// which fades linearly over a recovery time that grows with the number of sets.
function recovery(now = Date.now()) {
  const out = {};
  MUSCLES.forEach(([m, base, group]) => { out[m] = { name: m, base, group, fatigue: 0, last: null, readyAt: 0 }; });
  const sessions = db.workouts.slice();
  if (db.active) sessions.push({ ...db.active, end: now });
  sessions.forEach((w) => {
    const t = w.end || w.start;
    const eff = {};
    w.exercises.forEach((e) => {
      const n = e.sets.filter((s) => s.done).length;
      if (!n) return;
      const mm = musclesFor(e.name);
      mm.p.forEach((m) => { eff[m] = (eff[m] || 0) + n; });
      mm.s.forEach((m) => { eff[m] = (eff[m] || 0) + n * 0.5; });
    });
    Object.entries(eff).forEach(([m, sets]) => {
      const r = out[m]; if (!r) return;
      r.last = Math.max(r.last || 0, t);
      const load = Math.min(1, sets / 6);               // ~6 hard sets = fully worked
      const hours = r.base * (0.5 + 0.5 * Math.min(1, sets / 8));
      const elapsed = (now - t) / 3600000;
      r.fatigue += load * Math.max(0, 1 - elapsed / hours);
      if (load > 0.1) r.readyAt = Math.max(r.readyAt, t + hours * 3600000 * (1 - 0.1 / load));
    });
  });
  return MUSCLES.map(([m]) => {
    const r = out[m];
    r.pct = Math.round(100 * (1 - Math.min(1, r.fatigue)));
    return r;
  });
}
const recoveryColor = (pct) => recoveryShade(pct);
function recoveryNote(r, now = Date.now()) {
  if (r.pct >= 90) return r.last ? 'Ready · trained ' + relDay(r.last) : 'Fresh';
  const h = Math.max(1, Math.round((r.readyAt - now) / 3600000));
  return 'Ready in ~' + (h >= 36 ? Math.round(h / 24) + ' days' : h + 'h') + ' · trained ' + relDay(r.last);
}
function recoveryBar(r) {
  return `<div class="rec-row">
    <div class="rec-top"><span class="rec-name">${esc(r.name)}</span><span class="rec-pct num" style="color:${recoveryColor(r.pct)}">${r.pct}%</span></div>
    <div class="rec-track" role="img" aria-label="${esc(r.name)} ${r.pct}% recovered"><i style="width:${Math.max(3, r.pct)}%;background:${recoveryColor(r.pct)}"></i></div>
    <div class="rec-sub">${recoveryNote(r)}</div></div>`;
}
// Average recovery of the primary muscles a routine works
function routineReadiness(routine, rec) {
  const set = new Set(routine.exercises.flatMap((e) => musclesFor(e.name).p));
  const list = rec.filter((r) => set.has(r.name));
  if (!list.length) return null;
  return { pct: Math.round(list.reduce((t, r) => t + r.pct, 0) / list.length), sore: list.filter((r) => r.pct < 60).map((r) => r.name) };
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- workouts ---------- */
function startWorkout(routineId) {
  if (db.active) { location.hash = '#/workout'; toast('Finish or discard the current workout first'); return; }
  const r = db.routines.find((x) => x.id === routineId);
  db.active = {
    id: uid(), routineId: r ? r.id : null, name: r ? r.name : 'Quick workout', start: Date.now(), restEnd: null, restTotal: 0,
    note: r && r.note ? r.note : '', roundRest: r && r.roundRest ? r.roundRest : 90,
    exercises: r ? r.exercises.map((e) => newWorkoutExercise(e.name, e.sets, e.reps, e.rest, { bw: e.bw, circuit: e.circuit })) : []
  };
  save();
  location.hash = '#/workout';
}
// Reps can be a number or text the plan gave: "10–12", "8 each", "30–45 sec"
const repsText = (v) => String(v ?? '').trim();
const kgText = (v) => (num(v) == null ? '' : fmt(num(v)));
function newWorkoutExercise(name, setCount = 3, targetReps = '', rest = 90, opts = {}) {
  const prev = lastPerformance(name);
  const sets = [];
  for (let i = 0; i < Math.max(1, setCount); i++) {
    const p = prev[i] || prev[prev.length - 1];
    // last time's numbers are filled in (marked "auto" so changing set 1 can still update them)
    sets.push({
      prev: p ? `${kgText(p.kg) ? kgText(p.kg) + ' × ' : ''}${repsText(p.reps)}` : '',
      kgHint: p ? kgText(p.kg) : '',
      repsHint: repsText(targetReps) || (p ? repsText(p.reps) : ''),
      kg: p ? kgText(p.kg) : '', reps: p ? repsText(p.reps) : '', auto: !!p, done: false
    });
  }
  return { name, rest: rest || 90, sets, bw: !!opts.bw, circuit: !!opts.circuit };
}
// Reps are typed on the number pad: "10.12" becomes the range "10–12";
// the unit (each side / seconds) is picked separately and kept with the number.
const REP_UNITS = [['', 'reps'], ['each', 'reps each side'], ['sec', 'seconds'], ['sec each', 'seconds each side']];
function splitReps(r) {
  const str = String(r ?? '');
  const m = str.match(/[\d.]+(?:\s*[–-]\s*[\d.]+)?/);
  const u = /sec/i.test(str) ? (/each/i.test(str) ? 'sec each' : 'sec') : /each/i.test(str) ? 'each' : '';
  return { n: m ? m[0].replace(/\s*[-–]\s*/, '–') : '', u };
}
const joinReps = (n, u) => (n ? (u ? `${n} ${u}` : n) : '');
const cleanRepNumber = (v) => String(v).replace(/[^\d.–]/g, '').replace(/^(\d+)\.(\d+)$/, '$1–$2');
// "Dumbbell swing (hold one end of the dumbbell)" → "Dumbbell swing" + "hold one end of the dumbbell"
const shortName = (n) => n.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
const nameDetail = (n) => (n.match(/\(([^)]*)\)/) || [])[1] || '';
// "12 reps", "30 sec", "8 each": add "reps" only to plain numbers
const repsWord = (r) => (/[a-z]/i.test(r) ? r : `${r} rep${r === '1' ? '' : 's'}`);
// How a set reads: "12 kg × 10–12", "30–45 sec, bodyweight", "12 reps"
function setLabel(e, s) {
  const kg = s.kg || s.kgHint, reps = s.reps || s.repsHint;
  if (kg) return `${esc(kg)} ${unit()} × ${esc(reps || '?')}`;
  if (!reps) return 'not set yet';
  return esc(repsWord(reps)) + (e.bw ? ', bodyweight' : '');
}
/* ---------- calories and Apple Health ---------- */
// Estimated with the MET method: active kcal ≈ (MET − 1) × body weight in kg × hours.
// The "− 1" leaves out what you'd burn sitting still, which matches Apple Health's "active energy".
// MET 5 sits between moderate (3.5) and vigorous (6) weight training; circuits count as 8.
const MET_STRENGTH = 5, MET_CIRCUIT = 8;
const SHORTCUT_NAME = 'Lift Log to Health';
function bodyKg() {
  const b = num(db.settings.bodyWeight);
  if (!b || b <= 0) return null;
  return db.settings.bodyUnit === 'lb' ? b * 0.45359237 : b;
}
function isCircuitEx(w, e) {
  if (e.circuit != null) return !!e.circuit;
  const r = db.routines.find((x) => x.id === w.routineId);
  const re = r && r.exercises.find((x) => x.name === e.name);
  return !!(re && re.circuit);
}
function workoutCalories(w) {
  if (w.kcal != null) return w.kcal; // measured by another app (e.g. imported from Motra)
  const kg = bodyKg(); if (!kg) return null;
  const hours = Math.min(4 * 3600000, Math.max(0, (w.end || w.start) - w.start)) / 3600000;
  const flags = w.exercises.flatMap((e) => e.sets.map(() => isCircuitEx(w, e)));
  const circuitShare = flags.length ? flags.filter(Boolean).length / flags.length : 0;
  const met = MET_STRENGTH + (MET_CIRCUIT - MET_STRENGTH) * circuitShare;
  return Math.round((met - 1) * kg * hours);
}
// Opens the Shortcuts app and runs the "Lift Log to Health" shortcut with this workout as text.
function healthUrl(w) {
  const end = w.end || w.start;
  const data = {
    name: w.name,
    minutes: Math.max(1, Math.round((end - w.start) / 60000)),
    minutesAgo: Math.max(0, Math.round((Date.now() - w.start) / 60000)),
    calories: workoutCalories(w) || 0,
    start: new Date(w.start).toISOString()
  };
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(JSON.stringify(data))}`;
}
const weightField = (where) => `<label class="weight-field"><input class="line-input" inputmode="decimal" data-setting="bodyWeight" data-where="${where}" value="${esc(db.settings.bodyWeight || '')}" placeholder="0" aria-label="Your body weight in ${unit()}"><span>${esc(db.settings.bodyWeight ? db.settings.bodyUnit || unit() : unit())}</span></label>`;

function finishWorkout() {
  const a = db.active; if (!a) return;
  const anyDone = a.exercises.some((e) => e.sets.some((s) => s.done));
  if (!anyDone) {
    if (!confirm('No sets are ticked off. Discard this workout?')) return;
    db.active = null; save(); location.hash = '#/today'; return;
  }
  // count personal bests (estimated 1RM above anything earlier)
  let prs = 0;
  a.exercises.forEach((e) => {
    const before = exerciseSessions(e.name);
    const prevBest = before.reduce((m, s) => Math.max(m, s.best), 0);
    const nowBest = e.sets.filter((s) => s.done && num(s.kg) != null && num(s.reps))
      .reduce((m, s) => Math.max(m, e1rm(num(s.kg), num(s.reps))), 0);
    if (before.length && nowBest > prevBest + 0.01) prs++;
  });
  const w = {
    id: a.id, routineId: a.routineId, name: a.name, start: a.start, end: Date.now(), prs,
    exercises: a.exercises
      .map((e) => ({ name: e.name, ...(e.circuit ? { circuit: true } : {}), sets: e.sets.filter((s) => s.done).map((s) => ({ kg: s.kg, reps: s.reps, done: true })) }))
      .filter((e) => e.sets.length)
  };
  db.workouts.push(w);
  db.active = null;
  // hand it straight to the Apple Health shortcut, if that's switched on (the Finish tap lets the page open Shortcuts)
  const toHealth = autoHealth() && workoutCalories(w) != null;
  if (toHealth) w.health = Date.now();
  save();
  toast(prs ? `Workout saved, ${prs} new personal best${prs > 1 ? 's' : ''}!` : 'Workout saved');
  location.hash = '#/history/' + w.id;
  if (toHealth) location.href = healthUrl(w);
}
const autoHealth = () => db.settings.autoHealth !== false;

// Body diagram: an outline plus one path per muscle, front and back, in a 200×430 box per view.
// "marks" holds a box around each muscle so a pen circle can be drawn around it.
const BODY = {"outline":"M100.0 8.0 C96.3 8.0 92.0 9.0 89.0 11.0 C86.0 13.0 83.3 16.5 82.0 20.0 C80.7 23.5 80.8 28.0 81.0 32.0 C81.2 36.0 81.8 40.5 83.0 44.0 C84.2 47.5 86.8 50.2 88.0 53.0 C89.2 55.8 90.7 58.8 90.0 61.0 C89.3 63.2 87.3 64.5 84.0 66.0 C80.7 67.5 74.5 68.7 70.0 70.0 C65.5 71.3 60.7 72.2 57.0 74.0 C53.3 75.8 50.5 77.8 48.0 81.0 C45.5 84.2 43.3 88.7 42.0 93.0 C40.7 97.3 40.7 102.2 40.0 107.0 C39.3 111.8 38.7 116.5 38.0 122.0 C37.3 127.5 36.7 134.0 36.0 140.0 C35.3 146.0 35.0 152.0 34.0 158.0 C33.0 164.0 31.2 169.7 30.0 176.0 C28.8 182.3 27.8 189.7 27.0 196.0 C26.2 202.3 25.5 208.5 25.0 214.0 C24.5 219.5 24.7 224.8 24.0 229.0 C23.3 233.2 21.7 235.3 21.0 239.0 C20.3 242.7 19.8 247.3 20.0 251.0 C20.2 254.7 20.8 258.5 22.0 261.0 C23.2 263.5 25.3 266.0 27.0 266.0 C28.7 266.0 30.8 263.7 32.0 261.0 C33.2 258.3 33.5 253.7 34.0 250.0 C34.5 246.3 34.3 243.2 35.0 239.0 C35.7 234.8 36.8 230.7 38.0 225.0 C39.2 219.3 40.7 211.5 42.0 205.0 C43.3 198.5 44.8 192.2 46.0 186.0 C47.2 179.8 48.0 174.0 49.0 168.0 C50.0 162.0 51.0 156.2 52.0 150.0 C53.0 143.8 54.2 136.3 55.0 131.0 C55.8 125.7 56.3 117.7 57.0 118.0 C57.7 118.3 58.3 127.5 59.0 133.0 C59.7 138.5 60.5 145.2 61.0 151.0 C61.5 156.8 62.2 162.5 62.0 168.0 C61.8 173.5 60.7 178.8 60.0 184.0 C59.3 189.2 58.5 193.7 58.0 199.0 C57.5 204.3 57.0 209.0 57.0 216.0 C57.0 223.0 57.5 232.7 58.0 241.0 C58.5 249.3 59.2 257.8 60.0 266.0 C60.8 274.2 62.3 283.5 63.0 290.0 C63.7 296.5 64.2 299.5 64.0 305.0 C63.8 310.5 62.2 316.3 62.0 323.0 C61.8 329.7 62.3 337.8 63.0 345.0 C63.7 352.2 65.2 359.2 66.0 366.0 C66.8 372.8 68.0 380.7 68.0 386.0 C68.0 391.3 66.8 394.3 66.0 398.0 C65.2 401.7 62.3 405.3 63.0 408.0 C63.7 410.7 66.2 413.0 70.0 414.0 C73.8 415.0 82.7 415.2 86.0 414.0 C89.3 412.8 89.7 410.0 90.0 407.0 C90.3 404.0 88.5 399.8 88.0 396.0 C87.5 392.2 87.0 390.0 87.0 384.0 C87.0 378.0 87.5 368.0 88.0 360.0 C88.5 352.0 89.8 343.7 90.0 336.0 C90.2 328.3 89.0 320.0 89.0 314.0 C89.0 308.0 89.5 306.3 90.0 300.0 C90.5 293.7 91.3 284.3 92.0 276.0 C92.7 267.7 93.3 258.0 94.0 250.0 C94.7 242.0 95.0 233.2 96.0 228.0 C97.0 222.8 98.7 219.0 100.0 219.0 C101.3 219.0 103.0 222.8 104.0 228.0 C105.0 233.2 105.3 242.0 106.0 250.0 C106.7 258.0 107.3 267.7 108.0 276.0 C108.7 284.3 109.5 293.7 110.0 300.0 C110.5 306.3 111.0 308.0 111.0 314.0 C111.0 320.0 109.8 328.3 110.0 336.0 C110.2 343.7 111.5 352.0 112.0 360.0 C112.5 368.0 113.0 378.0 113.0 384.0 C113.0 390.0 112.5 392.2 112.0 396.0 C111.5 399.8 109.7 404.0 110.0 407.0 C110.3 410.0 110.7 412.8 114.0 414.0 C117.3 415.2 126.2 415.0 130.0 414.0 C133.8 413.0 136.3 410.7 137.0 408.0 C137.7 405.3 134.8 401.7 134.0 398.0 C133.2 394.3 132.0 391.3 132.0 386.0 C132.0 380.7 133.2 372.8 134.0 366.0 C134.8 359.2 136.3 352.2 137.0 345.0 C137.7 337.8 138.2 329.7 138.0 323.0 C137.8 316.3 136.2 310.5 136.0 305.0 C135.8 299.5 136.3 296.5 137.0 290.0 C137.7 283.5 139.2 274.2 140.0 266.0 C140.8 257.8 141.5 249.3 142.0 241.0 C142.5 232.7 143.0 223.0 143.0 216.0 C143.0 209.0 142.5 204.3 142.0 199.0 C141.5 193.7 140.7 189.2 140.0 184.0 C139.3 178.8 138.2 173.5 138.0 168.0 C137.8 162.5 138.5 156.8 139.0 151.0 C139.5 145.2 140.3 138.5 141.0 133.0 C141.7 127.5 142.3 118.3 143.0 118.0 C143.7 117.7 144.2 125.7 145.0 131.0 C145.8 136.3 147.0 143.8 148.0 150.0 C149.0 156.2 150.0 162.0 151.0 168.0 C152.0 174.0 152.8 179.8 154.0 186.0 C155.2 192.2 156.7 198.5 158.0 205.0 C159.3 211.5 160.8 219.3 162.0 225.0 C163.2 230.7 164.3 234.8 165.0 239.0 C165.7 243.2 165.5 246.3 166.0 250.0 C166.5 253.7 166.8 258.3 168.0 261.0 C169.2 263.7 171.3 266.0 173.0 266.0 C174.7 266.0 176.8 263.5 178.0 261.0 C179.2 258.5 179.8 254.7 180.0 251.0 C180.2 247.3 179.7 242.7 179.0 239.0 C178.3 235.3 176.7 233.2 176.0 229.0 C175.3 224.8 175.5 219.5 175.0 214.0 C174.5 208.5 173.8 202.3 173.0 196.0 C172.2 189.7 171.2 182.3 170.0 176.0 C168.8 169.7 167.0 164.0 166.0 158.0 C165.0 152.0 164.7 146.0 164.0 140.0 C163.3 134.0 162.7 127.5 162.0 122.0 C161.3 116.5 160.7 111.8 160.0 107.0 C159.3 102.2 159.3 97.3 158.0 93.0 C156.7 88.7 154.5 84.2 152.0 81.0 C149.5 77.8 146.7 75.8 143.0 74.0 C139.3 72.2 134.5 71.3 130.0 70.0 C125.5 68.7 119.3 67.5 116.0 66.0 C112.7 64.5 110.7 63.2 110.0 61.0 C109.3 58.8 110.8 55.8 112.0 53.0 C113.2 50.2 115.8 47.5 117.0 44.0 C118.2 40.5 118.8 36.0 119.0 32.0 C119.2 28.0 119.3 23.5 118.0 20.0 C116.7 16.5 114.0 13.0 111.0 11.0 C108.0 9.0 103.7 8.0 100.0 8.0 Z","front":[["Upper back","M90.0 62.0 C89.3 61.3 86.8 64.7 84.0 66.0 C81.2 67.3 73.7 68.8 73.0 70.0 C72.3 71.2 77.5 73.0 80.0 73.0 C82.5 73.0 86.3 71.8 88.0 70.0 C89.7 68.2 90.7 62.7 90.0 62.0 Z"],["Upper back","M110.0 62.0 C110.7 61.3 113.2 64.7 116.0 66.0 C118.8 67.3 126.3 68.8 127.0 70.0 C127.7 71.2 122.5 73.0 120.0 73.0 C117.5 73.0 113.7 71.8 112.0 70.0 C110.3 68.2 109.3 62.7 110.0 62.0 Z"],["Shoulders","M71.0 71.0 C68.7 70.2 61.7 71.5 58.0 73.0 C54.3 74.5 51.5 76.8 49.0 80.0 C46.5 83.2 44.2 87.7 43.0 92.0 C41.8 96.3 41.7 101.7 42.0 106.0 C42.3 110.3 43.7 117.7 45.0 118.0 C46.3 118.3 48.2 111.7 50.0 108.0 C51.8 104.3 53.7 99.7 56.0 96.0 C58.3 92.3 61.3 89.0 64.0 86.0 C66.7 83.0 70.8 80.5 72.0 78.0 C73.2 75.5 73.3 71.8 71.0 71.0 Z"],["Shoulders","M129.0 71.0 C131.3 70.2 138.3 71.5 142.0 73.0 C145.7 74.5 148.5 76.8 151.0 80.0 C153.5 83.2 155.8 87.7 157.0 92.0 C158.2 96.3 158.3 101.7 158.0 106.0 C157.7 110.3 156.3 117.7 155.0 118.0 C153.7 118.3 151.8 111.7 150.0 108.0 C148.2 104.3 146.3 99.7 144.0 96.0 C141.7 92.3 138.7 89.0 136.0 86.0 C133.3 83.0 129.2 80.5 128.0 78.0 C126.8 75.5 126.7 71.8 129.0 71.0 Z"],["Chest","M98.0 79.0 C96.0 73.0 90.0 76.2 86.0 76.0 C82.0 75.8 77.7 76.3 74.0 78.0 C70.3 79.7 66.7 82.7 64.0 86.0 C61.3 89.3 58.5 94.3 58.0 98.0 C57.5 101.7 59.0 105.3 61.0 108.0 C63.0 110.7 66.2 112.7 70.0 114.0 C73.8 115.3 79.3 116.3 84.0 116.0 C88.7 115.7 95.7 118.2 98.0 112.0 C100.3 105.8 100.0 85.0 98.0 79.0 Z"],["Chest","M102.0 79.0 C104.0 73.0 110.0 76.2 114.0 76.0 C118.0 75.8 122.3 76.3 126.0 78.0 C129.7 79.7 133.3 82.7 136.0 86.0 C138.7 89.3 141.5 94.3 142.0 98.0 C142.5 101.7 141.0 105.3 139.0 108.0 C137.0 110.7 133.8 112.7 130.0 114.0 C126.2 115.3 120.7 116.3 116.0 116.0 C111.3 115.7 104.3 118.2 102.0 112.0 C99.7 105.8 100.0 85.0 102.0 79.0 Z"],["Biceps","M54.0 114.0 C52.3 113.7 48.7 118.7 47.0 122.0 C45.3 125.3 44.5 129.8 44.0 134.0 C43.5 138.2 43.5 143.2 44.0 147.0 C44.5 150.8 45.7 156.5 47.0 157.0 C48.3 157.5 50.5 153.3 52.0 150.0 C53.5 146.7 55.2 141.3 56.0 137.0 C56.8 132.7 57.3 127.8 57.0 124.0 C56.7 120.2 55.7 114.3 54.0 114.0 Z"],["Biceps","M146.0 114.0 C147.7 113.7 151.3 118.7 153.0 122.0 C154.7 125.3 155.5 129.8 156.0 134.0 C156.5 138.2 156.5 143.2 156.0 147.0 C155.5 150.8 154.3 156.5 153.0 157.0 C151.7 157.5 149.5 153.3 148.0 150.0 C146.5 146.7 144.8 141.3 144.0 137.0 C143.2 132.7 142.7 127.8 143.0 124.0 C143.3 120.2 144.3 114.3 146.0 114.0 Z"],["Forearms","M40.0 160.0 C38.8 159.7 36.5 167.0 35.0 172.0 C33.5 177.0 32.2 184.0 31.0 190.0 C29.8 196.0 28.5 202.7 28.0 208.0 C27.5 213.3 27.2 221.7 28.0 222.0 C28.8 222.3 31.3 215.0 33.0 210.0 C34.7 205.0 36.5 198.0 38.0 192.0 C39.5 186.0 41.7 179.3 42.0 174.0 C42.3 168.7 41.2 160.3 40.0 160.0 Z"],["Forearms","M160.0 160.0 C161.2 159.7 163.5 167.0 165.0 172.0 C166.5 177.0 167.8 184.0 169.0 190.0 C170.2 196.0 171.5 202.7 172.0 208.0 C172.5 213.3 172.8 221.7 172.0 222.0 C171.2 222.3 168.7 215.0 167.0 210.0 C165.3 205.0 163.5 198.0 162.0 192.0 C160.5 186.0 158.3 179.3 158.0 174.0 C157.7 168.7 158.8 160.3 160.0 160.0 Z"],["Forearms","M46.0 166.0 C46.7 167.0 48.2 174.7 48.0 180.0 C47.8 185.3 46.3 192.3 45.0 198.0 C43.7 203.7 41.7 209.3 40.0 214.0 C38.3 218.7 35.5 227.0 35.0 226.0 C34.5 225.0 36.0 214.0 37.0 208.0 C38.0 202.0 39.8 195.7 41.0 190.0 C42.2 184.3 43.2 178.0 44.0 174.0 C44.8 170.0 45.3 165.0 46.0 166.0 Z"],["Forearms","M154.0 166.0 C153.3 167.0 151.8 174.7 152.0 180.0 C152.2 185.3 153.7 192.3 155.0 198.0 C156.3 203.7 158.3 209.3 160.0 214.0 C161.7 218.7 164.5 227.0 165.0 226.0 C165.5 225.0 164.0 214.0 163.0 208.0 C162.0 202.0 160.2 195.7 159.0 190.0 C157.8 184.3 156.8 178.0 156.0 174.0 C155.2 170.0 154.7 165.0 154.0 166.0 Z"],["Abs","M67.0 121.0 C66.2 124.5 69.2 133.5 70.0 140.0 C70.8 146.5 71.0 153.3 72.0 160.0 C73.0 166.7 74.3 174.7 76.0 180.0 C77.7 185.3 80.7 192.7 82.0 192.0 C83.3 191.3 83.7 183.0 84.0 176.0 C84.3 169.0 84.3 158.2 84.0 150.0 C83.7 141.8 83.5 132.2 82.0 127.0 C80.5 121.8 77.5 120.0 75.0 119.0 C72.5 118.0 67.8 117.5 67.0 121.0 Z"],["Abs","M133.0 121.0 C133.8 124.5 130.8 133.5 130.0 140.0 C129.2 146.5 129.0 153.3 128.0 160.0 C127.0 166.7 125.7 174.7 124.0 180.0 C122.3 185.3 119.3 192.7 118.0 192.0 C116.7 191.3 116.3 183.0 116.0 176.0 C115.7 169.0 115.7 158.2 116.0 150.0 C116.3 141.8 116.5 132.2 118.0 127.0 C119.5 121.8 122.5 120.0 125.0 119.0 C127.5 118.0 132.2 117.5 133.0 121.0 Z"],["Quads","M62.0 214.0 C60.0 215.7 58.5 228.0 58.0 236.0 C57.5 244.0 58.0 254.0 59.0 262.0 C60.0 270.0 62.2 278.3 64.0 284.0 C65.8 289.7 68.5 297.3 70.0 296.0 C71.5 294.7 72.5 284.0 73.0 276.0 C73.5 268.0 73.5 256.3 73.0 248.0 C72.5 239.7 71.8 231.7 70.0 226.0 C68.2 220.3 64.0 212.3 62.0 214.0 Z"],["Quads","M138.0 214.0 C140.0 215.7 141.5 228.0 142.0 236.0 C142.5 244.0 142.0 254.0 141.0 262.0 C140.0 270.0 137.8 278.3 136.0 284.0 C134.2 289.7 131.5 297.3 130.0 296.0 C128.5 294.7 127.5 284.0 127.0 276.0 C126.5 268.0 126.5 256.3 127.0 248.0 C127.5 239.7 128.2 231.7 130.0 226.0 C131.8 220.3 136.0 212.3 138.0 214.0 Z"],["Quads","M76.0 207.0 C74.0 208.3 72.5 223.2 72.0 232.0 C71.5 240.8 72.2 251.3 73.0 260.0 C73.8 268.7 75.7 278.7 77.0 284.0 C78.3 289.3 79.5 293.3 81.0 292.0 C82.5 290.7 85.0 283.0 86.0 276.0 C87.0 269.0 87.3 258.7 87.0 250.0 C86.7 241.3 85.8 231.2 84.0 224.0 C82.2 216.8 78.0 205.7 76.0 207.0 Z"],["Quads","M124.0 207.0 C126.0 208.3 127.5 223.2 128.0 232.0 C128.5 240.8 127.8 251.3 127.0 260.0 C126.2 268.7 124.3 278.7 123.0 284.0 C121.7 289.3 120.5 293.3 119.0 292.0 C117.5 290.7 115.0 283.0 114.0 276.0 C113.0 269.0 112.7 258.7 113.0 250.0 C113.3 241.3 114.2 231.2 116.0 224.0 C117.8 216.8 122.0 205.7 124.0 207.0 Z"],["Quads","M90.0 252.0 C91.2 252.3 94.3 261.0 95.0 266.0 C95.7 271.0 95.2 277.3 94.0 282.0 C92.8 286.7 90.0 291.7 88.0 294.0 C86.0 296.3 82.3 298.3 82.0 296.0 C81.7 293.7 85.0 285.3 86.0 280.0 C87.0 274.7 87.3 268.7 88.0 264.0 C88.7 259.3 88.8 251.7 90.0 252.0 Z"],["Quads","M110.0 252.0 C108.8 252.3 105.7 261.0 105.0 266.0 C104.3 271.0 104.8 277.3 106.0 282.0 C107.2 286.7 110.0 291.7 112.0 294.0 C114.0 296.3 117.7 298.3 118.0 296.0 C118.3 293.7 115.0 285.3 114.0 280.0 C113.0 274.7 112.7 268.7 112.0 264.0 C111.3 259.3 111.2 251.7 110.0 252.0 Z"],["Calves","M88.0 310.0 C90.0 309.3 93.8 320.0 95.0 326.0 C96.2 332.0 95.8 340.0 95.0 346.0 C94.2 352.0 91.8 361.0 90.0 362.0 C88.2 363.0 85.2 357.3 84.0 352.0 C82.8 346.7 82.3 337.0 83.0 330.0 C83.7 323.0 86.0 310.7 88.0 310.0 Z"],["Calves","M112.0 310.0 C110.0 309.3 106.2 320.0 105.0 326.0 C103.8 332.0 104.2 340.0 105.0 346.0 C105.8 352.0 108.2 361.0 110.0 362.0 C111.8 363.0 114.8 357.3 116.0 352.0 C117.2 346.7 117.7 337.0 117.0 330.0 C116.3 323.0 114.0 310.7 112.0 310.0 Z"],["Calves","M66.0 308.0 C64.2 309.3 62.3 321.0 62.0 328.0 C61.7 335.0 62.7 344.3 64.0 350.0 C65.3 355.7 68.3 363.7 70.0 362.0 C71.7 360.3 73.5 347.0 74.0 340.0 C74.5 333.0 74.3 325.3 73.0 320.0 C71.7 314.7 67.8 306.7 66.0 308.0 Z"],["Calves","M134.0 308.0 C135.8 309.3 137.7 321.0 138.0 328.0 C138.3 335.0 137.3 344.3 136.0 350.0 C134.7 355.7 131.7 363.7 130.0 362.0 C128.3 360.3 126.5 347.0 126.0 340.0 C125.5 333.0 125.7 325.3 127.0 320.0 C128.3 314.7 132.2 306.7 134.0 308.0 Z"],["Abs","M89.5 121 L95.0 121 Q98.5 121 98.5 124.5 L98.5 133.5 Q98.5 137 95.0 137 L89.5 137 Q86 137 86 133.5 L86 124.5 Q86 121 89.5 121 Z"],["Abs","M105.0 121 L110.5 121 Q114.0 121 114.0 124.5 L114.0 133.5 Q114.0 137 110.5 137 L105.0 137 Q101.5 137 101.5 133.5 L101.5 124.5 Q101.5 121 105.0 121 Z"],["Abs","M89.5 140 L95.0 140 Q98.5 140 98.5 143.5 L98.5 152.5 Q98.5 156 95.0 156 L89.5 156 Q86 156 86 152.5 L86 143.5 Q86 140 89.5 140 Z"],["Abs","M105.0 140 L110.5 140 Q114.0 140 114.0 143.5 L114.0 152.5 Q114.0 156 110.5 156 L105.0 156 Q101.5 156 101.5 152.5 L101.5 143.5 Q101.5 140 105.0 140 Z"],["Abs","M89.5 159 L95.0 159 Q98.5 159 98.5 162.5 L98.5 171.5 Q98.5 175 95.0 175 L89.5 175 Q86 175 86 171.5 L86 162.5 Q86 159 89.5 159 Z"],["Abs","M105.0 159 L110.5 159 Q114.0 159 114.0 162.5 L114.0 171.5 Q114.0 175 110.5 175 L105.0 175 Q101.5 175 101.5 171.5 L101.5 162.5 Q101.5 159 105.0 159 Z"],["Abs","M86.0 178.0 C87.2 176.6 97.2 175.2 98.5 178.0 C99.8 180.8 99.2 203.6 98.5 206.0 C97.8 208.4 93.2 203.4 92.0 202.0 C90.8 200.6 87.1 194.4 86.5 192.0 C85.9 189.6 84.8 179.4 86.0 178.0 Z"],["Abs","M114.0 178.0 C112.8 176.6 102.8 175.2 101.5 178.0 C100.2 180.8 100.8 203.6 101.5 206.0 C102.2 208.4 106.8 203.4 108.0 202.0 C109.2 200.6 112.9 194.4 113.5 192.0 C114.1 189.6 115.2 179.4 114.0 178.0 Z"]],"back":[["Upper back","M100.0 52.0 C97.3 52.0 95.3 57.5 92.0 60.0 C88.7 62.5 84.7 64.7 80.0 67.0 C75.3 69.3 64.7 71.8 64.0 74.0 C63.3 76.2 72.3 76.7 76.0 80.0 C79.7 83.3 83.0 88.7 86.0 94.0 C89.0 99.3 91.7 106.0 94.0 112.0 C96.3 118.0 98.0 130.0 100.0 130.0 C102.0 130.0 103.7 118.0 106.0 112.0 C108.3 106.0 111.0 99.3 114.0 94.0 C117.0 88.7 120.3 83.3 124.0 80.0 C127.7 76.7 136.7 76.2 136.0 74.0 C135.3 71.8 124.7 69.3 120.0 67.0 C115.3 64.7 111.3 62.5 108.0 60.0 C104.7 57.5 102.7 52.0 100.0 52.0 Z"],["Rear delts","M64.0 75.0 C61.7 73.8 55.3 74.2 52.0 76.0 C48.7 77.8 45.7 81.7 44.0 86.0 C42.3 90.3 41.8 96.7 42.0 102.0 C42.2 107.3 43.3 117.7 45.0 118.0 C46.7 118.3 49.8 108.3 52.0 104.0 C54.2 99.7 55.7 95.5 58.0 92.0 C60.3 88.5 65.0 85.8 66.0 83.0 C67.0 80.2 66.3 76.2 64.0 75.0 Z"],["Rear delts","M136.0 75.0 C138.3 73.8 144.7 74.2 148.0 76.0 C151.3 77.8 154.3 81.7 156.0 86.0 C157.7 90.3 158.2 96.7 158.0 102.0 C157.8 107.3 156.7 117.7 155.0 118.0 C153.3 118.3 150.2 108.3 148.0 104.0 C145.8 99.7 144.3 95.5 142.0 92.0 C139.7 88.5 135.0 85.8 134.0 83.0 C133.0 80.2 133.7 76.2 136.0 75.0 Z"],["Upper back","M68.0 87.0 C65.0 87.7 62.7 93.5 62.0 97.0 C61.3 100.5 61.7 105.5 64.0 108.0 C66.3 110.5 72.5 112.7 76.0 112.0 C79.5 111.3 84.3 107.2 85.0 104.0 C85.7 100.8 82.8 95.8 80.0 93.0 C77.2 90.2 71.0 86.3 68.0 87.0 Z"],["Upper back","M132.0 87.0 C135.0 87.7 137.3 93.5 138.0 97.0 C138.7 100.5 138.3 105.5 136.0 108.0 C133.7 110.5 127.5 112.7 124.0 112.0 C120.5 111.3 115.7 107.2 115.0 104.0 C114.3 100.8 117.2 95.8 120.0 93.0 C122.8 90.2 129.0 86.3 132.0 87.0 Z"],["Lats","M60.0 110.0 C58.0 111.8 56.0 120.7 56.0 127.0 C56.0 133.3 57.7 141.2 60.0 148.0 C62.3 154.8 65.8 162.0 70.0 168.0 C74.2 174.0 81.8 184.7 85.0 184.0 C88.2 183.3 88.3 171.3 89.0 164.0 C89.7 156.7 89.3 147.3 89.0 140.0 C88.7 132.7 88.8 124.2 87.0 120.0 C85.2 115.8 81.2 115.7 78.0 115.0 C74.8 114.3 71.0 116.8 68.0 116.0 C65.0 115.2 62.0 108.2 60.0 110.0 Z"],["Lats","M140.0 110.0 C142.0 111.8 144.0 120.7 144.0 127.0 C144.0 133.3 142.3 141.2 140.0 148.0 C137.7 154.8 134.2 162.0 130.0 168.0 C125.8 174.0 118.2 184.7 115.0 184.0 C111.8 183.3 111.7 171.3 111.0 164.0 C110.3 156.7 110.7 147.3 111.0 140.0 C111.3 132.7 111.2 124.2 113.0 120.0 C114.8 115.8 118.8 115.7 122.0 115.0 C125.2 114.3 129.0 116.8 132.0 116.0 C135.0 115.2 138.0 108.2 140.0 110.0 Z"],["Lower back","M92.0 133.0 C93.3 131.7 96.8 140.8 98.0 148.0 C99.2 155.2 99.0 167.3 99.0 176.0 C99.0 184.7 99.2 195.7 98.0 200.0 C96.8 204.3 93.3 205.3 92.0 202.0 C90.7 198.7 90.3 187.7 90.0 180.0 C89.7 172.3 89.7 163.8 90.0 156.0 C90.3 148.2 90.7 134.3 92.0 133.0 Z"],["Lower back","M108.0 133.0 C106.7 131.7 103.2 140.8 102.0 148.0 C100.8 155.2 101.0 167.3 101.0 176.0 C101.0 184.7 100.8 195.7 102.0 200.0 C103.2 204.3 106.7 205.3 108.0 202.0 C109.3 198.7 109.7 187.7 110.0 180.0 C110.3 172.3 110.3 163.8 110.0 156.0 C109.7 148.2 109.3 134.3 108.0 133.0 Z"],["Triceps","M50.0 106.0 C47.7 105.3 43.8 110.0 42.0 114.0 C40.2 118.0 39.3 124.5 39.0 130.0 C38.7 135.5 39.2 142.0 40.0 147.0 C40.8 152.0 42.3 159.3 44.0 160.0 C45.7 160.7 48.2 155.2 50.0 151.0 C51.8 146.8 54.0 140.5 55.0 135.0 C56.0 129.5 56.8 122.8 56.0 118.0 C55.2 113.2 52.3 106.7 50.0 106.0 Z"],["Triceps","M150.0 106.0 C152.3 105.3 156.2 110.0 158.0 114.0 C159.8 118.0 160.7 124.5 161.0 130.0 C161.3 135.5 160.8 142.0 160.0 147.0 C159.2 152.0 157.7 159.3 156.0 160.0 C154.3 160.7 151.8 155.2 150.0 151.0 C148.2 146.8 146.0 140.5 145.0 135.0 C144.0 129.5 143.2 122.8 144.0 118.0 C144.8 113.2 147.7 106.7 150.0 106.0 Z"],["Forearms","M40.0 160.0 C38.8 159.7 36.5 167.0 35.0 172.0 C33.5 177.0 32.2 184.0 31.0 190.0 C29.8 196.0 28.5 202.7 28.0 208.0 C27.5 213.3 27.2 221.7 28.0 222.0 C28.8 222.3 31.3 215.0 33.0 210.0 C34.7 205.0 36.5 198.0 38.0 192.0 C39.5 186.0 41.7 179.3 42.0 174.0 C42.3 168.7 41.2 160.3 40.0 160.0 Z"],["Forearms","M160.0 160.0 C161.2 159.7 163.5 167.0 165.0 172.0 C166.5 177.0 167.8 184.0 169.0 190.0 C170.2 196.0 171.5 202.7 172.0 208.0 C172.5 213.3 172.8 221.7 172.0 222.0 C171.2 222.3 168.7 215.0 167.0 210.0 C165.3 205.0 163.5 198.0 162.0 192.0 C160.5 186.0 158.3 179.3 158.0 174.0 C157.7 168.7 158.8 160.3 160.0 160.0 Z"],["Forearms","M46.0 166.0 C46.7 167.0 48.2 174.7 48.0 180.0 C47.8 185.3 46.3 192.3 45.0 198.0 C43.7 203.7 41.7 209.3 40.0 214.0 C38.3 218.7 35.5 227.0 35.0 226.0 C34.5 225.0 36.0 214.0 37.0 208.0 C38.0 202.0 39.8 195.7 41.0 190.0 C42.2 184.3 43.2 178.0 44.0 174.0 C44.8 170.0 45.3 165.0 46.0 166.0 Z"],["Forearms","M154.0 166.0 C153.3 167.0 151.8 174.7 152.0 180.0 C152.2 185.3 153.7 192.3 155.0 198.0 C156.3 203.7 158.3 209.3 160.0 214.0 C161.7 218.7 164.5 227.0 165.0 226.0 C165.5 225.0 164.0 214.0 163.0 208.0 C162.0 202.0 160.2 195.7 159.0 190.0 C157.8 184.3 156.8 178.0 156.0 174.0 C155.2 170.0 154.7 165.0 154.0 166.0 Z"],["Glutes","M68.0 197.0 C64.2 199.3 62.0 204.3 61.0 209.0 C60.0 213.7 60.5 220.2 62.0 225.0 C63.5 229.8 66.0 235.5 70.0 238.0 C74.0 240.5 81.3 240.7 86.0 240.0 C90.7 239.3 95.8 238.3 98.0 234.0 C100.2 229.7 99.0 219.5 99.0 214.0 C99.0 208.5 100.5 204.2 98.0 201.0 C95.5 197.8 89.0 195.7 84.0 195.0 C79.0 194.3 71.8 194.7 68.0 197.0 Z"],["Glutes","M132.0 197.0 C135.8 199.3 138.0 204.3 139.0 209.0 C140.0 213.7 139.5 220.2 138.0 225.0 C136.5 229.8 134.0 235.5 130.0 238.0 C126.0 240.5 118.7 240.7 114.0 240.0 C109.3 239.3 104.2 238.3 102.0 234.0 C99.8 229.7 101.0 219.5 101.0 214.0 C101.0 208.5 99.5 204.2 102.0 201.0 C104.5 197.8 111.0 195.7 116.0 195.0 C121.0 194.3 128.2 194.7 132.0 197.0 Z"],["Hamstrings","M63.0 245.0 C61.3 248.3 60.0 258.2 60.0 265.0 C60.0 271.8 61.3 280.5 63.0 286.0 C64.7 291.5 68.0 299.0 70.0 298.0 C72.0 297.0 74.2 287.0 75.0 280.0 C75.8 273.0 75.8 261.8 75.0 256.0 C74.2 250.2 72.0 246.8 70.0 245.0 C68.0 243.2 64.7 241.7 63.0 245.0 Z"],["Hamstrings","M137.0 245.0 C138.7 248.3 140.0 258.2 140.0 265.0 C140.0 271.8 138.7 280.5 137.0 286.0 C135.3 291.5 132.0 299.0 130.0 298.0 C128.0 297.0 125.8 287.0 125.0 280.0 C124.2 273.0 124.2 261.8 125.0 256.0 C125.8 250.2 128.0 246.8 130.0 245.0 C132.0 243.2 135.3 241.7 137.0 245.0 Z"],["Hamstrings","M80.0 245.0 C77.7 248.8 77.8 260.2 78.0 268.0 C78.2 275.8 79.3 287.7 81.0 292.0 C82.7 296.3 85.8 296.7 88.0 294.0 C90.2 291.3 92.8 282.3 94.0 276.0 C95.2 269.7 95.3 261.2 95.0 256.0 C94.7 250.8 94.5 246.8 92.0 245.0 C89.5 243.2 82.3 241.2 80.0 245.0 Z"],["Hamstrings","M120.0 245.0 C122.3 248.8 122.2 260.2 122.0 268.0 C121.8 275.8 120.7 287.7 119.0 292.0 C117.3 296.3 114.2 296.7 112.0 294.0 C109.8 291.3 107.2 282.3 106.0 276.0 C104.8 269.7 104.7 261.2 105.0 256.0 C105.3 250.8 105.5 246.8 108.0 245.0 C110.5 243.2 117.7 241.2 120.0 245.0 Z"],["Calves","M67.0 307.0 C65.2 309.3 61.7 317.0 61.0 323.0 C60.3 329.0 61.5 338.0 63.0 343.0 C64.5 348.0 67.8 352.7 70.0 353.0 C72.2 353.3 75.0 350.0 76.0 345.0 C77.0 340.0 76.7 329.0 76.0 323.0 C75.3 317.0 73.5 311.7 72.0 309.0 C70.5 306.3 68.8 304.7 67.0 307.0 Z"],["Calves","M133.0 307.0 C134.8 309.3 138.3 317.0 139.0 323.0 C139.7 329.0 138.5 338.0 137.0 343.0 C135.5 348.0 132.2 352.7 130.0 353.0 C127.8 353.3 125.0 350.0 124.0 345.0 C123.0 340.0 123.3 329.0 124.0 323.0 C124.7 317.0 126.5 311.7 128.0 309.0 C129.5 306.3 131.2 304.7 133.0 307.0 Z"],["Calves","M82.0 307.0 C80.3 310.0 79.2 318.7 79.0 325.0 C78.8 331.3 79.7 340.3 81.0 345.0 C82.3 349.7 85.0 353.3 87.0 353.0 C89.0 352.7 91.8 348.0 93.0 343.0 C94.2 338.0 94.7 329.0 94.0 323.0 C93.3 317.0 91.0 309.7 89.0 307.0 C87.0 304.3 83.7 304.0 82.0 307.0 Z"],["Calves","M118.0 307.0 C119.7 310.0 120.8 318.7 121.0 325.0 C121.2 331.3 120.3 340.3 119.0 345.0 C117.7 349.7 115.0 353.3 113.0 353.0 C111.0 352.7 108.2 348.0 107.0 343.0 C105.8 338.0 105.3 329.0 106.0 323.0 C106.7 317.0 109.0 309.7 111.0 307.0 C113.0 304.3 116.3 304.0 118.0 307.0 Z"]],"marks":{"front":{"Upper back":[100.0,67.5,36.0,14.5],"Shoulders":[100.0,94.5,67.0,32.5],"Chest":[100.0,96.0,51.0,29.0],"Biceps":[100.0,135.5,65.0,30.5],"Forearms":[100.0,193.0,81.0,42.0],"Abs":[100.0,162.5,42.0,52.5],"Quads":[100.0,251.5,51.0,53.5],"Calves":[100.0,335.0,47.0,36.0]},"back":{"Upper back":[100.0,91.0,47.0,48.0],"Rear delts":[100.0,96.5,67.0,30.5],"Lats":[100.0,147.0,53.0,46.0],"Lower back":[100.0,167.5,19.0,43.5],"Triceps":[100.0,133.0,70.0,36.0],"Forearms":[100.0,193.0,81.0,42.0],"Glutes":[100.0,217.5,48.0,31.5],"Hamstrings":[100.0,271.5,49.0,35.5],"Calves":[100.0,330.0,48.0,32.0]}}};
// Colour scale: red (sore) → amber → green (recovered), slightly deeper on the light theme.
const STOPS_LIGHT = [[0, [222, 72, 56]], [50, [222, 152, 30]], [100, [58, 150, 90]]];
const STOPS_DARK = [[0, [255, 84, 66]], [50, [255, 176, 40]], [100, [70, 200, 110]]];
function recoveryShade(pct) {
  const st = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? STOPS_DARK : STOPS_LIGHT;
  for (let i = 1; i < st.length; i++) {
    const [p1, c1] = st[i - 1], [p2, c2] = st[i];
    if (pct <= p2) { const t = (pct - p1) / (p2 - p1); return `rgb(${c1.map((v, k) => Math.round(v + (c2[k] - v) * t)).join(',')})`; }
  }
  return `rgb(${st[st.length - 1][1].join(',')})`;
}

/* ---------- hand-drawn marks ---------- */
// A small seeded random generator, so each mark wobbles the same way every time it is drawn
function rng(seed) { let x = (seed * 9301 + 49297) % 233280 || 1; return () => (x = (x * 9301 + 49297) % 233280) / 233280; }
// A loose pen circle that overshoots where it started
// A loop drawn by hand: a little lopsided, tilted, wobbling, and not quite meeting itself,
// so the end overshoots past the start on a slightly wider line.
function penCircle(cx, cy, rx, ry, seed = 1, turns = 1.12) {
  const r = rng(seed), n = 48, start = r() * Math.PI * 2, pts = [];
  const tilt = (r() - 0.5) * 0.35;
  // a few slow bumps around the loop, different for each seed
  const waves = [[2, (r() - 0.5) * 0.14, r() * 6.3], [3, (r() - 0.5) * 0.08, r() * 6.3], [5, (r() - 0.5) * 0.03, r() * 6.3]];
  const squash = 1 + (r() - 0.5) * 0.16;
  const last = Math.floor(n * (turns + 0.06));
  for (let i = 0; i <= last; i++) {
    const t = i / n, a = start + t * Math.PI * 2;
    let k = 1 + waves.reduce((sum, [f, amp, ph]) => sum + amp * Math.sin(f * a + ph), 0);
    k *= 0.95 + 0.13 * t; // starts a touch inside, ends outside, so the ends don't line up
    const x = Math.cos(a) * rx * k * squash, y = Math.sin(a) * ry * k / squash;
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d;
}
// a quick hand tick: short stroke down, long flick up, a little different every time
function penTick(label = 'done', seed = 1) {
  const r = rng(seed * 7 + 3), j = (v) => (r() - 0.5) * v;
  const x0 = j(2), y0 = 5 + j(3);                 // where the pen lands
  const bx = 5 + j(1.6), by = 12 + j(1.6);        // the bottom of the tick
  const ex = 17 + j(3), ey = -3 + j(3);           // the end of the flick
  const c1x = 2 + j(1.5), c1y = 9 + j(2);         // the short stroke bows a little
  const c2x = 8 + j(3), c2y = 4 + j(4);           // the long stroke curves
  const d = `M${x0.toFixed(1)} ${y0.toFixed(1)} Q${c1x.toFixed(1)} ${c1y.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)} Q${c2x.toFixed(1)} ${c2y.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} l${(1 + j(1.5)).toFixed(1)} ${(-0.6 + j(1)).toFixed(1)}`;
  return `<svg class="pen" width="24" height="20" viewBox="-3 -6 24 20" role="img" aria-label="${label}"><path pathLength="1" d="${d}"/></svg>`;
}
const MONO = '<svg width="26" height="26" viewBox="0 0 34 40" aria-hidden="true"><path d="M9 4 C7 14 5.5 25 6.5 33 C7.2 37.5 12 38.5 21 35.5"/><path d="M18 7 C16 17 14.8 27 16 33.5 C16.8 37.2 22.5 37.2 31 33"/></svg>';
const ARROW = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

/* ---------- small building blocks ---------- */
// A sentence where the important words are in ink and the rest in grey: [['Good morning. ', 1], ['You have…', 0]]
const sentence = (parts, cls = '') => `<h1 class="sentence ${cls}">${parts.map(([t, strong]) => `<span class="${strong ? 'ink' : 'soft'}">${t}</span>`).join('')}</h1>`;
const topline = (left, right) => `<div class="topline"><span>${left}</span><span>${right}</span></div>`;
const button = (label, attrs, cls = '') => `<button class="pill ${cls}" ${attrs}><span>${label}</span>${ARROW}</button>`;
// "back, chest and shoulders" rather than "back and chest and shoulders"
const listJoin = (xs) => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + (xs.length === 2 && xs[1].includes(' and ') ? ', ' : ' and ') + xs[xs.length - 1];
const timesWord = (n) => ['not yet', 'once', 'twice'][n] || `${n} times`;
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Routine names like "Day 1 · Glutes + Inner Thighs": a small label over a short title
function titleParts(name) {
  const i = name.indexOf(' · ');
  return i > 0 ? { kicker: name.slice(0, i), title: name.slice(i + 3) } : { kicker: '', title: name };
}
const titleHtml = (name, cls) => { const t = titleParts(name); return `${t.kicker ? `<span class="kicker">${esc(t.kicker)}</span>` : ''}<span class="${cls}">${esc(t.title)}</span>`; };

// When a muscle will be ready, in words
function readyWhen(r, now = Date.now()) {
  if (r.pct >= 90) return 'ready now';
  const hours = (r.readyAt - now) / 3600000;
  const days = Math.round((startOfDay(r.readyAt) - startOfDay(now)) / DAY);
  if (days <= 0) return hours < 1.5 ? 'ready within the hour' : `ready in ~${Math.round(hours)}h`;
  if (days === 1) return 'ready tomorrow';
  if (days < 7) return 'ready ' + new Date(r.readyAt).toLocaleDateString('en-GB', { weekday: 'long' });
  return 'ready in a week or so';
}
// Plain-language body groups for sentences
const BODY_GROUPS = [
  ['legs', ['Quads', 'Hamstrings', 'Glutes', 'Calves'], 'are'],
  ['back', ['Lats', 'Upper back', 'Rear delts'], 'is'],
  ['chest and shoulders', ['Chest', 'Shoulders'], 'are'],
  ['arms', ['Biceps', 'Triceps', 'Forearms'], 'are'],
  ['core', ['Abs', 'Lower back'], 'is']
];
function groupStates(rec) {
  const by = Object.fromEntries(rec.map((r) => [r.name, r]));
  return BODY_GROUPS.map(([name, ms, verb]) => ({ name, verb, min: Math.min(...ms.map((m) => by[m].pct)) }));
}

/* ---------- caption bar ---------- */
let caption = {};
function renderCaption() {
  const el = document.getElementById('caption');
  const c = caption || {};
  const pill = c.pill ? (c.pill.href ? `<a class="cap-pill" href="${c.pill.href}">${esc(c.pill.label)}</a>` : `<button class="cap-pill" ${c.pill.attrs}>${esc(c.pill.label)}</button>`) : '';
  el.innerHTML = `<div class="cap-fill" data-capfill style="width:${c.progress != null ? c.progress : 0}%"></div>
    <span class="cap-title" data-captitle>${c.title || ''}</span><span class="cap-sub" data-capsub>${c.sub || ''}</span>${pill}`;
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
  // tapping anywhere on the bar (not its button) goes to what it's about: the running workout, or the suggested routine
  const onWorkout = location.hash.startsWith('#/workout');
  const href = c.href || (db.active && !onWorkout ? '#/workout' : '');
  el.dataset.href = href;
  el.classList.toggle('tappable', !!href);
}
document.addEventListener('click', (ev) => {
  const bar = ev.target.closest('#caption');
  if (!bar || ev.target.closest('.cap-pill') || !bar.dataset.href) return;
  location.hash = bar.dataset.href;
});

/* ---------- body diagram ---------- */
let selectedMuscle = null;
const isDark = () => window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
function anatomySvg(rec, opts = {}) {
  const by = Object.fromEntries(rec.map((r) => [r.name, r]));
  const mini = !!opts.mini;
  const line = isDark() ? '#55555A' : '#A9A79F', fill = isDark() ? '#111112' : '#F3F2EE';
  const shape = ([m, d]) => {
    const r = by[m]; const sel = !mini && selectedMuscle === m;
    const op = (0.92 - 0.45 * (r.pct / 100)).toFixed(2);
    const act = mini ? '' : ` data-action="muscle-pick" data-m="${esc(m)}" class="mus"`;
    return `<path d="${d}" fill="${recoveryShade(r.pct)}" fill-opacity="${sel ? 1 : op}" stroke="${sel ? 'currentColor' : line}" stroke-width="${sel ? 1.8 : 0.8}" stroke-linejoin="round"${act}>${mini ? '' : `<title>${esc(m)} ${r.pct}%</title>`}</path>`;
  };
  // the pen circle goes around the selected muscle, or the sorest one
  let mark = '';
  if (!mini && opts.mark) {
    const m = opts.mark.name;
    const view = BODY.marks.front[m] && (!BODY.marks.back[m] || BODY.front.some(([x]) => x === m)) ? 'front' : 'back';
    const box = BODY.marks[view][m];
    if (box) {
      const x0 = view === 'front' ? 0 : 220;
      mark = `<path class="pen" pathLength="1" d="${penCircle(box[0] + x0, box[1], box[2], box[3], m.length)}"/>`;
      // the note sits on the outer side, so it never runs off the frame
      const onBack = view === 'back';
      if (opts.mark.note) mark += `<text class="pen-note" text-anchor="${onBack ? 'end' : 'start'}" x="${onBack ? x0 + box[0] - box[2] + 10 : x0 + box[0] + box[2] - 10}" y="${box[1] - box[3] - 4}" transform="rotate(-4 ${x0 + box[0]} ${box[1]})">${esc(opts.mark.note)}</text>`;
    }
  }
  const figure = (parts, x) => `<g transform="translate(${x} 0)"><path d="${BODY.outline}" fill="${fill}" stroke="${line}" stroke-width="1.2"/>${parts.map(shape).join('')}</g>`;
  return `<svg class="${mini ? 'anatomy-mini' : 'anatomy'}" viewBox="-6 -14 432 448" ${mini ? 'aria-hidden="true"' : 'role="img" aria-label="Body coloured from red (sore) to green (recovered)"'}>
    ${figure(BODY.front, 0)}${figure(BODY.back, 220)}${mark}</svg>`;
}

/* ---------- ready-made plans ---------- */
// Added on request with one tap from the Routines tab. Reps keep the plan's own wording.
const X = (name, sets, reps, rest, extra = {}) => ({ name, sets, reps, rest, ...extra });
const PLANS = [{
  id: 'four-day-1',
  title: '4-day plan',
  folder: '4-Day Plan',
  routines: [
    { name: 'Day 1 · Glutes + Inner Thighs', exercises: [
      X('Dumbbell sumo squat', 3, '12', 90), X('Dumbbell Romanian deadlift', 3, '10–12', 90),
      X('Dumbbell hip thrust (upper back on bench)', 3, '12', 90), X('Dumbbell lateral lunge', 3, '8 each', 60),
      X('Cable adduction', 3, '12 each', 60), X('Leg curl', 3, '12', 60)] },
    { name: 'Day 2 · Upper Body + Core', exercises: [
      X('Chest press machine', 3, '12', 90), X('Lat pulldown (neutral)', 3, '12', 90), X('Shoulder press machine', 3, '12', 90),
      X('Low row', 3, '12', 90), X('Dumbbell biceps curl', 2, '12', 60), X('Cable triceps pushdown', 2, '12', 60), X('Pallof press', 3, '10 each', 45), X('Dead bug', 3, '10 each', 45, { bw: true }),
      X('Plank', 3, '30–45 sec', 45, { bw: true })] },
    { name: 'Day 3 · Legs + Glutes', exercises: [
      X('Dumbbell Bulgarian split squat (back foot on bench)', 3, '8–10 each', 90), X('Dumbbell goblet squat', 3, '12', 90),
      X('Single-leg dumbbell RDL', 3, '8 each', 60), X('Cable glute kickback', 3, '12 each', 60),
      X('Leg extension', 3, '12', 60), X('Dumbbell calf raise', 3, '15', 45)] },
    { name: 'Day 4 · Full Body Circuit', roundRest: 90,
      note: 'Circuit: 40 seconds of work, 20 seconds of rest, going round all six exercises. 3–4 rounds, with 1–2 minutes of rest between rounds. Finish after round 3 if that is enough today. Then do the two core exercises.',
      exercises: [
      X('Dumbbell Romanian deadlift', 4, '40 sec', 20, { circuit: true }),
      X('Push-ups (on knees or hands on bench)', 4, '40 sec', 20, { circuit: true, bw: true }),
      X('Dumbbell lateral lunge (alternating)', 4, '40 sec', 20, { circuit: true }),
      X('Dumbbell bent-over row', 4, '40 sec', 20, { circuit: true }),
      X('Mountain climbers', 4, '40 sec', 20, { circuit: true, bw: true }),
      X('Dumbbell thrusters (squat to press)', 4, '40 sec', 20, { circuit: true }),
      X('Ab crunch machine', 3, '12', 45), X('Side plank', 2, '30 sec each', 30, { bw: true })] }
  ],
  // muscles for exercises the app can't work out from the name alone
  muscles: {
    'cable adduction': { p: ['Quads'], s: ['Glutes'] },
    'pallof press': { p: ['Abs'], s: [] },
    'dead bug': { p: ['Abs'], s: [] },
    'dumbbell swing (hold one end of the dumbbell)': { p: ['Glutes', 'Hamstrings'], s: ['Lower back', 'Shoulders'] },
    'skater hops': { p: ['Glutes', 'Quads'], s: ['Calves'] },
    'mountain climbers': { p: ['Abs'], s: ['Shoulders', 'Quads'] },
    'dumbbell thrusters (squat to press)': { p: ['Quads', 'Glutes', 'Shoulders'], s: ['Triceps'] }
  }
}];
const SAMPLE_NAMES = ['Push Day A', 'Pull Day B', 'Legs'];
function addPlan(id, removeSamples) {
  const plan = PLANS.find((p) => p.id === id); if (!plan) return;
  if (removeSamples) db.routines = db.routines.filter((r) => !SAMPLE_NAMES.includes(r.name));
  plan.routines.forEach((r) => db.routines.push({ ...JSON.parse(JSON.stringify(r)), id: uid(), folder: plan.folder }));
  db.muscles = db.muscles || {};
  Object.entries(plan.muscles).forEach(([k, v]) => { if (!db.muscles[k]) db.muscles[k] = v; });
  db.plans = [...(db.plans || []), id];
  save(); routineFilter = plan.folder;
  toast(`${plan.title} added`);
}

/* ---------- views ---------- */
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
function nextRoutine(rec) {
  let next = db.routines[0];
  const lastW = [...db.workouts].reverse().find((w) => w.routineId && db.routines.some((r) => r.id === w.routineId));
  if (lastW) { const i = db.routines.findIndex((r) => r.id === lastW.routineId); next = db.routines[(i + 1) % db.routines.length]; }
  if (next) {
    const nr = routineReadiness(next, rec);
    const best = db.routines.map((r) => ({ r, ready: routineReadiness(r, rec) })).filter((x) => x.ready).sort((a, b) => b.ready.pct - a.ready.pct)[0];
    if (nr && nr.pct < 60 && best && best.ready.pct >= 80) next = best.r;
  }
  return next;
}

function viewToday() {
  const now = Date.now(), today0 = startOfDay(now);
  const monday = today0 - ((new Date(today0).getDay() + 6) % 7) * DAY;
  const weekW = db.workouts.filter((w) => (w.end || w.start) >= monday);
  const rec = recovery();
  const groups = groupStates(rec);
  const fresh = groups.filter((g) => g.min >= 90);
  const sore = groups.filter((g) => g.min < 60).sort((a, b) => a.min - b.min);
  const next = nextRoutine(rec);

  // the sentence
  const parts = [[greeting() + '. ', 1]];
  if (!db.workouts.length && !db.active) parts.push(['Let’s get your ', 0], ['first workout ', 1], ['in.', 0]);
  else {
    if (weekW.length) parts.push(['You’ve trained ', 0], [timesWord(weekW.length) + ' ', 1], ['this week', 0]);
    else parts.push(['You ', 0], ['haven’t trained yet ', 1], ['this week', 0]);
    if (fresh.length && fresh.length < groups.length) parts.push([', and your ', 0], [listJoin(fresh.slice(0, 2).map((g) => g.name)) + ' ' + (fresh.length > 1 ? 'are' : fresh[0].verb) + ' fresh.', 1]);
    else if (fresh.length === groups.length) parts.push([', and ', 0], ['everything is fresh.', 1]);
    else if (sore.length) parts.push(['. Your ', 0], [sore[0].name + ' ', 1], ['could use a rest.', 0]);
    else parts.push(['.', 0]);
  }

  // week: pen circles on the days you trained
  let week = '';
  for (let i = 0; i < 7; i++) {
    const d0 = monday + i * DAY;
    const on = db.workouts.some((w) => startOfDay(w.end || w.start) === d0);
    const circle = on ? `<svg class="pen" width="40" height="34" viewBox="0 0 40 34" aria-hidden="true"><path pathLength="1" d="${penCircle(20, 17, 15, 12, i + 3)}"/></svg>` : '';
    week += `<div class="${d0 === today0 ? 'today' : d0 > today0 ? 'future' : ''}"><span>${'MTWTFSS'[i]}</span><b aria-label="${on ? 'trained' : ''}">${new Date(d0).getDate()}${circle}</b></div>`;
  }

  let frame;
  if (db.active) {
    const a = db.active, total = a.exercises.reduce((t, e) => t + e.sets.length, 0);
    frame = `<div class="frame">
      <div class="frame-head"><span>In progress</span><span><span data-clock>${clock(now - a.start)}</span> · ${doneSets(a).length} of ${total} sets</span></div>
      <div class="frame-title">${esc(a.name)}</div>
      <a class="pill" href="#/workout"><span>Back to it</span>${ARROW}</a></div>`;
    caption = { title: esc(a.name), sub: `<span data-clock>${clock(now - a.start)}</span> · ${doneSets(a).length}/${total} sets`, pill: { label: 'Resume', href: '#/workout' } };
  } else if (next) {
    const ready = routineReadiness(next, rec);
    frame = `<div class="frame">
      <div class="frame-head"><span>Suggested</span><span>${[routineTime(next), ready ? ready.pct + '% recovered' : ''].filter(Boolean).join(' · ')}</span></div>
      <div class="frame-row">
        <div class="grow"><div class="frame-titles">${titleHtml(next.name, 'frame-title' + (titleParts(next.name).title.length > 14 ? ' long' : ''))}</div>
        <p class="frame-text">${next.exercises.map((e) => esc(e.name)).join(', ')}.</p></div>
        <a href="#/recovery" class="frame-body" aria-label="See your body">${anatomySvg(rec, { mini: true })}</a>
      </div>
      ${button('Start ' + esc(next.name), `data-action="start" data-id="${next.id}"`)}
      <button class="text-link" data-action="start-empty">or start an empty workout</button></div>`;
    const fr = fresh.length ? cap(listJoin(fresh.slice(0, 2).map((g) => g.name))) + ' ready' : '';
    caption = { title: esc(next.name), sub: [fr, ready && ready.pct < 100 ? `${ready.pct}% recovered` : ''].filter(Boolean).join(' · '), pill: { label: 'Start', attrs: `data-action="start" data-id="${next.id}"` }, href: `#/routine/${next.id}` };
  } else {
    frame = `<div class="frame"><div class="frame-title">Your first routine</div>
      <p class="frame-text">Build a routine, or just start lifting and add exercises as you go.</p>
      <a class="pill" href="#/routine/new"><span>Build a routine</span>${ARROW}</a>
      <button class="text-link" data-action="start-empty">or start an empty workout</button></div>`;
    caption = { title: 'Lift Log', sub: 'Nothing planned yet', pill: { label: 'New', href: '#/routine/new' } };
  }

  const recent = [...db.workouts].reverse().slice(0, 4).map((w) => `
    <a class="row" href="#/history/${w.id}"><span class="row-main">${esc(w.name)}</span>
    <span class="row-meta">${relDay(w.end || w.start)} · ${minutes((w.end || w.start) - w.start)}${workoutCalories(w) != null ? ` · ${workoutCalories(w)} kcal` : ''}${w.prs ? ` · <span class="hand">${w.prs} PR${w.prs > 1 ? 's' : ''}!</span>` : ''}</span></a>`).join('');

  return `
    ${topline('Lift Log', `<a href="#/settings" class="settings-link">${new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · Settings</a>`)}
    ${sentence(parts)}
    <div class="week" aria-label="This week, Monday to Sunday">${week}</div>
    ${frame}
    ${[11, 0].includes(new Date().getMonth()) && db.workouts.length ? (() => { const y = new Date().getMonth() === 11 ? new Date().getFullYear() : new Date().getFullYear() - 1; return `<a class="row year-link" href="#/year/${y}"><span class="row-main">Your ${y} in review</span><span class="row-meta">${ARROW}</span></a>`; })() : ''}
    ${recent ? `<section><div class="label">Recently</div><div class="rows">${recent}</div></section>` : ''}
    <footer class="signoff"><span>Simply a matter of showing up.</span><a href="#/settings">Settings</a></footer>`;
}

let routineFilter = 'All';
function viewRoutines() {
  const folders = ['All', ...new Set(db.routines.map((r) => r.folder).filter(Boolean))];
  if (!folders.includes(routineFilter)) routineFilter = 'All';
  const list = db.routines.filter((r) => routineFilter === 'All' || r.folder === routineFilter);
  const rec = recovery();
  const next = nextRoutine(rec);
  const lastDone = (rid) => { const w = [...db.workouts].reverse().find((x) => x.routineId === rid); return w ? 'last ' + relDay(w.end || w.start) : 'not done yet'; };
  caption = { title: `${db.routines.length} routine${db.routines.length === 1 ? '' : 's'}`, sub: next ? `${esc(next.name)} is next` : '', pill: { label: 'New', href: '#/routine/new' } };
  return `
    ${topline('<a href="#/today">← Today</a>', `${db.routines.length} saved`)}
    ${sentence(db.routines.length ? [['You have ', 0], [`${db.routines.length} routine${db.routines.length === 1 ? '' : 's'}. `, 1], ...(next ? [[next.name, 1], [' is next.', 0]] : [])] : [['No routines yet. ', 1], ['Build one below.', 0]])}
    ${PLANS.filter((p) => !(db.plans || []).includes(p.id)).map((p) => {
      const hasSamples = db.routines.some((r) => SAMPLE_NAMES.includes(r.name));
      return `<div class="frame">
        <div class="frame-head"><span>Ready to add</span><span>${p.routines.length} routines</span></div>
        <div class="frame-title">${esc(cap(p.title))}</div>
        <p class="frame-text" style="margin:0">${p.routines.map((r) => esc(r.name.split(' · ')[1] || r.name)).join(', ')}.</p>
        ${button('Add the ' + esc(p.title), `data-action="add-plan" data-id="${p.id}"`)}
        ${hasSamples ? `<button class="text-link" data-action="add-plan" data-id="${p.id}" data-replace="1">Add it and remove the 3 sample routines</button>` : ''}
        <button class="text-link" data-action="skip-plan" data-id="${p.id}">Not now</button>
      </div>`;
    }).join('')}
    ${folders.length > 2 ? `<div class="chips" role="group" aria-label="Folders">${folders.map((f) => `<button class="chip ${f === routineFilter ? 'on' : ''}" aria-pressed="${f === routineFilter}" data-action="filter" data-folder="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
    <div class="rows">${list.map((r) => {
      const ready = routineReadiness(r, rec);
      return `<div class="routine">
        <a href="#/routine/${r.id}" class="routine-main">
          ${titleHtml(r.name, 'routine-name')}
          <span class="routine-ex">${r.exercises.map((e) => esc(e.name)).join(', ') || 'No exercises yet'}.</span>
          <span class="row-meta">${r.exercises.reduce((t, e) => t + (+e.sets || 0), 0)} sets${routineTime(r) ? ` · ${routineTime(r)}` : ''} · ${lastDone(r.id)}${ready ? ` · <span style="color:${recoveryColor(ready.pct)}">${ready.pct}% recovered</span>` : ''}</span>
        </a>
        <button class="go" data-action="start" data-id="${r.id}" aria-label="Start ${esc(r.name)}">Start ${ARROW}</button>
      </div>`;
    }).join('')}</div>
    <a class="pill ghost" href="#/routine/new"><span>Build a new routine</span>${ARROW}</a>`;
}

let draft = null; // routine being edited
let musclePickerOpen = '';
function musclePicker(name, i) {
  if (!name.trim()) return '';
  const mm = musclesFor(name);
  const summary = mm.p.length ? esc(mm.p.join(', ')) + (mm.s.length ? `<span class="soft">, helped by ${esc(mm.s.join(', '))}</span>` : '') : '<span class="soft">Muscles not set</span>';
  const open = musclePickerOpen === String(i);
  return `<button class="muscle-line" data-action="muscles-toggle" data-i="${esc(i)}" aria-expanded="${open}">
      <span class="grow">Works ${summary}</span><span class="link">${open ? 'Done' : 'Change'}</span></button>
    ${open ? `<div class="mchips">${MUSCLE_NAMES.map((m) => {
      const st = mm.p.includes(m) ? 'p' : mm.s.includes(m) ? 's' : '';
      return `<button class="mchip ${st}" data-action="muscle-cycle" data-name="${esc(name)}" data-m="${esc(m)}" aria-label="${esc(m)}: ${st === 'p' ? 'main' : st === 's' ? 'helper' : 'not used'}">${esc(m)}</button>`;
    }).join('')}</div><p class="note">Tap once for a main muscle, twice for a helper, three times to clear.</p>` : ''}`;
}
function viewRoutineEdit(id) {
  if (!draft || draft._for !== id) {
    const r = id === 'new' ? null : db.routines.find((x) => x.id === id);
    if (id !== 'new' && !r) { caption = { title: 'Not found' }; return `<p class="empty">That routine no longer exists.</p><a class="pill" href="#/routines"><span>Back to routines</span>${ARROW}</a>`; }
    draft = r ? JSON.parse(JSON.stringify(r)) : { id: uid(), name: '', folder: '', exercises: [ex('', 3, 10, 90)] };
    draft._for = id;
  }
  const d = draft;
  caption = { title: id === 'new' ? 'New routine' : 'Editing', sub: esc(d.name || 'untitled'), pill: { label: 'Save', attrs: 'data-action="save-routine"' } };
  return `
    ${topline('<a href="#/routines">← Routines</a>', id === 'new' ? 'New' : 'Edit')}
    <textarea id="r-name" class="title-input autosize" rows="1" data-draft="name" placeholder="Name this routine" aria-label="Routine name">${esc(d.name)}</textarea>
    <div class="field"><label for="r-folder">Folder</label><input id="r-folder" class="line-input" data-draft="folder" value="${esc(d.folder)}" placeholder="optional, e.g. Push / Pull / Legs" list="folders" autocomplete="off">
      <datalist id="folders">${[...new Set(db.routines.map((r) => r.folder).filter(Boolean))].map((f) => `<option value="${esc(f)}">`).join('')}</datalist></div>
    ${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    <section><div class="label">Exercises <span class="soft">· press and hold one to move it</span></div>
    ${d.exercises.map((e, i) => `
      <div class="ex-edit" data-drag="${i}">
        <div class="ex-edit-top">
          <span class="ex-n" aria-label="Exercise ${i + 1}. Press and hold to move">${i + 1}</span>
          ${e.name ? `<textarea class="line-input big autosize" rows="1" data-ex="${i}" data-key="name" aria-label="Exercise ${i + 1} name">${esc(e.name)}</textarea>`
            : `<input class="line-input big" data-ex="${i}" data-key="name" value="" placeholder="Exercise name" list="exnames" aria-label="Exercise ${i + 1} name" autocomplete="off">`}
          ${e.name ? `<a class="icon-plain how-btn" href="#/howto/${encodeURIComponent(e.name)}" aria-label="How to do ${esc(e.name)}"><span class="how-i">?</span></a>` : ''}
          <button class="icon-plain" data-action="ex-remove" data-i="${i}" aria-label="Remove exercise">${icon.x}</button>
        </div>
        <div class="ex-nums">
          <label><input class="line-input" inputmode="numeric" pattern="[0-9]*" data-ex="${i}" data-key="sets" value="${esc(e.sets)}"> sets</label>
          <label>of <input class="line-input reps" inputmode="decimal" data-ex="${i}" data-key="repsNum" value="${esc(splitReps(e.reps).n)}" aria-label="Reps (type 10.12 for a range)"></label>
          <button class="unit-btn" data-action="reps-unit" data-i="${i}" aria-label="Change what the number counts">${REP_UNITS.find(([u]) => u === splitReps(e.reps).u)[1]}</button>
          <label><input class="line-input" inputmode="numeric" pattern="[0-9]*" data-ex="${i}" data-key="rest" value="${esc(e.rest)}"> s rest</label>
        </div>
        <div class="chips ex-flags"><button class="chip small ${e.bw ? 'on' : ''}" aria-pressed="${!!e.bw}" data-action="ex-flag" data-i="${i}" data-flag="bw">${e.bw ? '✓ ' : ''}Bodyweight</button><button class="chip small ${e.circuit ? 'on' : ''}" aria-pressed="${!!e.circuit}" data-action="ex-flag" data-i="${i}" data-flag="circuit">${e.circuit ? '✓ ' : ''}Part of a circuit</button></div>
        ${musclePicker(e.name, i)}
      </div>`).join('')}
    </section>
    <datalist id="exnames">${exerciseNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <button class="pill ghost" data-action="ex-add"><span>Add an exercise</span>${ARROW}</button>
    ${button('Save', 'data-action="save-routine"')}
    ${id !== 'new' ? `<button class="text-link" data-action="save-start">Save and start now</button>
    <button class="text-link danger" data-action="delete-routine">Delete this routine</button>` : ''}`;
}

// The set you're on: the one you tapped, or the first one not done yet
function currentSet(a) {
  if (a.focus && a.exercises[a.focus.ei] && a.exercises[a.focus.ei].sets[a.focus.si]) return a.focus;
  // circuit exercises: round 1 of each, then round 2 of each, and so on
  const circ = a.exercises.map((e, ei) => ei).filter((ei) => a.exercises[ei].circuit);
  const rounds = Math.max(0, ...circ.map((ei) => a.exercises[ei].sets.length));
  for (let si = 0; si < rounds; si++) {
    for (const ei of circ) { const st = a.exercises[ei].sets[si]; if (st && !st.done) return { ei, si }; }
  }
  for (let ei = 0; ei < a.exercises.length; ei++) {
    if (a.exercises[ei].circuit) continue;
    const si = a.exercises[ei].sets.findIndex((s) => !s.done);
    if (si >= 0) return { ei, si };
  }
  return null;
}
// After finishing a set, stay on the exercise you're doing: its next set, then the exercises after it,
// and only then any earlier ones you skipped. Circuits keep going round in order.
function nextSetAfter(a, ei, si) {
  if (a.exercises[ei].circuit) return null;
  const e = a.exercises[ei];
  const same = e.sets.findIndex((x, j) => j > si && !x.done);
  if (same >= 0) return { ei, si: same };
  const sameAny = e.sets.findIndex((x) => !x.done);
  if (sameAny >= 0) return { ei, si: sameAny };
  const n = a.exercises.length;
  for (let k = 1; k < n; k++) {
    const j = (ei + k) % n, x = a.exercises[j];
    if (x.circuit) { if (x.sets.some((y) => !y.done)) return null; continue; }
    const fi = x.sets.findIndex((y) => !y.done);
    if (fi >= 0) return { ei: j, si: fi };
  }
  return null;
}
// a small hand-written note under the numbers: a star when you go heavier than last time, a nudge on the last set
// a star drawn the way people doodle one: a single stroke, point to point, not quite closing
function penStar(seed = 4) {
  const r = rng(seed), jit = (v) => (r() - 0.5) * v;
  const pts = [0, 2, 4, 1, 3, 0].map((k, n) => {
    const a = -Math.PI / 2 + k * (Math.PI * 2 / 5) + jit(0.08) + (n === 5 ? 0.12 : 0);
    const rad = 11 + jit(1.4);
    return [13 + Math.cos(a) * rad, 13.5 + Math.sin(a) * rad];
  });
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
    const mx = (x0 + x1) / 2 + jit(1.3), my = (y0 + y1) / 2 + jit(1.3);
    d += ` Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return `<svg class="pen-star" width="32" height="32" viewBox="0 0 26 26" aria-hidden="true"><path class="pen" pathLength="1" d="${d}"/></svg>`;
}
function setDoodle(e, s, si) {
  if (s.done) return '';
  const kg = num(s.kg), last = num(s.kgHint);
  if (!e.bw && kg && last && kg > last) return `${penStar()}<span>heavier than last time</span>`;
  if (!e.circuit && e.sets.length > 1 && si === e.sets.length - 1) return '<span>last set, finish strong</span>';
  return '';
}
// How long a routine takes: the typical length of your last few sessions of it,
// or, before you've done it, an estimate from its sets, reps and rests.
// Seconds a routine should take on paper: work, rests, a minute to set up each exercise; circuits go round with short rests.
function routineSeconds(r) {
  let sec = 0, rounds = 0;
  const circ = r.exercises.filter((e) => e.circuit);
  r.exercises.forEach((e) => {
    const sets = +e.sets || 3, reps = String(e.reps || ''), sides = /each/.test(reps) ? 2 : 1;
    const work = (/sec/.test(reps) ? num(reps) || 40 : 40) * sides;
    if (e.circuit) { sec += sets * (work + (+e.rest || 20)); rounds = Math.max(rounds, sets); }
    else sec += sets * work + Math.max(0, sets - 1) * (+e.rest || 90) + 60;
  });
  if (circ.length) sec += Math.max(0, rounds - 1) * (r.roundRest || 90) + 120;
  return sec;
}
// How long a routine takes: the typical length of your last few sessions of it, or the on-paper time
// scaled by how your logged Lift Log workouts compare with their own on-paper time.
function routineMinutes(r) {
  const logged = db.workouts.filter((w) => w.end && !w.source && w.end - w.start >= 5 * 60000 && w.end - w.start <= 240 * 60000);
  const mins = (w) => (w.end - w.start) / 60000;
  const median = (xs) => { const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  const past = logged.filter((w) => w.routineId === r.id).slice(-3).map(mins);
  if (past.length) return { min: Math.max(5, Math.round(median(past) / 5) * 5), measured: true };
  const sec = routineSeconds(r);
  if (!sec) return null;
  const ratios = logged.slice(-10).map((w) => { const rr = db.routines.find((x) => x.id === w.routineId); const p = rr && routineSeconds(rr); return p ? mins(w) * 60 / p : 0; }).filter((x) => x > 0.5 && x < 3);
  const factor = ratios.length ? median(ratios) : 1.15;
  return { min: Math.max(5, Math.round(sec * factor / 300) * 5), measured: false };
}
const routineTime = (r) => { const t = routineMinutes(r); return t ? `${t.measured ? '' : '~'}${t.min} min` : ''; };
// the next exercise you'll move on to once this one is finished
function nextExerciseAfter(a, ei) {
  const n = a.exercises.length;
  for (let k = 1; k < n; k++) { const x = a.exercises[(ei + k) % n]; if (x.sets.some((y) => !y.done)) return x.circuit ? { name: 'the circuit' } : x; }
  return null;
}
// timed sets (planks, circuits): a hold timer counts down the target seconds and fills them in
// the big number shows just the number; the label underneath says "reps each side" or "seconds"
const bareReps = (r) => String(r || '').replace(/\s*\b(each( side)?|sec(onds?)?|s|reps?)\b/gi, '').trim();
const isTimed = (s) => /sec/.test(s.repsHint || '') || /sec/.test(s.reps || '');
function timedTarget(s) { const nums = String(s.reps || s.repsHint || '').match(/\d+/g); return nums ? +nums[nums.length - 1] : 30; }
function workPanel(a, cur) {
  const w = a.work; if (!w || w.ei !== cur.ei || w.si !== cur.si) return '';
  const left = w.end - Date.now(), frac = Math.min(1, 1 - left / w.total);
  return `<div class="rest-panel work" role="timer" aria-live="off">
    <div class="rest-top"><span>Hold</span><span>${Math.round(w.total / 1000)} seconds</span></div>
    <div class="rest-big num" data-workbig>${restClock(left)}</div>
    <div class="rest-bar"><i data-workbar style="width:${(frac * 100).toFixed(1)}%"></i></div>
    <div class="chips"><button class="chip" data-action="work-stop">Stop here</button></div>
  </div>`;
}
let workTimeout = null;
function scheduleWorkEnd() { clearTimeout(workTimeout); const w = db.active && db.active.work; if (w) workTimeout = setTimeout(restTick, Math.max(0, w.end - Date.now()) + 5); }
function finishWork(secs, buzz) {
  const a = db.active; if (!a || !a.work) return;
  const s = a.exercises[a.work.ei] && a.exercises[a.work.ei].sets[a.work.si];
  if (s) { s.reps = String(Math.max(1, Math.round(secs))); s.auto = false; }
  a.work = null; save(); rerender();
  if (buzz && navigator.vibrate) navigator.vibrate(300);
}
function nextSetText() {
  const a = db.active; if (!a) return '';
  const cur = currentSet(a); if (!cur) return 'all sets done';
  const e = a.exercises[cur.ei], s = e.sets[cur.si];
  return `next: ${esc(shortName(e.name))}, ${setLabel(e, s)}`;
}
function workoutCaption() {
  const a = db.active; if (!a) return;
  const total = a.exercises.reduce((t, e) => t + e.sets.length, 0);
  if (a.restEnd) {
    const left = a.restEnd - Date.now();
    if (left > 0) {
      caption = { title: `Rest <span class="num" data-rest>${restClock(left)}</span>`, sub: nextSetText(), pill: { label: '+15s', attrs: 'data-action="rest-adj" data-d="15"' }, progress: 100 * (1 - left / (a.restTotal || 90000)), rest: true };
      return;
    }
    caption = { title: 'Rest over', sub: nextSetText(), pill: { label: 'OK', attrs: 'data-action="rest-skip"' }, progress: 100, rest: true };
    return;
  }
  caption = { title: esc(a.name), sub: `<span data-clock>${clock(Date.now() - a.start)}</span> · ${doneSets(a).length} of ${total} sets`, pill: { label: 'Finish', attrs: 'data-action="finish"' } };
}
// A big live countdown while you rest; the next set's numbers stay ready below it
function restPanel(a, doodle = '') {
  if (!a.restEnd) return '';
  const left = a.restEnd - Date.now();
  const over = left <= 0;
  const frac = over ? 1 : 1 - left / (a.restTotal || 90000);
  return `<div class="rest-panel ${over ? 'over' : ''}" role="timer" aria-live="off">
    <div class="rest-top"><span>${over ? 'Rest over' : 'Resting'}</span>${doodle ? `<span class="rest-doodle focus-doodle" data-doodle>${doodle}</span>` : `<span>${over ? 'go when you’re ready' : 'next set below'}</span>`}</div>
    <div class="rest-big num" data-restbig>${over ? 'Go.' : restClock(left)}</div>
    <div class="rest-bar"><i data-restbar style="width:${(frac * 100).toFixed(1)}%"></i></div>
    <div class="chips">${over ? '' : '<button class="chip" data-action="rest-adj" data-d="-15">−15s</button><button class="chip" data-action="rest-adj" data-d="15">+15s</button>'}<button class="chip ${over ? 'on' : ''}" data-action="rest-skip">${over ? 'Close' : 'Skip rest'}</button></div>
    ${!over && popoutSupported() ? `<button class="link popout-link" data-action="popout">${popVideo && popActive() ? 'Close pop-out timer' : 'Pop out timer'}</button>` : ''}
  </div>`;
}
function viewWorkout() {
  const a = db.active;
  if (!a) { caption = { title: 'No workout', sub: 'start one from Today', pill: { label: 'Today', href: '#/today' } }; return `${sentence([['No workout ', 1], ['in progress.', 0]])}<a class="pill" href="#/today"><span>Go to Today</span>${ARROW}</a>`; }
  const total = a.exercises.reduce((t, e) => t + e.sets.length, 0);
  const cur = currentSet(a);
  workoutCaption();
  let focus = '';
  let parts;
  if (cur) {
    const e = a.exercises[cur.ei], s = e.sets[cur.si];
    parts = [[shortName(e.name) + ', ', 1], [`${e.circuit ? 'round' : 'set'} ${cur.si + 1} of ${e.sets.length}.`, 0]];
    const up = !e.circuit && !s.done && e.sets.every((x, j) => j === cur.si || x.done) ? nextExerciseAfter(a, cur.ei) : null;
    if (up) parts.push([' Next up: ', 0], [shortName(up.name) + '.', 1]);
    focus = `<div class="focus">
        ${e.bw && isTimed(s) && !s.kg ? '' : `<label class="big-field"><input class="big-num num" inputmode="decimal" data-ei="${cur.ei}" data-si="${cur.si}" data-key="kg" value="${esc(s.kg)}" placeholder="${e.bw ? 'BW' : esc(s.kgHint) || '0'}" aria-label="Weight in ${unit()}"><span>${e.bw ? (s.kg || s.kgHint ? unit() + ' added' : 'bodyweight') : unit()}</span></label>`}
        <label class="big-field"><input class="big-num num ${bareReps(s.repsHint).length > 3 ? 'long' : ''}" inputmode="decimal" data-ei="${cur.ei}" data-si="${cur.si}" data-key="reps" value="${esc(bareReps(s.reps))}" placeholder="${esc(bareReps(s.repsHint)) || '0'}" aria-label="Reps"><span>${/sec/.test(s.repsHint) ? 'seconds' : /each/.test(s.repsHint) ? 'reps each side' : 'reps'}</span></label>
      </div>
      ${a.restEnd ? '' : `<p class="focus-doodle" data-doodle>${setDoodle(e, s, cur.si)}</p>`}
      ${!s.done && isTimed(s) && !(a.work && a.work.ei === cur.ei && a.work.si === cur.si) ? button(`Start ${timedTarget(s)}-second timer`, `data-action="work-start" data-ei="${cur.ei}" data-si="${cur.si}"`, 'ghost') : ''}
      ${s.done ? button('Save this set', `data-action="unfocus"`) : button(e.circuit ? 'Done, next exercise' : 'Done, start rest', `data-action="toggle-set" data-ei="${cur.ei}" data-si="${cur.si}"`)}`;
  } else {
    parts = [['All sets done. ', 1], ['Nice work. Finish when you’re ready.', 0]];
    focus = button('Finish workout', 'data-action="finish"');
  }
  return `
    ${topline(`<a href="#/today">← Today</a>`, `<span data-clock>${clock(Date.now() - a.start)}</span> · ${doneSets(a).length} of ${total} sets`)}
    <div class="wk-name">${esc(a.name)}</div>
    ${sentence(parts, 'mid')}
    ${cur && nameDetail(a.exercises[cur.ei].name) ? `<p class="note ink-note">${esc(cap(nameDetail(a.exercises[cur.ei].name)))}.</p>` : ''}
    ${a.note && cur && a.exercises[cur.ei].circuit ? `<p class="note">${esc(a.note)}</p>` : ''}
    ${cur ? workPanel(a, cur) : ''}
    ${restPanel(a, cur ? setDoodle(a.exercises[cur.ei], a.exercises[cur.ei].sets[cur.si], cur.si) : '')}
    ${focus}
    ${a.exercises.map((e, ei) => {
      const mm = musclesFor(e.name);
      return `<section class="wk-ex">
        <div class="wk-ex-head"><a class="ink how-link" href="#/howto/${encodeURIComponent(e.name)}" aria-label="How to do ${esc(e.name)}">${esc(shortName(e.name))}<span class="how-i" aria-hidden="true">?</span></a><span class="soft">${e.circuit ? 'circuit · ' : ''}${esc(nameDetail(e.name) || mm.p.join(', '))}</span>
          <button class="icon-plain" data-action="w-ex-remove" data-ei="${ei}" aria-label="Remove ${esc(e.name)}">${icon.x}</button></div>
        ${e.sets.map((s, si) => {
          const isCur = cur && cur.ei === ei && cur.si === si;
          return `<div class="set ${s.done ? 'done' : ''} ${isCur ? 'cur' : ''}">
            <button class="set-main" data-action="focus-set" data-ei="${ei}" data-si="${si}" aria-label="Edit set ${si + 1}">
              <span class="set-n">${si + 1}${isCur ? `<svg class="set-ring" viewBox="-14 -14 28 28" aria-hidden="true"><path class="pen" pathLength="1" d="${penCircle(0, 0, 11.5, 11, 3 + si, 1.08)}"/></svg>` : ''}</span><span class="${s.kg || s.done ? '' : 'soft'}">${setLabel(e, s)}</span>${isCur ? '<span class="set-now"><svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true"><path class="pen" pathLength="1" d="M28 9 C20 7, 12 8, 3 8 M3 8 L9 3 M3 8 L9 13"/></svg>you’re here</span>' : ''}</button>
            <button class="tick" data-action="toggle-set" data-ei="${ei}" data-si="${si}" aria-label="Set ${si + 1} ${s.done ? 'done, tap to undo' : 'not done'}" aria-pressed="${s.done}">${s.done ? penTick('done', ei * 10 + si) : '<span class="tick-box"></span>'}</button>
          </div>`;
        }).join('')}
        <div class="chips set-actions"><button class="chip small" data-action="add-set" data-ei="${ei}"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg> Add a set</button>${e.sets.length > 1 ? `<button class="chip small" data-action="remove-set" data-ei="${ei}"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg> Remove last set</button>` : ''}</div>
      </section>`;
    }).join('')}
    <div class="add-ex">
      <input id="new-ex" class="line-input" placeholder="Add an exercise…" list="exnames2" autocomplete="off" aria-label="Exercise name">
      <button class="chip on" data-action="w-ex-add">${'<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'} Add</button>
      <datalist id="exnames2">${exerciseNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    </div>
    <div class="end-actions">
      ${button('Finish workout', 'data-action="finish"')}
      <div class="chips"><a class="chip" href="#/today">Minimise</a><button class="chip danger" data-action="discard">Discard workout</button></div>
    </div>`;
}

let progressExercise = null;
let progressRange = 90;
const mondayOf = (t) => { const d0 = startOfDay(t); return d0 - ((new Date(d0).getDay() + 6) % 7) * DAY; };

/* ---------- overview: time, volume, sets, calories over a range ---------- */
let ovRange = '7d', ovMetric = 'time';
const OV_RANGES = [['7d', 'Last 7 days'], ['month', 'Last 30 days'], ['year', 'Last 12 months'], ['all', 'All time']];
const OV_METRICS = [['time', 'Time'], ['volume', 'Volume'], ['sets', 'Sets'], ['kcal', 'Calories']];
const hm = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
function rangeBuckets(range, now = Date.now()) {
  const today0 = startOfDay(now), out = [];
  if (range === '7d' || range === 'month') {
    const n = range === '7d' ? 7 : 30;
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(today0); d.setDate(d.getDate() - i); const start = d.getTime(); d.setDate(d.getDate() + 1);
      const lab = range === '7d' ? new Date(start).toLocaleDateString('en-GB', { weekday: 'short' }) : String(new Date(start).getDate());
      out.push({ start, end: d.getTime(), label: lab });
    }
  } else {
    const first = db.workouts.length ? db.workouts.reduce((m, w) => Math.min(m, w.start), Infinity) : now;
    const nowD = new Date(now);
    let y = nowD.getFullYear(), m = nowD.getMonth() - 11;
    if (range === 'all') { const f = new Date(first); y = f.getFullYear(); m = f.getMonth(); }
    for (let d = new Date(y, m, 1); d.getTime() <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const start = d.getTime(), end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      out.push({ start, end, label: d.toLocaleDateString('en-GB', { month: 'narrow' }) });
    }
  }
  return out;
}
function statsFor(ws) {
  let kcalMissing = false;
  const kcal = ws.reduce((t, w) => { const k = workoutCalories(w); if (k == null) kcalMissing = true; return t + (k || 0); }, 0);
  return {
    n: ws.length,
    time: ws.reduce((t, w) => t + Math.max(0, (w.end || w.start) - w.start), 0),
    volume: ws.reduce((t, w) => t + volume(w), 0),
    sets: ws.reduce((t, w) => t + doneSets(w).length, 0),
    reps: ws.reduce((t, w) => t + doneSets(w).reduce((r, x) => r + (/sec/.test(x.reps) ? 0 : num(x.reps) || 0), 0), 0),
    kcal, kcalMissing
  };
}
function metricText(metric, v) {
  if (metric === 'time') return hm(v);
  if (metric === 'volume') return `${fmt(Math.round(v))} ${unit()}`;
  if (metric === 'kcal') return `${fmt(Math.round(v))} kcal`;
  return fmt(Math.round(v));
}
// short value for a hand-written note on a chart
function metricShort(metric, v) {
  if (metric === 'time') { const m = Math.round(v / 60000); return m < 100 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`; }
  if (metric === 'volume' && v >= 10000) return `${fmt(Math.round(v / 100) / 10)}k`;
  return fmt(Math.round(v));
}
// a number circled in pen, for use inside text
const circled = (text, seed = 5) => `<span class="circled">${text}<svg viewBox="-20 -14 40 28" preserveAspectRatio="none" aria-hidden="true"><path class="pen" pathLength="1" vector-effect="non-scaling-stroke" d="${penCircle(0, 0, 17, 11, seed, 1.22)}"/></svg></span>`;
const penUnderline = (seed = 3) => { const r = rng(seed), a = () => (r() * 3 - 1.5).toFixed(1); return `<svg class="pen-under" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path class="pen" pathLength="1" vector-effect="non-scaling-stroke" d="M2 ${6 + +a()} C 30 ${3 + +a()}, 62 ${8 + +a()}, 98 ${4 + +a()}"/></svg>`; };
// weeks in a row with a workout, counting back from this week (or last week, if this one is still empty)
function weekStreak() {
  const weeks = new Set(db.workouts.map((w) => mondayOf(w.start)));
  let wk = mondayOf(Date.now());
  if (!weeks.has(wk)) wk = mondayOf(wk - 3 * DAY);
  let n = 0;
  while (weeks.has(wk)) { n++; wk = mondayOf(wk - 3 * DAY); }
  return n;
}
function overview() {
  const buckets = rangeBuckets(ovRange);
  const from = buckets[0].start, to = buckets[buckets.length - 1].end;
  const inRange = db.workouts.filter((w) => w.start >= from && w.start < to);
  buckets.forEach((b) => { b.st = statsFor(inRange.filter((w) => w.start >= b.start && w.start < b.end)); b.v = b.st[ovMetric]; });
  const tot = statsFor(inRange);
  // the same length of time just before, for a comparison
  const len = to - from, prev = statsFor(db.workouts.filter((w) => w.start >= from - len && w.start < from));
  const W = 330, H = 130, n = buckets.length, gap = n > 14 ? 2 : 6, bw = (W - gap * (n - 1)) / n;
  const max = Math.max(1, ...buckets.map((b) => b.v));
  const active = buckets.filter((b) => b.v > 0);
  const avg = active.length ? active.reduce((t, b) => t + b.v, 0) / active.length : 0;
  const every = n > 14 ? Math.ceil(n / 7) : 1;
  const bars = buckets.map((b, i) => {
    const h = b.v ? Math.max(3, (b.v / max) * H) : 0, x = i * (bw + gap);
    const lab = i % every === 0 || i === n - 1 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${H + 16}" text-anchor="middle" class="mlabel">${esc(b.label)}</text>` : '';
    return `<rect x="${x.toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" class="vbar ${b.v === max && b.v ? 'now' : ''}"><title>${esc(b.label)}: ${metricText(ovMetric, b.v)}</title></rect>${lab}`;
  }).join('');
  const ay = H - (avg / max) * H;
  // the tallest bar gets its value written above it and circled in pen
  let peak = '';
  const tops = buckets.map((b, i) => (b.v === max ? i : -1)).filter((i) => i >= 0);
  const txt = metricShort(ovMetric, max), rx = Math.max(15, txt.length * 5 + 9), ry = 13;
  // circle every tied bar when they fit side by side, otherwise just the latest
  const fits = tops.every((i, k) => !k || (i - tops[k - 1]) * (bw + gap) > rx * 2 + 4);
  if (max > 0 && active.length > 1) (fits ? tops : tops.slice(-1)).forEach((pi) => {
    const cx = Math.min(W - rx, Math.max(rx, pi * (bw + gap) + bw / 2)), cy = -ry - 6;
    peak += `<text x="${cx.toFixed(1)}" y="${(cy + 1).toFixed(1)}" text-anchor="middle" dominant-baseline="central" class="pen-note">${esc(txt)}</text><path class="pen" pathLength="1" d="${penCircle(cx, cy, rx, ry, 7 + pi)}"/>`;
  });
  const rangeLabel = ovRange === 'all' ? `since ${dateShort(inRange.length ? Math.min(...inRange.map((w) => w.start)) : from)}` : `${dateShort(from)} – ${dateShort(to - 1)}`;
  const label = OV_METRICS.find((m) => m[0] === ovMetric)[1];
  const delta = (k) => { if (ovRange === 'all' || !prev[k]) return ''; const d = Math.round((tot[k] - prev[k]) / prev[k] * 100); return `<span class="tile-d">${d > 0 ? '+' : ''}${d}% vs before</span>`; };
  const pct = (k) => (ovRange === 'all' || !prev[k] ? 0 : (tot[k] - prev[k]) / prev[k]);
  const star = ['n', 'time', 'volume', 'sets', 'reps', 'kcal'].reduce((b, k) => (pct(k) > pct(b) ? k : b), 'n');
  const starOn = pct(star) >= 0.05;
  const tile = (k, l, v) => (starOn && k === star
    ? `<div class="tile star"><span class="tile-l">${l}</span><span class="tile-n">${v}${penUnderline(k.length)}</span><span class="tile-hand">up ${Math.round(pct(k) * 100)}%!</span></div>`
    : `<div class="tile"><span class="tile-l">${l}</span><span class="tile-n">${v}</span>${delta(k)}</div>`);
  return `
    <div class="chips seg" role="group" aria-label="Range">${OV_RANGES.map(([k, l]) => `<button class="chip small ${k === ovRange ? 'on' : ''}" aria-pressed="${k === ovRange}" data-action="ov-range" data-k="${k}">${k === '7d' ? '7 days' : k === 'month' ? 'Month' : k === 'year' ? 'Year' : 'All time'}</button>`).join('')}</div>
    <div class="frame chart-frame ov-frame">
      <div class="ov-head"><span class="tile-l">Total ${label.toLowerCase()}</span><span class="ov-total">${metricText(ovMetric, tot[ovMetric])}</span><span class="tile-l">${rangeLabel}</span></div>
      <svg class="chart" viewBox="-4 ${peak ? -40 : -6} 338 ${peak ? 194 : 160}" role="img" aria-label="${label} per ${n > 31 || ovRange === 'year' || ovRange === 'all' ? 'month' : 'day'}">
        <path d="M0 ${H}H${W}" class="axis-line"/>${bars}
        ${avg ? `<path d="M0 ${ay.toFixed(1)}H${W}" class="avg-line"/><text x="${W}" y="${(ay - 5).toFixed(1)}" text-anchor="end" class="mlabel">avg ${metricText(ovMetric, avg)}</text>` : ''}
        ${peak}
      </svg>
      <div class="chips seg" role="group" aria-label="Measure">${OV_METRICS.map(([k, l]) => `<button class="chip small ${k === ovMetric ? 'on' : ''}" aria-pressed="${k === ovMetric}" data-action="ov-metric" data-k="${k}">${l}</button>`).join('')}</div>
      ${ovMetric === 'kcal' && tot.kcalMissing ? `<p class="note">Some workouts have no calories yet. <a class="link" href="#/settings">Add your body weight</a> to estimate them.</p>` : ''}
    </div>
    <div class="tiles">
      ${tile('n', 'Workouts', fmt(tot.n))}
      ${tile('time', 'Time', hm(tot.time))}
      ${tile('volume', 'Volume', `${fmt(Math.round(tot.volume))} ${unit()}`)}
      ${tile('sets', 'Sets', fmt(tot.sets))}
      ${tile('reps', 'Reps', fmt(Math.round(tot.reps)))}
      ${tile('kcal', 'Calories', `${fmt(Math.round(tot.kcal))} kcal`)}
    </div>`;
}

/* ---------- year in review ---------- */
function yearStats(year) {
  const from = new Date(year, 0, 1).getTime(), to = new Date(year + 1, 0, 1).getTime();
  const ws = db.workouts.filter((w) => w.start >= from && w.start < to);
  if (!ws.length) return null;
  const sets = ws.flatMap((w) => w.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => ({ ...x, name: e.name }))));
  const kg = ws.reduce((t, w) => t + volume(w), 0);
  const ms = ws.reduce((t, w) => t + Math.max(0, (w.end || w.start) - w.start), 0);
  const reps = sets.reduce((t, x) => t + (/sec/.test(x.reps) ? 0 : num(x.reps) || 0), 0);
  const count = (xs) => { const m = new Map(); xs.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
  const routines = count(ws.map((w) => w.name));
  const exercises = count(sets.map((x) => x.name));
  const months = Array.from({ length: 12 }, (_, i) => ws.filter((w) => new Date(w.start).getMonth() === i).length);
  const days = count(ws.map((w) => new Date(w.start).toLocaleDateString('en-GB', { weekday: 'long' })));
  const early = ws.filter((w) => new Date(w.start).getHours() < 10).length / ws.length;
  // longest run of weeks with at least one workout
  const weekSet = new Set(ws.map((w) => mondayOf(w.start)));
  let streak = 0, best = 0;
  for (let m = mondayOf(from); m < to; ) { if (weekSet.has(m)) { streak++; best = Math.max(best, streak); } else streak = 0; const d = new Date(m); d.setDate(d.getDate() + 7); m = d.getTime(); }
  // muscles: primary sets count 1, helpers 0.5
  const mus = new Map();
  sets.forEach((x) => { const m = musclesFor(x.name); m.p.forEach((k) => mus.set(k, (mus.get(k) || 0) + 1)); m.s.forEach((k) => mus.set(k, (mus.get(k) || 0) + 0.5)); });
  const topMuscle = [...mus].sort((a, b) => b[1] - a[1])[0];
  // personal bests set this year, and the most improved lift
  let prs = 0, improved = null;
  exerciseNames().forEach((n) => {
    const ss = exerciseSessions(n);
    let runBest = 0;
    ss.forEach((x) => { if (x.date >= from && x.date < to && runBest && x.best > runBest + 0.01) prs++; runBest = Math.max(runBest, x.best); });
    const inYear = ss.filter((x) => x.date >= from && x.date < to);
    if (inYear.length >= 3 && inYear[0].best > 0) {
      const a = inYear[0].best, b = Math.max(...inYear.slice(-3).map((x) => x.best)), pct = (b - a) / a;
      if (b > a && (!improved || pct > improved.pct)) improved = { name: n, a, b, pct };
    }
  });
  return { ws, kg, ms, sets: sets.length, reps, routines, exercises, months, days, early, best, topMuscle, prs, improved };
}
function viewYear(arg) {
  const years = [...new Set(db.workouts.map((w) => new Date(w.start).getFullYear()))].sort();
  const year = +arg || new Date().getFullYear();
  const st = yearStats(year);
  caption = { title: `${year} in review`, sub: st ? `${st.ws.length} workouts` : 'nothing logged', pill: null };
  const yearChips = years.length > 1 ? `<div class="chips">${years.map((y) => `<a class="chip small ${y === year ? 'on' : ''}" href="#/year/${y}">${y}</a>`).join('')}</div>` : '';
  if (!st) return `${topline('<a href="#/progress">← Progress</a>', String(year))}${sentence([[`Nothing logged in ${year} yet.`, 1]])}${yearChips}`;
  const hours = Math.round(st.ms / 3600000);
  const r5 = (v) => fmt(Math.round(v * 2) / 2);
  const cars = st.kg / 1500;
  const maxM = Math.max(...st.months), bm = st.months.indexOf(maxM);
  const monthName = (i, opt = 'long') => new Date(year, i, 1).toLocaleDateString('en-GB', { month: opt });
  const W = 330, H = 90, gap = 5, bw = (W - gap * 11) / 12;
  const monthBars = st.months.map((n, i) => { const h = n ? Math.max(3, (n / maxM) * H) : 0; return `<rect x="${(i * (bw + gap)).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" class="vbar ${n === maxM ? 'now' : ''}"/>${n ? `<text x="${(i * (bw + gap) + bw / 2).toFixed(1)}" y="${(H - h - 6).toFixed(1)}" text-anchor="middle" class="mcount ${n === maxM ? 'top' : ''}">${n}</text>` : ''}<text x="${(i * (bw + gap) + bw / 2).toFixed(1)}" y="${H + 16}" text-anchor="middle" class="mlabel">${'JFMAMJJASOND'[i]}</text>`; }).join('');
  const busiest = st.months.map((n, i) => n === maxM ? (st.months.filter(x => x === maxM).length > 2 ? monthName(i).slice(0, 3) : monthName(i)) : '').filter(Boolean);
  const stat = (big, small) => `<div class="ystat"><span class="ystat-n">${big}</span><span class="ystat-l">${small}</span></div>`;
  const fav = st.routines[0], favEx = st.exercises[0];
  return `
    ${topline('<a href="#/progress">← Progress</a>', `${year} in review`)}
    ${sentence([[`Your ${year}. `, 1], [`${st.ws.length} workouts`, 1], [', ', 0], [`${hours} hours`, 1], [' and ', 0], [`${fmt(Math.round(st.kg))} ${unit()}`, 1], [' lifted.', 0]])}
    ${yearChips}
    ${cars >= 1 && unit() === 'kg' ? `<p class="yfun"><span class="hand">That’s about ${fmt(Math.round(cars))} cars.</span></p>` : ''}
    <div class="ygrid">
      ${stat(fmt(st.sets), 'sets')}
      ${stat(fmt(Math.round(st.reps)), 'reps')}
      ${stat(st.prs, `new best${st.prs === 1 ? '' : 's'}`)}
      ${stat(st.best, `week${st.best === 1 ? '' : 's'} in a row`)}
    </div>
    <div class="frame chart-frame">
      <div class="frame-head"><span>Workouts per month</span><span>busiest: ${busiest.join(', ')}</span></div>
      <svg class="chart" viewBox="-4 -20 338 132" role="img" aria-label="Workouts per month">
        <path d="M0 ${H}H${W}" class="axis-line"/>${monthBars}
      </svg>
    </div>
    ${st.improved ? `<section><div class="label">Most improved</div>
      <p class="ybig"><span class="ink">${esc(shortName(st.improved.name))}</span> <span class="soft">went from ${r5(st.improved.a)} to ${r5(st.improved.b)} ${unit()} estimated max,</span> <span class="ink">up ${Math.round(st.improved.pct * 100)}%.</span></p></section>` : ''}
    <section><div class="label">Favourites</div><div class="rows yrows">
      <div class="row"><span class="row-main">Routine</span><span class="row-meta">${esc(fav[0])} · ${fav[1]}×</span></div>
      <div class="row"><span class="row-main">Exercise</span><span class="row-meta">${esc(shortName(favEx[0]))} · ${favEx[1]} sets</span></div>
      ${st.topMuscle ? `<div class="row"><span class="row-main">Muscle</span><span class="row-meta">${esc(st.topMuscle[0])}</span></div>` : ''}
      <div class="row"><span class="row-main">Day</span><span class="row-meta">${st.days[0][0]}s</span></div>
      <div class="row"><span class="row-main">Time</span><span class="row-meta">${st.early >= 0.5 ? `early bird, ${Math.round(st.early * 100)}% before 10 am` : `${Math.round((1 - st.early) * 100)}% after 10 am`}</span></div>
    </div></section>
    <footer class="signoff"><span>Simply a matter of showing up. See you in ${year + 1}.</span></footer>`;
}

/* ---------- how to do an exercise ---------- */
// Short form cues, written for this app. Keys are lower-case names without the "(…)" detail.
const HOWTO = {
  'dumbbell sumo squat': ['Stand with feet wider than shoulders, toes turned out about 30°.', 'Hold one dumbbell by its end between your legs, arms long.', 'Sit straight down, pushing your knees out over your toes, chest up.', 'Go as low as you can with a flat back, then drive up through your heels and squeeze your glutes at the top.'],
  'dumbbell romanian deadlift': ['Stand tall, feet hip-width, dumbbells in front of your thighs.', 'Soften your knees and keep them there.', 'Push your hips back and let the weights slide down your legs, back flat, until you feel a stretch in your hamstrings (around mid-shin).', 'Drive your hips forward to stand up, squeezing your glutes. Don’t lean back at the top.'],
  'dumbbell hip thrust': ['Sit on the floor with your upper back against a bench, dumbbell across your hips.', 'Plant your feet flat, about hip-width, knees bent.', 'Drive through your heels to lift your hips until your body is flat from shoulders to knees.', 'Tuck your chin, squeeze your glutes for a second at the top, then lower with control.'],
  'dumbbell lateral lunge': ['Stand with feet together, holding a dumbbell at your chest.', 'Take a big step out to the side.', 'Sit back into that hip, bending the stepping knee and keeping the other leg straight, toes forward.', 'Push off the bent leg to return to the start. Finish all reps on one side, then switch.'],
  'cable adduction': ['Attach an ankle strap to a low cable and stand side-on with the strap on your inside ankle.', 'Hold the machine for balance and let the leg drift out towards the cable.', 'Sweep the leg across in front of your standing leg, keeping it straight.', 'Return slowly. Finish all reps, then turn around for the other leg.'],
  'leg curl': ['Line your knees up with the machine’s pivot and set the pad just above your heels.', 'Hold the handles and keep your hips pressed down.', 'Curl your heels towards your glutes as far as you can.', 'Lower slowly over about 2–3 seconds without letting the weight stack touch.'],
  'chest press machine': ['Set the seat so the handles line up with mid-chest.', 'Sit tall with your back on the pad and shoulder blades pulled back.', 'Press the handles forward until your arms are almost straight.', 'Bring them back slowly until you feel a stretch across your chest.'],
  'lat pulldown': ['Grip the handles (neutral grip: palms facing each other) and tuck your thighs under the pad.', 'Lean back slightly with your chest up.', 'Pull your elbows down towards your ribs until the handle reaches your upper chest.', 'Let the bar rise slowly until your arms are straight and your lats stretch.'],
  'shoulder press machine': ['Set the seat so the handles start at about shoulder height.', 'Sit with your back flat against the pad.', 'Press up until your arms are nearly straight, without shrugging.', 'Lower slowly back to shoulder height.'],
  'dumbbell biceps curl': ['Stand tall with a dumbbell in each hand, arms by your sides, palms facing forward.', 'Keep your elbows tucked in at your sides.', 'Curl the weights up towards your shoulders, squeezing your biceps.', 'Lower slowly until your arms are straight again.'],
  'cable triceps pushdown': ['Set the pulley high and hold the bar or rope with both hands.', 'Stand tall, lean very slightly forward, elbows pinned to your sides.', 'Push down until your arms are straight, without letting your elbows move.', 'Let it rise slowly until your forearms are just above parallel.'],
  'low row': ['Sit with your feet on the platform, knees slightly bent, and grab the handle.', 'Sit tall with your chest up.', 'Pull the handle to your lower stomach, driving your elbows back and squeezing your shoulder blades together.', 'Let your arms straighten slowly without rounding your back.'],
  'pallof press': ['Set a cable at chest height and stand side-on to it, holding the handle at your chest with both hands.', 'Step away until there’s tension, feet shoulder-width, knees soft.', 'Press the handle straight out in front of you and hold for a moment. Don’t let it pull you round.', 'Bring it back to your chest. Finish all reps, then face the other way.'],
  'dead bug': ['Lie on your back, arms pointing at the ceiling, knees bent at 90° above your hips.', 'Press your lower back into the floor.', 'Slowly lower one arm behind your head and the opposite leg towards the floor.', 'Return and switch sides. Keep your lower back pressed down the whole time.'],
  'plank': ['Forearms on the floor, elbows under your shoulders.', 'Step your feet back so your body is in a straight line from head to heels.', 'Squeeze your glutes and brace your stomach. Don’t let your hips sag or pike up.', 'Breathe steadily and hold for the time.'],
  'dumbbell bulgarian split squat': ['Stand a long stride in front of a bench and rest the top of your back foot on it.', 'Hold a dumbbell in each hand at your sides.', 'Lower straight down until your front thigh is about parallel, front knee tracking over your toes.', 'Push through your front heel to stand. Finish all reps, then switch legs.'],
  'dumbbell goblet squat': ['Hold one dumbbell vertically against your chest, elbows pointing down.', 'Stand with feet shoulder-width, toes slightly out.', 'Squat down between your knees, chest up, until your elbows brush your knees.', 'Drive up through your whole foot to stand.'],
  'single-leg dumbbell rdl': ['Stand on one leg with a slight bend in the knee, dumbbell in the opposite hand.', 'Hinge forward at the hip, letting the free leg extend straight behind you.', 'Lower until your body is nearly parallel to the floor, hips square.', 'Squeeze your glute to stand back up. Finish all reps, then switch.'],
  'cable glute kickback': ['Attach an ankle strap to a low cable and face the machine.', 'Hold on and hinge forward slightly, standing leg soft.', 'Kick the strapped leg straight back by squeezing your glute, without arching your lower back.', 'Return slowly. Finish all reps, then switch legs.'],
  'leg extension': ['Sit with your knees lined up with the pivot and the pad on your lower shins.', 'Hold the handles.', 'Straighten your legs fully and squeeze your thighs for a moment.', 'Lower slowly.'],
  'dumbbell calf raise': ['Stand with the balls of your feet on a step, heels hanging off, dumbbells at your sides.', 'Lower your heels as far as is comfortable.', 'Rise up onto your toes as high as you can and pause.', 'Lower slowly.'],
  'dumbbell swing': ['Stand with feet wider than shoulders, holding one dumbbell by its end with both hands.', 'Hinge at your hips and swing the dumbbell back between your legs.', 'Snap your hips forward to swing it up to chest height. Your arms just guide it.', 'Let it swing back down into the next hinge.'],
  'push-ups': ['Hands slightly wider than shoulders, on the floor or a bench. On knees is fine.', 'Keep a straight line from head to knees (or heels).', 'Lower your chest towards the floor, elbows about 45° from your body.', 'Push back up to straight arms.'],
  'skater hops': ['Stand on your right leg, knee soft.', 'Leap sideways to land softly on your left leg, swinging your right leg behind.', 'Touch down briefly, then leap back to the right.', 'Keep going side to side at a steady rhythm.'],
  'dumbbell bent-over row': ['Hold dumbbells, hinge forward to about 45°, back flat, knees soft.', 'Let your arms hang straight down.', 'Row the weights to your lower ribs, squeezing your shoulder blades together.', 'Lower with control.'],
  'mountain climbers': ['Start in a high plank, hands under your shoulders.', 'Drive one knee towards your chest.', 'Switch legs quickly, like running in place.', 'Keep your hips level and your stomach braced.'],
  'dumbbell thrusters': ['Hold dumbbells at your shoulders, feet shoulder-width.', 'Squat down until your thighs are about parallel.', 'Drive up hard and use that momentum to press the weights overhead.', 'Lower them back to your shoulders as you go into the next squat.'],
  'ab crunch machine': ['Set the seat so the pads sit on your upper chest or the handles are by your head.', 'Hold on and keep your hips on the seat.', 'Curl your ribs towards your hips by tightening your abs. Don’t pull with your arms.', 'Return slowly.'],
  'side plank': ['Lie on your side, forearm on the floor under your shoulder, legs stacked.', 'Lift your hips so your body is in a straight line.', 'Hold, keeping your hips up and forward.', 'Switch sides when the time is up.'],
  'bench press': ['Lie on the bench, eyes under the bar, feet flat.', 'Grip slightly wider than shoulders, pull your shoulder blades back and down.', 'Lower the bar to mid-chest with elbows about 45° from your body.', 'Press back up to straight arms.'],
  'dumbbell bench press': ['Lie on a bench with a dumbbell in each hand above your chest.', 'Pull your shoulder blades back, feet flat.', 'Lower the dumbbells to the sides of your chest.', 'Press up until your arms are straight.'],
  'dumbbell lateral raise': ['Stand tall with dumbbells at your sides, elbows slightly bent.', 'Raise your arms out to the sides up to shoulder height, leading with your elbows.', 'Pause briefly.', 'Lower slowly. Don’t swing.'],
  'dumbbell bicep curl': ['Stand with dumbbells at your sides, palms forward.', 'Keep your elbows pinned to your sides.', 'Curl the weights up to your shoulders.', 'Lower slowly to straight arms.'],
  'dumbbell hammer curl': ['Stand with dumbbells at your sides, palms facing your body.', 'Keep your elbows by your sides.', 'Curl the weights up, keeping your palms facing in.', 'Lower slowly.'],
  'cable face pull': ['Set a rope on a cable at head height and hold both ends, palms facing in.', 'Step back until there’s tension.', 'Pull the rope towards your face, splitting the ends apart and pulling your elbows high and back.', 'Return slowly.']
};
HOWTO['machine leg extension'] = HOWTO['leg extension'];
HOWTO['machine shoulder press'] = HOWTO['shoulder press machine'];
function howtoSteps(name) {
  const n = shortName(name).toLowerCase().trim();
  if (HOWTO[n]) return HOWTO[n];
  // loose match: every word of a known name appears in this one
  const words = n.split(/\s+/);
  const key = Object.keys(HOWTO).filter((k) => HOWTO[k] && k.split(' ').every((w) => words.includes(w))).sort((a, b) => b.length - a.length)[0];
  return key ? HOWTO[key] : null;
}
// A body figure with the muscles an exercise works: main muscles in ink, helpers lighter.
function musclesFigure(name) {
  const m = musclesFor(name);
  const line = isDark() ? '#55555A' : '#A9A79F', fill = isDark() ? '#111112' : '#F3F2EE';
  const shape = ([mu, d]) => {
    const on = m.p.includes(mu) ? 1 : m.s.includes(mu) ? 0.4 : 0;
    return `<path d="${d}" fill="${on ? 'currentColor' : 'none'}" fill-opacity="${on}" stroke="${line}" stroke-width="0.8" stroke-linejoin="round"/>`;
  };
  const figure = (parts, x) => `<g transform="translate(${x} 0)"><path d="${BODY.outline}" fill="${fill}" stroke="${line}" stroke-width="1.2"/>${parts.map(shape).join('')}</g>`;
  return `<svg class="anatomy how-fig" viewBox="-6 -14 432 448" role="img" aria-label="Muscles worked">${figure(BODY.front, 0)}${figure(BODY.back, 220)}</svg>`;
}
function viewHowto(arg) {
  const name = decodeURIComponent(arg || '');
  const steps = howtoSteps(name), m = musclesFor(name);
  caption = { title: esc(shortName(name)), sub: 'how to', pill: null };
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(shortName(name) + ' proper form')}`;
  return `
    ${topline('<a href="javascript:history.back()" class="back-link">← Back</a>', 'How to')}
    ${sentence([[shortName(name) + (nameDetail(name) ? ', ' : '.'), 1], ...(nameDetail(name) ? [[nameDetail(name) + '.', 0]] : [])], 'mid')}
    ${poseSketch(name)}
    <div class="frame how-frame">${musclesFigure(name)}
      <div class="how-key"><span><i class="k-p"></i>${m.p.length ? esc(m.p.join(', ')) : 'Muscles not set'}</span>${m.s.length ? `<span><i class="k-s"></i>${esc(m.s.join(', '))}</span>` : ''}</div></div>
    ${steps ? `<section><div class="label">How to do it</div><ol class="how-steps">${steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></section>`
      : `<p class="note">No written steps for this one yet. The video search below is a good place to check your form.</p>`}
    <a class="pill ghost" href="${yt}" target="_blank" rel="noopener"><span>Watch a form video</span>${ARROW}</a>
    <p class="note">Opens a YouTube search for “${esc(shortName(name))} proper form”.</p>`;
}

/* ---------- start / finish sketches ---------- */
// Side-on stick figures drawn with the pen line. Angles are screen degrees: 0 = right, 90 = down, -90 = up.
// A pose anchors either a foot (foot:[x,y]) or the hips (hip:[x,y]); the figure faces right.
const POSE_LEN = { t: 56, th: 42, sh: 40, ua: 28, fa: 26, head: 10 };
const GROUND = 196;
function poseJoints(p) {
  const v = (deg, len) => [Math.cos(deg * Math.PI / 180) * len, Math.sin(deg * Math.PI / 180) * len];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  const th2 = p.th2 ?? p.th, sh2 = p.sh2 ?? p.sh;
  let hip;
  if (p.hip) hip = p.hip;
  else if (p.foot2) hip = add(add(p.foot2, v(sh2, POSE_LEN.sh), -1), v(th2, POSE_LEN.th), -1);
  else hip = add(add(p.foot, v(p.sh, POSE_LEN.sh), -1), v(p.th, POSE_LEN.th), -1);
  const neck = add(hip, v(p.t, POSE_LEN.t));
  const head = add(neck, v(p.hd ?? p.t, POSE_LEN.head + 6));
  const sho = add(hip, v(p.t, POSE_LEN.t - 4));
  // facing you: shoulders and hips get some width
  const sho1 = p.front ? add(sho, [-11, 2]) : sho, sho2 = p.front ? add(sho, [11, 2]) : sho;
  const hip1 = p.front ? add(hip, [-7, 0]) : hip, hip2 = p.front ? add(hip, [7, 0]) : hip;
  // two-bone reach: put the end at a target point, bending to one side (bend 1 or -1)
  const reach = (root, target, l1, l2, bend) => {
    const dx = target[0] - root[0], dy = target[1] - root[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    const a = Math.atan2(dy, dx), c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const m = [root[0] + Math.cos(a + bend * c) * l1, root[1] + Math.sin(a + bend * c) * l1];
    return [m, [root[0] + Math.cos(a) * d, root[1] + Math.sin(a) * d]];
  };
  const leg = (th, sh, toe, at, bend = -1, h = hip) => {
    if (at) { const [k, a] = reach(h, at, POSE_LEN.th, POSE_LEN.sh, bend); return { h, k, a, toe: add(a, v(toe, 10)) }; }
    const k = add(h, v(th, POSE_LEN.th)), a = add(k, v(sh, POSE_LEN.sh)); return { h, k, a, toe: add(a, v(toe, 10)) };
  };
  const arm = (ua, fa, at, bend = 1, s0 = sho) => {
    if (at) { const [e, w] = reach(s0, at, POSE_LEN.ua, POSE_LEN.fa, bend); return { s: s0, e, w }; }
    const e = add(s0, v(ua, POSE_LEN.ua)); return { s: s0, e, w: add(e, v(fa, POSE_LEN.fa)) };
  };
  return {
    hip, neck, head, sho,
    l1: leg(p.th, p.sh, p.toe ?? 0, p.l1At, p.l1Bend, hip1), l2: leg(th2, sh2, p.toe2 ?? p.toe ?? 0, p.l2At, p.l2Bend, hip2),
    a1: arm(p.ua, p.fa, p.a1At, p.a1Bend, sho1), a2: arm(p.ua2 ?? p.ua, p.fa2 ?? p.fa, p.a2At ?? p.a1At, p.a2Bend ?? p.a1Bend, sho2)
  };
}
// a slightly wobbly pen line through the points
function penLine(pts, seed = 1) {
  const r = rng(seed);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2 + (r() - 0.5) * 2.2, my = (y0 + y1) / 2 + (r() - 0.5) * 2.2;
    d += ` Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}
function dumbbellAt(w, deg = 0, s = 1) {
  const c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180);
  const P = (dx, dy) => [w[0] + (dx * c - dy * n) * s, w[1] + (dx * n + dy * c) * s];
  const plate = (dx) => `<path d="M${P(dx - 2.5, -6).join(' ')} L${P(dx + 2.5, -6).join(' ')} L${P(dx + 2.5, 6).join(' ')} L${P(dx - 2.5, 6).join(' ')} Z" class="pose-prop-fill"/>`;
  return `<path d="M${P(-8, 0).join(' ')} L${P(8, 0).join(' ')}" class="pose-prop"/>${plate(-8)}${plate(8)}`;
}
function poseSvg(p, props = [], seed = 1, joints = null) {
  const J = joints || poseJoints(p);
  const limb = (pts, k, far) => `<path d="${penLine(pts, seed + k)}" class="pose-line${far ? ' far' : ''}"/>`;
  let out = `<path d="M6 ${GROUND}H164" class="pose-ground"/>`;
  props.forEach((pr) => {
    if (pr.bench) { const [x, y, w] = pr.bench; out += `<path d="M${x} ${y}h${w}M${x + 6} ${y}V${GROUND}M${x + w - 6} ${y}V${GROUND}" class="pose-prop"/><rect x="${x}" y="${y - 5}" width="${w}" height="5" rx="2" class="pose-prop-fill"/>`; }
    if (pr.vbench) { const [x1, y1, xm, ym, x2, y2] = pr.vbench; out += `<path d="M${x1} ${y1}L${xm} ${ym}L${x2} ${y2}" class="pose-prop" style="stroke-width:5"/><path d="M${x1 + 8} ${y1 + (ym - y1) * 8 / (xm - x1)}V${GROUND}M${x2 - 8} ${y2 + (ym - y2) * 8 / (x2 - xm)}V${GROUND}" class="pose-prop"/>`; }
    if (pr.rect) { const [x, y, w, h] = pr.rect; out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="pose-prop-fill"/>`; }
    if (pr.line) out += `<path d="M${pr.line.slice(0, 2).join(' ')}L${pr.line.slice(2).join(' ')}" class="pose-prop"/>`;
    if (pr.cable) { const w = pr.cable[0] === 'ankle' ? J.l1.a : pr.cable[0] === 'ankle2' ? J.l2.a : pr.cable[0] === 'chest' ? [(J.a1.w[0] + J.a2.w[0]) / 2, (J.a1.w[1] + J.a2.w[1]) / 2] : J.a1.w; out += `<path d="M${w[0].toFixed(1)} ${w[1].toFixed(1)}L${pr.cable[1]} ${pr.cable[2]}" class="pose-cable"/><circle cx="${pr.cable[1]}" cy="${pr.cable[2]}" r="3.5" class="pose-prop-fill"/>`; }
    if (pr.step) { const [x, w, h] = pr.step; out += `<rect x="${x}" y="${GROUND - h}" width="${w}" height="${h}" class="pose-prop-fill"/>`; }
  });
  // far side first, lighter
  out += limb([J.l2.h, J.l2.k, J.l2.a, J.l2.toe], 2, true) + limb([J.a2.s, J.a2.e, J.a2.w], 4, true);
  out += limb([J.hip, J.neck], 0) + limb([J.l1.h, J.l1.k, J.l1.a, J.l1.toe], 1) + limb([J.a1.s, J.a1.e, J.a1.w], 3);
  if (p.front) out += limb([J.a1.s, J.a2.s], 5) + limb([J.l1.h, J.l2.h], 6);
  out += `<path d="${penCircle(J.head[0], J.head[1], POSE_LEN.head, POSE_LEN.head * 1.08, seed + 7, 1.06)}" class="pose-line"/>`;
  if (p.db) {
    const deg = p.dbDeg ?? 0;
    if (p.db === 'one') out += dumbbellAt([(J.a1.w[0] + J.a2.w[0]) / 2, (J.a1.w[1] + J.a2.w[1]) / 2 + (p.dbDy ?? 4)], p.dbDeg ?? 90, 1.15);
    else { out += dumbbellAt(J.a1.w, deg); if (p.db === 'both') out += dumbbellAt(J.a2.w, deg); }
  }
  if (p.bar) out += `<path d="M${(J.a1.w[0] - 18).toFixed(1)} ${J.a1.w[1].toFixed(1)}h36" class="pose-prop" style="stroke-width:3"/>`;
  if (p.roller) { const ang = Math.atan2(J.l1.a[1] - J.l1.k[1], J.l1.a[0] - J.l1.k[0]) - Math.PI / 2; out += `<circle cx="${(J.l1.a[0] + Math.cos(ang) * 6).toFixed(1)}" cy="${(J.l1.a[1] + Math.sin(ang) * 6).toFixed(1)}" r="5" class="pose-prop-fill"/>`; }
  if (p.dbHip) out += dumbbellAt([J.hip[0] + 2, J.hip[1] - 7], 0, 1.15);
  return out;
}
// start (a) and finish (b) for each exercise; props are shared by both frames unless given per frame
const STAND = { foot: [84, GROUND], t: -90, th: 90, sh: 90, ua: 92, fa: 92 };
const POSES = {
  'dumbbell sumo squat': { a: { front: true, hip: [86, 116], t: -90, l1At: [62, GROUND], l1Bend: -1, toe: 205, l2At: [110, GROUND], l2Bend: 1, toe2: -25, a1At: [81, 124], a1Bend: 1, a2At: [91, 124], a2Bend: -1, db: 'one' }, b: { front: true, hip: [86, 146], t: -90, l1At: [62, GROUND], l1Bend: 1, toe: 205, l2At: [110, GROUND], l2Bend: -1, toe2: -25, a1At: [81, 154], a1Bend: 1, a2At: [91, 154], a2Bend: -1, db: 'one' } },
  'dumbbell goblet squat': { a: { ...STAND, ua: 95, fa: -100, ua2: 85, fa2: -95, db: 'one', dbDy: -2 }, b: { foot: [88, GROUND], t: -72, th: 10, sh: 112, ua: 105, fa: -80, db: 'one', dbDy: -2 } },
  'dumbbell romanian deadlift': { a: { foot: [84, GROUND], t: -88, th: 86, sh: 96, ua: 92, fa: 90, db: 'near' }, b: { foot: [86, GROUND], t: -40, th: 66, sh: 102, ua: 104, fa: 98, db: 'near' } },
  'single-leg dumbbell rdl': { a: { ...STAND, th2: 96, sh2: 98, ua: 92, fa: 92, db: 'near' }, b: { foot: [74, GROUND], t: -8, th: 100, sh: 86, th2: 178, sh2: 176, toe2: 90, ua: 90, fa: 90, db: 'near' } },
  'dumbbell hip thrust': { a: { hip: [87, 162], t: -150, hd: -95, l1At: [134, GROUND], l1Bend: -1, a1At: [90, 154], a1Bend: 1, dbHip: true }, b: { hip: [92, 145], t: 180, hd: -75, l1At: [134, GROUND], l1Bend: -1, a1At: [95, 137], a1Bend: 1, dbHip: true }, props: [{ bench: [16, 152, 42] }] },
  'dumbbell lateral lunge': { a: { front: true, hip: [86, 116], t: -90, l1At: [74, GROUND], l1Bend: 1, toe: 180, l2At: [98, GROUND], l2Bend: -1, toe2: 0, a1At: [84, 88], a1Bend: 1, a2At: [88, 88], a2Bend: -1, db: 'one', dbDy: -2 }, b: { front: true, hip: [62, 146], t: -98, l1At: [34, GROUND], l1Bend: 1, toe: 180, l2At: [134, GROUND], l2Bend: 1, toe2: 0, a1At: [57, 118], a1Bend: 1, a2At: [61, 118], a2Bend: -1, db: 'one', dbDy: -2 } },
  'dumbbell bulgarian split squat': { a: { foot: [96, GROUND], t: -90, th: 84, sh: 92, l2At: [52, 150], l2Bend: -1, toe2: 160, ua: 92, fa: 92, db: 'near' }, b: { foot: [104, GROUND], t: -86, th: 15, sh: 98, l2At: [52, 150], l2Bend: -1, toe2: 160, ua: 92, fa: 92, db: 'near' }, props: [{ bench: [20, 158, 36] }] },
  'dumbbell calf raise': { a: { ...STAND, foot: [84, GROUND - 14], toe: 0, ua: 92, fa: 92, db: 'near' }, b: { ...STAND, foot: [84, GROUND - 22], toe: 50, ua: 92, fa: 92, db: 'near' }, props: [{ step: [78, 40, 14] }] },
  'dumbbell swing': { a: { foot: [70, GROUND], t: -20, th: 102, sh: 84, ua: 120, fa: 125, db: 'one', dbDeg: 90 }, b: { ...STAND, ua: 0, fa: 0, db: 'one', dbDeg: 90 } },
  'dumbbell thrusters': { a: { foot: [88, GROUND], t: -72, th: 10, sh: 112, ua: 100, fa: -95, ua2: 95, fa2: -90, db: 'both' }, b: { ...STAND, ua: -80, fa: -84, ua2: -84, fa2: -86, db: 'both' } },
  'dumbbell bent-over row': { a: { foot: [92, GROUND], t: -40, th: 100, sh: 84, ua: 90, fa: 90, db: 'near' }, b: { foot: [92, GROUND], t: -40, th: 100, sh: 84, ua: 168, fa: 80, db: 'near' } },
  'skater hops': { a: { foot: [64, GROUND], t: -70, th: 70, sh: 110, th2: 130, sh2: 160, toe2: 180, ua: 40, fa: 20, ua2: 140, fa2: 160 }, b: { foot: [112, GROUND], t: -70, th: 70, sh: 110, th2: 130, sh2: 160, toe2: 180, ua: 140, fa: 160, ua2: 40, fa2: 20 }, arc: 34 },
  'mountain climbers': { a: { hip: [78, 150], t: -18, th: 162, sh: 166, toe: 90, ua: 90, fa: 90, th2: 162, sh2: 166, toe2: 90 }, b: { hip: [78, 150], t: -18, l1At: [108, 186], l1Bend: -1, toe: 90, ua: 90, fa: 90, th2: 162, sh2: 166, toe2: 90 } },
  'push-ups': { a: { foot: [-4, 192], t: -22, th: 158, sh: 158, toe: 90, a1At: [120, 195], a1Bend: -1 }, b: { foot: [-4, 192], t: -8, th: 172, sh: 172, toe: 90, a1At: [120, 195], a1Bend: -1 } },
  'plank': { a: { foot: [-6, 192], t: -8, th: 172, sh: 172, toe: 90, ua: 92, fa: 0 }, hold: true },
  'side plank': { a: { foot: [-2, 192], t: -16, th: 164, sh: 164, toe: 90, ua: 100, fa: 0, ua2: -80, fa2: -90 }, hold: true },
  'dead bug': { a: { hip: [96, 186], t: 180, hd: 180, th: -90, sh: 0, toe: -90, ua: -90, fa: -90 }, b: { hip: [96, 186], t: 180, hd: 180, th: -90, sh: 0, toe: -90, ua: -90, fa: -90, th2: -10, sh2: -2, toe2: -60, ua2: 175, fa2: 178 } },
  'pallof press': { a: { ...STAND, ua: 115, fa: -40, ua2: 112, fa2: -35 }, b: { ...STAND, ua: 0, fa: 0, ua2: 2, fa2: 2 }, props: [{ cable: ['chest', 18, 118] }, { line: [18, 60, 18, GROUND] }] },
  'cable adduction': { a: { ...STAND, ua: 150, fa: 175, th2: 112, sh2: 112, toe2: 180 }, b: { ...STAND, ua: 150, fa: 175, th2: 76, sh2: 76 }, props: [{ rect: [22, 6, 12, 190] }, { cable: ['ankle2', 34, 188] }] },
  'cable glute kickback': { a: { foot: [100, GROUND], t: -70, th: 92, sh: 92, th2: 92, sh2: 95, ua: 10, fa: 10 }, b: { foot: [100, GROUND], t: -70, th: 92, sh: 92, th2: 150, sh2: 150, toe2: 90, ua: 10, fa: 10 }, props: [{ line: [150, 60, 150, GROUND] }, { cable: ['ankle2', 150, 188] }] },
  'leg extension': { a: { hip: [70, 150], t: -84, th: 0, sh: 100, toe: 0, ua: 100, fa: 80 }, b: { hip: [70, 150], t: -84, th: 0, sh: 8, toe: -70, ua: 100, fa: 80 }, props: [{ rect: [40, 150, 50, 8] }, { rect: [40, 92, 8, 60] }] },
  'leg curl': { a: { hip: [92, 148], t: 168, hd: 175, th: 8, sh: 8, toe: 90, a1At: [34, 172], a1Bend: -1, roller: true }, b: { hip: [92, 148], t: 168, hd: 175, th: 8, sh: -80, toe: 0, a1At: [34, 172], a1Bend: -1, roller: true }, props: [{ vbench: [26, 166, 92, 152, 150, 166] }] },
  'chest press machine': { a: { hip: [104, 150], t: 180, hd: 182, l1At: [134, GROUND], l1Bend: -1, a1At: [60, 136], a1Bend: 1, db: 'near', dbDeg: 0 }, b: { hip: [104, 150], t: 180, hd: 182, l1At: [134, GROUND], l1Bend: -1, ua: -90, fa: -90, db: 'near', dbDeg: 0 }, props: [{ bench: [28, 156, 92] }] },
  'shoulder press machine': { a: { hip: [70, 150], t: -90, th: 0, sh: 90, ua: 170, fa: -80 }, b: { hip: [70, 150], t: -90, th: 0, sh: 90, ua: -82, fa: -88 }, props: [{ rect: [40, 150, 50, 8] }, { rect: [56, 80, 8, 72] }] },
  'lat pulldown': { a: { hip: [70, 150], t: -98, th: 0, sh: 90, a1At: [72, 30], a1Bend: 1, bar: true }, b: { hip: [70, 150], t: -104, th: 0, sh: 90, a1At: [80, 96], a1Bend: 1, bar: true }, props: [{ rect: [40, 150, 50, 8] }, { rect: [92, 134, 20, 8] }, { cable: ['wrist', 72, 8] }] },
  'dumbbell biceps curl': { a: { ...STAND, ua: 92, fa: 92, db: 'near' }, b: { ...STAND, ua: 96, fa: -62, db: 'near' } },
  'cable triceps pushdown': { a: { ...STAND, t: -84, ua: 100, fa: -20 }, b: { ...STAND, t: -84, ua: 96, fa: 86 }, props: [{ cable: ['hand', 124, 30] }, { line: [124, 22, 124, 196] }] },
  'low row': { a: { hip: [50, 168], t: -76, th: -16, sh: 16, toe: -80, a1At: [118, 146], a1Bend: 1 }, b: { hip: [50, 168], t: -96, th: -16, sh: 16, toe: -80, ua: 150, fa: 0 }, props: [{ rect: [20, 168, 50, 8] }, { rect: [130, 148, 8, 34] }, { cable: ['wrist', 160, 146] }] },
  'ab crunch machine': { a: { hip: [54, 150], t: -84, th: 90, sh: 180, toe: 90, a1At: [66, 84], a1Bend: -1 }, b: { hip: [56, 154], t: 22, hd: 70, th: 90, sh: 180, toe: 90, a1At: [104, 166], a1Bend: -1 }, props: [{ cable: ['wrist', 142, 8] }, { line: [152, 4, 152, GROUND] }] },
};
const POSE_ALIASES = { 'machine leg extension': 'leg extension', 'machine shoulder press': 'shoulder press machine', 'machine low row': 'low row', 'cable lat pull down wide-grip': 'lat pulldown', 'machine leg / hamstring curl prone': 'leg curl', 'mountain climber': 'mountain climbers', 'machine ab crunch': 'ab crunch machine', 'cable hip adduction': 'cable adduction', 'cable pallof press': 'pallof press', 'dumbbell standing calf raise': 'dumbbell calf raise', 'lateral lunge': 'dumbbell lateral lunge', 'dumbbell single-arm bent over row': 'dumbbell bent-over row', 'machine supine press': 'chest press machine', 'dumbbell bench press': 'chest press machine', 'bench press': 'chest press machine', 'cable crunch': 'ab crunch machine' };
function poseFor(name) {
  const n = shortName(name).toLowerCase().trim();
  return POSES[n] || POSES[POSE_ALIASES[n]] || null;
}
// Blend two sets of joints: every point moves in a straight line, eased.
function lerpJoints(A, B, k) {
  const L = (a, b) => (Array.isArray(a) ? [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] : Object.fromEntries(Object.keys(a).map((key) => [key, L(a[key], b[key])])));
  return L(A, B);
}
let poseAnim = 0;
function startPoseAnimation() {
  cancelAnimationFrame(poseAnim);
  const el = app.querySelector('[data-pose-anim]'); if (!el) return;
  const P = poseFor(decodeURIComponent(el.dataset.poseAnim)); if (!P) return;
  const Ja = poseJoints(P.a), Jb = poseJoints(P.b), props = P.props || [];
  const ease = (x) => x * x * (3 - 2 * x), period = 2600;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const frame = (now) => {
    if (!el.isConnected) return;
    const ph = ((now - t0) % period) / period;
    // hold at start, move, hold at finish, move back
    const k = ph < 0.12 ? 0 : ph < 0.45 ? ease((ph - 0.12) / 0.33) : ph < 0.6 ? 1 : ph < 0.93 ? 1 - ease((ph - 0.6) / 0.33) : 0;
    let J = lerpJoints(Ja, Jb, k);
    // a hop: lift everything along an arc on the way across
    if (P.arc) { const lift = Math.sin(Math.PI * k) * P.arc; J = lerpJoints(J, J, 0); const up = (o) => (Array.isArray(o) ? [o[0], o[1] - lift] : Object.fromEntries(Object.entries(o).map(([q, w]) => [q, up(w)]))); J = up(J); }
    el.innerHTML = poseSvg(k < 0.5 ? P.a : P.b, props, 5, J);
    if (!still) poseAnim = requestAnimationFrame(frame);
  };
  poseAnim = requestAnimationFrame(frame);
}
function poseSketch(name) {
  const P = poseFor(name); if (!P) return '';
  const frame = (p, label, k) => `<figure class="pose"><svg viewBox="0 2 170 204" role="img" aria-label="${label} position">${poseSvg(p, p.props || P.props || [], k)}</svg><figcaption>${label}</figcaption></figure>`;
  if (P.hold) return `<div class="poses hold">${frame(P.a, 'Hold this position', 3)}</div>`;
  return `<div class="frame pose-live"><svg viewBox="0 2 170 204" role="img" aria-label="Animation of the movement" data-pose-anim="${encodeURIComponent(name)}"></svg></div><div class="poses">${frame(P.a, 'Start', 3)}<span class="pose-arrow" aria-hidden="true">${ARROW}</span>${frame(P.b, 'Finish', 11)}</div>`;
}

function viewProgress() {
  const names = exerciseNames().filter((n) => exerciseSessions(n).length);
  if (!names.length) {
    caption = { title: 'Progress', sub: 'nothing logged yet' };
    return `${topline('Progress', '')}${sentence([['Nothing to show yet. ', 1], ['Finish a workout and your charts, bests and history will appear here.', 0]])}`;
  }
  if (!names.includes(progressExercise)) {
    const lastW = db.workouts[db.workouts.length - 1];
    progressExercise = (lastW && lastW.exercises[0] && names.includes(lastW.exercises[0].name)) ? lastW.exercises[0].name : names[0];
  }
  const all = exerciseSessions(progressExercise);
  const cutoff = progressRange ? Date.now() - progressRange * DAY : 0;
  const sessions = all.filter((s) => s.date >= cutoff);
  const latest = all[all.length - 1];
  const first = sessions[0] || latest;
  const delta = latest.best - first.best;
  const best = all.reduce((m, s) => (s.best > m.best ? s : m), all[0]);
  const latestIsBest = latest === best && all.length > 1 && sessions.length > 1;
  const r5 = (v) => fmt(Math.round(v * 2) / 2);
  const weeks = Math.max(1, Math.round((latest.date - first.date) / (7 * DAY)));
  const span = sessions.length > 1 ? (weeks <= 1 ? 'in a week' : `in ${weeks} weeks`) : '';

  const parts = sessions.length > 1 && Math.abs(delta) >= 0.5
    ? [[`Your ${progressExercise.toLowerCase()} went ${delta > 0 ? 'up' : 'down'} `, 0], [`${r5(Math.abs(delta))} ${unit()} `, 1], [`${span}. Best estimate: `, 0], [`${r5(best.best)} ${unit()}.`, 1]]
    : [[`Your ${progressExercise.toLowerCase()} is at `, 0], [`${r5(latest.best)} ${unit()}`, 1], [' estimated one-rep max.', 0]];

  let chart = '<p class="empty">No sessions in this range.</p>';
  if (sessions.length) {
    const W = 330, H = 150;
    const vals = sessions.map((s) => s.best);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 5) { lo -= 2.5; hi += 2.5; }
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    const t0 = sessions[0].date, t1 = sessions[sessions.length - 1].date;
    const x = (t) => (t1 === t0 ? W / 2 : ((t - t0) / (t1 - t0)) * W);
    const y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const pts = sessions.map((s) => [x(s.date), y(s.best)]);
    const lp = pts[pts.length - 1];
    chart = `<svg class="chart" viewBox="-10 -24 362 190" role="img" aria-label="Estimated one-rep max over ${sessions.length} sessions">
      <path d="M0 ${H}H${W}" class="axis-line"/>
      ${pts.length > 1 ? `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" class="chart-line"/>` : ''}
      ${pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.8" class="chart-dot"/>`).join('')}
      ${latestIsBest ? `<path class="pen" pathLength="1" d="${penCircle(lp[0], lp[1], 15, 13, 21)}"/>` : ''}
    </svg>
    ${latestIsBest ? '<div class="margin-note chart-note" aria-hidden="true">new best!</div>' : ''}
    <div class="axis"><span>${dateShort(t0)}</span><span>${dateShort(t1)}</span></div>`;
  }
  const heaviest = all.reduce((m, s) => (s.heavy > m.heavy ? s : m), all[0]);
  const bestVol = all.reduce((m, s) => (s.vol > m.vol ? s : m), all[0]);
  const ranges = [[30, '1 month'], [90, '3 months'], [365, 'a year'], [0, 'all time']];
  const streak = weekStreak();
  caption = { title: 'Progress', sub: `${OV_RANGES.find((r) => r[0] === ovRange)[1].toLowerCase()}`, pill: null };
  return `
    ${topline('<a href="#/today" class="back-link">← Today</a>', 'Progress')}
    ${sentence([['Progress. ', 1], [`${OV_RANGES.find((r) => r[0] === ovRange)[1]}, at a glance.`, 0]], 'mid')}
    ${streak > 1 ? `<p class="streak hand">${circled(streak, 4)} weeks in a row${streak >= 4 ? '. Keep it going!' : '.'}</p>` : ''}
    ${overview()}
    <a class="row year-link" href="#/year/${new Date().getFullYear()}"><span class="row-main">Your ${new Date().getFullYear()} in review</span><span class="row-meta">${ARROW}</span></a>
    <section class="ex-section"><div class="label">By exercise</div>
      <label class="picker ex-picker"><select data-action="pick-exercise" aria-label="Exercise">${names.map((n) => `<option ${n === progressExercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${icon.down}</label>
      <span class="note">${all.length} session${all.length === 1 ? '' : 's'} logged</span></section>
    ${sentence(parts, 'small')}
    <div class="frame chart-frame">${chart}</div>
    <div class="chips" role="group" aria-label="Time range">${ranges.map(([d, l]) => `<button class="chip small ${d === progressRange ? 'on' : ''}" aria-pressed="${d === progressRange}" data-action="range" data-d="${d}">${cap(l)}</button>`).join('')}</div>
    <section><div class="label">Bests</div><div class="rows">
      <div class="row"><span class="row-main">Heaviest</span><span class="row-meta">${fmt(heaviest.heavy)} ${unit()} · ${dateShort(heaviest.date)}</span></div>
      <div class="row"><span class="row-main">Best set</span><span class="row-meta">${fmt(num(best.bestSet.kg))} × ${fmt(num(best.bestSet.reps))} · ${dateShort(best.date)}</span></div>
      <div class="row"><span class="row-main">Biggest session</span><span class="row-meta">${fmt(Math.round(bestVol.vol))} ${unit()} · ${dateShort(bestVol.date)}</span></div>
    </div></section>
    <section><div class="label">History</div><div class="rows">${[...all].reverse().slice(0, 20).map((s) => `<div class="row"><span class="row-main">${dateLong(s.date)}</span><span class="row-meta num">${s.sets.map((x) => `${fmt(num(x.kg))}×${fmt(num(x.reps))}`).join(', ')}</span></div>`).join('')}</div></section>`;
}

const recoveryEditing = new Set();
function viewRecovery() {
  const rec = recovery();
  const recovering = rec.filter((r) => r.pct < 90).sort((a, b) => a.pct - b.pct);
  const groups = groupStates(rec);
  const fresh = groups.filter((g) => g.min >= 90);
  const unknown = [...new Set(db.workouts.slice(-10).flatMap((w) => w.exercises.map((e) => e.name)))]
    .filter((n) => { const m = musclesFor(n); return (!m.p.length && !m.s.length) || recoveryEditing.has(n); });
  const suggestions = db.routines.map((r) => ({ r, ready: routineReadiness(r, rec) })).filter((x) => x.ready).sort((a, b) => b.ready.pct - a.ready.pct);

  let parts;
  if (recovering.length) {
    const sore = recovering.filter((r) => r.pct < 60);
    const lead = (sore.length ? sore : recovering).slice(0, 2);
    const since = relDay(lead[0].last);
    parts = [[cap(listJoin(lead.map((r) => r.name.toLowerCase()))) + ' ', 1], [`${lead.length > 1 ? 'are' : 'is'} still recovering from ${since === 'today' ? 'today' : since === 'yesterday' ? 'yesterday' : 'your ' + since + ' session'}.`, 0]];
    if (fresh.length) parts.push([' ' + cap(listJoin(fresh.slice(0, 2).map((g) => g.name))) + ' ', 1], [(fresh.length > 1 ? 'are' : fresh[0].verb) + ' ready.', 0]);
  } else parts = [['Everything is recovered. ', 1], ['Train whatever you like.', 0]];

  const markMuscle = rec.find((r) => r.name === selectedMuscle) || recovering[0];
  const mark = markMuscle ? { name: markMuscle.name, note: markMuscle.name === selectedMuscle ? markMuscle.name : (relDay(markMuscle.last) === 'yesterday' ? 'since yesterday' : '') } : null;
  const sel = rec.find((r) => r.name === selectedMuscle);
  const focus = sel || recovering[0];
  caption = focus
    ? { title: `${esc(focus.name)} ${focus.pct}%`, sub: readyWhen(focus), pill: suggestions[0] ? { label: `${titleParts(suggestions[0].r.name).kicker || suggestions[0].r.name} →`, attrs: `data-action="start" data-id="${suggestions[0].r.id}"` } : null }
    : { title: 'All recovered', sub: 'train whatever you like', pill: suggestions[0] ? { label: `${titleParts(suggestions[0].r.name).kicker || suggestions[0].r.name} →`, attrs: `data-action="start" data-id="${suggestions[0].r.id}"` } : null };

  return `
    ${topline('<a href="#/today">← Today</a>', `${recovering.length} of ${rec.length} muscles recovering`)}
    ${sentence(parts, 'mid')}
    <div class="frame body-frame">
      <div class="frame-head"><span>Front</span><span>Back</span></div>
      ${anatomySvg(rec, { mark })}
      ${sel ? `<p class="picked"><span class="ink">${esc(sel.name)}</span> <span style="color:${recoveryColor(sel.pct)}">${sel.pct}%</span> <span class="soft">recovered, ${readyWhen(sel)}${sel.last ? `. Trained ${relDay(sel.last)}` : ''}.</span></p>` : '<p class="note center">Tap a muscle to see its name and how recovered it is.</p>'}
    </div>
    ${recovering.length ? `<div class="rows">${recovering.map((r) => `<button class="row" data-action="muscle-pick" data-m="${esc(r.name)}"><span class="row-main">${esc(r.name)}</span><span class="row-meta">${readyWhen(r)}</span><span class="row-pct" style="color:${recoveryColor(r.pct)}">${r.pct}%</span></button>`).join('')}</div>` : ''}
    ${suggestions.length ? `<section><div class="label">Best to train now</div><div class="rows">${suggestions.slice(0, 3).map((x) => `<div class="routine"><div class="routine-main"><span class="routine-name small">${esc(x.r.name)}</span><span class="row-meta"><span style="color:${recoveryColor(x.ready.pct)}">${x.ready.pct}%</span> recovered</span></div><button class="go" data-action="start" data-id="${x.r.id}">Start ${ARROW}</button></div>`).join('')}</div></section>` : ''}
    ${unknown.length ? `<section><div class="label">Not counted yet</div><p class="note">The app couldn’t tell which muscles these work. Set them to count them:</p>
      ${unknown.map((n, k) => `<div class="ex-edit"><div class="ink">${esc(n)}</div>${musclePicker(n, 'u' + k)}</div>`).join('')}</section>` : ''}
    <p class="note">An estimate from the sets you’ve logged and typical recovery times: about 2–3 days for big muscles, 1–2 for small ones, longer after more sets. Sleep, food and stress matter too, so go by how you feel.</p>`;
}

function viewHistory(id) {
  const w = db.workouts.find((x) => x.id === id);
  if (!w) { caption = { title: 'Not found' }; return `<p class="empty">Workout not found.</p><a class="pill" href="#/today"><span>Back to Today</span>${ARROW}</a>`; }
  const t = w.end || w.start;
  caption = { title: esc(w.name), sub: dateLong(t), pill: null };
  return `
    ${topline('<a href="#/today">← Today</a>', dateLong(t))}
    ${sentence([[w.name + ', ', 1], [new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }) + '. ', 0], [minutes(t - w.start) + ' ', 1], ['and ', 0], [`${fmt(Math.round(volume(w)))} ${unit()}`, 1], [w.prs ? ` lifted, with ${w.prs} new best${w.prs > 1 ? 's' : ''}.` : ' lifted.', 0]], 'mid')}
    ${healthSection(w)}
    ${w.exercises.map((e) => `<section class="wk-ex"><div class="wk-ex-head"><span class="ink">${esc(shortName(e.name))}</span><span class="soft">${esc(nameDetail(e.name))}</span></div>
      ${e.sets.map((s, i) => `<div class="set done"><span class="set-main"><span class="set-n">${i + 1}</span><span>${kgText(s.kg) ? `${kgText(s.kg)} ${unit()} × ${esc(repsText(s.reps))}` : esc(repsWord(repsText(s.reps)))}</span></span><span class="tick">${penTick('done', i + e.name.length)}</span></div>`).join('')}</section>`).join('')}
    <div class="chips"><button class="chip danger" data-action="delete-workout" data-id="${w.id}">Delete this workout</button></div>`;
}

function healthSection(w) {
  const kcal = workoutCalories(w);
  if (kcal == null) return `<section class="health"><div class="label">Calories</div>
    <p class="note">Add your body weight to see roughly how many calories this burned. It stays on this phone.</p>
    ${weightField('history')}</section>`;
  return `<section class="health"><div class="label">Calories${w.kcal != null ? `, from ${esc(w.source || 'another app')}` : ', estimated'}</div>
    <p class="kcal"><span class="ink">${w.kcal != null ? '' : '≈ '}${kcal}</span> <span class="soft">kcal active</span></p>
    ${w.kcal != null ? '' : `<p class="note">Worked out from your body weight (${esc(db.settings.bodyWeight)} ${esc(db.settings.bodyUnit || unit())}), the workout’s length and its type. It’s a rough guide, not what a watch would measure.</p>`}
    ${button(w.health ? 'Log to Apple Health again' : 'Log to Apple Health', `data-action="health" data-id="${w.id}"`, w.health ? 'ghost' : '')}
    <p class="note">${w.health ? `Sent to Health ${['today', 'yesterday'].includes(relDay(w.health)) ? relDay(w.health) : 'on ' + relDay(w.health)}. ` : ''}Needs the “${SHORTCUT_NAME}” shortcut. <a class="link" href="#/settings">Set it up in Settings</a>.</p></section>`;
}

function viewSettings() {
  const kb = Math.round((localStorage.getItem(STORE_KEY) || '').length / 1024);
  caption = { title: 'Settings', sub: 'your data stays on this phone', pill: { label: 'Export', attrs: 'data-action="export"' } };
  return `
    ${topline('<a href="#/today">← Today</a>', 'Settings')}
    ${sentence([['Settings. ', 1], [`Your data lives only on this phone: ${db.workouts.length} workouts, about ${kb} KB.`, 0]], 'mid')}
    <section><div class="label">Weights in</div><div class="chips" role="group" aria-label="Weight unit">${['kg', 'lb'].map((u) => `<button class="chip ${unit() === u ? 'on' : ''}" aria-pressed="${unit() === u}" data-action="unit" data-u="${u}">${u}</button>`).join('')}</div>
      <p class="note">Changes the label only. Numbers you’ve already logged aren’t converted.</p></section>
    <section><div class="label">Your body weight</div>${weightField('settings')}
      <p class="note">Used only to estimate calories burned. Update it now and then.</p></section>
    <section id="health-setup"><div class="label">Apple Health</div>
      <p class="note">A website can’t write to Health by itself, so Lift Log hands each workout to a shortcut that logs it. Set it up once in the Shortcuts app:</p>
      <ol class="steps">
        <li>Tap <b>+</b> to make a new shortcut and name it exactly <b>${SHORTCUT_NAME}</b>.</li>
        <li>Add <b>Get Dictionary from Input</b> and set it to use <b>Shortcut Input</b>.</li>
        <li>Add <b>Get Dictionary Value</b>: get the value for <b>minutesAgo</b> in <b>Dictionary</b>.</li>
        <li>Add <b>Adjust Date</b>. It reads “Add 0 seconds to Date”. Tap <b>Add</b> and pick <b>Subtract</b>. Tap <b>0</b>, then tap <b>Dictionary Value</b> in the bar above the keyboard. Tap <b>seconds</b> and pick <b>minutes</b>. Tap <b>Date</b> and pick <b>Current Date</b>. It should now read “Subtract Dictionary Value minutes from Current Date”, which is when the workout started.</li>
        <li>Add <b>Get Dictionary Value</b> twice more, one for <b>minutes</b> and one for <b>calories</b>. In each, tap <b>Key</b> and type the word. Each one starts out reading from the action just above it (for example “in Adjusted Date”), so tap that last blue word, tap <b>Select Variable</b>, then tap the <b>Get Dictionary from Input</b> action from step 2. It should read “Get Value for minutes in Dictionary”.</li>
        <li>Add <b>Log Workout</b>. Type: <b>Traditional Strength Training</b>. Start date: <b>Adjusted Date</b>. Duration: the <b>minutes</b> value, in minutes. Calories: the <b>calories</b> value. Distance: <b>0</b>. Fill in every field, or Health refuses it.</li>
      </ol>
      <div class="label" style="margin-top:14px">Send to Health when I finish a workout</div><div class="chips" role="group" aria-label="Send to Health automatically">${[['1', 'On'], ['0', 'Off']].map(([v, l]) => `<button class="chip ${(autoHealth() ? '1' : '0') === v ? 'on' : ''}" aria-pressed="${(autoHealth() ? '1' : '0') === v}" data-action="auto-health" data-on="${v}">${l}</button>`).join('')}</div>
      <p class="note">When it’s on, tapping Finish workout runs the shortcut straight away. Switch back to Lift Log afterwards.</p>
      <p class="note">You can also open a finished workout and tap <b>Log to Apple Health</b>. The first time, allow Shortcuts to write to Health. If it says the shortcut has no input, tap the <b>ⓘ</b> in the shortcut and turn on <b>Show in Share Sheet</b> with <b>Text</b> as the input.</p></section>
    <section><div class="label">Backup</div>
      <p class="note">Export a copy now and then, for example to Files or iCloud Drive. iOS can clear website data for apps you don’t open for a long time.</p>
      ${button('Export backup', 'data-action="export"')}
      <label class="pill ghost" for="import-file"><span>Import a backup</span>${ARROW}</label>
      <input id="import-file" type="file" accept="application/json,.json,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="hidden" data-action="import"></section>
    <section><div class="label">On your iPhone</div><p class="note">In Safari, tap Share, then Add to Home Screen. Lift Log then opens full screen and works offline.</p><p class="note">App version ${APP_VERSION}</p></section>
    <div class="chips"><button class="chip danger" data-action="reset">Erase all data</button></div>`;
}

/* ---------- router ---------- */
let lastPage = '';
function route() {
  const [page, arg] = (location.hash || '#/today').slice(2).split('/');
  let html, tab = page;
  switch (page) {
    case 'routines': html = viewRoutines(); break;
    case 'routine': html = viewRoutineEdit(arg || 'new'); tab = 'routines'; break;
    case 'workout': html = viewWorkout(); tab = 'today'; break;
    case 'progress': html = viewProgress(); break;
    case 'howto': html = viewHowto(arg); tab = page === 'howto' && db.active ? 'today' : 'routines'; break;
    case 'year': html = viewYear(arg); tab = 'progress'; break;
    case 'recovery': html = viewRecovery(); break;
    case 'history': html = viewHistory(arg); tab = 'today'; break;
    case 'settings': html = viewSettings(); tab = 'today'; break;
    default: html = viewToday(); tab = 'today';
  }
  // while a workout runs, the caption follows it everywhere except the screen that already shows it
  if (db.active && page !== 'workout' && page !== 'today' && !(page === 'routine')) {
    const a = db.active;
    workoutCaption();
    if (!caption.rest) caption = { title: esc(a.name), sub: `<span data-clock>${clock(Date.now() - a.start)}</span> · in progress`, pill: { label: 'Resume', href: '#/workout' } };
  }
  if (page !== 'routine' && page !== 'recovery') draft = null;
  if (page !== lastPage) { musclePickerOpen = ''; if (page !== 'recovery') selectedMuscle = null; }
  lastPage = page;
  app.innerHTML = html;
  app.querySelectorAll('textarea.autosize').forEach(autosize);
  startPoseAnimation();
  fitBigs();
  document.querySelectorAll('[data-tab]').forEach((a) => { const on = a.dataset.tab === tab; a.classList.toggle('active', on); a.setAttribute('aria-selected', on); });
  renderCaption();
}
// Wrapping text fields grow to fit their text
// Big weight/reps numbers shrink to fit their half of the screen (e.g. "122.5" or "30–45")
const fitCanvas = document.createElement('canvas').getContext('2d');
function fitBig(el) {
  el.style.fontSize = '';
  const cs = getComputedStyle(el), base = parseFloat(cs.fontSize);
  const text = el.value || el.placeholder || '';
  fitCanvas.font = `${cs.fontWeight} ${base}px ${cs.fontFamily}`;
  const ls = parseFloat(cs.letterSpacing) || 0;
  const w = fitCanvas.measureText(text).width + ls * text.length + 6;
  const room = el.clientWidth;
  if (!room) return;
  let size = base;
  if (w > room) size = Math.floor(base * room / w);
  el.style.fontSize = `${size}px`;
  // the browser's own measure catches anything the estimate missed
  for (let i = 0; i < 12 && el.scrollWidth > el.clientWidth + 1 && size > 36; i++) { size = Math.floor(size * Math.max(0.8, el.clientWidth / el.scrollWidth) - 1); el.style.fontSize = `${size}px`; }
  if (size === base) el.style.fontSize = '';
}
// weight and reps always share one size, as big as fits across the line together
function fitBigs() {
  const els = [...app.querySelectorAll('.big-num')];
  if (!els.length) return;
  const row = els[0].closest('.focus');
  els.forEach((el) => { el.style.fontSize = ''; el.parentElement.style.flex = ''; });
  if (!row || !row.clientWidth) { els.forEach(fitBig); return; }
  const cs = getComputedStyle(els[0]), base = parseFloat(cs.fontSize);
  fitCanvas.font = `${cs.fontWeight} ${base}px ${cs.fontFamily}`;
  const ls = parseFloat(cs.letterSpacing) || 0;
  const widths = els.map((el) => { const t = el.value || el.placeholder || '0'; return Math.max(fitCanvas.measureText('0').width, fitCanvas.measureText(t).width + ls * t.length) + 4; });
  const gap = parseFloat(getComputedStyle(row).columnGap) || 16;
  const room = row.clientWidth - gap * (els.length - 1);
  const MIN_COL = 64; // room for the label underneath, like "reps"
  let size = Math.min(base * 1.55, base * room * 0.97 / widths.reduce((a, b) => a + b, 0));
  // a very short number still leaves its label room, which may need a slightly smaller size
  for (let k = 0; k < 3; k++) {
    const cols = widths.map((w) => Math.max(MIN_COL, w * size / base));
    const total = cols.reduce((a, b) => a + b, 0);
    if (total <= room) break;
    size *= room / total;
  }
  size = Math.max(36, Math.floor(size));
  els.forEach((el, i) => {
    el.style.fontSize = `${size}px`;
    el.parentElement.style.flex = i === els.length - 1 ? '1 1 0' : `0 0 ${Math.ceil(Math.max(MIN_COL, widths[i] * size / base))}px`;
  });
  // the browser's own measure catches anything the estimate missed
  for (let k = 0; k < 12 && els.some((el) => el.scrollWidth > el.clientWidth + 1) && size > 36; k++) {
    size = Math.floor(size * 0.95); els.forEach((el) => { el.style.fontSize = `${size}px`; });
  }
}
function autosize(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
function rerender() { const y = window.scrollY; route(); window.scrollTo(0, y); }
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => rerender());

// line up the "Go." with the end of the current rest
let restTimeout = null;
function scheduleRestEnd() {
  clearTimeout(restTimeout);
  const a = db.active;
  if (!a || !a.restEnd) return;
  const left = a.restEnd - Date.now();
  if (left <= 0) return;
  restTimeout = setTimeout(restTick, left + 5);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { scheduleRestEnd(); scheduleWorkEnd(); } else { clearTimeout(restTimeout); clearTimeout(workTimeout); } });

/* ---------- pop-out timer (experimental) ---------- */
// Browsers only float videos, so the timer is drawn onto a canvas and played as a video.
let popVideo = null, popCanvas = null, popTimer = null;
function popoutSupported() {
  // iPhone refuses it in home-screen apps, so don't offer it there
  if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches && /iPhone|iPad/.test(navigator.userAgent))) return false;
  const v = document.createElement('video');
  return !!(HTMLCanvasElement.prototype.captureStream && (document.pictureInPictureEnabled || typeof v.webkitSetPresentationMode === 'function'));
}
const popActive = () => !!popVideo && (document.pictureInPictureElement === popVideo || popVideo.webkitPresentationMode === 'picture-in-picture');
function drawPop() {
  if (!popCanvas) return;
  const c = popCanvas.getContext('2d'), W = popCanvas.width, H = popCanvas.height;
  const a = db.active;
  let label = 'Workout', big = '–', frac = 0;
  if (a && a.restEnd) {
    const left = a.restEnd - Date.now();
    label = left > 0 ? 'Rest' : 'Rest over';
    big = left > 0 ? restClock(left) : 'Go.';
    frac = left > 0 ? 1 - left / (a.restTotal || 90000) : 1;
  } else if (a) { big = clock(Date.now() - a.start); }
  c.fillStyle = '#111'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#9a9a96'; c.font = '500 30px "Schibsted Grotesk", system-ui, sans-serif'; c.textBaseline = 'top';
  c.fillText(label, 28, 24);
  c.fillStyle = '#f3f2ee'; c.font = '500 132px "Schibsted Grotesk", system-ui, sans-serif'; c.textBaseline = 'alphabetic';
  c.fillText(big, 24, H - 52);
  c.fillStyle = '#333'; c.fillRect(28, H - 30, W - 56, 8);
  c.fillStyle = '#f3f2ee'; c.fillRect(28, H - 30, (W - 56) * frac, 8);
}
function stopPop() {
  clearInterval(popTimer); popTimer = null;
  if (popVideo) { try { popVideo.srcObject && popVideo.srcObject.getTracks().forEach((t) => t.stop()); } catch (e) { /* */ } popVideo.remove(); }
  popVideo = null; popCanvas = null;
}
async function togglePop() {
  if (popActive()) {
    try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else popVideo.webkitSetPresentationMode('inline'); } catch (e) { /* */ }
    stopPop(); rerender(); return;
  }
  stopPop();
  popCanvas = document.createElement('canvas'); popCanvas.width = 480; popCanvas.height = 270;
  drawPop();
  popVideo = document.createElement('video');
  popVideo.muted = true; popVideo.playsInline = true; popVideo.setAttribute('playsinline', ''); popVideo.autoplay = true;
  popVideo.className = 'pop-video';
  popVideo.srcObject = popCanvas.captureStream(10);
  document.body.appendChild(popVideo);
  popTimer = setInterval(drawPop, 250);
  const ended = () => { stopPop(); rerender(); };
  popVideo.addEventListener('leavepictureinpicture', ended);
  popVideo.addEventListener('webkitpresentationmodechanged', () => { if (popVideo && popVideo.webkitPresentationMode === 'inline') ended(); });
  try {
    await popVideo.play();
    if (popVideo.requestPictureInPicture && document.pictureInPictureEnabled) await popVideo.requestPictureInPicture();
    else popVideo.webkitSetPresentationMode('picture-in-picture');
    setTimeout(rerender, 300);
  } catch (e) {
    stopPop();
    toast('Pop-out isn’t allowed here. Try it in Safari instead of the home-screen app.');
  }
}

/* ---------- ticking clocks ---------- */
// rest counts down like a kitchen timer: it shows 0:01 until the very end, then "Go."
const restClock = (left) => clock(left + 999);
function restTick() {
  if (!db.active) return;
  document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = clock(Date.now() - db.active.start); });
  const a = db.active;
  if (a.work) {
    const left = a.work.end - Date.now();
    if (left <= 0) { finishWork(a.work.total / 1000, true); return; }
    const big = document.querySelector('[data-workbig]'); if (big) big.textContent = restClock(left);
    const bar = document.querySelector('[data-workbar]'); if (bar) bar.style.width = `${(100 * (1 - left / a.work.total)).toFixed(1)}%`;
  }
  if (a.restEnd) {
    const left = a.restEnd - Date.now();
    const el = document.querySelector('[data-rest]') || document.querySelector('[data-restbig]');
    if (left <= 0 && el && !document.querySelector('.rest-panel.over')) {
      // rest just ended: refresh the screen, and buzz where supported
      rerender();
      if (navigator.vibrate) navigator.vibrate(300);
    } else if (el && left > 0) {
      el.textContent = restClock(left);
      const frac = 100 * (1 - left / (a.restTotal || 90000));
      const fill = document.querySelector('[data-capfill]');
      if (fill) fill.style.width = `${frac}%`;
      const big = document.querySelector('[data-restbig]'); if (big) big.textContent = restClock(left);
      const bar = document.querySelector('[data-restbar]'); if (bar) bar.style.width = `${frac}%`;
    }
  }
}
setInterval(restTick, 250);

/* ---------- events ---------- */
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-action]');
  if (!t || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
  const act = t.dataset.action;
  const a = db.active;
  const ei = +t.dataset.ei, si = +t.dataset.si;
  switch (act) {
    case 'start': startWorkout(t.dataset.id); break;
    case 'start-empty': startWorkout(null); break;
    case 'toggle-set': {
      a.work = null;
      const s = a.exercises[ei].sets[si];
      if (!s.done) {
        if (s.kg === '' && s.kgHint !== '') s.kg = s.kgHint;
        if (s.reps === '' && s.repsHint !== '') s.reps = s.repsHint;
        else if (s.reps !== '' && /^[\d.,–-]+$/.test(s.reps)) s.reps = joinReps(cleanRepNumber(s.reps.replace(',', '.')), splitReps(s.repsHint).u);
        a.exercises[ei].sets.forEach((n, j) => { if (j > si && !n.done && n.auto && /^[\d.,–-]+$/.test(n.reps)) n.reps = s.reps; });
        if (s.reps === '') { toast('Enter your reps first'); return; }
        s.done = true;
        let rest = a.exercises[ei].rest || 90;
        if (a.exercises[ei].circuit) {
          const roundDone = a.exercises.every((x) => !x.circuit || !x.sets[si] || x.sets[si].done);
          if (roundDone) rest = a.roundRest || 90;
        }
        a.restEnd = Date.now() + rest * 1000;
        a.restTotal = rest * 1000;
        a.focus = nextSetAfter(a, ei, si);
      } else s.done = false;
      save(); rerender(); scheduleRestEnd(); break;
    }
    case 'work-start': {
      const st = a.exercises[ei].sets[si], secs = timedTarget(st);
      a.restEnd = null; a.focus = { ei, si };
      a.work = { ei, si, end: Date.now() + secs * 1000, total: secs * 1000 };
      save(); rerender(); scheduleRestEnd(); scheduleWorkEnd(); break;
    }
    case 'work-stop': if (a.work) finishWork((Date.now() - (a.work.end - a.work.total)) / 1000, false); break;
    case 'focus-set': a.focus = { ei, si }; save(); rerender(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'unfocus': a.focus = null; save(); rerender(); break;
    case 'add-set': {
      const e = a.exercises[ei]; const last = e.sets[e.sets.length - 1] || {};
      e.sets.push({ prev: '', kgHint: last.kg || last.kgHint || '', repsHint: last.reps || last.repsHint || '', kg: last.kg || '', reps: last.reps || '', auto: true, done: false });
      save(); rerender(); break;
    }
    case 'remove-set': { const e = a.exercises[ei]; if (e.sets.length > 1) { e.sets.pop(); a.focus = null; save(); rerender(); } break; }
    case 'w-ex-remove':
      if (confirm(`Remove ${a.exercises[ei].name} from this workout?`)) { a.exercises.splice(ei, 1); a.focus = null; save(); rerender(); }
      break;
    case 'w-ex-add': {
      const inp = document.getElementById('new-ex'); const name = inp.value.trim();
      if (!name) { inp.focus(); return; }
      const r = db.routines.flatMap((x) => x.exercises).find((x) => x.name.toLowerCase() === name.toLowerCase());
      a.exercises.push(newWorkoutExercise(name, r ? r.sets : 3, r ? r.reps : '', r ? r.rest : 90));
      save(); rerender(); break;
    }
    case 'rest-adj':
      a.restEnd = Math.max(Date.now(), a.restEnd || Date.now()) + (+t.dataset.d) * 1000;
      a.restTotal = Math.max(a.restTotal || 0, a.restEnd - Date.now());
      save(); rerender(); scheduleRestEnd(); break;
    case 'rest-skip': a.restEnd = null; if (popActive()) togglePop(); else stopPop(); save(); rerender(); scheduleRestEnd(); break;
    case 'popout': togglePop(); break;
    case 'finish': finishWorkout(); break;
    case 'discard':
      if (confirm('Discard this workout? Nothing from it will be saved.')) { db.active = null; save(); location.hash = '#/today'; }
      break;
    case 'filter': routineFilter = t.dataset.folder; rerender(); break;
    case 'add-plan': addPlan(t.dataset.id, t.dataset.replace === '1'); rerender(); break;
    case 'skip-plan': db.plans = [...(db.plans || []), t.dataset.id]; save(); rerender(); break;
    case 'ex-add': draft.exercises.push(ex('', 3, 10, 90)); rerender(); { const ins = app.querySelectorAll('[data-key="name"]'); ins[ins.length - 1].focus(); } break;
    case 'reps-unit': {
      const e = draft.exercises[+t.dataset.i]; const { n, u } = splitReps(e.reps);
      const next = REP_UNITS[(REP_UNITS.findIndex(([x]) => x === u) + 1) % REP_UNITS.length][0];
      e.reps = joinReps(n || '10', next); rerender(); break;
    }
    case 'ex-flag': { const e = draft.exercises[+t.dataset.i]; e[t.dataset.flag] = !e[t.dataset.flag]; rerender(); break; }
    case 'ex-remove': draft.exercises.splice(+t.dataset.i, 1); musclePickerOpen = ''; rerender(); break;
    case 'muscle-pick': selectedMuscle = selectedMuscle === t.dataset.m ? null : t.dataset.m; rerender(); break;
    case 'muscles-toggle': musclePickerOpen = musclePickerOpen === t.dataset.i ? '' : t.dataset.i; rerender(); break;
    case 'muscle-cycle': {
      const name = (t.dataset.name || '').trim(); if (!name) return;
      const mm = musclesFor(name); const m = t.dataset.m;
      const p = mm.p.filter((x) => x !== m), s = mm.s.filter((x) => x !== m);
      if (mm.p.includes(m)) s.push(m); else if (!mm.s.includes(m)) p.push(m);
      db.muscles = db.muscles || {};
      db.muscles[name.toLowerCase()] = { p, s };
      if (lastPage === 'recovery') recoveryEditing.add(name);
      save(); rerender(); break;
    }
    case 'ex-up': { const i = +t.dataset.i; if (i > 0) { const x = draft.exercises.splice(i, 1)[0]; draft.exercises.splice(i - 1, 0, x); rerender(); } break; }
    case 'save-routine': case 'save-start': {
      if (!draft) return;
      const d = draft; d.name = d.name.trim(); d.folder = (d.folder || '').trim();
      d.exercises = d.exercises.filter((e) => e.name.trim()).map((e) => ({ name: e.name.trim(), sets: Math.max(1, parseInt(e.sets, 10) || 3), reps: repsText(e.reps), rest: parseInt(e.rest, 10) || 90, ...(e.bw ? { bw: true } : {}), ...(e.circuit ? { circuit: true } : {}) }));
      if (!d.name) { toast('Give the routine a name'); document.getElementById('r-name').focus(); return; }
      const clean = { id: d.id, name: d.name, folder: d.folder, exercises: d.exercises, ...(d.note ? { note: d.note } : {}), ...(d.roundRest ? { roundRest: d.roundRest } : {}) };
      const i = db.routines.findIndex((r) => r.id === d.id);
      if (i >= 0) db.routines[i] = clean; else db.routines.push(clean);
      save(); draft = null; toast('Routine saved');
      if (act === 'save-start') startWorkout(clean.id); else location.hash = '#/routines';
      break;
    }
    case 'delete-routine':
      if (confirm(`Delete the routine "${draft.name}"? Past workouts stay in your history.`)) {
        db.routines = db.routines.filter((r) => r.id !== draft.id); save(); draft = null; location.hash = '#/routines';
      }
      break;
    case 'range': progressRange = +t.dataset.d; rerender(); break;
    case 'ov-range': ovRange = t.dataset.k; rerender(); break;
    case 'ov-metric': ovMetric = t.dataset.k; rerender(); break;
    case 'delete-workout':
      if (confirm('Delete this workout from your history?')) { db.workouts = db.workouts.filter((w) => w.id !== t.dataset.id); save(); location.hash = '#/today'; }
      break;
    case 'unit': db.settings.unit = t.dataset.u; save(); rerender(); break;
    case 'health': {
      const w = db.workouts.find((x) => x.id === t.dataset.id); if (!w) break;
      if (workoutCalories(w) == null) { toast('Add your body weight first'); break; }
      w.health = Date.now(); save();
      location.href = healthUrl(w);
      setTimeout(rerender, 800);
      break;
    }
    case 'auto-health': db.settings.autoHealth = t.dataset.on === '1'; save(); rerender(); break;
    case 'export': exportData(); break;
    case 'reset':
      if (confirm('Erase all routines and workouts on this phone? This cannot be undone.') && confirm('Really erase everything?')) {
        localStorage.removeItem(STORE_KEY); db = seed(); save(); location.hash = '#/today'; rerender();
      }
      break;
  }
});

document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.setting === 'bodyWeight') {
    t.value = t.value.replace(/[^0-9.,]/g, '').slice(0, 6);
    const v = num(t.value);
    if (v) { db.settings.bodyWeight = fmt(v); db.settings.bodyUnit = unit(); } else delete db.settings.bodyWeight;
    save(); return;
  }
  if (t.dataset.draft && draft) { draft[t.dataset.draft] = t.value.replace(/\n/g, ' '); if (t.classList.contains('autosize')) autosize(t); return; }
  if (t.classList.contains('autosize')) autosize(t);
  if (t.classList.contains('big-num')) fitBigs();
  if (t.dataset.ex !== undefined && draft) {
    const e = draft.exercises[+t.dataset.ex];
    if (t.dataset.key === 'repsNum') e.reps = joinReps(cleanRepNumber(t.value), splitReps(e.reps).u);
    else e[t.dataset.key] = t.dataset.key === 'name' ? t.value.replace(/\n/g, ' ') : t.value;
    return;
  }
  if (t.dataset.si !== undefined && db.active) {
    const e = db.active.exercises[+t.dataset.ei], si = +t.dataset.si, key = t.dataset.key;
    const s = e.sets[si];
    s[key] = key === 'kg' ? t.value.replace(/[^0-9.,]/g, '') : t.value.replace(/[^0-9.,–-]/g, '').slice(0, 7);
    s.auto = false;
    if (key === 'reps') { const b = document.querySelector('[data-action="work-start"] span'); if (b) b.textContent = `Start ${timedTarget(s)}-second timer`; }
    if (key === 'kg') { const d = document.querySelector('[data-doodle]'); if (d) { const html = setDoodle(e, s, si); if (d.dataset.last !== html) { d.innerHTML = html; d.dataset.last = html; } } }
    // fill the same number into the later sets you haven't done or typed yourself
    for (let j = si + 1; j < e.sets.length; j++) {
      const n = e.sets[j];
      if (n.done || !(n.auto || n[key] === '')) continue;
      n[key] = s[key]; n.auto = true;
    }
    save();
  }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset.action === 'pick-exercise') { progressExercise = t.value; rerender(); }
  if (t.dataset.ex !== undefined && t.dataset.key === 'name' && draft) rerender();
  if (t.dataset.action === 'import' && t.files[0]) importData(t.files[0]);
  if (t.dataset.setting === 'bodyWeight' && t.dataset.where === 'history' && bodyKg()) rerender();
});
// tapping a number field selects what's in it, so you can just type the new number
document.addEventListener('focusin', (ev) => {
  const t = ev.target;
  if (t.tagName !== 'INPUT' || !/numeric|decimal/.test(t.inputMode || '')) return;
  const sel = () => { try { t.setSelectionRange(0, t.value.length); } catch (e) { t.select(); } };
  sel(); setTimeout(sel, 0); setTimeout(sel, 60);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'new-ex') { ev.preventDefault(); document.querySelector('[data-action="w-ex-add"]').click(); }
  if (ev.key === 'Enter' && (ev.target.classList.contains('big-num') || ev.target.dataset.setting || ev.target.tagName === 'TEXTAREA')) { ev.preventDefault(); ev.target.blur(); }
});

/* ---------- press and hold to reorder exercises in the routine editor ---------- */
(() => {
  let timer = null, drag = null, startY = 0, startX = 0, lastY = 0, scroll0 = 0, raf = 0;
  const point = (e) => (e.touches ? e.touches[0] : e);
  const cancel = () => { clearTimeout(timer); timer = null; };
  const begin = (item) => {
    const items = [...app.querySelectorAll('[data-drag]')];
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.getSelection && window.getSelection().removeAllRanges();
    drag = { item, from: +item.dataset.drag, to: +item.dataset.drag, items, mids: items.map((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; }), h: item.getBoundingClientRect().height };
    item.classList.add('dragging');
    document.body.classList.add('drag-active');
    if (navigator.vibrate) navigator.vibrate(15);
    scroll0 = window.scrollY; lastY = startY;
    // scroll the page when you hold near the top or bottom edge
    const tick = () => {
      if (!drag) return;
      const edge = 120, H = window.innerHeight;
      const v = lastY > H - edge - 90 ? 9 : lastY < edge ? -9 : 0;
      if (v) { window.scrollBy(0, v); move(lastY); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  const move = (y) => {
    lastY = y;
    const dy = y - startY + (window.scrollY - scroll0);
    drag.item.style.transform = `translateY(${dy}px)`;
    const cy = drag.mids[drag.from] + dy;
    let to = drag.from;
    drag.mids.forEach((m, i) => { if (i < drag.from && cy < m) to = Math.min(to, i); if (i > drag.from && cy > m) to = Math.max(to, i); });
    drag.to = to;
    drag.items.forEach((el, i) => {
      if (i === drag.from) return;
      const shift = drag.from < to && i > drag.from && i <= to ? -drag.h : drag.from > to && i < drag.from && i >= to ? drag.h : 0;
      el.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };
  const end = () => {
    cancel();
    if (!drag) return;
    cancelAnimationFrame(raf);
    const { from, to } = drag;
    drag.items.forEach((el) => { el.style.transform = ''; });
    drag.item.classList.remove('dragging');
    document.body.classList.remove('drag-active');
    drag = null;
    if (draft && from !== to) { const x = draft.exercises.splice(from, 1)[0]; draft.exercises.splice(to, 0, x); rerender(); }
  };
  const down = (e) => {
    const item = e.target.closest && e.target.closest('[data-drag]');
    if (!item || !draft || e.target.closest('button, a, .mchips')) return;
    const pt = point(e); startY = pt.clientY; startX = pt.clientX;
    cancel(); timer = setTimeout(() => begin(item), 420);
  };
  const moveH = (e) => {
    const pt = point(e);
    if (drag) { e.preventDefault(); move(pt.clientY); return; }
    if (timer && Math.hypot(pt.clientX - startX, pt.clientY - startY) > 8) cancel();
  };
  document.addEventListener('touchstart', down, { passive: true });
  document.addEventListener('touchmove', moveH, { passive: false });
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
  document.addEventListener('mousedown', down); document.addEventListener('mousemove', moveH); document.addEventListener('mouseup', end);
  // the long press shouldn't open the iOS text menu while dragging
  document.addEventListener('contextmenu', (e) => { if (drag || timer) e.preventDefault(); });
})();

/* ---------- backup ---------- */
async function exportData() {
  const name = `lift-log-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Lift Log backup' }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// Adds past workouts from another app without touching routines or anything already logged
function mergeWorkouts(d) {
  const have = new Set(db.workouts.map((w) => w.id));
  const fresh = d.workouts.filter((w) => !have.has(w.id)).map((w) => {
    const start = new Date(w.startLocal).getTime(), end = new Date(w.endLocal).getTime();
    const out = { id: w.id, routineId: null, name: w.name, start, end: end > start ? end : start, prs: 0, source: d.source, exercises: w.exercises };
    if (w.kcal != null) out.kcal = w.kcal;
    return out;
  }).filter((w) => Number.isFinite(w.start));
  if (!fresh.length) { toast('Those workouts are already in your history'); return; }
  if (!confirm(`Add ${fresh.length} past workouts from ${d.source || 'this file'} to your history? Your routines and anything you’ve logged here stay as they are.`)) return;
  db.workouts = [...db.workouts, ...fresh].sort((a, b) => a.start - b.start);
  save(); toast(`Added ${fresh.length} workouts`); location.hash = '#/today'; rerender();
}
function importData(file) {
  if (/\.xlsx$/i.test(file.name) || /spreadsheetml/.test(file.type)) { importXlsx(file); return; }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);
      if (d && d.kind === 'liftlog-workouts' && Array.isArray(d.workouts)) { mergeWorkouts(d); return; }
      if (!d || !Array.isArray(d.routines) || !Array.isArray(d.workouts)) throw new Error('bad');
      if (!confirm(`Replace everything on this phone with this backup (${d.workouts.length} workouts, ${d.routines.length} routines)?`)) return;
      d.settings = d.settings || { unit: 'kg' };
      db = d; save(); toast('Backup imported'); location.hash = '#/today'; rerender();
    } catch (e) { toast('That file is not a Lift Log backup'); }
  };
  reader.readAsText(file);
}

/* ---------- Motra spreadsheet import ---------- */
// Reads a Motra "Workouts Export" .xlsx straight on the phone (an .xlsx is a zip of XML files).
async function unzipText(buf, wanted) {
  const v = new DataView(buf), out = {};
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip');
  let p = v.getUint32(eocd + 16, true);
  const count = v.getUint16(eocd + 10, true);
  for (let n = 0; n < count; n++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (wanted.includes(name)) {
      const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      const raw = new Uint8Array(buf, start, size);
      const data = method === 0 ? raw : new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      out[name] = new TextDecoder().decode(data);
    }
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function readXlsxRows(buf) {
  const f = await unzipText(buf, ['xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml']);
  const xml = (t) => new DOMParser().parseFromString(t || '<x/>', 'application/xml');
  const shared = [...xml(f['xl/sharedStrings.xml']).getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join(''));
  const rows = [];
  for (const row of xml(f['xl/worksheets/sheet1.xml']).getElementsByTagName('row')) {
    const r = [];
    for (const c of row.getElementsByTagName('c')) {
      const col = c.getAttribute('r').replace(/\d+/g, '').split('').reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const vEl = c.getElementsByTagName('v')[0], type = c.getAttribute('t');
      let val = vEl ? vEl.textContent : '';
      if (type === 's') val = shared[+val] ?? '';
      else if (type === 'inlineStr') val = [...c.getElementsByTagName('t')].map((t) => t.textContent).join('');
      r[col] = val;
    }
    rows.push(r);
  }
  return rows;
}
// Motra names → the names in your routines, so last time's weights carry over
const MOTRA_NAMES = {
  'Dumbbell Sumo Squat': 'Dumbbell sumo squat', 'Dumbbell Romanian Deadlift': 'Dumbbell Romanian deadlift',
  'Dumbbell Hip Thrust': 'Dumbbell hip thrust (upper back on bench)', 'Lateral Lunge': 'Dumbbell lateral lunge',
  'Cable Hip Adduction': 'Cable adduction', 'Machine Leg / Hamstring Curl Prone': 'Leg curl',
  'Machine Supine Press': 'Chest press machine', 'Cable Lat Pull Down Wide-Grip': 'Lat pulldown (neutral)',
  'Machine Shoulder Press': 'Shoulder press machine', 'Machine Low Row': 'Low row', 'Cable Pallof Press': 'Pallof press',
  'Dead Bug': 'Dead bug', 'Dumbbell Bulgarian Split Squat': 'Dumbbell Bulgarian split squat (back foot on bench)',
  'Dumbbell Goblet Squat': 'Dumbbell goblet squat', 'Machine Leg Extension': 'Leg extension',
  'Dumbbell Standing Calf Raise': 'Dumbbell calf raise', 'Dumbbell Single-Arm Bent Over Row': 'Dumbbell bent-over row',
  'Mountain Climber': 'Mountain climbers', 'Machine Ab Crunch': 'Ab crunch machine'
};
function motraWorkouts(rows) {
  const out = []; let cur = null, inSets = false;
  const iso = (t) => String(t || '').trim().replace(' ', 'T');
  rows.forEach((r, i) => {
    const a = (r[0] || '').trim();
    if (rows[i + 1] && (rows[i + 1][0] || '').trim() === 'Workout Start') { cur = { name: a, exercises: [] }; out.push(cur); inSets = false; return; }
    if (!cur) return;
    if (a === 'Workout Start') cur.startLocal = iso(r[1]);
    else if (a === 'Workout End') cur.endLocal = iso(r[1]);
    else if (a === 'Burned Calories' && num(r[1]) != null) cur.kcal = Math.round(num(r[1]));
    else if (a === 'Exercise') inSets = true;
    else if (inSets && a) {
      const name = MOTRA_NAMES[a] || a, reps = Math.round(num(r[2]) || 0), secs = Math.round(num(r[3]) || 0), kg = num(r[1]);
      const repStr = reps ? String(reps) : secs ? `${secs} sec` : '';
      if (!repStr) return;
      let e = cur.exercises[cur.exercises.length - 1];
      if (!e || e.name !== name) { e = { name, sets: [] }; cur.exercises.push(e); }
      e.sets.push({ kg: kg ? fmt(kg) : '', reps: repStr, done: true });
    }
  });
  return out.filter((w) => w.startLocal && w.exercises.length).map((w) => ({ ...w, id: 'motra-' + w.startLocal, endLocal: w.endLocal || w.startLocal }));
}
async function importXlsx(file) {
  try {
    const ws = motraWorkouts(await readXlsxRows(await file.arrayBuffer()));
    if (!ws.length) { toast('No workouts found in that spreadsheet'); return; }
    mergeWorkouts({ kind: 'liftlog-workouts', source: 'Motra', workouts: ws });
  } catch (e) { toast('Could not read that spreadsheet'); }
}

/* ---------- offline support ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // When a new version takes over, reload once so the new screens appear straight away
  // (only if a version was already running, so the first install doesn't reload).
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // Never reload in the middle of a workout: wait until it's finished and the app is in the background.
  let pending = false;
  const reloadNow = () => { if (!reloaded) { reloaded = true; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    // straight away if the app was only just opened (you'll barely see it); otherwise wait for the background
    if (!db.active && performance.now() < 6000) reloadNow(); else pending = true;
  });
  document.addEventListener('visibilitychange', () => { if (pending && !db.active && document.visibilityState === 'hidden') reloadNow(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.update().catch(() => {});
    // also check for updates whenever the app comes back to the foreground
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

route();
if (updateNote) setTimeout(() => toast(updateNote), 600);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitBigs());
window.addEventListener('resize', () => fitBigs());

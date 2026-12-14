/* Lift Log: a workout tracker that runs entirely in the browser.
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
let db = load();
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
function lastPerformance(name) {
  for (let i = db.workouts.length - 1; i >= 0; i--) {
    const e = db.workouts[i].exercises.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (e) { const s = e.sets.filter((x) => x.done); if (s.length) return s; }
  }
  return [];
}
// Per-session stats for one exercise, oldest first
function exerciseSessions(name) {
  const out = [];
  db.workouts.forEach((w) => {
    const e = w.exercises.find((x) => x.name.toLowerCase() === name.toLowerCase());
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
const recoveryColor = (pct) => (pct >= 90 ? 'var(--accent)' : pct >= 60 ? '#F2C94C' : '#FF9F5A');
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
    exercises: r ? r.exercises.map((e) => newWorkoutExercise(e.name, e.sets, e.reps, e.rest)) : []
  };
  save();
  location.hash = '#/workout';
}
function newWorkoutExercise(name, setCount = 3, targetReps = '', rest = 90) {
  const prev = lastPerformance(name);
  const sets = [];
  for (let i = 0; i < Math.max(1, setCount); i++) {
    const p = prev[i] || prev[prev.length - 1];
    sets.push({
      prev: p ? `${fmt(num(p.kg))} × ${fmt(num(p.reps))}` : '',
      kgHint: p ? fmt(num(p.kg)) : '',
      repsHint: p ? fmt(num(p.reps)) : (targetReps ? String(targetReps) : ''),
      kg: '', reps: '', done: false
    });
  }
  return { name, rest: rest || 90, sets };
}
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
      .map((e) => ({ name: e.name, sets: e.sets.filter((s) => s.done).map((s) => ({ kg: s.kg, reps: s.reps, done: true })) }))
      .filter((e) => e.sets.length)
  };
  db.workouts.push(w);
  db.active = null; save();
  toast(prs ? `Workout saved, ${prs} new personal best${prs > 1 ? 's' : ''}!` : 'Workout saved');
  location.hash = '#/history/' + w.id;
}

/* ---------- views ---------- */
function viewToday() {
  const now = Date.now();
  const today0 = startOfDay(now);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d0 = today0 - i * DAY;
    const on = db.workouts.some((w) => startOfDay(w.end || w.start) === d0);
    days.push(`<div class="${i === 0 ? 'today' : ''}">${new Date(d0).toLocaleDateString('en-GB', { weekday: 'narrow' })}<i class="${on ? 'on' : ''}"></i></div>`);
  }
  const recentWeek = db.workouts.filter((w) => (w.end || w.start) > now - 7 * DAY);
  const vol = recentWeek.reduce((t, w) => t + volume(w), 0);
  const prs = recentWeek.reduce((t, w) => t + (w.prs || 0), 0);

  // Up next: the routine after the one done most recently, in list order
  let next = db.routines[0];
  const lastW = [...db.workouts].reverse().find((w) => w.routineId && db.routines.some((r) => r.id === w.routineId));
  if (lastW) {
    const i = db.routines.findIndex((r) => r.id === lastW.routineId);
    next = db.routines[(i + 1) % db.routines.length];
  }
  const lastDone = (rid) => { const w = [...db.workouts].reverse().find((x) => x.routineId === rid); return w ? 'last done ' + relDay(w.end || w.start) : 'not done yet'; };
  const rec = recovery();
  const tired = rec.filter((r) => r.pct < 90).sort((a, b) => a.pct - b.pct);
  const recCard = `<div style="display:flex;flex-direction:column;gap:10px">
      <div class="section-head"><h2>Recovery</h2><a href="#/recovery">See all</a></div>
      <a class="card flat rec-card" href="#/recovery">
        ${tired.length
          ? tired.slice(0, 4).map(recoveryBar).join('') + `<div class="rec-sub">${rec.length - tired.length} of ${rec.length} muscles ready</div>`
          : '<div class="rec-fresh"><span class="dot" style="background:var(--accent)"></span>All muscles recovered and ready to train</div>'}
      </a></div>`;

  let hero;
  if (db.active) {
    const a = db.active;
    hero = `<div class="card">
      <div class="label-accent">In progress</div>
      <div><div class="display" style="font-size:24px;font-weight:700">${esc(a.name)}</div>
      <div class="muted" style="margin-top:4px">${doneSets(a).length} sets done · started ${new Date(a.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div></div>
      <a class="btn primary block" href="#/workout">Resume workout</a></div>`;
  } else if (next) {
    const ready = routineReadiness(next, rec);
    hero = `<div class="card">
      <div class="label-accent">Up next</div>
      <div><div class="display" style="font-size:24px;font-weight:700">${esc(next.name)}</div>
      <div class="muted" style="margin-top:4px">${next.exercises.length} exercises · ${lastDone(next.id)}</div></div>
      ${ready ? `<a href="#/recovery" class="ready-line"><span class="dot" style="background:${recoveryColor(ready.pct)}"></span>Muscles ${ready.pct}% recovered${ready.sore.length ? ` · ${esc(ready.sore.join(', '))} still recovering` : ''}</a>` : ''}
      <div style="font-size:14px;color:var(--text-2);line-height:1.6">${next.exercises.map((e) => esc(e.name)).join(' · ')}</div>
      <button class="btn primary block" data-action="start" data-id="${next.id}">${icon.play} Start workout</button>
      <button class="link-btn" data-action="start-empty" style="align-self:center">or start an empty workout</button></div>`;
  } else {
    hero = `<div class="card"><div class="label-accent">Get started</div>
      <div class="muted">Build your first routine, or just start lifting and add exercises as you go.</div>
      <a class="btn primary block" href="#/routine/new">Build a routine</a>
      <button class="btn block" data-action="start-empty">Start an empty workout</button></div>`;
  }

  const recent = [...db.workouts].reverse().slice(0, 5).map((w) => `
    <a class="row-item" href="#/history/${w.id}">
      <div class="tile">${icon.dumbbell}</div>
      <div class="grow"><div class="title">${esc(w.name)}</div>
      <div class="sub">${dateLong(w.end || w.start)} · ${minutes((w.end || w.start) - w.start)} · ${fmt(Math.round(volume(w)))} ${unit()}</div></div>
      ${w.prs ? `<span class="badge">${w.prs} PR${w.prs > 1 ? 's' : ''}</span>` : ''}
    </a>`).join('');

  return `
    <div class="page-head">
      <div><div class="eyebrow">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      <h1 class="display" style="margin-top:4px">Today</h1></div>
      <a class="icon-btn" href="#/settings" aria-label="Settings">${icon.gear}</a>
    </div>
    <div class="week" aria-label="Workouts in the last 7 days">${days.join('')}</div>
    ${hero}
    <div class="stats">
      <div class="stat"><b>${recentWeek.length}</b><span>workouts, last 7 days</span></div>
      <div class="stat"><b>${vol >= 10000 ? fmt(Math.round(vol / 100) / 10) + 't' : fmt(Math.round(vol))}</b><span>${vol >= 10000 ? 'tonnes' : unit()} lifted</span></div>
      <div class="stat"><b>${prs}</b><span>new personal bests</span></div>
    </div>
    ${recCard}
    <div style="display:flex;flex-direction:column;gap:10px">
      <div class="section-head"><h2>Recent</h2>${db.workouts.length ? '<a href="#/progress">Progress</a>' : ''}</div>
      ${recent || '<div class="empty">Finished workouts will show up here.</div>'}
    </div>`;
}

let routineFilter = 'All';
function viewRoutines() {
  const folders = ['All', ...new Set(db.routines.map((r) => r.folder).filter(Boolean))];
  if (!folders.includes(routineFilter)) routineFilter = 'All';
  const list = db.routines.filter((r) => routineFilter === 'All' || r.folder === routineFilter);
  const lastDone = (rid) => { const w = [...db.workouts].reverse().find((x) => x.routineId === rid); return w ? 'last ' + relDay(w.end || w.start) : 'not done yet'; };
  return `
    <div class="page-head">
      <h1 class="display">Routines</h1>
      <a class="icon-btn accent" href="#/routine/new" aria-label="New routine">${icon.plus}</a>
    </div>
    ${folders.length > 2 ? `<div class="chips">${folders.map((f) => `<button class="chip ${f === routineFilter ? 'on' : ''}" data-action="filter" data-folder="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
    ${list.map((r) => `
      <div class="card routine-card">
        <div class="top">
          <div style="min-width:0"><a class="name" href="#/routine/${r.id}">${esc(r.name)}</a>
          <div class="muted" style="font-size:13px;margin-top:3px">${r.exercises.length} exercises · ${r.exercises.reduce((t, e) => t + (+e.sets || 0), 0)} sets · ${lastDone(r.id)}</div></div>
          <button class="play" data-action="start" data-id="${r.id}" aria-label="Start ${esc(r.name)}">${icon.play}</button>
        </div>
        <a href="#/routine/${r.id}" class="list" style="text-decoration:none">${r.exercises.map((e) => esc(e.name)).join(', ') || 'No exercises yet'}</a>
      </div>`).join('') || '<div class="empty">No routines yet. Tap + to build one.</div>'}
    <a class="btn ghost block" href="#/routine/new">+ Build a new routine</a>`;
}

let draft = null; // routine being edited
let musclePickerOpen = ''; // key of the exercise whose muscle chips are showing
function musclePicker(name, i) {
  if (!name.trim()) return '';
  const mm = musclesFor(name);
  const summary = mm.p.length ? esc(mm.p.join(', ')) + (mm.s.length ? `<span class="muted"> + ${esc(mm.s.join(', '))}</span>` : '') : '<span class="muted">Muscles not set</span>';
  const open = musclePickerOpen === String(i);
  return `<button class="muscle-line" data-action="muscles-toggle" data-i="${esc(i)}" aria-expanded="${open}">
      <span class="mini-label" style="flex:none">Works</span><span class="grow">${summary}</span><span class="link">${open ? 'Done' : 'Change'}</span></button>
    ${open ? `<div class="mchips">${MUSCLE_NAMES.map((m) => {
      const st = mm.p.includes(m) ? 'p' : mm.s.includes(m) ? 's' : '';
      return `<button class="mchip ${st}" data-action="muscle-cycle" data-name="${esc(name)}" data-m="${esc(m)}" aria-label="${esc(m)}: ${st === 'p' ? 'main' : st === 's' ? 'helper' : 'not used'}">${esc(m)}</button>`;
    }).join('')}</div><div class="muted" style="font-size:12px">Tap once for a main muscle, twice for a helper, three times to clear.</div>` : ''}`;
}
function viewRoutineEdit(id) {
  if (!draft || draft._for !== id) {
    const r = id === 'new' ? null : db.routines.find((x) => x.id === id);
    if (id !== 'new' && !r) return `<div class="empty">That routine no longer exists.</div><a class="btn block" href="#/routines">Back to routines</a>`;
    draft = r ? JSON.parse(JSON.stringify(r)) : { id: uid(), name: '', folder: '', exercises: [ex('', 3, 10, 90)] };
    draft._for = id;
  }
  const d = draft;
  return `
    <div class="page-head" style="align-items:center">
      <a class="icon-btn" href="#/routines" aria-label="Back">${icon.back}</a>
      <h1 class="display" style="font-size:22px;flex:1">${id === 'new' ? 'New routine' : 'Edit routine'}</h1>
      <button class="btn primary small" data-action="save-routine" style="min-height:44px">Save</button>
    </div>
    <div class="field"><label for="r-name">Name</label><input id="r-name" class="input" data-draft="name" value="${esc(d.name)}" placeholder="e.g. Push Day A" autocomplete="off"></div>
    <div class="field"><label for="r-folder">Folder (optional)</label><input id="r-folder" class="input" data-draft="folder" value="${esc(d.folder)}" placeholder="e.g. Push / Pull / Legs" list="folders" autocomplete="off">
      <datalist id="folders">${[...new Set(db.routines.map((r) => r.folder).filter(Boolean))].map((f) => `<option value="${esc(f)}">`).join('')}</datalist></div>
    <div class="section-head"><h2>Exercises</h2></div>
    ${d.exercises.map((e, i) => `
      <div class="ex-edit">
        <div class="line">
          <input class="input" data-ex="${i}" data-key="name" value="${esc(e.name)}" placeholder="Exercise name" list="exnames" aria-label="Exercise ${i + 1} name" autocomplete="off">
          <button class="icon-btn plain" data-action="ex-up" data-i="${i}" aria-label="Move up" ${i === 0 ? 'disabled style="opacity:.3"' : ''}>${icon.up}</button>
          <button class="icon-btn plain" data-action="ex-remove" data-i="${i}" aria-label="Remove exercise">${icon.x}</button>
        </div>
        <div class="nums">
          <div class="field"><span class="mini-label">Sets</span><input class="input" inputmode="numeric" data-ex="${i}" data-key="sets" value="${esc(e.sets)}" aria-label="Sets"></div>
          <div class="field"><span class="mini-label">Target reps</span><input class="input" inputmode="numeric" data-ex="${i}" data-key="reps" value="${esc(e.reps)}" aria-label="Target reps"></div>
          <div class="field"><span class="mini-label">Rest (s)</span><input class="input" inputmode="numeric" data-ex="${i}" data-key="rest" value="${esc(e.rest)}" aria-label="Rest in seconds"></div>
        </div>
        ${musclePicker(e.name, i)}
      </div>`).join('')}
    <datalist id="exnames">${exerciseNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <button class="btn ghost block" data-action="ex-add">+ Add exercise</button>
    ${id !== 'new' ? `<button class="btn primary block" data-action="save-start">${icon.play} Save and start</button>
    <button class="btn danger block" data-action="delete-routine">Delete routine</button>` : ''}`;
}

function viewWorkout() {
  const a = db.active;
  if (!a) return `<div class="empty">No workout in progress.</div><a class="btn primary block" href="#/today">Go to Today</a>`;
  const total = a.exercises.reduce((t, e) => t + e.sets.length, 0);
  return `
    <header class="wk-head">
      <a class="icon-btn plain" href="#/today" aria-label="Minimise workout">${icon.down}</a>
      <div class="mid"><h1>${esc(a.name)}</h1><div class="meta num"><span data-clock>${clock(Date.now() - a.start)}</span> · ${doneSets(a).length}/${total} sets</div></div>
      <button class="btn primary small" data-action="finish" style="min-height:44px">Finish</button>
    </header>
    <div id="rest-slot">${restHtml()}</div>
    ${a.exercises.map((e, ei) => `
      <section class="ex">
        <div class="ex-title">
          <div><h2>${esc(e.name)}</h2><div class="sub">${e.rest ? 'Rest ' + clock(e.rest * 1000) : ''}</div></div>
          <button class="icon-btn plain" data-action="w-ex-remove" data-ei="${ei}" aria-label="Remove ${esc(e.name)}">${icon.x}</button>
        </div>
        <div class="cols head"><span>Set</span><span>Previous</span><span>${unit()}</span><span>Reps</span><span></span></div>
        ${e.sets.map((s, si) => `
          <div class="cols set-row ${s.done ? 'done' : ''}">
            <span class="n">${si + 1}</span>
            <span class="prev num">${esc(s.prev) || '—'}</span>
            <input class="cell num" inputmode="decimal" data-ei="${ei}" data-si="${si}" data-key="kg" value="${esc(s.kg)}" placeholder="${esc(s.kgHint)}" aria-label="Set ${si + 1} weight in ${unit()}">
            <input class="cell num" inputmode="numeric" data-ei="${ei}" data-si="${si}" data-key="reps" value="${esc(s.reps)}" placeholder="${esc(s.repsHint)}" aria-label="Set ${si + 1} reps">
            <button class="check ${s.done ? 'on' : ''}" data-action="toggle-set" data-ei="${ei}" data-si="${si}" aria-label="Set ${si + 1} done" aria-pressed="${s.done}">${icon.check}</button>
          </div>`).join('')}
        <div class="ex-actions">
          <button class="btn small" data-action="add-set" data-ei="${ei}">+ Add set</button>
          <button class="btn small" data-action="remove-set" data-ei="${ei}" ${e.sets.length <= 1 ? 'disabled style="opacity:.4"' : ''} aria-label="Remove last set">− Set</button>
        </div>
      </section>`).join('')}
    <div class="sheet">
      <div class="line">
        <input id="new-ex" class="input" placeholder="Add an exercise" list="exnames2" autocomplete="off" aria-label="Exercise name">
        <button class="btn primary small" data-action="w-ex-add" style="min-height:48px">Add</button>
      </div>
      <datalist id="exnames2">${exerciseNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    </div>
    <button class="btn danger block" data-action="discard">Discard workout</button>`;
}
function restHtml() {
  const a = db.active;
  if (!a || !a.restEnd) return '';
  const left = a.restEnd - Date.now();
  const over = left <= 0;
  return `<div class="rest ${over ? 'over' : ''}" style="margin-top:8px">
    <span class="t">${over ? 'Rest over, next set' : 'Rest'} <b class="num" data-rest>${over ? '' : clock(left)}</b></span>
    <button data-action="rest-adj" data-d="-15">−15s</button>
    <button data-action="rest-adj" data-d="15">+15s</button>
    <button data-action="rest-skip">${over ? 'Close' : 'Skip'}</button></div>`;
}

let progressExercise = null;
let progressRange = 90;
function viewProgress() {
  const names = exerciseNames().filter((n) => exerciseSessions(n).length);
  if (!names.length) {
    return `<div class="page-head"><h1 class="display">Progress</h1></div>
      <div class="card"><div class="empty">Finish a workout and your charts, personal bests and history will appear here.</div></div>`;
  }
  if (!names.includes(progressExercise)) {
    // default to the exercise logged most recently
    const lastW = db.workouts[db.workouts.length - 1];
    progressExercise = (lastW && lastW.exercises[0] && names.includes(lastW.exercises[0].name)) ? lastW.exercises[0].name : names[0];
  }
  const all = exerciseSessions(progressExercise);
  const cutoff = progressRange ? Date.now() - progressRange * DAY : 0;
  const sessions = all.filter((s) => s.date >= cutoff);
  const latest = all[all.length - 1];
  const first = sessions[0] || latest;
  const delta = latest.best - first.best;

  // chart
  let chart = '<div class="empty" style="padding:20px">No sessions in this range.</div>';
  if (sessions.length) {
    const W = 340, H = 120;
    const vals = sessions.map((s) => s.best);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 5) { lo -= 2.5; hi += 2.5; }
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    const t0 = sessions[0].date, t1 = sessions[sessions.length - 1].date;
    const x = (t) => (t1 === t0 ? W / 2 : ((t - t0) / (t1 - t0)) * W);
    const y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const pts = sessions.map((s) => `${x(s.date).toFixed(1)},${y(s.best).toFixed(1)}`);
    const lastPt = pts[pts.length - 1].split(',');
    chart = `<svg role="img" aria-label="Estimated one-rep max for ${esc(progressExercise)} across ${sessions.length} sessions" viewBox="-6 -8 352 136" preserveAspectRatio="none">
      <path d="M0 ${H}H${W}M0 ${H / 2}H${W}M0 0H${W}" stroke="#2A2D33" stroke-width="1" vector-effect="non-scaling-stroke"/>
      ${pts.length > 1 ? `<polyline points="${pts.join(' ')}" fill="none" stroke="#C8F04B" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''}
      <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="5" fill="#C8F04B"/>
    </svg>
    <div class="axis"><span>${dateShort(t0)}</span><span>${fmt(Math.round(lo))}–${fmt(Math.round(hi))} ${unit()}</span><span>${dateShort(t1)}</span></div>`;
  }

  const heaviest = all.reduce((m, s) => (s.heavy > m.heavy ? s : m), all[0]);
  const heavySet = heaviest.sets.reduce((m, s) => (num(s.kg) > num(m.kg) || (num(s.kg) === num(m.kg) && num(s.reps) > num(m.reps)) ? s : m), heaviest.sets[0]);
  const bestEst = all.reduce((m, s) => (s.best > m.best ? s : m), all[0]);
  const bestVol = all.reduce((m, s) => (s.vol > m.vol ? s : m), all[0]);
  const ranges = [[30, '1M'], [90, '3M'], [365, '1Y'], [0, 'All']];

  return `
    <div class="page-head"><h1 class="display">Progress</h1></div>
    <select class="input select" data-action="pick-exercise" aria-label="Exercise">
      ${names.map((n) => `<option ${n === progressExercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}
    </select>
    <div class="card chart-card" style="border:0">
      <div style="display:flex;justify-content:space-between;align-items:flex-end">
        <div><div class="muted" style="font-size:13px">Estimated 1-rep max</div>
        <div class="display" style="font-size:32px;font-weight:700;margin-top:2px">${fmt(Math.round(latest.best * 2) / 2)} ${unit()}</div></div>
        ${sessions.length > 1 && Math.abs(delta) >= 0.5 ? `<span class="badge" ${delta < 0 ? 'style="background:var(--surface-2);color:var(--text)"' : ''}>${delta > 0 ? '+' : '−'}${fmt(Math.round(Math.abs(delta) * 2) / 2)} ${unit()}</span>` : ''}
      </div>
      ${chart}
      <div class="seg">${ranges.map(([d, l]) => `<button class="${d === progressRange ? 'on' : ''}" data-action="range" data-d="${d}">${l}</button>`).join('')}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px">
      <div class="section-head"><h2>Personal bests</h2></div>
      <div class="stats">
        <div class="stat"><span style="margin:0 0 4px">Heaviest</span><b>${fmt(num(heavySet.kg))} ${unit()}</b><span>× ${fmt(num(heavySet.reps))} · ${dateShort(heaviest.date)}</span></div>
        <div class="stat"><span style="margin:0 0 4px">Best set</span><b>${fmt(num(bestEst.bestSet.kg))} × ${fmt(num(bestEst.bestSet.reps))}</b><span>${dateShort(bestEst.date)}</span></div>
        <div class="stat"><span style="margin:0 0 4px">Session vol.</span><b>${fmt(Math.round(bestVol.vol))}</b><span>${unit()} · ${dateShort(bestVol.date)}</span></div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <div class="section-head"><h2>History</h2></div>
      <div class="hist">${[...all].reverse().slice(0, 20).map((s) => `<div><span>${dateLong(s.date)}</span><span>${s.sets.map((x) => `${fmt(num(x.kg))}×${fmt(num(x.reps))}`).join(', ')}</span></div>`).join('')}</div>
    </div>`;
}

// Body diagram: [muscle, svg shape] for a front and a back view, drawn in a 160×380 box.
// Shapes are mirrored left/right with mirror().
const mirror = (s) => s.replace(/([MLQ]|\s)(-?[\d.]+) (-?[\d.]+)/g, (m, c, x, y) => `${c}${160 - +x} ${y}`);
const ell = (cx, cy, rx, ry, rot = 0) => ({ e: [cx, cy, rx, ry, rot] });
const BODY_FRONT = [
  ['Shoulders', ell(44, 76, 14, 13)], ['Shoulders', ell(116, 76, 14, 13)],
  ['Chest', { d: 'M78 64 L57 66 Q47 80 52 97 Q66 105 78 100 Z' }], ['Chest', { d: mirror('M78 64 L57 66 Q47 80 52 97 Q66 105 78 100 Z') }],
  ['Biceps', ell(38, 108, 9, 20, 8)], ['Biceps', ell(122, 108, 9, 20, -8)],
  ['Forearms', ell(31, 152, 8, 22, 10)], ['Forearms', ell(129, 152, 8, 22, -10)],
  ['Abs', { d: 'M62 106 L98 106 L96 168 Q80 176 64 168 Z' }],
  ['Quads', ell(66, 236, 15, 42, 4)], ['Quads', ell(94, 236, 15, 42, -4)],
  ['Calves', ell(64, 318, 10, 32, 2)], ['Calves', ell(96, 318, 10, 32, -2)]
];
const BODY_BACK = [
  ['Upper back', { d: 'M80 50 L60 66 L67 100 L80 110 L93 100 L100 66 Z' }],
  ['Lower back', { d: 'M69 128 L80 135 L91 128 L93 168 L67 168 Z' }],
  ['Rear delts', ell(44, 76, 14, 13)], ['Rear delts', ell(116, 76, 14, 13)],
  ['Lats', { d: 'M58 82 Q46 104 56 132 L68 146 L70 124 L64 104 Z' }], ['Lats', { d: mirror('M58 82 Q46 104 56 132 L68 146 L70 124 L64 104 Z') }],
  ['Triceps', ell(38, 108, 9, 20, 8)], ['Triceps', ell(122, 108, 9, 20, -8)],
  ['Forearms', ell(31, 152, 8, 22, 10)], ['Forearms', ell(129, 152, 8, 22, -10)],
  ['Glutes', ell(69, 188, 14, 16)], ['Glutes', ell(91, 188, 14, 16)],
  ['Hamstrings', ell(66, 244, 14, 36, 4)], ['Hamstrings', ell(94, 244, 14, 36, -4)],
  ['Calves', ell(64, 312, 11, 30, 2)], ['Calves', ell(96, 312, 11, 30, -2)]
];
// Neutral silhouette pieces (head, neck, hands, hips, knees, feet)
const BODY_BASE = `<g stroke="#2A2D33" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M44 78 L37 128 L29 182" stroke-width="20"/><path d="M116 78 L123 128 L131 182" stroke-width="20"/>
    <path d="M66 196 L65 280 L62 352" stroke-width="24"/><path d="M94 196 L95 280 L98 352" stroke-width="24"/></g>
  <circle cx="80" cy="30" r="18"/><rect x="71" y="44" width="18" height="18" rx="5"/>
  <path d="M54 62 Q80 54 106 62 L110 98 L104 170 L108 204 L52 204 L56 170 L50 98 Z"/>
  <circle cx="28" cy="186" r="8"/><circle cx="132" cy="186" r="8"/>
  <ellipse cx="61" cy="360" rx="11" ry="6"/><ellipse cx="99" cy="360" rx="11" ry="6"/>`;
let selectedMuscle = null;
function anatomySvg(rec) {
  const by = Object.fromEntries(rec.map((r) => [r.name, r]));
  const shape = ([m, s]) => {
    const r = by[m]; const sel = selectedMuscle === m;
    const attrs = `fill="${recoveryColor(r.pct)}" fill-opacity="${sel ? 1 : 0.85}" stroke="${sel ? '#F2F3F5' : '#0F1012'}" stroke-width="${sel ? 2.5 : 1.5}" data-action="muscle-pick" data-m="${esc(m)}" class="mus"`;
    const label = `<title>${esc(m)} ${r.pct}%</title>`;
    if (s.e) { const [cx, cy, rx, ry, rot] = s.e; return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" ${attrs}>${label}</ellipse>`; }
    return `<path d="${s.d}" ${attrs}>${label}</path>`;
  };
  const figure = (parts, x, title) => `<g transform="translate(${x} 0)">
      <g fill="#2A2D33">${BODY_BASE}</g>${parts.map(shape).join('')}
      <text x="80" y="378" text-anchor="middle" fill="#9BA1AA" font-size="11" font-weight="600" letter-spacing="1">${title}</text></g>`;
  return `<svg class="anatomy" viewBox="0 0 340 384" role="img" aria-label="Body diagram coloured by how recovered each muscle is. The bars below list the same figures.">
    ${figure(BODY_FRONT, 0, 'FRONT')}${figure(BODY_BACK, 180, 'BACK')}</svg>`;
}

const recoveryEditing = new Set(); // exercises set up on the Recovery screen this visit
function viewRecovery() {
  const rec = recovery();
  const ready = rec.filter((r) => r.pct >= 90).length;
  const groups = ['Push', 'Pull', 'Legs', 'Core'];
  const unknown = [...new Set(db.workouts.slice(-10).flatMap((w) => w.exercises.map((e) => e.name)))]
    .filter((n) => { const m = musclesFor(n); return (!m.p.length && !m.s.length) || recoveryEditing.has(n); });
  const suggestions = db.routines
    .map((r) => ({ r, ready: routineReadiness(r, rec) }))
    .filter((x) => x.ready)
    .sort((a, b) => b.ready.pct - a.ready.pct);
  return `
    <div class="page-head"><div><div class="eyebrow">${ready} of ${rec.length} muscles ready</div><h1 class="display" style="margin-top:4px">Recovery</h1></div></div>
    <div class="card anatomy-card">
      ${anatomySvg(rec)}
      <div class="legend"><span><i style="background:#FF9F5A"></i>Under 60%</span><span><i style="background:#F2C94C"></i>60–89%</span><span><i style="background:var(--accent)"></i>Ready</span></div>
      ${selectedMuscle && rec.find((r) => r.name === selectedMuscle)
        ? `<div class="pick-detail">${recoveryBar(rec.find((r) => r.name === selectedMuscle))}</div>`
        : '<div class="muted" style="font-size:13px;text-align:center">Tap a muscle for details</div>'}
    </div>
    ${suggestions.length ? `<div class="card">
      <div class="label-accent">Best to train now</div>
      ${suggestions.slice(0, 3).map((x) => `<div class="row-item" style="padding:0;background:none">
        <div class="grow"><div class="title">${esc(x.r.name)}</div><div class="sub">Its muscles are ${x.ready.pct}% recovered</div></div>
        <button class="play" data-action="start" data-id="${x.r.id}" aria-label="Start ${esc(x.r.name)}">${icon.play}</button></div>`).join('')}
    </div>` : ''}
    ${groups.map((g) => `<div style="display:flex;flex-direction:column;gap:10px">
      <div class="section-head"><h2>${g}</h2></div>
      <div class="card flat rec-card">${rec.filter((r) => r.group === g).map(recoveryBar).join('')}</div></div>`).join('')}
    ${unknown.length ? `<div class="card flat"><div class="muted" style="font-size:14px;line-height:1.5">The app couldn't tell which muscles these work, so set them here to count them:</div>
      ${unknown.map((n, k) => `<div><div style="font-weight:600;margin-bottom:2px">${esc(n)}</div>${musclePicker(n, 'u' + k)}</div>`).join('')}</div>` : ''}
    <div class="muted" style="font-size:13px;line-height:1.5;padding:0 4px">This is an estimate from the sets you've logged and typical recovery times (about 2–3 days for big muscles, 1–2 for small ones; more sets take longer). Sleep, food, stress and soreness matter too, so go by how you feel.</div>`;
}

function viewHistory(id) {
  const w = db.workouts.find((x) => x.id === id);
  if (!w) return `<div class="empty">Workout not found.</div><a class="btn block" href="#/today">Back</a>`;
  return `
    <div class="page-head" style="align-items:center">
      <a class="icon-btn" href="#/today" aria-label="Back">${icon.back}</a>
      <div style="flex:1;min-width:0"><div class="eyebrow">${dateLong(w.end || w.start)}</div><h1 class="display" style="font-size:24px">${esc(w.name)}</h1></div>
    </div>
    <div class="stats">
      <div class="stat"><b>${minutes((w.end || w.start) - w.start)}</b><span>duration</span></div>
      <div class="stat"><b>${fmt(Math.round(volume(w)))}</b><span>${unit()} volume</span></div>
      <div class="stat"><b>${w.prs || 0}</b><span>personal bests</span></div>
    </div>
    ${w.exercises.map((e) => `<div style="display:flex;flex-direction:column;gap:8px">
      <div class="section-head"><h2 style="color:var(--accent)">${esc(e.name)}</h2></div>
      <div class="hist">${e.sets.map((s, i) => `<div><span>Set ${i + 1}</span><span>${fmt(num(s.kg))} ${unit()} × ${fmt(num(s.reps))}</span></div>`).join('')}</div></div>`).join('')}
    <button class="btn danger block" data-action="delete-workout" data-id="${w.id}">Delete this workout</button>`;
}

function viewSettings() {
  const kb = Math.round((localStorage.getItem(STORE_KEY) || '').length / 1024);
  return `
    <div class="page-head" style="align-items:center">
      <a class="icon-btn" href="#/today" aria-label="Back">${icon.back}</a>
      <h1 class="display" style="font-size:24px;flex:1">Settings</h1>
    </div>
    <div class="card">
      <div class="section-head"><h2>Weight unit</h2></div>
      <div class="seg">${['kg', 'lb'].map((u) => `<button class="${unit() === u ? 'on' : ''}" data-action="unit" data-u="${u}">${u}</button>`).join('')}</div>
      <div class="muted" style="font-size:13px">Changes the label only. Numbers you've already logged are not converted.</div>
    </div>
    <div class="card">
      <div class="section-head"><h2>Backup</h2></div>
      <div class="muted" style="font-size:14px;line-height:1.5">Your data lives only on this phone (${db.workouts.length} workouts, about ${kb} KB). Export a backup now and then, for example to Files or iCloud Drive.</div>
      <button class="btn primary block" data-action="export">Export backup</button>
      <label class="btn block" for="import-file">Import backup</label>
      <input id="import-file" type="file" accept="application/json,.json" class="hidden" data-action="import">
    </div>
    <div class="card">
      <div class="section-head"><h2>Install on iPhone</h2></div>
      <div class="muted" style="font-size:14px;line-height:1.5">In Safari, tap Share, then <b style="color:var(--text)">Add to Home Screen</b>. Lift Log then opens full screen like an app and works offline.</div>
    </div>
    <button class="btn danger block" data-action="reset">Erase all data</button>`;
}

/* ---------- router ---------- */
let lastPage = '';
function route() {
  const parts = (location.hash || '#/today').slice(2).split('/');
  const [page, arg] = parts;
  let html, tab = page, focus = false;
  switch (page) {
    case 'routines': html = viewRoutines(); break;
    case 'routine': html = viewRoutineEdit(arg || 'new'); tab = 'routines'; focus = true; break;
    case 'workout': html = viewWorkout(); focus = true; break;
    case 'progress': html = viewProgress(); break;
    case 'recovery': html = viewRecovery(); break;
    case 'history': html = viewHistory(arg); tab = 'today'; break;
    case 'settings': html = viewSettings(); tab = 'today'; break;
    default: html = viewToday(); tab = 'today';
  }
  if (page !== 'routine' && page !== 'recovery') draft = null;
  if (page !== lastPage) musclePickerOpen = '';
  lastPage = page;
  app.innerHTML = html;
  document.body.classList.toggle('focus', focus);
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  renderWorkoutBar();
}
function renderWorkoutBar() {
  const bar = document.getElementById('workout-bar');
  if (db.active && !document.body.classList.contains('focus')) {
    bar.innerHTML = `<a href="#/workout">${icon.dumbbell}<span>${esc(db.active.name)}</span><span data-clock>${clock(Date.now() - db.active.start)}</span></a>`;
    app.style.paddingBottom = '';
  } else bar.innerHTML = '';
}
// Re-render the current view, keeping scroll position
function rerender() { const y = window.scrollY; route(); window.scrollTo(0, y); }
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

/* ---------- ticking clocks ---------- */
setInterval(() => {
  if (!db.active) return;
  document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = clock(Date.now() - db.active.start); });
  if (db.active.restEnd) {
    const el = document.querySelector('[data-rest]');
    const left = db.active.restEnd - Date.now();
    if (left <= 0 && el && !el.closest('.over')) {
      const slot = document.getElementById('rest-slot'); if (slot) slot.innerHTML = restHtml();
      if (navigator.vibrate) navigator.vibrate(300);
    } else if (el) el.textContent = clock(left);
  }
}, 1000);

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
      const s = a.exercises[ei].sets[si];
      if (!s.done) {
        if (s.kg === '' && s.kgHint !== '') s.kg = s.kgHint;
        if (s.reps === '' && s.repsHint !== '') s.reps = s.repsHint;
        if (s.reps === '') { toast('Enter reps first'); return; }
        s.done = true;
        const rest = a.exercises[ei].rest || 90;
        a.restEnd = Date.now() + rest * 1000;
      } else s.done = false;
      save(); rerender(); break;
    }
    case 'add-set': {
      const e = a.exercises[ei]; const last = e.sets[e.sets.length - 1] || {};
      e.sets.push({ prev: '', kgHint: last.kg || last.kgHint || '', repsHint: last.reps || last.repsHint || '', kg: '', reps: '', done: false });
      save(); rerender(); break;
    }
    case 'remove-set': { const e = a.exercises[ei]; if (e.sets.length > 1) { e.sets.pop(); save(); rerender(); } break; }
    case 'w-ex-remove':
      if (confirm(`Remove ${a.exercises[ei].name} from this workout?`)) { a.exercises.splice(ei, 1); save(); rerender(); }
      break;
    case 'w-ex-add': {
      const inp = document.getElementById('new-ex'); const name = inp.value.trim();
      if (!name) { inp.focus(); return; }
      const r = db.routines.flatMap((x) => x.exercises).find((x) => x.name.toLowerCase() === name.toLowerCase());
      a.exercises.push(newWorkoutExercise(name, r ? r.sets : 3, r ? r.reps : '', r ? r.rest : 90));
      save(); rerender(); break;
    }
    case 'rest-adj': a.restEnd = Math.max(Date.now(), a.restEnd) + (+t.dataset.d) * 1000; save(); document.getElementById('rest-slot').innerHTML = restHtml(); break;
    case 'rest-skip': a.restEnd = null; save(); document.getElementById('rest-slot').innerHTML = ''; break;
    case 'finish': finishWorkout(); break;
    case 'discard':
      if (confirm('Discard this workout? Nothing from it will be saved.')) { db.active = null; save(); location.hash = '#/today'; }
      break;
    case 'filter': routineFilter = t.dataset.folder; rerender(); break;
    case 'ex-add': draft.exercises.push(ex('', 3, 10, 90)); rerender(); { const ins = app.querySelectorAll('[data-key="name"]'); ins[ins.length - 1].focus(); } break;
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
      const d = draft; d.name = d.name.trim(); d.folder = (d.folder || '').trim();
      d.exercises = d.exercises.filter((e) => e.name.trim()).map((e) => ({ name: e.name.trim(), sets: Math.max(1, parseInt(e.sets, 10) || 3), reps: parseInt(e.reps, 10) || '', rest: parseInt(e.rest, 10) || 90 }));
      if (!d.name) { toast('Give the routine a name'); document.getElementById('r-name').focus(); return; }
      const clean = { id: d.id, name: d.name, folder: d.folder, exercises: d.exercises };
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
    case 'delete-workout':
      if (confirm('Delete this workout from your history?')) { db.workouts = db.workouts.filter((w) => w.id !== t.dataset.id); save(); location.hash = '#/today'; }
      break;
    case 'unit': db.settings.unit = t.dataset.u; save(); rerender(); break;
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
  if (t.dataset.draft && draft) { draft[t.dataset.draft] = t.value; return; }
  if (t.dataset.ex !== undefined && draft) { draft.exercises[+t.dataset.ex][t.dataset.key] = t.value; return; }
  if (t.dataset.si !== undefined && db.active) {
    const s = db.active.exercises[+t.dataset.ei].sets[+t.dataset.si];
    s[t.dataset.key] = t.value.replace(/[^0-9.,]/g, '');
    save();
  }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset.action === 'pick-exercise') { progressExercise = t.value; rerender(); }
  // refresh the "Works" line once an exercise name is finished
  if (t.dataset.ex !== undefined && t.dataset.key === 'name' && draft) rerender();
  if (t.dataset.action === 'import' && t.files[0]) importData(t.files[0]);
});
// Enter in the "add exercise" box adds it
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'new-ex') { ev.preventDefault(); document.querySelector('[data-action="w-ex-add"]').click(); }
});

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
function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);
      if (!d || !Array.isArray(d.routines) || !Array.isArray(d.workouts)) throw new Error('bad');
      if (!confirm(`Replace everything on this phone with this backup (${d.workouts.length} workouts, ${d.routines.length} routines)?`)) return;
      d.settings = d.settings || { unit: 'kg' };
      db = d; save(); toast('Backup imported'); location.hash = '#/today'; rerender();
    } catch (e) { toast('That file is not a Lift Log backup'); }
  };
  reader.readAsText(file);
}

/* ---------- offline support ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

route();

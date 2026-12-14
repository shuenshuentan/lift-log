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

// Body diagram, drawn in a 200×430 box per view. Left-side shapes are mirrored with mirror().
const mirror = (d) => d.replace(/([MLQZ]?)\s*(-?[\d.]+) (-?[\d.]+)/g, (m, c, x, y) => `${c ? c : ' '}${200 - +x} ${y}`);
const both = (muscle, d) => [[muscle, d], [muscle, mirror(d)]];
const BODY_FRONT = [
  ...both('Upper back', 'M89 60 Q80 67 68 71 Q78 75 86 73 Q90 69 91 64 Z'),
  ...both('Shoulders', 'M68 72 Q50 69 41 82 Q36 98 44 118 Q50 104 56 94 Q62 84 69 80 Z'),
  ...both('Chest', 'M98 77 L72 79 Q59 85 57 96 Q61 112 75 116 Q90 119 98 112 Z'),
  ...both('Biceps', 'M51 106 Q43 118 42 136 Q43 151 46 158 Q54 150 56 134 Q57 117 51 106 Z'),
  ...both('Forearms', 'M41 166 Q31 176 29 196 Q28 213 31 227 Q38 212 42 196 Q46 178 41 166 Z'),
  ...both('Forearms', 'M45 169 Q49 183 46 200 Q42 216 36 229 Q35 214 39 198 Q42 183 45 169 Z'),
  ...both('Abs', 'M88 122 Q86 122 86 125 L86 136 Q86 138 88 138 L97 138 Q99 138 99 136 L99 124 Q99 121 96 121 Z'),
  ...both('Abs', 'M88 141 Q86 141 86 143 L86 155 Q86 157 88 157 L97 157 Q99 157 99 155 L99 143 Q99 141 97 141 Z'),
  ...both('Abs', 'M88 160 Q86 160 86 162 L86 174 Q86 176 88 176 L97 176 Q99 176 99 174 L99 162 Q99 160 97 160 Z'),
  ...both('Abs', 'M86 179 L99 179 L99 206 Q91 201 87 192 Z'),
  ...both('Abs', 'M76 120 Q69 134 70 152 Q72 172 81 192 L84 190 L83 122 Z'),
  ...both('Quads', 'M65 214 Q58 240 60 268 Q62 287 70 298 Q73 270 73 244 Q73 225 65 214 Z'),
  ...both('Quads', 'M77 209 Q72 238 74 266 Q76 285 80 292 Q87 276 87 250 Q87 224 77 209 Z'),
  ...both('Quads', 'M91 250 Q97 266 95 284 Q89 297 82 297 Q87 277 91 250 Z'),
  ...both('Calves', 'M88 312 Q95 330 92 352 Q89 361 85 353 Q84 330 88 312 Z'),
  ...both('Calves', 'M68 312 Q63 330 66 352 L70 356 Q72 332 68 312 Z')
];
const BODY_BACK = [
  ['Upper back', 'M100 50 Q92 60 80 67 Q68 71 62 76 Q78 82 88 100 L100 128 L112 100 Q122 82 138 76 Q132 71 120 67 Q108 60 100 50 Z'],
  ...both('Rear delts', 'M64 76 Q48 72 41 84 Q37 100 44 118 Q52 102 58 94 Q64 86 64 76 Z'),
  ...both('Upper back', 'M67 84 Q60 94 62 107 Q72 112 84 103 Q78 92 67 84 Z'),
  ...both('Lats', 'M60 108 Q54 130 60 152 Q70 172 86 186 L90 160 Q88 138 88 116 Q82 110 76 112 Q66 113 60 108 Z'),
  ...both('Lower back', 'M93 132 Q99 150 99 200 L92 202 Q90 176 91 150 Z'),
  ...both('Triceps', 'M49 96 Q38 110 38 132 Q40 152 44 160 Q50 146 56 130 Q58 110 49 96 Z'),
  ...both('Forearms', 'M41 166 Q31 176 29 196 Q28 213 31 227 Q38 212 42 196 Q46 178 41 166 Z'),
  ...both('Forearms', 'M45 169 Q49 183 46 200 Q42 216 36 229 Q35 214 39 198 Q42 183 45 169 Z'),
  ...both('Glutes', 'M70 197 Q61 209 64 227 Q72 241 88 239 Q98 237 99 223 L99 201 Q86 192 70 197 Z'),
  ...both('Hamstrings', 'M64 242 Q60 264 64 287 Q68 298 74 301 Q77 275 75 251 Z'),
  ...both('Hamstrings', 'M80 243 Q78 270 82 297 Q90 291 94 273 Q96 255 94 242 Z'),
  ...both('Calves', 'M67 305 Q60 323 64 345 Q70 353 75 347 Q77 325 73 307 Z'),
  ...both('Calves', 'M80 307 Q78 327 82 347 Q88 351 92 341 Q94 321 88 305 Z')
];
// The body outline: limbs are round-capped lines, drawn once wide in the outline colour and
// again narrower in the body colour, so the pieces merge into one clean silhouette.
const BODY_LIMBS = [[[50, 86], [40, 160], 24], [[40, 160], [31, 232], 19], [[80, 205], [78, 300], 38], [[78, 300], [76, 392], 26]];
const BODY_SHAPES = '<ellipse cx="100" cy="32" rx="19" ry="23"/><rect x="89" y="48" width="22" height="24" rx="6"/>' +
  '<path d="M58 72 Q100 62 142 72 Q156 80 150 120 L140 170 Q138 190 141 207 L59 207 Q62 190 60 170 L50 120 Q44 80 58 72 Z"/>' +
  '<ellipse cx="29" cy="250" rx="9" ry="15"/><ellipse cx="171" cy="250" rx="9" ry="15"/>' +
  '<ellipse cx="74" cy="410" rx="13" ry="8"/><ellipse cx="126" cy="410" rx="13" ry="8"/>';
function bodySilhouette(fill, stroke) {
  const lines = (extra, color) => BODY_LIMBS.flatMap(([a, b, w]) => [[a, b], [[200 - a[0], a[1]], [200 - b[0], b[1]]]].map(([p, q]) =>
    `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${color}" stroke-width="${w + extra}" stroke-linecap="round"/>`)).join('');
  return `<g fill="${stroke}" stroke="${stroke}" stroke-width="3">${BODY_SHAPES}</g>${lines(3, stroke)}` +
    `<g fill="${fill}">${BODY_SHAPES}</g>${lines(0, fill)}`;
}
// Smooth colour scale: orange (fatigued) → yellow → lime (recovered); lightness rises with it.
const RECOVERY_STOPS = [[0, [255, 122, 69]], [60, [242, 201, 76]], [100, [200, 240, 75]]];
function recoveryShade(pct) {
  for (let i = 1; i < RECOVERY_STOPS.length; i++) {
    const [p1, c1] = RECOVERY_STOPS[i - 1], [p2, c2] = RECOVERY_STOPS[i];
    if (pct <= p2) { const t = (pct - p1) / (p2 - p1); return `rgb(${c1.map((v, k) => Math.round(v + (c2[k] - v) * t)).join(',')})`; }
  }
  return 'rgb(200,240,75)';
}
let selectedMuscle = null;
let recoveryMode = 'body';
function anatomySvg(rec) {
  const by = Object.fromEntries(rec.map((r) => [r.name, r]));
  const shape = ([m, d]) => {
    const r = by[m]; const sel = selectedMuscle === m;
    // tired muscles glow; recovered ones fade back into the body so the eye goes to what's still recovering
    const op = sel ? 1 : (1 - 0.62 * Math.pow(r.pct / 100, 1.6)).toFixed(2);
    return `<path d="${d}" fill="${recoveryShade(r.pct)}" fill-opacity="${op}" stroke="${sel ? '#FFFFFF' : '#1E2024'}" stroke-width="${sel ? 2 : 1.6}" stroke-linejoin="round" data-action="muscle-pick" data-m="${esc(m)}" class="mus"><title>${esc(m)} ${r.pct}%</title></path>`;
  };
  // draw the selected muscle last so its outline sits on top
  const order = (parts) => [...parts.filter((p) => p[0] !== selectedMuscle), ...parts.filter((p) => p[0] === selectedMuscle)];
  const figure = (parts, x) => `<g transform="translate(${x} 0)">${bodySilhouette('#24272C', '#3E434B')}${order(parts).map(shape).join('')}</g>`;
  return `<svg class="anatomy" viewBox="0 0 420 426" role="img" aria-label="Front and back body diagram coloured by how recovered each muscle is">
    ${figure(BODY_FRONT, 0)}${figure(BODY_BACK, 220)}</svg>`;
}

const recoveryEditing = new Set(); // exercises set up on the Recovery screen this visit
function viewRecovery() {
  const rec = recovery();
  const ready = rec.filter((r) => r.pct >= 90).length;
  const lastW = db.workouts[db.workouts.length - 1];
  const daysAgo = (t) => { const d = Math.round((startOfDay(Date.now()) - startOfDay(t)) / DAY); return d === 0 ? 'Today' : d + (d === 1 ? ' day' : ' days'); };
  const groups = ['Push', 'Pull', 'Legs', 'Core'];
  const unknown = [...new Set(db.workouts.slice(-10).flatMap((w) => w.exercises.map((e) => e.name)))]
    .filter((n) => { const m = musclesFor(n); return (!m.p.length && !m.s.length) || recoveryEditing.has(n); });
  const suggestions = db.routines
    .map((r) => ({ r, ready: routineReadiness(r, rec) }))
    .filter((x) => x.ready)
    .sort((a, b) => b.ready.pct - a.ready.pct);
  return `
    <div class="page-head"><h1 class="display">Recovery</h1></div>
    <div class="stats">
      <div class="stat"><b>${lastW ? daysAgo(lastW.end || lastW.start) : '–'}</b><span>last workout</span></div>
      <div class="stat"><b>${ready}</b><span>fresh muscles</span></div>
      <div class="stat"><b>${rec.length - ready}</b><span>recovering</span></div>
    </div>
    <div class="card anatomy-card">
      <div class="seg" role="tablist">
        <button class="${recoveryMode === 'body' ? 'on' : ''}" data-action="rec-mode" data-v="body" role="tab" aria-selected="${recoveryMode === 'body'}">Body</button>
        <button class="${recoveryMode === 'list' ? 'on' : ''}" data-action="rec-mode" data-v="list" role="tab" aria-selected="${recoveryMode === 'list'}">List</button>
      </div>
      ${recoveryMode === 'body' ? `
        <div class="anatomy-labels"><span>Front</span><span>Back</span></div>
        ${anatomySvg(rec)}
        <div class="scale"><i></i><div><span>Fatigued</span><span>Recovered</span></div></div>
        ${selectedMuscle && rec.find((r) => r.name === selectedMuscle)
          ? `<div class="pick-detail">${recoveryBar(rec.find((r) => r.name === selectedMuscle))}</div>`
          : '<div class="muted" style="font-size:13px;text-align:center">Tap a muscle for details</div>'}`
      : groups.map((g) => `<div class="rec-group"><div class="mini-label">${g}</div>${rec.filter((r) => r.group === g).map(recoveryBar).join('')}</div>`).join('')}
    </div>
    ${suggestions.length ? `<div class="card">
      <div class="label-accent">Best to train now</div>
      ${suggestions.slice(0, 3).map((x) => `<div class="row-item" style="padding:0;background:none">
        <div class="grow"><div class="title">${esc(x.r.name)}</div><div class="sub">Its muscles are ${x.ready.pct}% recovered</div></div>
        <button class="play" data-action="start" data-id="${x.r.id}" aria-label="Start ${esc(x.r.name)}">${icon.play}</button></div>`).join('')}
    </div>` : ''}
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
    case 'rec-mode': recoveryMode = t.dataset.v; rerender(); break;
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

# Lift Log

A simple workout tracker that runs in the browser and can be saved to the iPhone home screen like an app.

- Build routines (exercises, sets, target reps, rest time) and group them in folders
- Log a workout set by set: weight, reps, tick it off, and a rest timer starts
- See what you lifted last time next to every set
- Progress charts (estimated 1-rep max), personal bests and history per exercise
- Muscle recovery: a front and back body diagram coloured by how recovered each muscle is, based on the sets you've logged
- Works offline; all data stays on your phone
- Export and import a backup file

## Design

A hand-built look: one grotesk (Schibsted Grotesk) at one weight, with hierarchy from size and
black-versus-grey words. Each screen opens with a plain sentence about what matters right now.
A single caption bar at the bottom describes what is happening (next workout, rest timer, the selected
muscle) above a sentence-style menu. Pen marks (circles, ticks, margin notes) draw themselves in.
Light by default, dark when the phone is in dark mode.

## Install on iPhone

1. Open the site in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open Lift Log from the home screen. It runs full screen, like an app.

## How recovery is estimated

Each exercise is matched to the muscles it works (by name, or as you set them in the routine editor).
A finished set counts fully for its main muscles and half for helper muscles. That fatigue fades over a
recovery time of roughly 1.5–3 days for big muscles and 1–1.5 days for small ones, longer after more sets.
It is a rough guide, not a measurement.

## Your data

Everything is stored in the browser's local storage on your phone; nothing is sent anywhere.
Use **Settings › Export backup** now and then to keep a copy (for example in Files or iCloud Drive).
iOS can clear website data for apps that go unused for a long time, so the backup matters.

## Hosting

The app is plain HTML, CSS and JavaScript with no build step. It is hosted on GitHub Pages:
Settings › Pages › Deploy from a branch › `main` / root.

To change it, edit the files and push to `main`. When you change files, bump `CACHE` in `sw.js`
(e.g. `liftlog-v2`) so phones pick up the new version.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page shell and tab bar |
| `app.css` | Styles |
| `app.js` | All app logic: data, screens, workout logging |
| `sw.js` | Service worker for offline use |
| `manifest.webmanifest` | App name, icon and colours for the home screen |
| `icons/` | App icons |

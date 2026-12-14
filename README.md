# Lift Log

A simple workout tracker that runs in the browser and can be saved to the iPhone home screen like an app.

- Build routines (exercises, sets, target reps, rest time) and group them in folders
- Log a workout set by set: weight, reps, tick it off, and a rest timer starts
- See what you lifted last time next to every set
- Progress charts (estimated 1-rep max), personal bests and history per exercise
- Works offline; all data stays on your phone
- Export and import a backup file

## Install on iPhone

1. Open the site in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open Lift Log from the home screen. It runs full screen, like an app.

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

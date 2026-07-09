# Kain Na! 🍢

A street food discovery app for the Philippines — find, review, and share
neighborhood spots for isaw, kwek-kwek, fishball, taho, halo-halo,
carinderia meals, and more, all on a live map.

## Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS** for styling, design tokens in `src/index.css`
- **Firebase** — Auth (Google sign-in), Firestore, Hosting
- **Mapbox GL JS** for the live map
- **Cloudinary** for photo uploads
- **Vitest** for unit tests
- **Capacitor** for the Android build

## Getting started

```bash
npm install
cp .env.example .env   # then fill in real values, see below
npm run dev
```

### Environment variables

Copy `.env.example` to `.env` and fill in:

| Variable | Where to get it |
|---|---|
| `VITE_FIREBASE_*` (6 vars) | Firebase console → Project settings → Your apps → SDK config |
| `VITE_MAPBOX_TOKEN` | account.mapbox.com → Tokens |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary console → Dashboard |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | Cloudinary console → Settings → Upload → Upload presets (needs an **unsigned** preset, since uploads happen client-side) |

The app fails fast with a clear error naming exactly which variable is
missing if any of these aren't set — see `src/lib/firebase.ts`,
`src/lib/mapbox.ts`, and `src/lib/cloudinary.ts`.

Firebase's own web config (`VITE_FIREBASE_*`) isn't a secret in the way an
API secret key is — Vite bundles all `VITE_`-prefixed variables into the
client-side JS by design, so it's visible to anyone who opens dev tools on
the deployed site regardless. The actual security boundary is
`firestore.rules`, not these values.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the local dev server |
| `npm run build` | Typecheck (`tsc -b`) + production build (`vite build`) |
| `npm run lint` | Lint with oxlint |
| `npm test` | Run the unit test suite (Vitest) |
| `npm run preview` | Preview a production build locally |

CI (`.github/workflows/ci.yml`) runs lint, tests, and the build on every
push/PR to `main` — no secrets required, since the build step bundles the
app without executing it.

## Firestore

- `firestore.rules` — security rules. Notably: spots and reviews are
  publicly readable but require auth to create; a soft per-user cooldown
  (60s for spots, 30s for reviews) is enforced via a `notRateLimited()`
  helper to slow down casual spam. See the comments in that file for the
  real limits of what a rules-only (no Cloud Functions) setup can enforce.
- `firestore.indexes.json` — composite indexes. If you add a new
  `where()` + `orderBy()` combination to a query in `src/lib/firestore.ts`,
  Firestore will reject it at runtime until a matching index exists here
  (the error message includes a link to auto-create it, or add it here and
  run `firebase deploy --only firestore:indexes`).

## Project structure

```
src/
  components/
    layout/     Shell (mobile app frame + bottom nav)
    ui/         Shared components: cards, buttons, chips, ratings, wordmark
  context/      AuthContext (Firebase Auth state)
  lib/          Data layer — firestore.ts, firebase.ts, mapbox.ts,
                cloudinary.ts, geo.ts (distance math), rating.ts
                (rolling average), data.ts (static reference data)
  pages/        One file per route: Home, Map, Post, Saved, Profile, SpotDetail
  types/        Shared TypeScript types (Spot, Review, Category, ...)
```

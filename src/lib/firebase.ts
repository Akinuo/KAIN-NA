import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Fail loudly and clearly at startup if the .env is incomplete, instead of
// letting the Firebase SDK throw a much less helpful error later, the first
// time something actually tries to talk to Firestore or Auth. See
// .env.example for the full list of variables Vite needs at build time.
//
// Deliberately checked via .filter()/.map() rather than a direct
// `if (!apiKey || !authDomain || ...) throw`. That more obvious version has
// a nasty failure mode: when bundled without these env vars set, Vite
// substitutes each one with the literal `undefined`, the condition folds to
// a compile-time constant, and esbuild/Rollup's dead-code elimination can
// silently drop huge unrelated parts of the bundle with no warning and a
// "successful" build (confirmed empirically on this exact codebase — it took
// out mapbox-gl entirely). If you're tempted to simplify this back to a
// plain boolean check, please rebuild with the env vars unset first and
// confirm the output bundle is still complete.
const missing = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key)

if (missing.length > 0) {
  throw new Error(
    `Firebase config is incomplete — missing: ${missing.join(', ')}. Check your .env file against .env.example.`
  )
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const googleProvider = new GoogleAuthProvider()

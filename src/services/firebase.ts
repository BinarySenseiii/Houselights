import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// Firebase is optional: when the keys in .env.local are missing, the app still runs,
// but sign-in and user reviews stay disabled.
export const isFirebaseConfigured = Boolean(
	process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
)

if (!isFirebaseConfigured && typeof window !== 'undefined') {
	console.warn('[ReelRiot] Firebase env vars are missing — sign-in and user reviews are disabled. See .env-example.')
}

const firebaseConfig = {
	// Placeholders keep the SDK from throwing at startup when Firebase isn't configured yet.
	apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'firebase-not-configured',
	authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
	projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-reelriot',
	storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
	messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID,
	appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
	measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
}

// Reuse the existing app on hot reload instead of throwing app/duplicate-app.
const app = getApps().length ? getApp() : initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = getFirestore(app)

const authProvider = new GoogleAuthProvider()
// Let people pick an account; no offline access or forced consent screen is needed.
authProvider.setCustomParameters({ prompt: 'select_account' })

export { auth, db, authProvider }

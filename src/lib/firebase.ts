import { env, isFirebaseConfigured } from '@/lib/env'
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth, type Auth } from 'firebase/auth'
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore'

/**
 * The Firebase client: Auth for accounts, Firestore for movie nights, chat and the live screening state.
 * Houselights shares its Firebase project with ReelRiot, so existing accounts and nights carry over.
 */
const config = {
	apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'missing',
	authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
	projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'missing',
	storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
	messagingSenderId: env.NEXT_PUBLIC_FIREBASE_SENDER_ID,
	appId: env.NEXT_PUBLIC_FIREBASE_APP_ID ?? 'missing',
}

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(config)

const createDb = (): Firestore => {
	try {
		// Long polling is picked automatically on networks that block Firestore's streaming connection.
		return initializeFirestore(app, { experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true })
	} catch {
		// Already initialised (hot reload).
		return getFirestore(app)
	}
}

export const auth: Auth = getAuth(app)
export const db: Firestore = createDb()
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export { isFirebaseConfigured }

import 'server-only'
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

export const SERVICE_ACCOUNT_ENV = 'FIREBASE_SERVICE_ACCOUNT'

const parse = (raw: string): ServiceAccount | null => {
	const trimmed = raw.trim().replace(/^['"]|['"]$/g, '')
	const text = trimmed.startsWith('{') ? trimmed : Buffer.from(trimmed, 'base64').toString('utf8')
	try {
		const json = JSON.parse(text) as { project_id?: string; client_email?: string; private_key?: string }
		if (!json.project_id || !json.client_email || !json.private_key) return null
		return {
			projectId: json.project_id,
			clientEmail: json.client_email,
			privateKey: json.private_key.replace(/\\n/g, '\n'),
		}
	} catch {
		return null
	}
}

let db: Firestore | null = null

export const adminDb = (): Firestore | null => {
	if (db) return db
	const raw = process.env[SERVICE_ACCOUNT_ENV]
	const account = raw ? parse(raw) : null
	if (!account) return null
	const app = getApps()[0] ?? initializeApp({ credential: cert(account), projectId: account.projectId })
	db = getFirestore(app)
	return db
}

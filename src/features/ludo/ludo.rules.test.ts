import { readFileSync } from 'node:fs'
import {
	assertFails,
	assertSucceeds,
	initializeTestEnvironment,
	type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
	addDoc,
	collection,
	deleteDoc,
	doc,
	getDoc,
	serverTimestamp,
	setDoc,
	updateDoc,
	type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { createNight, nightActions, type Night } from '@/features/movie-night/night-repository'
import { emptyTable } from './engine'

let env: RulesTestEnvironment

const fsOf = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const me = (uid: string) => ({ uid, name: uid, photo: '' })

const nightWithGuest = async () => {
	const host = fsOf('host')
	const id = await createNight(me('host'), { title: 'Game night', description: '', scheduledAt: null }, host)
	const load = async (fs: Firestore) =>
		({ id, inviteCode: null, ...(await getDoc(doc(fs, 'nights', id))).data() }) as Night
	await nightActions(await load(host), me('host'), host).guests.invite('@sam')
	const sam = fsOf('sam')
	await nightActions(await load(sam), me('sam'), sam).guests.accept()
	await env.withSecurityRulesDisabled(ctx =>
		setDoc(doc(ctx.firestore() as unknown as Firestore, 'nights', id, 'games', 'ludo'), emptyTable()),
	)
	return id
}

beforeAll(async () => {
	env = await initializeTestEnvironment({
		projectId: 'demo-houselights',
		firestore: { rules: readFileSync('firestore.rules', 'utf8') },
	})
})

afterAll(() => env?.cleanup())

beforeEach(async () => {
	await env.clearFirestore()
	await env.withSecurityRulesDisabled(ctx =>
		setDoc(doc(ctx.firestore() as unknown as Firestore, 'usernames', 'sam'), { uid: 'sam' }),
	)
})

describe('Ludo against the security rules', () => {
	it('lets members watch the table but never write to it', async () => {
		const id = await nightWithGuest()
		const ludo = (uid: string) => doc(fsOf(uid), 'nights', id, 'games', 'ludo')
		await assertSucceeds(getDoc(ludo('sam')))
		await assertFails(getDoc(ludo('stranger')))
		await assertFails(updateDoc(ludo('sam'), { status: 'done' }))
		await assertFails(setDoc(ludo('host'), emptyTable()))
		await assertFails(setDoc(doc(fsOf('sam'), 'nights', id, 'games', 'chess'), emptyTable()))
		await assertFails(deleteDoc(ludo('sam')))
		await assertSucceeds(deleteDoc(ludo('host')))
	})

	it('lets members send the allowed reactions as themselves', async () => {
		const id = await nightWithGuest()
		const reactions = (uid: string) => collection(fsOf(uid), 'nights', id, 'reactions')
		const reaction = (uid: string, emoji = '🔥') => ({ uid, name: uid, emoji, at: serverTimestamp() })
		await assertSucceeds(addDoc(reactions('sam'), reaction('sam')))
		await assertFails(addDoc(reactions('sam'), reaction('host')))
		await assertFails(addDoc(reactions('sam'), reaction('sam', '🍕')))
		await assertFails(addDoc(reactions('stranger'), reaction('stranger')))
	})
})

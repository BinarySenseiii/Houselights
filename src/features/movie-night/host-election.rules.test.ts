import { readFileSync } from 'node:fs'
import {
	assertFails,
	assertSucceeds,
	initializeTestEnvironment,
	type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { createNight, nightActions, type Night } from './night-repository'

let env: RulesTestEnvironment

const fsOf = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const me = (uid: string) => ({ uid, name: uid, photo: '' })

const nightWithGuest = async () => {
	const host = fsOf('host')
	const id = await createNight(me('host'), { title: 'Film night', description: '', scheduledAt: null }, host)
	const load = async (fs: Firestore) =>
		({ id, inviteCode: null, ...(await getDoc(doc(fs, 'nights', id))).data() }) as Night
	await nightActions(await load(host), me('host'), host).guests.invite('@sam')
	const sam = fsOf('sam')
	await nightActions(await load(sam), me('sam'), sam).guests.accept()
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

describe('host handover against the security rules', () => {
	it('lets members say they are here, only as themselves and with the server clock', async () => {
		const id = await nightWithGuest()
		const presence = (fsUid: string, uid: string) => doc(fsOf(fsUid), 'nights', id, 'presence', uid)
		await assertSucceeds(setDoc(presence('sam', 'sam'), { name: 'Sam', photo: '', at: serverTimestamp() }))
		await assertSucceeds(getDoc(presence('host', 'sam')))
		await assertFails(setDoc(presence('sam', 'host'), { name: 'Host', photo: '', at: serverTimestamp() }))
		await assertFails(setDoc(presence('sam', 'sam'), { name: 'Sam', photo: '', at: new Date(0) }))
		await assertFails(setDoc(presence('stranger', 'stranger'), { name: 'X', photo: '', at: serverTimestamp() }))
		await assertFails(getDoc(presence('stranger', 'sam')))
	})

	it('never lets a browser run or rig the election', async () => {
		const id = await nightWithGuest()
		await env.withSecurityRulesDisabled(ctx =>
			setDoc(doc(ctx.firestore() as unknown as Firestore, 'nights', id, 'host', 'election'), { status: 'open' }),
		)
		const election = (uid: string) => doc(fsOf(uid), 'nights', id, 'host', 'election')
		await assertSucceeds(getDoc(election('sam')))
		await assertFails(getDoc(election('stranger')))
		await assertFails(updateDoc(election('sam'), { status: 'done', winner: 'sam' }))
		await assertFails(setDoc(election('host'), { status: 'cancelled' }))
		await assertFails(deleteDoc(election('sam')))
		await assertSucceeds(deleteDoc(election('host')))
	})

	it('still stops a guest from making themselves host', async () => {
		const id = await nightWithGuest()
		await assertFails(updateDoc(doc(fsOf('sam'), 'nights', id), { hostUid: 'sam' }))
	})
})

import { readFileSync } from 'node:fs'
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
	createNight,
	joinWithInvite,
	loadInvite,
	nightActions,
	type Me,
	type Night,
	type PickedMovie,
} from './night-repository'

let env: RulesTestEnvironment

const fsOf = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const me = (uid: string): Me => ({ uid, name: uid, photo: '' })
const arrival: PickedMovie = { tmdbId: '329865', title: 'Arrival', year: 2016, poster: '' }

const load = async (fs: Firestore, id: string): Promise<Night> => {
	const d = (await getDoc(doc(fs, 'nights', id))).data()!
	return { id, inviteCode: null, ...d } as Night
}

const notificationsOf = async (uid: string) =>
	(await getDocs(collection(fsOf(uid), 'users', uid, 'notifications'))).docs.map(d => d.data().type as string)

const hostNight = async () => {
	const host = fsOf('host')
	const id = await createNight(me('host'), { title: 'Friday frights', description: '', scheduledAt: null }, host)
	return { host, id, night: () => load(host, id) }
}

const withGuest = async () => {
	const h = await hostNight()
	await nightActions(await h.night(), me('host'), h.host).guests.invite('@sam')
	const sam = fsOf('sam')
	await nightActions(await load(sam, h.id), me('sam'), sam).guests.accept()
	return { ...h, sam }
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

describe('night repository against the security rules', () => {
	it('invites a guest by username, tells them, and lets them accept', async () => {
		const { host, id, night } = await hostNight()
		expect(await nightActions(await night(), me('host'), host).guests.invite('@sam')).toEqual({ ok: true, uid: 'sam' })
		expect(await notificationsOf('sam')).toEqual(['night_invite'])

		const sam = fsOf('sam')
		await nightActions(await load(sam, id), me('sam'), sam).guests.accept()
		expect((await night()).members).toEqual(['host', 'sam'])
	})

	it('explains why an invitation can’t be sent', async () => {
		const { host, night } = await hostNight()
		const actions = () => night().then(n => nightActions(n, me('host'), host))
		expect(await (await actions()).guests.invite('nobody')).toEqual({ ok: false, error: 'No one has that username.' })
		await (await actions()).guests.invite('sam')
		expect(await (await actions()).guests.invite('sam')).toEqual({ ok: false, error: 'They’ve already been invited.' })
	})

	it('lets an outsider join with the invite link, and tells the host', async () => {
		const { host, id, night } = await hostNight()
		const code = await nightActions(await night(), me('host'), host).link.create()
		const out = fsOf('out')
		const invite = await loadInvite(code, out)
		expect(invite).toMatchObject({ nightId: id, title: 'Friday frights', revoked: false })

		await joinWithInvite(invite!, me('out'), out)
		expect((await night()).members).toContain('out')
		expect(await notificationsOf('host')).toEqual(['night_joined'])
	})

	it('stops a turned-off link from letting anyone in', async () => {
		const { host, night } = await hostNight()
		const code = await nightActions(await night(), me('host'), host).link.create()
		await nightActions(await night(), me('host'), host).link.turnOff()
		const late = fsOf('late')
		const invite = await loadInvite(code, late)
		expect(invite?.revoked).toBe(true)
		await assertFails(joinWithInvite(invite!, me('late'), late))
	})

	it('settles the film, tells everyone else, and only the host may', async () => {
		const { host, sam, id, night } = await withGuest()
		await assertFails(nightActions(await load(sam, id), me('sam'), sam).picks.settle(arrival))
		await nightActions(await night(), me('host'), host).picks.settle(arrival)
		expect((await night()).picked).toEqual(arrival)
		expect(await notificationsOf('sam')).toContain('night_picked')
		expect(await notificationsOf('host')).not.toContain('night_picked')
	})

	it('deletes the night with everything in it, for the host only', async () => {
		const { host, sam, id, night } = await withGuest()
		const guest = nightActions(await load(sam, id), me('sam'), sam)
		await guest.picks.add(arrival)
		await guest.picks.vote(arrival.tmdbId)
		await guest.chat.text('Popcorn ready?')
		await guest.chat.voice({
			blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }),
			duration: 1.2,
			wave: [0.5],
			mime: 'audio/webm',
		})
		await assertFails(guest.details.delete())

		await nightActions(await night(), me('host'), host).details.delete()
		await env.withSecurityRulesDisabled(async ctx => {
			const fs = ctx.firestore() as unknown as Firestore
			expect((await getDoc(doc(fs, 'nights', id))).exists()).toBe(false)
			for (const part of ['picks', 'votes', 'messages', 'voice'])
				expect((await getDocs(collection(fs, 'nights', id, part))).size).toBe(0)
		})
	})
})

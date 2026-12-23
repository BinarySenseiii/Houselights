'use client'

import { Timestamp, collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/features/auth/auth-provider'
import { actorFrom } from '@/features/notifications/notification-repository'
import { db } from '@/lib/firebase'
import { HEARTBEAT_MS, isOnline, toElection, type HostElection, type Presence } from './host-election'

const presenceRef = (nightId: string) => collection(db, 'nights', nightId, 'presence')
const electionDoc = (nightId: string) => doc(db, 'nights', nightId, 'host', 'election')

const RETRY_OPEN_MS = 2500
const RETRY_OFFLINE_MS = 10_000
const QUIET_WHEN_NOT_LIVE_MS = 60_000
const QUIET_WHEN_OFF_MS = 10 * 60_000

const spread = (uid: string) => {
	let h = 0
	for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0
	return h % 900
}

const everyFewSeconds = (ms: number, tick: () => void) => {
	try {
		const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }))
		const worker = new Worker(url)
		worker.onmessage = tick
		return () => {
			worker.terminate()
			URL.revokeObjectURL(url)
		}
	} catch {
		const timer = setInterval(tick, ms)
		return () => clearInterval(timer)
	}
}

export type VoteResult = { ok: true } | { ok: false; error: string }

export function useHostSession(night: { id: string; hostUid: string } | null) {
	const { user, profile } = useAuth()
	const nightId = night?.id
	const hostUid = night?.hostUid
	const uid = user?.uid
	const [presence, setPresence] = useState<Record<string, Presence>>({})
	const [election, setElection] = useState<HostElection | null>(null)
	const offset = useRef(0)
	const measured = useRef(false)
	const serverNow = useCallback(() => Date.now() + offset.current, [])

	const name = user ? actorFrom(user, profile).name.slice(0, 50) || 'Member' : ''
	const photo = user ? actorFrom(user, profile).photo.slice(0, 2000) : ''

	useEffect(() => {
		if (!nightId || !uid) return
		const ref = doc(db, 'nights', nightId, 'presence', uid)
		const beat = () => {
			setDoc(ref, { name, photo, at: serverTimestamp() }).catch(err => console.warn('Presence not updated', err))
		}
		beat()
		const stop = everyFewSeconds(HEARTBEAT_MS, beat)
		const wake = () => document.visibilityState === 'visible' && beat()
		document.addEventListener('visibilitychange', wake)
		window.addEventListener('online', beat)
		return () => {
			stop()
			document.removeEventListener('visibilitychange', wake)
			window.removeEventListener('online', beat)
		}
	}, [nightId, uid, name, photo])

	useEffect(() => {
		if (!nightId || !uid) return
		return onSnapshot(
			presenceRef(nightId),
			snap => {
				const next: Record<string, Presence> = {}
				for (const d of snap.docs) {
					const data = d.data({ serverTimestamps: 'estimate' })
					const at = data.at instanceof Timestamp ? data.at.toMillis() : 0
					next[d.id] = { at, name: String(data.name ?? 'Member'), photo: String(data.photo ?? '') }
					if (d.id === uid && !measured.current && !d.metadata.hasPendingWrites && at) offset.current = at - Date.now()
				}
				setPresence(next)
			},
			err => console.warn('Could not load who is here', err),
		)
	}, [nightId, uid])

	useEffect(() => {
		if (!nightId || !uid) return
		return onSnapshot(
			electionDoc(nightId),
			snap => setElection(toElection(snap.data())),
			err => console.warn('Could not load the host vote', err),
		)
	}, [nightId, uid])

	const post = useCallback(
		async (action: { type: 'check' } | { type: 'vote'; candidate: string }) => {
			if (!nightId || !user) return { status: 0, body: {} as Record<string, unknown> }
			const token = await user.getIdToken()
			const started = Date.now()
			const res = await fetch('/api/nights/host', {
				method: 'POST',
				headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
				body: JSON.stringify({ nightId, action }),
			})
			const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
			if (typeof body.now === 'number') {
				offset.current = body.now - (started + Date.now()) / 2
				measured.current = true
			}
			return { status: res.status, body }
		},
		[nightId, user],
	)

	const latest = useRef({ presence, election, hostUid })
	useEffect(() => {
		latest.current = { presence, election, hostUid }
	})

	useEffect(() => {
		if (!nightId || !uid) return
		const delay = spread(uid)
		let lastPoke = 0
		let quietUntil = 0
		let busy = false
		const t = setInterval(() => {
			const { presence: seen, election: vote, hostUid: host } = latest.current
			const now = serverNow()
			if (!host || busy || Date.now() < quietUntil || !isOnline(seen, uid, now)) return
			let due = false
			let gap = RETRY_OFFLINE_MS + delay
			if (vote?.status === 'open') {
				gap = RETRY_OPEN_MS
				due = now >= vote.endsAt + delay || vote.formerHost !== host || isOnline(seen, vote.formerHost, now)
			} else {
				due = host !== uid && !isOnline(seen, host, now)
			}
			if (!due || Date.now() - lastPoke < gap) return
			lastPoke = Date.now()
			busy = true
			post({ type: 'check' })
				.then(({ status, body }) => {
					if (status === 501) quietUntil = Date.now() + QUIET_WHEN_OFF_MS
					else if (status === 200 && body.live === false) quietUntil = Date.now() + QUIET_WHEN_NOT_LIVE_MS
				})
				.catch(err => console.warn('Host check failed', err))
				.finally(() => {
					busy = false
				})
		}, 1000)
		return () => clearInterval(t)
	}, [nightId, uid, post, serverNow])

	const vote = useCallback(
		async (candidate: string): Promise<VoteResult> => {
			try {
				const { status, body } = await post({ type: 'vote', candidate })
				return status === 200 ? { ok: true } : { ok: false, error: String(body.error ?? 'unavailable') }
			} catch {
				return { ok: false, error: 'unavailable' }
			}
		},
		[post],
	)

	return { election, presence, serverNow, vote, me: uid ?? null }
}

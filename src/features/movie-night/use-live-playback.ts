import { useNow } from '@/hooks/use-now'
import { useAuth } from '@/features/auth/auth-provider'
import { actorFrom } from '@/features/notifications/notification-repository'
import { db } from '@/lib/firebase'
import {
	Timestamp,
	collection,
	deleteDoc,
	doc,
	onSnapshot,
	runTransaction,
	serverTimestamp,
	setDoc,
	updateDoc,
} from 'firebase/firestore'
import { useCallback, useEffect, useState } from 'react'
import { IDLE, type PlaybackState, type WatchSource } from './playback'

export const liveDoc = (id: string) => doc(db, 'nights', id, 'live', 'state')
export const viewersRef = (id: string) => collection(db, 'nights', id, 'viewers')
const viewerDoc = (id: string, uid: string) => doc(db, 'nights', id, 'viewers', uid)

const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : 0)

const toState = (d: Record<string, unknown> | undefined): PlaybackState =>
	d
		? {
				source: (d.source as WatchSource | null) ?? null,
				playing: !!d.playing,
				position: Number(d.position ?? 0),
				updatedAt: ms(d.updatedAt),
				startsAt: d.startsAt ? ms(d.startsAt) : null,
				everyoneControls: !!d.everyoneControls,
			}
		: IDLE

export const useServerOffset = (nightId: string | undefined, enabled: boolean) => {
	const { user, profile } = useAuth()
	const [offset, setOffset] = useState(0)
	useEffect(() => {
		if (!nightId || !user || !enabled) return
		let stopped = false
		const ref = viewerDoc(nightId, user.uid)
		const actor = actorFrom(user, profile)
		const beat = async () => {
			try {
				await setDoc(ref, { name: actor.name, photo: actor.photo, at: serverTimestamp() })
			} catch (err) {
				console.error('Could not update presence', err)
			}
		}
		const unsub = onSnapshot(ref, snap => {
			const at = snap.data()?.at
			if (!stopped && at instanceof Timestamp && !snap.metadata.hasPendingWrites) setOffset(at.toMillis() - Date.now())
		})
		beat()
		const timer = setInterval(beat, 30_000)
		return () => {
			stopped = true
			clearInterval(timer)
			unsub()
			deleteDoc(ref).catch(() => undefined)
		}
	}, [nightId, user, profile, enabled])
	return offset
}

export const useLiveState = (nightId: string | undefined, enabled: boolean) => {
	const [state, setState] = useState<PlaybackState>(IDLE)
	const [ready, setReady] = useState(false)
	useEffect(() => {
		if (!nightId || !enabled) return
		return onSnapshot(
			liveDoc(nightId),
			{ includeMetadataChanges: false },
			snap => {
				setState(toState(snap.data({ serverTimestamps: 'estimate' })))
				setReady(true)
			},
			err => {
				console.error('Could not load the screening', err)
				setReady(true)
			},
		)
	}, [nightId, enabled])
	return { state, ready }
}

export interface Viewer {
	uid: string
	name: string
	photo: string
	at: number
}

export const useViewers = (nightId: string | undefined, enabled: boolean) => {
	const [viewers, setViewers] = useState<Viewer[]>([])
	const now = useNow(15_000)
	useEffect(() => {
		if (!nightId || !enabled) return
		return onSnapshot(viewersRef(nightId), snap =>
			setViewers(
				snap.docs.map(d => ({
					uid: d.id,
					name: d.data().name ?? 'Member',
					photo: d.data().photo ?? '',
					at: ms(d.data({ serverTimestamps: 'estimate' }).at),
				})),
			),
		)
	}, [nightId, enabled])
	return now === null ? [] : viewers.filter(v => now - v.at < 75_000)
}

export const useLiveControls = (nightId: string | undefined, serverNow: () => number) => {
	const { user } = useAuth()

	const setSource = useCallback(
		async (source: WatchSource | null, everyoneControls: boolean) => {
			if (!nightId || !user) return
			await setDoc(liveDoc(nightId), {
				source,
				playing: false,
				position: 0,
				updatedAt: Timestamp.fromMillis(serverNow()),
				updatedBy: user.uid,
				startsAt: null,
				everyoneControls,
			})
		},
		[nightId, user, serverNow],
	)

	const report = useCallback(
		async (playing: boolean, position: number) => {
			if (!nightId || !user) return
			if (typeof navigator !== 'undefined' && navigator.onLine === false) return
			const ref = liveDoc(nightId)
			try {
				await runTransaction(
					db,
					async tx => {
						const snap = await tx.get(ref)
						if (!snap.exists() || !snap.data().source) return
						tx.update(ref, {
							playing,
							position: Math.max(0, Math.min(position, 86_400)),
							updatedAt: Timestamp.fromMillis(serverNow()),
							updatedBy: user.uid,
						})
					},
					{ maxAttempts: 2 },
				)
			} catch (err) {
				console.warn('Playback change not sent; following the room instead', err)
			}
		},
		[nightId, user, serverNow],
	)

	const startTogether = useCallback(
		async (seconds = 10) => {
			if (!nightId || !user) return
			const at = serverNow() + seconds * 1000
			await updateDoc(liveDoc(nightId), {
				playing: true,
				position: 0,
				startsAt: Timestamp.fromMillis(at),
				updatedAt: Timestamp.fromMillis(at),
				updatedBy: user.uid,
			})
		},
		[nightId, user, serverNow],
	)

	const setEveryoneControls = useCallback(
		(value: boolean) => (nightId ? updateDoc(liveDoc(nightId), { everyoneControls: value }) : Promise.resolve()),
		[nightId],
	)

	return { setSource, report, startTogether, setEveryoneControls }
}

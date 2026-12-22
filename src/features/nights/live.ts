import { useAuth } from '@/features/auth/AuthProvider'
import { actorFrom } from '@/features/notifications/firestore'
import { db } from '@/services/firebase'
import { Timestamp, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import { IDLE, PlaybackState, WatchSource } from './watch'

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

/**
 * Estimates how far this computer's clock is from Firestore's, by writing a server timestamp and reading it
 * back. Positions are worked out in server time, so two people whose clocks disagree still line up.
 */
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
			// Only confirmed server values carry the server's clock.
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

/** People with the screening room open, refreshed every 30 seconds; anyone silent for 75 seconds has left. */
export const useViewers = (nightId: string | undefined, enabled: boolean) => {
	const [viewers, setViewers] = useState<Viewer[]>([])
	const [, tick] = useState(0)
	useEffect(() => {
		if (!nightId || !enabled) return
		const t = setInterval(() => tick(n => n + 1), 15_000)
		const unsub = onSnapshot(viewersRef(nightId), snap =>
			setViewers(snap.docs.map(d => ({ uid: d.id, name: d.data().name ?? 'Member', photo: d.data().photo ?? '', at: ms(d.data({ serverTimestamps: 'estimate' }).at) }))),
		)
		return () => {
			clearInterval(t)
			unsub()
		}
	}, [nightId, enabled])
	const now = Date.now()
	return viewers.filter(v => now - v.at < 75_000)
}

/** Writes playback changes. `serverNow` turns local time into server time. */
export const useLiveControls = (nightId: string | undefined, serverNow: () => number) => {
	const { user } = useAuth()
	const last = useRef(0)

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

	/** Play, pause or seek. Calls closer than 300 ms apart are merged, so a scrub doesn't flood Firestore. */
	const report = useCallback(
		async (playing: boolean, position: number) => {
			if (!nightId || !user) return
			const now = Date.now()
			if (now - last.current < 300) await new Promise(r => setTimeout(r, 300))
			last.current = Date.now()
			await updateDoc(liveDoc(nightId), {
				playing,
				position: Math.max(0, Math.min(position, 86_400)),
				updatedAt: Timestamp.fromMillis(serverNow()),
				updatedBy: user.uid,
			}).catch(err => console.error('Could not sync playback', err))
		},
		[nightId, user, serverNow],
	)

	/** "Start together": everyone presses play on their own service when the countdown ends. */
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

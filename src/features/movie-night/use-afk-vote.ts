import { useAuth } from '@/features/auth/auth-provider'
import { actorFrom } from '@/features/notifications/notification-repository'
import { db } from '@/lib/firebase'
import {
	Timestamp,
	arrayUnion,
	doc,
	onSnapshot,
	runTransaction,
	serverTimestamp,
	setDoc,
	updateDoc,
} from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type AfkVote, VOTE_SECONDS, decide, deadlineOf } from './afk'
import { liveDoc } from './use-live-playback'
import { expectedPosition } from './playback'

export const afkDoc = (nightId: string) => doc(db, 'nights', nightId, 'afk', 'current')

const millis = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : 0)

const toVote = (d: Record<string, unknown> | undefined): AfkVote | null =>
	d
		? {
				startedBy: String(d.startedBy ?? ''),
				startedByName: String(d.startedByName ?? 'Someone'),
				startedAt: millis(d.startedAt),
				seconds: Number(d.seconds ?? VOTE_SECONDS),
				eligible: (d.eligible as string[]) ?? [],
				yes: (d.yes as string[]) ?? [],
				no: (d.no as string[]) ?? [],
				status: d.status === 'done' ? 'done' : 'open',
				result: d.result === 'pause' || d.result === 'continue' ? d.result : null,
				resolvedAt: d.resolvedAt ? millis(d.resolvedAt) : null,
			}
		: null

// Firestore checks the deadline with its own clock, so a little slack avoids asking a moment too early.
const DEADLINE_SLACK_MS = 750
// The person who started the vote settles it first; everyone else steps in if they're gone.
const BACKUP_DELAY_MS = 1500

/** The room's AFK vote: live state, starting one, voting, and settling it when the answer is known. */
export const useAfkVote = (nightId: string | undefined, enabled: boolean, serverNow: () => number) => {
	const { user, profile } = useAuth()
	const [vote, setVote] = useState<AfkVote | null>(null)
	const settling = useRef(false)

	useEffect(() => {
		if (!nightId || !enabled) return
		return onSnapshot(
			afkDoc(nightId),
			snap => setVote(toVote(snap.data({ serverTimestamps: 'estimate' }))),
			err => console.error('Could not load the AFK vote', err),
		)
	}, [nightId, enabled])

	const start = useCallback(
		async (inRoom: string[]) => {
			if (!nightId || !user) return
			const eligible = Array.from(new Set([user.uid, ...inRoom])).slice(0, 20)
			await setDoc(afkDoc(nightId), {
				startedBy: user.uid,
				startedByName: actorFrom(user, profile).name.slice(0, 50) || 'Someone',
				startedAt: serverTimestamp(),
				seconds: VOTE_SECONDS,
				eligible,
				yes: [user.uid],
				no: [],
				status: 'open',
				result: null,
				resolvedAt: null,
			})
		},
		[nightId, user, profile],
	)

	const cast = useCallback(
		async (pause: boolean) => {
			if (!nightId || !user) return
			await updateDoc(afkDoc(nightId), { [pause ? 'yes' : 'no']: arrayUnion(user.uid) })
		},
		[nightId, user],
	)

	/** Closes the vote and, if it passed, pauses the screening in the same write. */
	const settle = useCallback(async () => {
		if (!nightId || !user || settling.current) return
		settling.current = true
		try {
			await runTransaction(db, async tx => {
				const [afkSnap, liveSnap] = await Promise.all([tx.get(afkDoc(nightId)), tx.get(liveDoc(nightId))])
				const current = toVote(afkSnap.data())
				if (!current || current.status !== 'open') return
				const result = decide(current, serverNow())
				if (!result) return
				tx.update(afkDoc(nightId), { status: 'done', result, resolvedAt: serverTimestamp() })
				const live = liveSnap.data()
				if (result === 'pause' && live?.source && live.playing) {
					const position = expectedPosition(
						{ playing: true, position: Number(live.position ?? 0), updatedAt: millis(live.updatedAt) },
						serverNow(),
					)
					tx.update(liveDoc(nightId), {
						playing: false,
						position: Math.max(0, Math.min(position, 86_400)),
						updatedAt: Timestamp.fromMillis(serverNow()),
						updatedBy: user.uid,
					})
				}
			})
		} catch (err) {
			// Someone else settled it first, or the server's clock hasn't reached the deadline: the next tick retries.
			console.warn('AFK vote not settled yet', err)
		} finally {
			settling.current = false
		}
	}, [nightId, user, serverNow])

	// Once a second: has the open vote got an answer? Its starter settles it; others step in a moment later.
	const knownSince = useRef<number | null>(null)
	useEffect(() => {
		knownSince.current = null
		if (!vote || vote.status !== 'open' || !user) return
		const t = setInterval(() => {
			const now = serverNow()
			if (!decide(vote, now)) return
			if (now >= deadlineOf(vote) && now < deadlineOf(vote) + DEADLINE_SLACK_MS) return
			knownSince.current ??= now
			if (vote.startedBy === user.uid || now - knownSince.current >= BACKUP_DELAY_MS) settle()
		}, 500)
		return () => clearInterval(t)
	}, [vote, user, serverNow, settle])

	return { vote, start, cast }
}

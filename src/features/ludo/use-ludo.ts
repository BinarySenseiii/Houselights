import { useAuth } from '@/features/auth/auth-provider'
import { db } from '@/lib/firebase'
import { doc, onSnapshot } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toTable } from './codec'
import { emptyTable, type LudoAction, type LudoTable } from './engine'

export const ludoDoc = (nightId: string) => doc(db, 'nights', nightId, 'games', 'ludo')

const RETRYABLE: LudoAction['type'][] = ['join', 'leave', 'ready', 'settings', 'rematch', 'lobby', 'timeout']

const MESSAGES: Record<string, string> = {
	'not-configured': 'Ludo isn’t switched on for this site yet.',
	'sign-in-required': 'Sign in again to keep playing.',
	'not-member': 'Only people in this movie night can play.',
	'slow-down': 'Easy there. Try again in a moment.',
	full: 'Every seat is taken.',
	'in-progress': 'A game is already under way. You can watch until it ends.',
	'not-host': 'Only the table host can do that.',
	'not-your-turn': 'It’s not your turn.',
	'already-rolled': 'You’ve already rolled.',
	'roll-first': 'Roll the dice first.',
	'illegal-move': 'That piece can’t move with this roll.',
	'not-ready': 'Everyone needs to be ready first.',
	'too-few': 'You need at least two players.',
	'bad-settings': 'Those settings don’t fit the table.',
}

export const messageFor = (error: string) => MESSAGES[error] ?? 'That didn’t go through. Try again.'

export type SendResult = { ok: true } | { ok: false; error: string; quiet: boolean }

export function useLudo(nightId: string) {
	const { user } = useAuth()
	const [table, setTable] = useState<LudoTable>(emptyTable)
	const [ready, setReady] = useState(false)
	const [offline, setOffline] = useState(false)
	const [configured, setConfigured] = useState<boolean | null>(null)
	const [pending, setPending] = useState<LudoAction['type'] | null>(null)
	const [offset, setOffset] = useState(0)
	const seqRef = useRef(0)

	useEffect(() => {
		if (!user) return
		return onSnapshot(
			ludoDoc(nightId),
			{ includeMetadataChanges: true },
			snap => {
				const next = toTable(snap.data())
				seqRef.current = next.seq
				setTable(prev => (prev.seq === next.seq && prev.status === next.status ? prev : next))
				setOffline(snap.metadata.fromCache)
				setReady(true)
			},
			err => {
				console.error('Could not follow the Ludo table', err)
				setOffline(true)
			},
		)
	}, [nightId, user])

	useEffect(() => {
		let stopped = false
		const started = Date.now()
		fetch('/api/games/ludo')
			.then(r => r.json() as Promise<{ configured: boolean; now: number }>)
			.then(data => {
				if (stopped) return
				setConfigured(data.configured)
				setOffset(data.now - (started + Date.now()) / 2)
			})
			.catch(() => !stopped && setConfigured(null))
		return () => {
			stopped = true
		}
	}, [])

	const serverNow = useCallback(() => Date.now() + offset, [offset])

	const post = useCallback(
		async (action: LudoAction, seq: number) => {
			const token = await user!.getIdToken()
			const started = Date.now()
			const res = await fetch('/api/games/ludo', {
				method: 'POST',
				headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
				body: JSON.stringify({ nightId, seq, action }),
			})
			const body = (await res.json().catch(() => ({}))) as { error?: string; seq?: number; now?: number }
			if (typeof body.now === 'number') setOffset(body.now - (started + Date.now()) / 2)
			return { status: res.status, body }
		},
		[nightId, user],
	)

	const send = useCallback(
		async (action: LudoAction): Promise<SendResult> => {
			if (!user) return { ok: false, error: 'sign-in-required', quiet: false }
			setPending(action.type)
			try {
				let reply = await post(action, seqRef.current)
				if (reply.status === 409 && RETRYABLE.includes(action.type) && typeof reply.body.seq === 'number') {
					seqRef.current = reply.body.seq
					reply = await post(action, reply.body.seq)
				}
				if (reply.status === 200) return { ok: true }
				const error = reply.body.error ?? 'unavailable'
				const quiet = error === 'stale' || (action.type === 'timeout' && reply.status === 422)
				return { ok: false, error, quiet }
			} catch (err) {
				console.error('Ludo action failed', err)
				return { ok: false, error: 'network', quiet: false }
			} finally {
				setPending(null)
			}
		},
		[post, user],
	)

	return { table, ready, offline, configured, pending, send, serverNow, me: user?.uid ?? null }
}

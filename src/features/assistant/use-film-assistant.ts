'use client'

import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { auth } from '@/lib/firebase'
import { ANSWER_MAX, type AskRequest, type AssistantProblem, HISTORY_MAX, problemFromResponse } from './assistant'

export interface AssistantStatus {
	configured: boolean
	models: string[]
}

export interface AssistantTurn {
	id: number
	question: string
	position: number
	answer: string
	status: 'thinking' | 'answering' | 'done' | 'stopped' | 'error'
	problem: AssistantProblem | null
	retryAfter: number | null
	filmKnown: boolean
	shared: boolean
}

export const useAssistantStatus = (enabled: boolean) =>
	useQuery({
		queryKey: ['assistant-status'],
		queryFn: async (): Promise<AssistantStatus> => {
			const res = await fetch('/api/assistant')
			if (!res.ok) throw new Error(`status ${res.status}`)
			return (await res.json()) as AssistantStatus
		},
		enabled,
		staleTime: 5 * 60_000,
		retry: 1,
		refetchOnWindowFocus: false,
	})

export interface AskContext {
	tmdbId: number | null
	sourceTitle: string
	position: number
}

export const useFilmAssistant = () => {
	const [turns, setTurns] = useState<AssistantTurn[]>([])
	const turnsRef = useRef(turns)
	const controller = useRef<AbortController | null>(null)
	const nextId = useRef(1)

	useEffect(() => {
		turnsRef.current = turns
	}, [turns])

	useEffect(() => () => controller.current?.abort(), [])

	const patch = useCallback(
		(id: number, change: Partial<AssistantTurn> | ((turn: AssistantTurn) => Partial<AssistantTurn>)) =>
			setTurns(all =>
				all.map(t => (t.id === id ? { ...t, ...(typeof change === 'function' ? change(t) : change) } : t)),
			),
		[],
	)

	const ask = useCallback(
		async (question: string, context: AskContext) => {
			const text = question.trim()
			if (!text) return
			controller.current?.abort()
			const abort = new AbortController()
			controller.current = abort

			const id = nextId.current++
			const position = Math.floor(context.position)
			const history: AskRequest['history'] = turnsRef.current
				.filter(t => t.status === 'done' && t.answer)
				.slice(-HISTORY_MAX)
				.map(t => ({ question: t.question, answer: t.answer.slice(0, ANSWER_MAX), position: t.position }))
			setTurns(all => [
				...all,
				{
					id,
					question: text,
					position,
					answer: '',
					status: 'thinking',
					problem: null,
					retryAfter: null,
					filmKnown: !!context.tmdbId,
					shared: false,
				},
			])

			const fail = (problem: AssistantProblem, retryAfter: number | null = null) =>
				patch(id, { status: 'error', problem, retryAfter })
			const user = auth.currentUser
			if (!user) return fail('signed-out')

			try {
				const token = await user.getIdToken()
				const body: AskRequest = {
					tmdbId: context.tmdbId,
					sourceTitle: context.sourceTitle.slice(0, 200),
					position,
					question: text,
					history,
				}
				const res = await fetch('/api/assistant', {
					method: 'POST',
					headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
					body: JSON.stringify(body),
					signal: abort.signal,
				})
				if (!res.ok || !res.body) {
					const data = (await res.json().catch(() => ({}))) as { error?: unknown; retryAfter?: unknown }
					const retryAfter = typeof data.retryAfter === 'number' ? data.retryAfter : null
					return fail(problemFromResponse(res.status, data.error), retryAfter)
				}

				patch(id, {
					status: 'answering',
					filmKnown: res.headers.get('x-assistant-film') === 'known',
					shared: res.headers.get('x-assistant-shared') === '1',
				})
				const reader = res.body.getReader()
				const decoder = new TextDecoder()
				for (;;) {
					const { value, done } = await reader.read()
					if (done) break
					const piece = decoder.decode(value, { stream: true })
					if (piece) patch(id, t => ({ answer: (t.answer + piece).slice(0, ANSWER_MAX) }))
				}
				patch(id, t => (t.answer.trim() ? { status: 'done' } : { status: 'error', problem: 'unavailable' }))
			} catch (err) {
				if (abort.signal.aborted) patch(id, { status: 'stopped' })
				else {
					console.error(err)
					fail('unavailable')
				}
			} finally {
				if (controller.current === abort) controller.current = null
			}
		},
		[patch],
	)

	const stop = useCallback(() => controller.current?.abort(), [])

	const clear = useCallback(() => {
		controller.current?.abort()
		setTurns([])
	}, [])

	const busy = turns.some(t => t.status === 'thinking' || t.status === 'answering')

	return { turns, ask, stop, clear, busy }
}

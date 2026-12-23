'use client'

import { use, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { HostElectionCard } from '@/components/movie-night/host-election-card'
import { useAuth } from '@/features/auth/auth-provider'
import { isIn, roleIn } from '@/features/movie-night/night-roles'
import { useHostSession } from '@/features/movie-night/use-host-session'
import { useNight } from '@/features/movie-night/use-nights'

const FRESH_RESULT_MS = 20_000

export function NightSession({ params }: { params: Promise<{ nightId: string }> }) {
	const { nightId } = use(params)
	const { user } = useAuth()
	const state = useNight(nightId)
	const night = state.status === 'ready' ? state.night : null
	const member = !!night && isIn(roleIn(night, user?.uid))
	const { election, presence, serverNow, vote, me } = useHostSession(member ? night : null)

	const announced = useRef<string | null>(null)
	useEffect(() => {
		if (!election) return
		const key = `${election.round}:${election.status}`
		if (announced.current === key) return
		const first = announced.current === null
		announced.current = key
		if (election.status === 'open' || !election.resolvedAt) return
		if (first && serverNow() - election.resolvedAt > FRESH_RESULT_MS) return
		const winner = election.winner
		if (election.status === 'done' && winner) {
			if (winner === me)
				toast.success('You’re the host now', {
					description: 'Playback, the screening and Ludo are yours to run for everyone.',
				})
			else
				toast(`${election.names[winner] || 'Someone'} is the host now`, {
					description:
						election.outcome === 'only-one' ? 'They were the only one still here.' : 'Chosen by the room’s vote.',
				})
		}
		if (election.status === 'cancelled' && election.outcome === 'host-back')
			toast(`${election.formerHostName} is back`, { description: 'The vote was cancelled, so they’re still the host.' })
	}, [election, me, serverNow])

	if (!member || !election || election.status !== 'open') return null
	return <HostElectionCard election={election} presence={presence} me={me} serverNow={serverNow} onVote={vote} />
}

import { useAuth } from '@/features/auth/AuthProvider'
import { Discussion, castVote, removeVote } from '@/features/community/firestore'
import { usePoll } from '@/features/community/hooks'
import { tallyPoll } from '@/features/community/poll'
import { Button, Paper, Stack, Text, UnstyledButton } from '@mantine/core'
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { BsCheck2 } from 'react-icons/bs'

/** Vote by tapping an option; results show once you've voted. Tap your choice again to take the vote back. */
const PollCard = ({ discussion }: { discussion: Discussion }) => {
	const { user, signIn } = useAuth()
	const { mine, counts, refresh } = usePoll(discussion)
	const [busy, setBusy] = useState(false)
	const options = discussion.poll ?? []
	const results = tallyPoll(options, counts ?? options.map(() => 0))
	const total = results.reduce((s, r) => s + r.votes, 0)
	const showResults = mine !== null

	const vote = async (i: number) => {
		if (!user) return signIn()
		setBusy(true)
		try {
			if (mine === i) await removeVote(discussion.id, user.uid)
			else await castVote(discussion.id, user.uid, i)
			refresh()
		} catch (err) {
			console.error(err)
			toast.error('Your vote didn’t save. Try again.')
		} finally {
			setBusy(false)
		}
	}

	return (
		<Paper p="lg" radius="md" sx={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
			<Text size="xs" fw={700} color="dimmed" mb="sm">
				Poll · {total} {total === 1 ? 'vote' : 'votes'}
			</Text>
			<Stack spacing={8} role="radiogroup" aria-label="Poll options">
				{results.map((r, i) => (
					<UnstyledButton
						key={i}
						role="radio"
						aria-checked={mine === i}
						disabled={busy}
						onClick={() => vote(i)}
						className="relative overflow-hidden rounded-md px-4 py-2.5 text-left"
						style={{ border: `1px solid ${mine === i ? 'var(--rr-chart)' : 'var(--rr-line)'}` }}
					>
						{showResults && (
							<span
								aria-hidden
								className="absolute inset-y-0 left-0"
								style={{ width: `${r.percent}%`, background: 'var(--rr-chart)', opacity: 0.18, transition: 'width 300ms' }}
							/>
						)}
						<span className="relative flex items-center justify-between gap-3">
							<span className="flex items-center gap-2 text-sm font-semibold">
								{mine === i && <BsCheck2 size={15} />}
								{r.option}
							</span>
							{showResults && (
								<span className="text-sm tabular-nums" style={{ color: 'var(--rr-muted)' }}>
									{r.percent}%
								</span>
							)}
						</span>
					</UnstyledButton>
				))}
			</Stack>
			{!showResults && (
				<Text size="xs" color="dimmed" mt="sm">
					Vote to see the results.
				</Text>
			)}
			{showResults && (
				<Button variant="subtle" color="gray" size="xs" mt="xs" ml={-10} onClick={() => vote(mine)} disabled={busy}>
					Take back my vote
				</Button>
			)}
		</Paper>
	)
}

export default PollCard

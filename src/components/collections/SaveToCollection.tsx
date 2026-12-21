import { useAuth } from '@/features/auth/AuthProvider'
import { addMovie, removeMovie } from '@/features/collections/firestore'
import { useMyCollections } from '@/features/collections/hooks'
import { Collection } from '@/features/collections/types'
import { MovieSnapshot, isImdbId } from '@/features/movies/snapshot'
import { db } from '@/services/firebase'
import { ActionIcon, Button, Checkbox, Group, Loader, Modal, ScrollArea, Stack, Text, Tooltip } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { doc, getDoc } from 'firebase/firestore'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCollection, BsPlusLg } from 'react-icons/bs'
import CollectionCover from './CollectionCover'
import CollectionFormModal from './CollectionFormModal'

/** Which of these collections already hold the movie. One read per collection, only while the dialog is open. */
const useMembership = (collections: Collection[], movieId: string, enabled: boolean) => {
	const [inCollections, setIn] = useState<Set<string>>(new Set())
	const [loading, setLoading] = useState(false)
	const key = collections.map(c => `${c.id}:${c.itemCount}`).join(',')

	useEffect(() => {
		if (!enabled || !collections.length) return
		let cancelled = false
		setLoading(true)
		// A collection created a moment ago can appear here before the server has it; reading its items then
		// fails, and it can't hold the movie yet anyway, so a failed read counts as "not in this collection".
		Promise.all(
			collections.map(c =>
				getDoc(doc(db, 'collections', c.id, 'items', movieId))
					.then(s => (s.exists() ? c.id : null))
					.catch(() => null),
			),
		)
			.then(ids => !cancelled && setIn(new Set(ids.filter((id): id is string => !!id))))
			.finally(() => !cancelled && setLoading(false))
		return () => {
			cancelled = true
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [enabled, movieId, key])

	return { inCollections, setIn, loading }
}

const SaveToCollection = ({ movie }: { movie: MovieSnapshot }) => {
	const { user, profile, signIn } = useAuth()
	const [opened, { open, close }] = useDisclosure(false)
	const [creating, setCreating] = useState(false)
	const { all, loading } = useMyCollections()
	const { inCollections, setIn, loading: checking } = useMembership(all, movie.movieId, opened)
	const [busy, setBusy] = useState<string | null>(null)

	if (!isImdbId(movie.movieId)) return null

	const toggle = async (collection: Collection) => {
		if (!user) return
		const has = inCollections.has(collection.id)
		setBusy(collection.id)
		try {
			if (has) await removeMovie(collection, movie.movieId)
			else await addMovie(collection, movie, user, profile)
			setIn(prev => {
				const next = new Set(prev)
				if (has) next.delete(collection.id)
				else next.add(collection.id)
				return next
			})
			toast.success(has ? `Removed from ${collection.title}` : `Added to ${collection.title}`)
		} catch (err) {
			console.error(err)
			toast.error('Could not update the collection. Try again.')
		} finally {
			setBusy(null)
		}
	}

	return (
		<>
			<Tooltip label="Save to a collection">
				<ActionIcon
					size={36}
					variant="default"
					aria-label="Save to a collection"
					onClick={() => (user ? open() : signIn())}
					sx={{ color: 'var(--rr-text)' }}
				>
					<BsCollection size={16} />
				</ActionIcon>
			</Tooltip>

			<Modal opened={opened && !creating} onClose={close} title={`Save “${movie.title}”`} centered size="md">
				<Stack spacing="sm">
					{loading || checking ? (
						<Group position="center" py="lg">
							<Loader size="sm" color="gray" aria-label="Loading your collections" />
						</Group>
					) : all.length === 0 ? (
						<Text size="sm" color="dimmed" py="sm">
							You don’t have any collections yet. Create one to start grouping movies your way.
						</Text>
					) : (
						<ScrollArea.Autosize mah={360}>
							<Stack spacing={4}>
								{all.map(collection => (
									<Group
										key={collection.id}
										noWrap
										spacing="sm"
										px={6}
										py={6}
										className="rounded-md hover:bg-[var(--rr-raised)]"
									>
										<Checkbox
											checked={inCollections.has(collection.id)}
											disabled={busy === collection.id}
											onChange={() => toggle(collection)}
											aria-label={`${inCollections.has(collection.id) ? 'Remove from' : 'Add to'} ${collection.title}`}
										/>
										<div style={{ width: 34, flexShrink: 0 }}>
											<CollectionCover posters={collection.coverPosters} title="" radius={3} />
										</div>
										<div className="min-w-0 flex-1">
											<Text size="sm" fw={600} lineClamp={1}>
												{collection.title}
											</Text>
											<Text size="xs" color="dimmed">
												{collection.itemCount} {collection.itemCount === 1 ? 'movie' : 'movies'}
												{collection.ownerUid !== user?.uid ? ` · shared by ${collection.ownerName}` : ''}
											</Text>
										</div>
										{busy === collection.id && <Loader size="xs" color="gray" />}
									</Group>
								))}
							</Stack>
						</ScrollArea.Autosize>
					)}
					<Group position="apart" mt="xs">
						<Button variant="subtle" color="gray" component={Link} href="/collections" onClick={close}>
							All collections
						</Button>
						<Button leftIcon={<BsPlusLg size={13} />} onClick={() => setCreating(true)}>
							New collection
						</Button>
					</Group>
				</Stack>
			</Modal>

			<CollectionFormModal
				opened={creating}
				onClose={() => setCreating(false)}
				onSaved={async (id, fields) => {
					if (!user) return
					const created: Collection = {
						id,
						ownerUid: user.uid,
						ownerName: profile?.displayName ?? '',
						ownerUsername: profile?.username ?? null,
						...fields,
						collaborators: [],
						itemCount: 0,
						coverPosters: [],
						createdAt: null,
						updatedAt: null,
					}
					try {
						await addMovie(created, movie, user, profile)
						toast.success(`Created “${fields.title.trim()}” with ${movie.title}`)
					} catch (err) {
						console.error(err)
						toast.error('The collection was created, but adding the movie failed. Try again.')
					}
				}}
			/>
		</>
	)
}

export default SaveToCollection

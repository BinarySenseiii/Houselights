import noPoster from '@/assets/images/no-poster.webp'
import CollectionCover from '@/components/collections/CollectionCover'
import CollectionFormModal from '@/components/collections/CollectionFormModal'
import Meta from '@/components/Seo'
import { EmptyState, RatingBadge } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import {
	CollaboratorError,
	addCollaborator,
	deleteCollection,
	removeCollaborator,
	removeMovie,
	reorderMovie,
	saveNote,
} from '@/features/collections/firestore'
import { useCollection, useCollectionItems, useProfiles } from '@/features/collections/hooks'
import { Collection, CollectionItem, NOTE_MAX, VISIBILITY_LABELS, roleIn } from '@/features/collections/types'
import { movieHref } from '@/features/movies/snapshot'
import { initialsOf } from '@/features/profile/types'
import PageShell from '@/layout/PageShell'
import {
	ActionIcon,
	Avatar,
	Badge,
	Button,
	CopyButton,
	Group,
	Modal,
	Skeleton,
	Stack,
	Text,
	TextInput,
	Textarea,
	Title,
	Tooltip,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import Link from 'next/link'
import { useRouter } from 'next/router'
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import {
	BsArrowDown,
	BsArrowUp,
	BsCheck2,
	BsCollection,
	BsLink45Deg,
	BsPencil,
	BsPeople,
	BsTrash3,
	BsXLg,
} from 'react-icons/bs'

const NoteEditor = ({ collectionId, item, onDone }: { collectionId: string; item: CollectionItem; onDone: () => void }) => {
	const [note, setNote] = useState(item.note)
	const [saving, setSaving] = useState(false)
	const save = async (event: React.FormEvent) => {
		event.preventDefault()
		setSaving(true)
		try {
			await saveNote(collectionId, item.movieId, note)
			onDone()
		} catch (err) {
			console.error(err)
			toast.error('Could not save the note. Try again.')
		} finally {
			setSaving(false)
		}
	}
	return (
		<form onSubmit={save} className="flex flex-col gap-2 mt-2">
			<Textarea
				aria-label={`Note for ${item.title}`}
				placeholder="Why it’s here, when to watch it, who it’s for"
				autosize
				minRows={2}
				maxRows={6}
				maxLength={NOTE_MAX}
				value={note}
				onChange={e => setNote(e.currentTarget.value)}
				autoFocus
			/>
			<Group spacing="xs">
				<Button size="xs" type="submit" loading={saving} loaderPosition="center">
					Save note
				</Button>
				<Button size="xs" variant="subtle" color="gray" onClick={onDone}>
					Cancel
				</Button>
			</Group>
		</form>
	)
}

const ItemRow = ({
	collection,
	items,
	item,
	index,
	canEdit,
}: {
	collection: Collection
	items: CollectionItem[]
	item: CollectionItem
	index: number
	canEdit: boolean
}) => {
	const [editing, setEditing] = useState(false)
	const [busy, setBusy] = useState(false)

	const run = async (fn: () => Promise<void>, failure: string) => {
		setBusy(true)
		try {
			await fn()
		} catch (err) {
			console.error(err)
			toast.error(failure)
		} finally {
			setBusy(false)
		}
	}

	return (
		<li className="flex gap-4 py-4" style={{ borderBottom: '1px solid var(--rr-line)' }}>
			<Text className="rr-display w-7 shrink-0 text-right" size={22} fw={800} color="dimmed" aria-hidden>
				{index + 1}
			</Text>
			<Link href={movieHref(item)} className="shrink-0" aria-label={item.title}>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={item.poster || noPoster.src}
					alt=""
					width={72}
					height={108}
					className="rounded object-cover"
					style={{ width: 72, height: 108, background: 'var(--rr-raised)' }}
					loading="lazy"
				/>
			</Link>
			<div className="min-w-0 flex-1">
				<Link href={movieHref(item)} className="no-underline">
					<Text fw={600} className="hover:underline" lineClamp={2} color="var(--rr-text)">
						{item.title}
					</Text>
				</Link>
				<Group spacing="sm" mt={2}>
					{item.year && (
						<Text size="sm" color="dimmed">
							{item.year}
						</Text>
					)}
					<RatingBadge value={item.rating} />
				</Group>
				{editing ? (
					<NoteEditor collectionId={collection.id} item={item} onDone={() => setEditing(false)} />
				) : item.note ? (
					<Text size="sm" mt={8} className="whitespace-pre-line break-words" maw={620}>
						{item.note}
					</Text>
				) : null}
				{canEdit && !editing && (
					<Button
						size="xs"
						variant="subtle"
						color="gray"
						compact
						mt={6}
						ml={-6}
						leftIcon={<BsPencil size={11} />}
						onClick={() => setEditing(true)}
					>
						{item.note ? 'Edit note' : 'Add a note'}
					</Button>
				)}
			</div>
			{canEdit && (
				<Stack spacing={4} className="shrink-0">
					<Tooltip label="Move up" position="left">
						<ActionIcon
							variant="default"
							aria-label={`Move ${item.title} up`}
							disabled={busy || index === 0}
							onClick={() => run(() => reorderMovie(collection, items, item.movieId, -1), 'Could not move it. Try again.')}
						>
							<BsArrowUp size={14} />
						</ActionIcon>
					</Tooltip>
					<Tooltip label="Move down" position="left">
						<ActionIcon
							variant="default"
							aria-label={`Move ${item.title} down`}
							disabled={busy || index === items.length - 1}
							onClick={() => run(() => reorderMovie(collection, items, item.movieId, 1), 'Could not move it. Try again.')}
						>
							<BsArrowDown size={14} />
						</ActionIcon>
					</Tooltip>
					<Tooltip label="Remove" position="left">
						<ActionIcon
							variant="default"
							aria-label={`Remove ${item.title} from this collection`}
							disabled={busy}
							onClick={() => run(() => removeMovie(collection, item.movieId, items), 'Could not remove it. Try again.')}
						>
							<BsXLg size={12} />
						</ActionIcon>
					</Tooltip>
				</Stack>
			)}
		</li>
	)
}

const CollaboratorsModal = ({ collection, opened, onClose }: { collection: Collection; opened: boolean; onClose: () => void }) => {
	const { user, profile } = useAuth()
	const people = useProfiles(collection.collaborators)
	const [username, setUsername] = useState('')
	const [error, setError] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	const isOwner = user?.uid === collection.ownerUid

	const add = async (event: React.FormEvent) => {
		event.preventDefault()
		if (!user || !username.trim()) return
		setSaving(true)
		setError(null)
		try {
			await addCollaborator(collection, username.trim().toLowerCase(), user, profile)
			setUsername('')
			toast.success('Collaborator added')
		} catch (err) {
			if (err instanceof CollaboratorError) setError(err.message)
			else {
				console.error(err)
				setError('Could not add them. Try again.')
			}
		} finally {
			setSaving(false)
		}
	}

	const remove = async (uid: string) => {
		try {
			await removeCollaborator(collection, uid)
			if (uid === user?.uid) {
				toast.success('You left the collection')
				onClose()
			}
		} catch (err) {
			console.error(err)
			toast.error('Could not update collaborators. Try again.')
		}
	}

	return (
		<Modal opened={opened} onClose={onClose} title="Collaborators" centered>
			<Stack spacing="md">
				<Text size="sm" color="dimmed">
					Collaborators can add, remove, reorder and annotate movies. Only the owner can rename the collection, change who
					sees it or delete it.
				</Text>
				{people.length ? (
					<Stack spacing={6}>
						{people.map(p => (
							<Group key={p.uid} position="apart" noWrap>
								<Group spacing="sm" noWrap>
									<Avatar src={p.photoURL || undefined} radius="xl" size={32} imageProps={{ referrerPolicy: 'no-referrer' }}>
										{initialsOf(p.displayName)}
									</Avatar>
									<div>
										<Text size="sm" fw={600}>
											{p.displayName}
										</Text>
										{p.username && (
											<Text size="xs" color="dimmed">
												@{p.username}
											</Text>
										)}
									</div>
								</Group>
								{(isOwner || p.uid === user?.uid) && (
									<Button size="xs" variant="subtle" color="gray" onClick={() => remove(p.uid)}>
										{p.uid === user?.uid ? 'Leave' : 'Remove'}
									</Button>
								)}
							</Group>
						))}
					</Stack>
				) : (
					<Text size="sm">No collaborators yet.</Text>
				)}
				{isOwner && (
					<form onSubmit={add}>
						<Group align="flex-start" noWrap spacing="xs">
							<TextInput
								className="flex-1"
								aria-label="Username"
								placeholder="Their username"
								icon={<Text size="sm">@</Text>}
								value={username}
								onChange={e => setUsername(e.currentTarget.value)}
								error={error}
							/>
							<Button type="submit" loading={saving} loaderPosition="center">
								Add
							</Button>
						</Group>
					</form>
				)}
			</Stack>
		</Modal>
	)
}

export default function CollectionPage() {
	const router = useRouter()
	const id = typeof router.query.id === 'string' ? router.query.id : undefined
	const { user } = useAuth()
	const state = useCollection(id)
	const ready = state.status === 'ready'
	const { items, loading } = useCollectionItems(id, ready)
	const [editing, edit] = useDisclosure(false)
	const [people, peopleModal] = useDisclosure(false)
	const [confirmDelete, setConfirmDelete] = useState(false)

	if (state.status === 'loading') {
		return (
			<PageShell>
				<div className="flex gap-6 flex-col sm:flex-row">
					<Skeleton width={200} height={300} radius="md" />
					<Stack className="flex-1">
						<Skeleton height={40} width="60%" />
						<Skeleton height={16} width="40%" />
					</Stack>
				</div>
			</PageShell>
		)
	}

	if (state.status === 'unavailable') {
		return (
			<PageShell>
				<Meta title="Collection not available" />
				<EmptyState
					icon={<BsCollection />}
					title="This collection isn’t available"
					body={
						user
							? 'It may have been deleted, or it’s private and you’re not one of its collaborators.'
							: 'It may have been deleted, or it’s private. If it was shared with you, sign in to open it.'
					}
					action={
						<Button component={Link} href="/collections" variant="default">
							Your collections
						</Button>
					}
				/>
			</PageShell>
		)
	}

	const { collection } = state
	const role = roleIn(collection, user?.uid)
	const canEdit = role !== 'viewer'
	const count = `${collection.itemCount} ${collection.itemCount === 1 ? 'movie' : 'movies'}`
	const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/c/${collection.id}` : `/c/${collection.id}`

	const onDelete = async () => {
		if (!confirmDelete) return setConfirmDelete(true)
		try {
			await deleteCollection(collection.id)
			toast.success('Collection deleted')
			router.push('/collections')
		} catch (err) {
			console.error(err)
			toast.error('Could not delete the collection. Try again.')
			setConfirmDelete(false)
		}
	}

	return (
		<PageShell>
			<Meta title={collection.title} />
			<header className="flex flex-col sm:flex-row gap-6 sm:gap-8 mb-10">
				<div className="w-40 sm:w-52 shrink-0">
					<CollectionCover posters={collection.coverPosters} title={collection.title} radius={8} />
				</div>
				<Stack spacing="sm" className="min-w-0 flex-1 sm:pt-2">
					<Group spacing="xs">
						<Badge variant="outline" color="gray" size="sm">
							{VISIBILITY_LABELS[collection.visibility].label}
						</Badge>
						{role === 'collaborator' && (
							<Badge variant="outline" color="gray" size="sm">
								You’re a collaborator
							</Badge>
						)}
					</Group>
					<Title order={1} className="break-words">
						{collection.title}
					</Title>
					<Text color="dimmed" size="sm">
						{collection.ownerUsername ? (
							<>
								by{' '}
								<Link href={`/u/${collection.ownerUsername}`} className="text-inherit underline-offset-2 hover:underline">
									{collection.ownerName}
								</Link>
							</>
						) : (
							`by ${collection.ownerName}`
						)}{' '}
						· {count}
						{collection.collaborators.length > 0 &&
							` · ${collection.collaborators.length} ${collection.collaborators.length === 1 ? 'collaborator' : 'collaborators'}`}
					</Text>
					{collection.description && (
						<Text maw={640} className="whitespace-pre-line break-words">
							{collection.description}
						</Text>
					)}
					<Group spacing="xs" mt="xs">
						{collection.visibility !== 'private' && (
							<CopyButton value={shareUrl} timeout={2500}>
								{({ copied, copy }) => (
									<Button
										variant="default"
										leftIcon={copied ? <BsCheck2 size={15} /> : <BsLink45Deg size={16} />}
										onClick={copy}
									>
										{copied ? 'Link copied' : 'Copy link'}
									</Button>
								)}
							</CopyButton>
						)}
						{role === 'owner' && (
							<Button variant="default" leftIcon={<BsPencil size={13} />} onClick={edit.open}>
								Edit
							</Button>
						)}
						{canEdit && (
							<Button variant="default" leftIcon={<BsPeople size={15} />} onClick={peopleModal.open}>
								Collaborators
							</Button>
						)}
						{role === 'owner' && (
							<Button
								variant={confirmDelete ? 'filled' : 'subtle'}
								color={confirmDelete ? 'red' : 'gray'}
								leftIcon={<BsTrash3 size={13} />}
								onClick={onDelete}
								onBlur={() => setConfirmDelete(false)}
							>
								{confirmDelete ? 'Delete for good' : 'Delete'}
							</Button>
						)}
					</Group>
				</Stack>
			</header>

			{loading ? (
				<Stack>
					{Array.from({ length: 3 }).map((_, i) => (
						<Skeleton key={i} height={108} />
					))}
				</Stack>
			) : items.length ? (
				<ol className="list-none m-0 p-0" aria-label={`Movies in ${collection.title}`}>
					{items.map((item, index) => (
						<ItemRow key={item.movieId} collection={collection} items={items} item={item} index={index} canEdit={canEdit} />
					))}
				</ol>
			) : (
				<EmptyState
					icon={<BsCollection />}
					title="Nothing here yet"
					body={
						canEdit
							? 'Open any movie and use the collection button next to the heart to add it here.'
							: 'The owner hasn’t added any movies yet.'
					}
					action={
						canEdit ? (
							<Button component={Link} href="/browse" variant="default">
								Browse movies
							</Button>
						) : undefined
					}
				/>
			)}

			{role === 'owner' && <CollectionFormModal opened={editing} onClose={edit.close} collection={collection} />}
			{canEdit && <CollaboratorsModal collection={collection} opened={people} onClose={peopleModal.close} />}
		</PageShell>
	)
}

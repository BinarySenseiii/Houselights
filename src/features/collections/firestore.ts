import { actorFrom, sendNotification } from '@/features/notifications/firestore'
import { resolveUsername } from '@/features/profile/firestore'
import { removeActivityFor } from '@/features/social/firestore'
import { Profile } from '@/features/profile/types'
import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import {
	addDoc,
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	increment,
	limit,
	orderBy,
	query,
	serverTimestamp,
	updateDoc,
	where,
	writeBatch,
} from 'firebase/firestore'
import {
	COLLABORATORS_MAX,
	COVER_SIZE,
	Collection,
	CollectionItem,
	CollectionMovie,
	Visibility,
	collectionHref,
	coverFrom,
	moveItem,
} from './types'

export const collectionsRef = collection(db, 'collections')
export const collectionDoc = (id: string) => doc(db, 'collections', id)
export const itemsCollection = (id: string) => collection(db, 'collections', id, 'items')
export const itemDoc = (id: string, movieId: string) => doc(db, 'collections', id, 'items', movieId)
export const itemsQuery = (id: string) => query(itemsCollection(id), orderBy('order', 'asc'), limit(500))

export const ownedQuery = (uid: string) => query(collectionsRef, where('ownerUid', '==', uid), limit(100))
export const sharedWithQuery = (uid: string) =>
	query(collectionsRef, where('collaborators', 'array-contains', uid), limit(100))
export const publicByOwnerQuery = (uid: string) =>
	query(collectionsRef, where('ownerUid', '==', uid), where('visibility', '==', 'public'), limit(50))

export interface CollectionFields {
	title: string
	description: string
	visibility: Visibility
}

export const createCollection = async (user: User, profile: Profile | null, fields: CollectionFields) => {
	const ref = await addDoc(collectionsRef, {
		ownerUid: user.uid,
		ownerName: (profile?.displayName || user.displayName || 'Movie fan').slice(0, 50),
		ownerUsername: profile?.username ?? null,
		title: fields.title.trim(),
		description: fields.description.trim(),
		visibility: fields.visibility,
		collaborators: [],
		itemCount: 0,
		coverPosters: [],
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp(),
	})
	return ref.id
}

export const updateCollection = (id: string, fields: CollectionFields) =>
	updateDoc(collectionDoc(id), {
		title: fields.title.trim(),
		description: fields.description.trim(),
		visibility: fields.visibility,
		updatedAt: serverTimestamp(),
	})

export const deleteCollection = async (id: string) => {
	const [snap, items] = await Promise.all([getDoc(collectionDoc(id)), getDocs(itemsCollection(id))])
	const ownerUid = snap.exists() ? (snap.data().ownerUid as string) : null
	const refs = items.docs.map(d => d.ref)
	for (let i = 0; i < refs.length; i += 450) {
		const batch = writeBatch(db)
		refs.slice(i, i + 450).forEach(ref => batch.delete(ref))
		await batch.commit()
	}
	await deleteDoc(collectionDoc(id))
	if (ownerUid) await removeActivityFor(ownerUid, 'collection', href => href === `/c/${id}`)
}

const notifyMembers = async (
	collection: Collection,
	user: User,
	profile: Profile | null,
	type: 'collection_item' | 'collection_invite',
	recipients?: string[],
) => {
	const targets = recipients ?? [collection.ownerUid, ...collection.collaborators]
	const actor = actorFrom(user, profile)
	await Promise.all(
		targets
			.filter(uid => uid !== user.uid)
			.map(uid => sendNotification(uid, actor, { type, subject: collection.title, href: collectionHref(collection.id) })),
	)
}

export const addMovie = async (
	collection: Collection,
	movie: CollectionMovie,
	user: User,
	profile: Profile | null,
) => {
	const batch = writeBatch(db)
	batch.set(itemDoc(collection.id, movie.movieId), {
		movieId: movie.movieId,
		slug: movie.slug,
		title: movie.title.slice(0, 300),
		year: movie.year,
		poster: movie.poster,
		rating: movie.rating,
		order: Date.now(),
		note: '',
		addedBy: user.uid,
		addedAt: serverTimestamp(),
	})
	const cover =
		collection.coverPosters.length < COVER_SIZE && movie.poster
			? [...collection.coverPosters, movie.poster]
			: collection.coverPosters
	batch.update(collectionDoc(collection.id), { itemCount: increment(1), coverPosters: cover, updatedAt: serverTimestamp() })
	await batch.commit()
	await notifyMembers(collection, user, profile, 'collection_item')
}

/** Removes a movie. The cover is rebuilt from what is left, so pass the current items when you have them. */
export const removeMovie = async (collection: Collection, movieId: string, items?: CollectionItem[]) => {
	const remaining = items
		? items.filter(i => i.movieId !== movieId)
		: (await getDocs(query(itemsCollection(collection.id), orderBy('order', 'asc'), limit(COVER_SIZE + 1)))).docs
				.map(d => d.data() as CollectionItem)
				.filter(i => i.movieId !== movieId)
	const batch = writeBatch(db)
	batch.delete(itemDoc(collection.id, movieId))
	batch.update(collectionDoc(collection.id), {
		itemCount: increment(-1),
		coverPosters: coverFrom(remaining),
		updatedAt: serverTimestamp(),
	})
	await batch.commit()
}

export const reorderMovie = async (collection: Collection, items: CollectionItem[], movieId: string, direction: -1 | 1) => {
	const moves = moveItem(items, movieId, direction)
	if (!moves) return
	const next = items.map(i => ({ ...i, order: moves.find(m => m.movieId === i.movieId)?.order ?? i.order }))
	const batch = writeBatch(db)
	moves.forEach(m => batch.update(itemDoc(collection.id, m.movieId), { order: m.order, updatedAt: serverTimestamp() }))
	batch.update(collectionDoc(collection.id), { coverPosters: coverFrom(next), updatedAt: serverTimestamp() })
	await batch.commit()
}

export const saveNote = (collectionId: string, movieId: string, note: string) =>
	updateDoc(itemDoc(collectionId, movieId), { note: note.trim(), updatedAt: serverTimestamp() })

export class CollaboratorError extends Error {}

export const addCollaborator = async (collection: Collection, username: string, user: User, profile: Profile | null) => {
	const uid = await resolveUsername(username.replace(/^@/, ''))
	if (!uid) throw new CollaboratorError('No one has that username.')
	if (uid === collection.ownerUid) throw new CollaboratorError('That’s the owner of this collection.')
	if (collection.collaborators.includes(uid)) throw new CollaboratorError('They’re already a collaborator.')
	if (collection.collaborators.length >= COLLABORATORS_MAX)
		throw new CollaboratorError(`A collection can have up to ${COLLABORATORS_MAX} collaborators.`)
	await updateDoc(collectionDoc(collection.id), {
		collaborators: [...collection.collaborators, uid],
		updatedAt: serverTimestamp(),
	})
	await notifyMembers(collection, user, profile, 'collection_invite', [uid])
	return uid
}

export const removeCollaborator = (collection: Collection, uid: string) =>
	updateDoc(collectionDoc(collection.id), {
		collaborators: collection.collaborators.filter(c => c !== uid),
		updatedAt: serverTimestamp(),
	})

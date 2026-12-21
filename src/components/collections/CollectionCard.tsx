import { Collection, VISIBILITY_LABELS, collectionHref } from '@/features/collections/types'
import { Text } from '@mantine/core'
import Link from 'next/link'
import React from 'react'
import { BsEyeSlash, BsLink45Deg, BsPeople } from 'react-icons/bs'
import CollectionCover from './CollectionCover'

const CollectionCard = ({ collection, showOwner = false }: { collection: Collection; showOwner?: boolean }) => {
	const count = `${collection.itemCount} ${collection.itemCount === 1 ? 'movie' : 'movies'}`
	return (
		<Link href={collectionHref(collection.id)} className="no-underline block group" aria-label={`${collection.title}, ${count}`}>
			<div className="transition-transform duration-150 group-hover:-translate-y-0.5">
				<CollectionCover posters={collection.coverPosters} title={collection.title} />
			</div>
			<Text fw={600} size="sm" mt={8} lineClamp={1} color="var(--rr-text)">
				{collection.title}
			</Text>
			<div className="flex items-center gap-2 mt-0.5" style={{ color: 'var(--rr-muted)' }}>
				<Text size="xs" color="dimmed">
					{showOwner ? `by ${collection.ownerName}` : count}
				</Text>
				{collection.visibility === 'private' && <BsEyeSlash size={12} aria-label={VISIBILITY_LABELS.private.label} />}
				{collection.visibility === 'unlisted' && <BsLink45Deg size={14} aria-label={VISIBILITY_LABELS.unlisted.label} />}
				{collection.collaborators.length > 0 && <BsPeople size={12} aria-label="Shared with collaborators" />}
			</div>
		</Link>
	)
}

export default CollectionCard

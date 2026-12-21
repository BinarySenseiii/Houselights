import { useLibrary } from '@/features/library/LibraryProvider'
import { LIBRARY_STATUSES, LibraryStatus, STATUS_LABELS } from '@/features/library/types'
import { MovieSnapshot } from '@/features/movies/snapshot'
import { ActionIcon, Button, Group, Menu, Tooltip } from '@mantine/core'
import React, { useState } from 'react'
import SaveToCollection from '../collections/SaveToCollection'
import { BsBookmarkPlus, BsCheck2, BsChevronDown, BsHeart, BsHeartFill, BsXLg } from 'react-icons/bs'

/** The movie page's library controls: one status (want, watching, watched, rewatch) plus favourite. */
const LibraryActions = ({ movie }: { movie: MovieSnapshot }) => {
	const { byId, setStatus, toggleFavorite } = useLibrary()
	const [busy, setBusy] = useState(false)
	const entry = byId.get(movie.movieId)
	const status = entry?.status ?? null

	const run = async (fn: () => Promise<void>) => {
		setBusy(true)
		try {
			await fn()
		} finally {
			setBusy(false)
		}
	}

	const choose = (next: LibraryStatus | null) => run(() => setStatus(movie, next))

	return (
		<Group spacing="xs" noWrap>
			<Button.Group>
				<Button
					loading={busy}
					loaderPosition="center"
					variant={status ? 'light' : 'filled'}
					leftIcon={status ? <BsCheck2 size={16} /> : <BsBookmarkPlus size={15} />}
					onClick={() => choose(status ? null : 'want')}
					aria-label={status ? `${STATUS_LABELS[status]}. Remove from your lists` : 'Add to watchlist'}
				>
					{status ? STATUS_LABELS[status] : 'Add to watchlist'}
				</Button>
				<Menu position="bottom-end" withinPortal shadow="md" width={210}>
					<Menu.Target>
						<Button variant={status ? 'light' : 'filled'} px={10} aria-label="Choose a list">
							<BsChevronDown size={14} />
						</Button>
					</Menu.Target>
					<Menu.Dropdown>
						{LIBRARY_STATUSES.map(option => (
							<Menu.Item
								key={option}
								icon={status === option ? <BsCheck2 size={15} /> : <span style={{ width: 15, display: 'inline-block' }} />}
								onClick={() => choose(option)}
							>
								{STATUS_LABELS[option]}
							</Menu.Item>
						))}
						{status && (
							<>
								<Menu.Divider />
								<Menu.Item icon={<BsXLg size={12} />} color="red" onClick={() => choose(null)}>
									Remove from lists
								</Menu.Item>
							</>
						)}
					</Menu.Dropdown>
				</Menu>
			</Button.Group>
			<Tooltip label={entry?.favorite ? 'Remove from favourites' : 'Add to favourites'}>
				<ActionIcon
					size={36}
					variant="default"
					aria-pressed={!!entry?.favorite}
					aria-label={entry?.favorite ? 'Remove from favourites' : 'Add to favourites'}
					onClick={() => run(() => toggleFavorite(movie))}
					sx={{ color: entry?.favorite ? 'var(--rr-red)' : 'var(--rr-text)' }}
				>
					{entry?.favorite ? <BsHeartFill size={16} /> : <BsHeart size={16} />}
				</ActionIcon>
			</Tooltip>
			<SaveToCollection movie={movie} />
		</Group>
	)
}

export default LibraryActions

import { useLibrary } from '@/features/library/LibraryProvider'
import { MovieSnapshot, isImdbId } from '@/features/movies/snapshot'
import { Tooltip } from '@mantine/core'
import React from 'react'
import { BsBookmark, BsBookmarkFill, BsCheck2, BsHeart, BsHeartFill } from 'react-icons/bs'

interface QuickButtonProps {
	label: string
	pressed: boolean
	onClick: () => void
	activeColor?: string
	children: React.ReactNode
}

const QuickButton = ({ label, pressed, onClick, activeColor, children }: QuickButtonProps) => (
	<Tooltip label={label} position="left">
		<button
			type="button"
			className="rr-quick-btn"
			aria-label={label}
			aria-pressed={pressed}
			onClick={onClick}
			style={pressed && activeColor ? { color: activeColor } : undefined}
		>
			{children}
		</button>
	</Tooltip>
)

/** Watchlist, watched and favourite toggles shown over a poster. */
const LibraryQuickActions = ({ movie }: { movie: MovieSnapshot }) => {
	const { byId, setStatus, toggleFavorite } = useLibrary()
	if (!isImdbId(movie.movieId)) return null
	const entry = byId.get(movie.movieId)
	const onWatchlist = entry?.status === 'want'
	const watched = entry?.status === 'watched'
	const favorite = !!entry?.favorite

	return (
		<div className="rr-poster-actions absolute top-2 right-2 flex flex-col gap-1.5 z-10">
			<QuickButton
				label={onWatchlist ? `Remove ${movie.title} from watchlist` : `Add ${movie.title} to watchlist`}
				pressed={onWatchlist}
				activeColor="var(--rr-amber)"
				onClick={() => setStatus(movie, onWatchlist ? null : 'want')}
			>
				{onWatchlist ? <BsBookmarkFill size={14} /> : <BsBookmark size={14} />}
			</QuickButton>
			<QuickButton
				label={watched ? `Mark ${movie.title} as not watched` : `Mark ${movie.title} as watched`}
				pressed={watched}
				activeColor="#7BD389"
				onClick={() => setStatus(movie, watched ? null : 'watched')}
			>
				<BsCheck2 size={17} />
			</QuickButton>
			<QuickButton
				label={favorite ? `Remove ${movie.title} from favourites` : `Add ${movie.title} to favourites`}
				pressed={favorite}
				activeColor="var(--rr-red)"
				onClick={() => toggleFavorite(movie)}
			>
				{favorite ? <BsHeartFill size={13} /> : <BsHeart size={13} />}
			</QuickButton>
		</div>
	)
}

export default LibraryQuickActions

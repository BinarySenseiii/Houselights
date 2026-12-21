import { AspectRatio } from '@mantine/core'
import React from 'react'
import { BsCollection } from 'react-icons/bs'

/**
 * A poster made of the collection's first four posters, so a shelf of collections sits naturally next
 * to a shelf of movies. One poster fills the cover; two to four share a 2 × 2 grid, with empty slots
 * left dark rather than repeating a poster.
 */
const CollectionCover = ({ posters, title, radius = 6 }: { posters: string[]; title: string; radius?: number }) => (
	<AspectRatio ratio={2 / 3}>
		{/* AspectRatio makes its direct child a flex box, so the grid sits one level down. */}
		<div style={{ borderRadius: radius, background: 'var(--rr-raised)', overflow: 'hidden' }} aria-hidden>
			{posters.length === 0 ? (
				<div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
					<BsCollection size={26} color="var(--rr-muted)" />
					<span className="rr-display text-lg leading-tight" style={{ color: 'var(--rr-muted)' }}>
						{title}
					</span>
				</div>
			) : posters.length === 1 ? (
				// eslint-disable-next-line @next/next/no-img-element
				<img src={posters[0]} alt="" className="block h-full w-full object-cover" loading="lazy" />
			) : (
				<div className="grid h-full w-full grid-cols-2 grid-rows-2" style={{ gap: 2 }}>
					{Array.from({ length: 4 }).map((_, i) =>
						posters[i] ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img key={i} src={posters[i]} alt="" className="block h-full w-full object-cover" loading="lazy" />
						) : (
							<div key={i} style={{ background: 'var(--rr-surface)' }} />
						),
					)}
				</div>
			)}
		</div>
	</AspectRatio>
)

export default CollectionCover

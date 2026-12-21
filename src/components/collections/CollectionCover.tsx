import { AspectRatio } from '@mantine/core'
import React from 'react'
import { BsCollection } from 'react-icons/bs'

/**
 * A poster made of the collection's first four posters, so a shelf of collections sits naturally next
 * to a shelf of movies. One poster fills the cover; two to four share it without leaving empty slots.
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
				// Two posters split the cover in half; three put the first on the left at full height; four make a 2 × 2.
				<div className="grid h-full w-full grid-cols-2 grid-rows-2" style={{ gap: 2 }}>
					{posters.slice(0, 4).map((src, i) => (
						// eslint-disable-next-line @next/next/no-img-element
						<img
							key={i}
							src={src}
							alt=""
							className="block h-full w-full object-cover"
							style={posters.length === 2 || (posters.length === 3 && i === 0) ? { gridRow: 'span 2' } : undefined}
							loading="lazy"
						/>
					))}
				</div>
			)}
		</div>
	</AspectRatio>
)

export default CollectionCover

'use client'

import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'

/** Plays the official trailer from YouTube in a dialog, without cookies until you press play. */
export function TrailerButton({ youtubeKey, title }: { youtubeKey: string; title: string }) {
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button size="lg" variant="outline" className="bg-background/40 backdrop-blur">
					<Play className="fill-current" /> Trailer
				</Button>
			</DialogTrigger>
			<DialogContent className="max-w-4xl overflow-hidden border-0 bg-black p-0 sm:max-w-4xl">
				<DialogTitle className="sr-only">{title} trailer</DialogTitle>
				<div className="aspect-video">
					<iframe
						src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0&modestbranding=1`}
						title={`${title} trailer`}
						allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
						allowFullScreen
						className="h-full w-full"
					/>
				</div>
			</DialogContent>
		</Dialog>
	)
}

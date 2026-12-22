/* eslint-disable @next/next/no-img-element */
'use client'

import { Search, SmilePlus, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
	STICKER_PACK,
	notoSticker,
	stickerLabel,
	type GifMedia,
	type StickerMedia,
} from '@/features/movie-night/chat-media'
import {
	KlipyRequestError,
	problemText,
	useKlipy,
	type KlipyResult,
	type KlipyType,
} from '@/features/movie-night/use-klipy'
import { useMediaQuery } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'

const PANEL_HEIGHT = 340

/** Debounces a value, for searching a moment after typing stops. */
function useDebounced<T>(value: T, ms = 350) {
	const [debounced, setDebounced] = useState(value)
	useEffect(() => {
		const t = window.setTimeout(() => setDebounced(value), ms)
		return () => window.clearTimeout(t)
	}, [value, ms])
	return debounced
}

/** A popover on desktop, a bottom sheet on phones: the same panel either way. */
function PickerShell({
	label,
	icon,
	open,
	setOpen,
	disabled,
	children,
}: {
	label: string
	icon: ReactNode
	open: boolean
	setOpen: (open: boolean) => void
	disabled?: boolean
	children: ReactNode
}) {
	const phone = useMediaQuery('(max-width: 40rem)')
	const button = (
		<Button
			type="button"
			size="icon"
			variant={open ? 'secondary' : 'ghost'}
			aria-label={label}
			aria-expanded={open}
			disabled={disabled}
			onClick={() => setOpen(!open)}
		>
			{icon}
		</Button>
	)
	if (phone)
		return (
			<>
				{button}
				<Drawer open={open} onOpenChange={setOpen}>
					<DrawerContent className="px-4 pb-6">
						<DrawerHeader className="px-0">
							<DrawerTitle>{label}</DrawerTitle>
						</DrawerHeader>
						{children}
					</DrawerContent>
				</Drawer>
			</>
		)
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<Tooltip>
				<TooltipTrigger asChild>
					<PopoverTrigger asChild>{button}</PopoverTrigger>
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
			<PopoverContent side="top" align="start" className="w-[22rem] p-3">
				{children}
			</PopoverContent>
		</Popover>
	)
}

function Credit({ children }: { children: ReactNode }) {
	return <p className="mt-2 text-right text-[11px] text-muted-foreground">{children}</p>
}

function KlipyCredit() {
	return (
		<Credit>
			Powered by{' '}
			<a
				href="https://klipy.com"
				target="_blank"
				rel="noopener noreferrer"
				className="font-semibold hover:text-foreground"
			>
				KLIPY
			</a>
		</Credit>
	)
}

function SearchBox({
	value,
	onChange,
	placeholder,
}: {
	value: string
	onChange: (v: string) => void
	placeholder: string
}) {
	return (
		<InputGroup className="mb-2">
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
			<InputGroupInput
				autoFocus
				value={value}
				onChange={e => onChange(e.target.value)}
				placeholder={placeholder}
				aria-label={placeholder}
				maxLength={50}
			/>
			{value && (
				<InputGroupAddon align="inline-end">
					<InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => onChange('')}>
						<X />
					</InputGroupButton>
				</InputGroupAddon>
			)}
		</InputGroup>
	)
}

/** KLIPY results in two masonry columns, loading the next page as the end scrolls into view. */
function KlipyGrid({ type, q, onPick }: { type: KlipyType; q: string; onPick: (r: KlipyResult) => void }) {
	const query = useKlipy(type, q, true)
	const sentinel = useRef<HTMLDivElement>(null)
	const { hasNextPage, isFetchingNextPage, fetchNextPage } = query

	useEffect(() => {
		const el = sentinel.current
		if (!el || !hasNextPage) return
		const io = new IntersectionObserver(entries => {
			if (entries.some(e => e.isIntersecting) && !isFetchingNextPage) fetchNextPage()
		})
		io.observe(el)
		return () => io.disconnect()
	}, [hasNextPage, isFetchingNextPage, fetchNextPage])

	if (query.isError) {
		const problem = query.error instanceof KlipyRequestError ? query.error.problem : 'unavailable'
		return (
			<div
				style={{ height: PANEL_HEIGHT }}
				className="flex flex-col items-center justify-center gap-3 px-4 text-center"
			>
				<p className="text-sm text-muted-foreground">{problemText[problem]}</p>
				{problem !== 'not-configured' && problem !== 'signed-out' && (
					<Button size="sm" variant="outline" onClick={() => query.refetch()}>
						Try again
					</Button>
				)}
			</div>
		)
	}

	const items = query.data?.pages.flatMap(p => p.items) ?? []
	return (
		<div style={{ height: PANEL_HEIGHT }} className="overflow-y-auto pr-1">
			{query.isLoading ? (
				<div className="columns-2 gap-1.5" aria-busy="true">
					{Array.from({ length: 8 }, (_, i) => (
						<Skeleton key={i} className={cn('mb-1.5 rounded-md', i % 3 === 0 ? 'h-28' : 'h-20')} />
					))}
				</div>
			) : items.length === 0 ? (
				<p className="pt-10 text-center text-sm text-muted-foreground">
					Nothing found{q ? ` for “${q}”` : ''}. Try another word.
				</p>
			) : (
				<div className="columns-2 gap-1.5">
					{items.map(r => (
						<button
							key={r.id + r.preview}
							type="button"
							onClick={() => onPick(r)}
							className={cn(
								'mb-1.5 block w-full break-inside-avoid overflow-hidden rounded-md focus-visible:outline-2',
								type === 'gifs' && 'bg-muted',
							)}
							style={{ aspectRatio: `${r.width} / ${r.height}` }}
							title={r.title || undefined}
							aria-label={
								type === 'gifs' ? `Send GIF${r.title ? `: ${r.title}` : ''}` : `Send ${stickerLabel(r.title)}`
							}
						>
							<img src={r.preview} alt="" loading="lazy" className="block h-full w-full object-cover" />
						</button>
					))}
				</div>
			)}
			<div ref={sentinel} className="flex justify-center py-2">
				{isFetchingNextPage && <Spinner />}
			</div>
		</div>
	)
}

export const gifFromResult = (r: KlipyResult): GifMedia => ({
	mp4: r.mp4,
	webp: r.webp,
	still: r.still,
	width: r.width,
	height: r.height,
	alt: r.title.slice(0, 200),
})
export const stickerFromResult = (r: KlipyResult): StickerMedia => ({
	source: 'klipy',
	url: r.webp,
	width: r.width,
	height: r.height,
	alt: r.title.slice(0, 100),
})

/** The GIF button and its search panel (KLIPY). */
export function GifPicker({ onPick, disabled }: { onPick: (gif: GifMedia) => void; disabled?: boolean }) {
	const [open, setOpen] = useState(false)
	const [q, setQ] = useState('')
	const debounced = useDebounced(q)
	return (
		<PickerShell
			label="Send a GIF"
			open={open}
			setOpen={setOpen}
			disabled={disabled}
			icon={
				<span className="rounded border border-current px-1 text-[10px] leading-4 font-extrabold tracking-wide">
					GIF
				</span>
			}
		>
			<SearchBox value={q} onChange={setQ} placeholder="Search GIFs" />
			{open && (
				<KlipyGrid
					type="gifs"
					q={debounced}
					onPick={r => {
						setOpen(false)
						onPick(gifFromResult(r))
					}}
				/>
			)}
			<KlipyCredit />
		</PickerShell>
	)
}

/** The sticker button: the built-in animated pack, plus sticker search through KLIPY. */
export function StickerPicker({ onPick, disabled }: { onPick: (sticker: StickerMedia) => void; disabled?: boolean }) {
	const [open, setOpen] = useState(false)
	const [tab, setTab] = useState('pack')
	const [q, setQ] = useState('')
	const debounced = useDebounced(q)
	const pick = (s: StickerMedia) => {
		setOpen(false)
		onPick(s)
	}
	return (
		<PickerShell label="Send a sticker" open={open} setOpen={setOpen} disabled={disabled} icon={<SmilePlus />}>
			<Tabs value={tab} onValueChange={setTab}>
				<TabsList className="mb-2 w-full">
					<TabsTrigger value="pack">Stickers</TabsTrigger>
					<TabsTrigger value="search">Search</TabsTrigger>
				</TabsList>
				<TabsContent value="pack">
					{open && tab === 'pack' && (
						<div style={{ height: PANEL_HEIGHT }} className="overflow-y-auto pr-1">
							{STICKER_PACK.map(cat => (
								<section key={cat.id} aria-label={cat.label}>
									<p className="my-1 text-xs font-semibold text-muted-foreground">{cat.label}</p>
									<div className="grid grid-cols-6 gap-1">
										{cat.items.map(item => (
											<button
												key={item.codepoint}
												type="button"
												onClick={() => pick(notoSticker(item))}
												className="aspect-square rounded-md p-1 transition-colors hover:bg-accent focus-visible:outline-2"
												title={item.name}
												aria-label={`Send ${stickerLabel(item.name)}`}
											>
												<img
													src={notoSticker(item).url}
													alt=""
													loading="lazy"
													width={44}
													height={44}
													className="h-full w-full object-contain"
												/>
											</button>
										))}
									</div>
								</section>
							))}
						</div>
					)}
					<Credit>
						Animated emoji by Google,{' '}
						<a
							href="https://creativecommons.org/licenses/by/4.0/"
							target="_blank"
							rel="noopener noreferrer"
							className="hover:text-foreground"
						>
							CC BY 4.0
						</a>
					</Credit>
				</TabsContent>
				<TabsContent value="search">
					<SearchBox value={q} onChange={setQ} placeholder="Search stickers" />
					{open && tab === 'search' && (
						<KlipyGrid type="stickers" q={debounced} onPick={r => pick(stickerFromResult(r))} />
					)}
					<KlipyCredit />
				</TabsContent>
			</Tabs>
		</PickerShell>
	)
}

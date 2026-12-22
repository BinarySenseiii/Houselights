import { GifMedia, STICKER_PACK, StickerMedia, notoSticker, stickerLabel } from '@/features/nights/chatMedia'
import { KlipyRequestError, KlipyResult, KlipyType, problemText, useKlipy } from '@/features/nights/useKlipy'
import { ActionIcon, Anchor, Button, Drawer, Loader, Popover, ScrollArea, Skeleton, Tabs, Text, TextInput, Tooltip, UnstyledButton } from '@mantine/core'
import { useDebouncedValue, useMediaQuery } from '@mantine/hooks'
import React, { ReactNode, useEffect, useRef, useState } from 'react'
import { BsEmojiSmile, BsSearch, BsX } from 'react-icons/bs'

const PANEL_HEIGHT = 360

/** A popover on desktop, a bottom sheet on phones: the same panel either way. */
const PickerShell = ({
	label,
	icon,
	opened,
	setOpened,
	disabled,
	children,
}: {
	label: string
	icon: ReactNode
	opened: boolean
	setOpened: (open: boolean) => void
	disabled?: boolean
	children: ReactNode
}) => {
	const phone = useMediaQuery('(max-width: 36em)')
	const button = (
		<Tooltip label={label} withinPortal openDelay={400} disabled={opened}>
			<ActionIcon size={36} variant={opened ? 'light' : 'subtle'} aria-label={label} aria-expanded={opened} disabled={disabled} onClick={() => setOpened(!opened)}>
				{icon}
			</ActionIcon>
		</Tooltip>
	)
	if (phone)
		return (
			<>
				{button}
				<Drawer opened={opened} onClose={() => setOpened(false)} position="bottom" size="70%" title={label} padding="md" withinPortal>
					{children}
				</Drawer>
			</>
		)
	return (
		<Popover opened={opened} onChange={setOpened} position="top-start" width={348} shadow="lg" radius="md" withinPortal trapFocus returnFocus>
			<Popover.Target>{button}</Popover.Target>
			<Popover.Dropdown p="sm" style={{ background: 'var(--rr-raised)', border: '1px solid var(--rr-line)' }}>
				{children}
			</Popover.Dropdown>
		</Popover>
	)
}

const Credit = ({ children }: { children: ReactNode }) => (
	<Text size="xs" color="dimmed" mt={6} align="right">
		{children}
	</Text>
)

const KlipyCredit = () => (
	<Credit>
		Powered by{' '}
		<Anchor href="https://klipy.com" target="_blank" rel="noopener noreferrer" size="xs" color="dimmed" fw={600}>
			KLIPY
		</Anchor>
	</Credit>
)

/** Search box with the search running a moment after typing stops. */
const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
	<TextInput
		data-autofocus
		size="sm"
		icon={<BsSearch size={13} />}
		placeholder={placeholder}
		aria-label={placeholder}
		value={value}
		maxLength={50}
		onChange={e => onChange(e.currentTarget.value)}
		rightSection={
			value ? (
				<ActionIcon size="sm" variant="transparent" aria-label="Clear search" onClick={() => onChange('')}>
					<BsX size={16} />
				</ActionIcon>
			) : null
		}
		mb="xs"
	/>
)

/** KLIPY results in two masonry columns, loading the next page as the end scrolls into view. */
const KlipyGrid = ({ type, q, onPick, height }: { type: KlipyType; q: string; onPick: (r: KlipyResult) => void; height: number }) => {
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
			<div style={{ height }} className="flex flex-col items-center justify-center gap-3 px-4 text-center">
				<Text size="sm" color="dimmed">
					{problemText[problem]}
				</Text>
				{problem !== 'not-configured' && problem !== 'signed-out' && (
					<Button size="xs" variant="light" onClick={() => query.refetch()}>
						Try again
					</Button>
				)}
			</div>
		)
	}

	const items = query.data?.pages.flatMap(p => p.items) ?? []
	return (
		<ScrollArea h={height} type="auto" offsetScrollbars>
			{query.isLoading ? (
				<div className="columns-2 gap-1.5" aria-busy="true">
					{Array.from({ length: 8 }, (_, i) => (
						<Skeleton key={i} height={i % 3 === 0 ? 120 : 90} mb={6} radius="sm" />
					))}
				</div>
			) : items.length === 0 ? (
				<Text size="sm" color="dimmed" align="center" pt="xl">
					Nothing found{q ? ` for “${q}”` : ''}. Try another word.
				</Text>
			) : (
				<div className="columns-2 gap-1.5">
					{items.map(r => (
						<UnstyledButton
							key={r.id + r.preview}
							onClick={() => onPick(r)}
							className="mb-1.5 block w-full overflow-hidden rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500"
							style={{ breakInside: 'avoid', aspectRatio: `${r.width} / ${r.height}`, background: type === 'gifs' ? 'var(--rr-surface)' : 'transparent' }}
							title={r.title || undefined}
							aria-label={type === 'gifs' ? `Send GIF${r.title ? `: ${r.title}` : ''}` : `Send ${stickerLabel(r.title)}`}
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src={r.preview} alt="" loading="lazy" className="block h-full w-full object-cover" />
						</UnstyledButton>
					))}
				</div>
			)}
			<div ref={sentinel} className="flex justify-center py-2">
				{isFetchingNextPage && <Loader size="xs" />}
			</div>
		</ScrollArea>
	)
}

export const gifFromResult = (r: KlipyResult): GifMedia => ({ mp4: r.mp4, webp: r.webp, still: r.still, width: r.width, height: r.height, alt: r.title.slice(0, 200) })

export const stickerFromResult = (r: KlipyResult): StickerMedia => ({ source: 'klipy', url: r.webp, width: r.width, height: r.height, alt: r.title.slice(0, 100) })

/** The GIF button and its search panel. */
export const GifPicker = ({ onPick, disabled }: { onPick: (gif: GifMedia) => void; disabled?: boolean }) => {
	const [opened, setOpened] = useState(false)
	const [q, setQ] = useState('')
	const [debounced] = useDebouncedValue(q, 350)
	return (
		<PickerShell
			label="Send a GIF"
			opened={opened}
			setOpened={setOpened}
			disabled={disabled}
			icon={
				<Text component="span" fw={800} size={11} className="rounded border border-current px-1 leading-4 tracking-wide">
					GIF
				</Text>
			}
		>
			<SearchBox value={q} onChange={setQ} placeholder="Search KLIPY" />
			{opened && (
				<KlipyGrid
					type="gifs"
					q={debounced}
					height={PANEL_HEIGHT}
					onPick={r => {
						setOpened(false)
						onPick(gifFromResult(r))
					}}
				/>
			)}
			<KlipyCredit />
		</PickerShell>
	)
}

/** The built-in animated pack, by category. */
const StickerPack = ({ onPick, height }: { onPick: (s: StickerMedia) => void; height: number }) => (
	<ScrollArea h={height} type="auto" offsetScrollbars>
		{STICKER_PACK.map(cat => (
			<section key={cat.id} aria-label={cat.label}>
				<Text size="xs" color="dimmed" fw={600} mt={4} mb={4}>
					{cat.label}
				</Text>
				<div className="grid grid-cols-6 gap-1">
					{cat.items.map(item => (
						<UnstyledButton
							key={item.codepoint}
							onClick={() => onPick(notoSticker(item))}
							className="aspect-square rounded-md p-1 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500"
							title={item.name}
							aria-label={`Send ${stickerLabel(item.name)}`}
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src={notoSticker(item).url} alt="" loading="lazy" width={44} height={44} className="h-full w-full object-contain" />
						</UnstyledButton>
					))}
				</div>
			</section>
		))}
	</ScrollArea>
)

/** The sticker button: the built-in pack, plus sticker search when KLIPY is set up. */
export const StickerPicker = ({ onPick, disabled }: { onPick: (sticker: StickerMedia) => void; disabled?: boolean }) => {
	const [opened, setOpened] = useState(false)
	const [tab, setTab] = useState<string | null>('pack')
	const [q, setQ] = useState('')
	const [debounced] = useDebouncedValue(q, 350)
	const pick = (s: StickerMedia) => {
		setOpened(false)
		onPick(s)
	}
	return (
		<PickerShell label="Send a sticker" opened={opened} setOpened={setOpened} disabled={disabled} icon={<BsEmojiSmile size={17} />}>
			<Tabs value={tab} onTabChange={setTab} variant="pills" radius="xl">
				<Tabs.List mb="xs">
					<Tabs.Tab value="pack">Stickers</Tabs.Tab>
					<Tabs.Tab value="search">Search</Tabs.Tab>
				</Tabs.List>
				<Tabs.Panel value="pack">
					{opened && tab === 'pack' && <StickerPack onPick={pick} height={PANEL_HEIGHT} />}
					<Credit>
						Animated emoji by Google,{' '}
						<Anchor href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" size="xs" color="dimmed">
							CC BY 4.0
						</Anchor>
					</Credit>
				</Tabs.Panel>
				<Tabs.Panel value="search">
					<SearchBox value={q} onChange={setQ} placeholder="Search KLIPY stickers" />
					{opened && tab === 'search' && <KlipyGrid type="stickers" q={debounced} height={PANEL_HEIGHT - 44} onPick={r => pick(stickerFromResult(r))} />}
					<KlipyCredit />
				</Tabs.Panel>
			</Tabs>
		</PickerShell>
	)
}

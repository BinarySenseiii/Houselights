'use client'

import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react'
import { type PlaybackState } from './playback'
import { createScreeningSync, type SyncPlayer } from './screening-sync'

const FOLLOW_EVERY_MS = 2000

export function useScreeningSync({
	player,
	state,
	serverNow,
	active,
	canControl,
	report,
}: {
	player: RefObject<SyncPlayer | null>
	state: PlaybackState
	serverNow: () => number
	active: boolean
	canControl: boolean
	report: (playing: boolean, position: number) => void
}) {
	const sync = useMemo(() => createScreeningSync(serverNow), [serverNow])
	useEffect(() => sync.configure({ report, canControl }), [sync, report, canControl])
	useEffect(() => {
		sync.attach()
		return () => sync.dispose()
	}, [sync])
	useEffect(() => {
		const hide = () => sync.leaving(true)
		const show = () => sync.leaving(false)
		window.addEventListener('pagehide', hide)
		window.addEventListener('pageshow', show)
		return () => {
			window.removeEventListener('pagehide', hide)
			window.removeEventListener('pageshow', show)
		}
	}, [sync])

	const [blocked, setBlocked] = useState(false)
	const [readyCount, setReadyCount] = useState(0)

	useEffect(() => {
		if (!active) return
		let stopped = false
		const follow = async () => {
			const p = player.current
			if (!p) return
			const result = await sync.follow(p, state)
			if (!stopped) setBlocked(result === 'blocked')
		}
		const first = setTimeout(follow, 0)
		const every = setInterval(follow, FOLLOW_EVERY_MS)
		return () => {
			stopped = true
			clearTimeout(first)
			clearInterval(every)
		}
	}, [player, sync, state, active, readyCount])

	const join = useCallback(async () => {
		const p = player.current
		if (p) setBlocked((await sync.join(p, state)) === 'blocked')
	}, [player, sync, state])

	const onReady = useCallback(() => setReadyCount(n => n + 1), [])

	return { blocked: active && blocked, join, onLocalChange: sync.local, onReady }
}

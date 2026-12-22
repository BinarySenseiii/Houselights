export const LUDO_COLORS = ['red', 'green', 'yellow', 'blue'] as const
export type LudoColor = (typeof LUDO_COLORS)[number]

export const PIECES = 4
export const BASE = -1
export const LAST_TRACK = 50
export const FINISH = 56
export const TRACK_LENGTH = 52

export const START_OFFSET: Record<LudoColor, number> = { red: 0, green: 13, yellow: 26, blue: 39 }
export const SAFE_CELLS: ReadonlySet<number> = new Set([0, 8, 13, 21, 26, 34, 39, 47])

export const colorsFor = (count: number): LudoColor[] => {
	if (count <= 2) return ['red', 'yellow']
	if (count === 3) return ['red', 'green', 'yellow']
	return [...LUDO_COLORS]
}

export const trackCell = (color: LudoColor, progress: number) =>
	progress >= 0 && progress <= LAST_TRACK ? (START_OFFSET[color] + progress) % TRACK_LENGTH : null

export const isSafeProgress = (color: LudoColor, progress: number) => {
	const cell = trackCell(color, progress)
	return cell === null || SAFE_CELLS.has(cell)
}

export type Cell = readonly [row: number, col: number]

export const TRACK: readonly Cell[] = [
	[6, 1],
	[6, 2],
	[6, 3],
	[6, 4],
	[6, 5],
	[5, 6],
	[4, 6],
	[3, 6],
	[2, 6],
	[1, 6],
	[0, 6],
	[0, 7],
	[0, 8],
	[1, 8],
	[2, 8],
	[3, 8],
	[4, 8],
	[5, 8],
	[6, 9],
	[6, 10],
	[6, 11],
	[6, 12],
	[6, 13],
	[6, 14],
	[7, 14],
	[8, 14],
	[8, 13],
	[8, 12],
	[8, 11],
	[8, 10],
	[8, 9],
	[9, 8],
	[10, 8],
	[11, 8],
	[12, 8],
	[13, 8],
	[14, 8],
	[14, 7],
	[14, 6],
	[13, 6],
	[12, 6],
	[11, 6],
	[10, 6],
	[9, 6],
	[8, 5],
	[8, 4],
	[8, 3],
	[8, 2],
	[8, 1],
	[8, 0],
	[7, 0],
	[6, 0],
]

export const HOME_LANE: Record<LudoColor, readonly Cell[]> = {
	red: [
		[7, 1],
		[7, 2],
		[7, 3],
		[7, 4],
		[7, 5],
	],
	green: [
		[1, 7],
		[2, 7],
		[3, 7],
		[4, 7],
		[5, 7],
	],
	yellow: [
		[7, 13],
		[7, 12],
		[7, 11],
		[7, 10],
		[7, 9],
	],
	blue: [
		[13, 7],
		[12, 7],
		[11, 7],
		[10, 7],
		[9, 7],
	],
}

export const BASE_ORIGIN: Record<LudoColor, Cell> = { red: [0, 0], green: [0, 9], yellow: [9, 9], blue: [9, 0] }

export const BASE_SLOTS: Record<LudoColor, readonly Cell[]> = Object.fromEntries(
	LUDO_COLORS.map(color => {
		const [r, c] = BASE_ORIGIN[color]
		return [
			color,
			[
				[r + 1.75, c + 1.75],
				[r + 1.75, c + 3.25],
				[r + 3.25, c + 1.75],
				[r + 3.25, c + 3.25],
			] as Cell[],
		]
	}),
) as Record<LudoColor, Cell[]>

export const FINISH_SPOT: Record<LudoColor, Cell> = {
	red: [7, 6.35],
	green: [6.35, 7],
	yellow: [7, 7.65],
	blue: [7.65, 7],
}

export const cellOf = (color: LudoColor, progress: number, piece: number): Cell => {
	if (progress === BASE) return BASE_SLOTS[color][piece]
	if (progress === FINISH) return FINISH_SPOT[color]
	const cell = trackCell(color, progress)
	if (cell !== null) return TRACK[cell]
	return HOME_LANE[color][progress - LAST_TRACK - 1]
}

export const stepsBetween = (from: number, to: number) => {
	if (from === BASE) return to === BASE ? [] : [0]
	const steps: number[] = []
	for (let p = from + 1; p <= to; p++) steps.push(p)
	return steps
}

export const destination = (progress: number, dice: number) => {
	if (progress === BASE) return dice === 6 ? 0 : null
	if (progress === FINISH) return null
	const next = progress + dice
	return next <= FINISH ? next : null
}

export const distanceHome = (progress: number) => (progress === BASE ? FINISH + 1 : FINISH - progress)

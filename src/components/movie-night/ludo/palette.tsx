import { type LudoColor } from '@/features/ludo/board'

export interface Swatch {
	fill: string
	dark: string
	light: string
	label: string
	shape: string
}

export const SWATCH: Record<LudoColor, Swatch> = {
	red: { fill: '#e5484d', dark: '#9f2227', light: '#fde2e2', label: 'Red', shape: 'circle' },
	green: { fill: '#2fa36b', dark: '#17643f', light: '#d5f2e3', label: 'Green', shape: 'triangle' },
	yellow: { fill: '#f0ac0a', dark: '#94680a', light: '#fdf0c8', label: 'Yellow', shape: 'diamond' },
	blue: { fill: '#3b82e6', dark: '#1d4f99', light: '#dbe8fc', label: 'Blue', shape: 'square' },
}

export function Glyph({ color, size = 1, fill = 'currentColor' }: { color: LudoColor; size?: number; fill?: string }) {
	const s = size
	switch (SWATCH[color].shape) {
		case 'triangle':
			return <path d={`M0 ${-s} L${s * 0.95} ${s * 0.75} L${-s * 0.95} ${s * 0.75} Z`} fill={fill} />
		case 'diamond':
			return <path d={`M0 ${-s} L${s} 0 L0 ${s} L${-s} 0 Z`} fill={fill} />
		case 'square':
			return <rect x={-s * 0.8} y={-s * 0.8} width={s * 1.6} height={s * 1.6} rx={s * 0.2} fill={fill} />
		default:
			return <circle r={s * 0.85} fill={fill} />
	}
}

export function ColorMark({ color, className }: { color: LudoColor; className?: string }) {
	return (
		<svg viewBox="-6 -6 12 12" className={className} aria-hidden>
			<circle r={6} fill={SWATCH[color].fill} />
			<Glyph color={color} size={2.6} fill="white" />
		</svg>
	)
}

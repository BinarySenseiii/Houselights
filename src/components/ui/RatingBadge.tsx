import { Group, Text } from '@mantine/core'
import { BsStarFill } from 'react-icons/bs'

/** Ratings are the one place amber is used, so a glance at a shelf finds them. */
const RatingBadge = ({ value, size = 'sm' }: { value: number | null | undefined; size?: 'xs' | 'sm' | 'md' }) => {
	if (!value) return null
	return (
		<Group spacing={4} noWrap aria-label={`Rated ${value} out of 10`}>
			<BsStarFill size={size === 'md' ? 14 : 11} color="var(--rr-amber)" aria-hidden />
			<Text size={size} fw={600} color="var(--rr-amber)">
				{value.toFixed(1)}
			</Text>
		</Group>
	)
}

export default RatingBadge

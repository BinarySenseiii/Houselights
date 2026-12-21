import { useCountries, useGenreList, useLanguages } from '@/features/discover/api'
import { DiscoverFilters, MAX_RUNTIME, MIN_YEAR } from '@/features/discover/filters'
import { Chip, Group, NumberInput, RangeSlider, SegmentedControl, Select, Skeleton, Slider, Stack, Text } from '@mantine/core'
import React, { ReactNode, useEffect, useState } from 'react'
import EntityPicker from './EntityPicker'

interface FilterPanelProps {
	filters: DiscoverFilters
	onChange: (next: DiscoverFilters) => void
}

const Section = ({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) => (
	<Stack spacing={8}>
		<Group position="apart" noWrap>
			<Text size="sm" fw={700}>
				{title}
			</Text>
			{hint}
		</Group>
		{children}
	</Stack>
)

/** Commits a year only once it's complete (four digits) or the box loses focus, so typing isn't interrupted. */
const YearInput = ({
	label,
	placeholder,
	value,
	onCommit,
}: {
	label: string
	placeholder: string
	value: number | null
	onCommit: (year: number | null) => void
}) => {
	const max = new Date().getFullYear() + 5
	const [text, setText] = useState<number | ''>(value ?? '')
	useEffect(() => setText(value ?? ''), [value])
	const commit = (next: number | '') => {
		const year = next === '' ? null : next
		if (year === null || (year >= MIN_YEAR && year <= max)) {
			if (year !== value) onCommit(year)
		} else setText(value ?? '')
	}
	return (
		<NumberInput
			aria-label={label}
			placeholder={placeholder}
			value={text}
			onChange={next => {
				setText(next)
				if (next === '' || String(next).length === 4) commit(next)
			}}
			onBlur={() => commit(text)}
			hideControls
			size="sm"
		/>
	)
}

const RUNTIME_STEP = 10
const RUNTIME_CEILING = 240

const runtimeLabel = (min: number, max: number) => {
	if (min === 0 && max >= RUNTIME_CEILING) return 'Any length'
	if (max >= RUNTIME_CEILING) return `${min}+ min`
	if (min === 0) return `Up to ${max} min`
	return `${min}–${max} min`
}

/** Every Discover filter. Each change goes straight to the URL; sliders commit when released. */
const FilterPanel = ({ filters, onChange }: FilterPanelProps) => {
	const genres = useGenreList()
	const languages = useLanguages()
	const countries = useCountries()
	const set = (patch: Partial<DiscoverFilters>) => onChange({ ...filters, ...patch })
	const thisYear = new Date().getFullYear()

	// Sliders keep their own position while dragging and only commit on release.
	const [rating, setRating] = useState(filters.minRating ?? 0)
	const [runtime, setRuntime] = useState<[number, number]>([
		filters.runtimeMin ?? 0,
		Math.min(filters.runtimeMax ?? RUNTIME_CEILING, RUNTIME_CEILING),
	])
	useEffect(() => setRating(filters.minRating ?? 0), [filters.minRating])
	useEffect(
		() => setRuntime([filters.runtimeMin ?? 0, Math.min(filters.runtimeMax ?? RUNTIME_CEILING, RUNTIME_CEILING)]),
		[filters.runtimeMin, filters.runtimeMax],
	)

	return (
		<Stack spacing={26}>
			<Section
				title="Genres"
				hint={
					filters.genres.length > 1 ? (
						<SegmentedControl
							size="xs"
							value={filters.genreMode}
							onChange={value => set({ genreMode: value as DiscoverFilters['genreMode'] })}
							data={[
								{ value: 'all', label: 'All of them' },
								{ value: 'any', label: 'Any' },
							]}
							aria-label="Match all or any chosen genre"
						/>
					) : undefined
				}
			>
				{genres.isLoading ? (
					<Skeleton height={120} />
				) : (
					<Chip.Group
						multiple
						value={filters.genres.map(String)}
						onChange={value => set({ genres: value.map(Number) })}
					>
						<Group spacing={6}>
							{genres.data?.map(g => (
								<Chip key={g.id} value={String(g.id)} size="xs" radius="sm" variant="filled">
									{g.name}
								</Chip>
							))}
						</Group>
					</Chip.Group>
				)}
			</Section>

			<Section title="Released">
				<Group grow spacing="xs">
					<YearInput label="From year" placeholder={String(MIN_YEAR)} value={filters.yearFrom} onCommit={yearFrom => set({ yearFrom })} />
					<YearInput label="To year" placeholder={String(thisYear)} value={filters.yearTo} onCommit={yearTo => set({ yearTo })} />
				</Group>
			</Section>

			<Section
				title="Rating"
				hint={
					<Text size="xs" color={rating ? 'var(--rr-amber)' : 'dimmed'} fw={600}>
						{rating ? `${rating}+` : 'Any'}
					</Text>
				}
			>
				<Slider
					aria-label="Minimum TMDB rating"
					min={0}
					max={9}
					step={0.5}
					value={rating}
					onChange={setRating}
					onChangeEnd={value => set({ minRating: value > 0 ? value : null })}
					label={value => (value ? `${value}+` : 'Any')}
					color="yellow"
					size="sm"
				/>
			</Section>

			<Section
				title="Runtime"
				hint={
					<Text size="xs" color="dimmed" fw={600}>
						{runtimeLabel(runtime[0], runtime[1])}
					</Text>
				}
			>
				<RangeSlider
					aria-label="Runtime in minutes"
					min={0}
					max={RUNTIME_CEILING}
					step={RUNTIME_STEP}
					minRange={RUNTIME_STEP}
					value={runtime}
					onChange={setRuntime}
					onChangeEnd={([min, max]) =>
						set({ runtimeMin: min > 0 ? min : null, runtimeMax: max < RUNTIME_CEILING ? Math.min(max, MAX_RUNTIME) : null })
					}
					label={value => `${value} min`}
					size="sm"
				/>
			</Section>

			<Section title="Language and country">
				<Select
					aria-label="Original language"
					placeholder="Any language"
					data={languages.data ?? []}
					value={filters.language}
					onChange={value => set({ language: value })}
					searchable
					clearable
					nothingFound="No such language"
					size="sm"
				/>
				<Select
					aria-label="Country of origin"
					placeholder="Any country"
					data={countries.data ?? []}
					value={filters.country}
					onChange={value => set({ country: value })}
					searchable
					clearable
					nothingFound="No such country"
					size="sm"
				/>
			</Section>

			<Section title="People and studios">
				<EntityPicker
					kind="person"
					label="Starring"
					placeholder="Search actors"
					value={filters.cast}
					onChange={cast => set({ cast })}
				/>
				<EntityPicker
					kind="person"
					label="Made by"
					placeholder="Directors, writers, composers"
					value={filters.crew}
					onChange={crew => set({ crew })}
				/>
				<EntityPicker
					kind="company"
					label="Studio"
					placeholder="Search studios"
					value={filters.companies}
					onChange={companies => set({ companies })}
				/>
			</Section>

			<Section title="Keywords">
				<EntityPicker
					kind="keyword"
					label="About"
					placeholder="Time travel, heist, space…"
					value={filters.keywords}
					onChange={keywords => set({ keywords })}
				/>
			</Section>
		</Stack>
	)
}

export default FilterPanel

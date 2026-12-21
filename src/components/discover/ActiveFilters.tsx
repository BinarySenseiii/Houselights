import { EntityKind, useCountries, useEntityNames, useGenreList, useLanguages } from '@/features/discover/api'
import { DiscoverFilters, EMPTY_FILTERS, countActive } from '@/features/discover/filters'
import { Button, Group, UnstyledButton } from '@mantine/core'
import React from 'react'
import { BsXLg } from 'react-icons/bs'

interface Pill {
	key: string
	label: string
	remove: Partial<DiscoverFilters>
}

const Pill = ({ label, onRemove }: { label: string; onRemove: () => void }) => (
	<UnstyledButton
		onClick={onRemove}
		aria-label={`Remove filter: ${label}`}
		className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm hover:bg-[var(--rr-raised)]"
		style={{ border: '1px solid var(--rr-line)', color: 'var(--rr-text)' }}
	>
		<span>{label}</span>
		<BsXLg size={10} color="var(--rr-muted)" />
	</UnstyledButton>
)

const useNames = (kind: EntityKind, ids: number[]) => useEntityNames(kind, ids).data ?? {}

/** The filters in use, each removable on its own, plus "Clear all". */
const ActiveFilters = ({ filters, onChange }: { filters: DiscoverFilters; onChange: (f: DiscoverFilters) => void }) => {
	const genres = useGenreList().data ?? []
	const languages = useLanguages().data ?? []
	const countries = useCountries().data ?? []
	const cast = useNames('person', filters.cast)
	const crew = useNames('person', filters.crew)
	const companies = useNames('company', filters.companies)
	const keywords = useNames('keyword', filters.keywords)

	if (!countActive(filters)) return null

	const pills: Pill[] = []
	const genreNames = filters.genres.map(id => genres.find(g => g.id === id)?.name ?? `Genre ${id}`)
	filters.genres.forEach((id, i) =>
		pills.push({ key: `g${id}`, label: genreNames[i], remove: { genres: filters.genres.filter(g => g !== id) } }),
	)
	if (filters.yearFrom || filters.yearTo) {
		const label =
			filters.yearFrom && filters.yearTo
				? filters.yearFrom === filters.yearTo
					? `${filters.yearFrom}`
					: `${filters.yearFrom}–${filters.yearTo}`
				: filters.yearFrom
				? `${filters.yearFrom} or later`
				: `${filters.yearTo} or earlier`
		pills.push({ key: 'years', label, remove: { yearFrom: null, yearTo: null } })
	}
	if (filters.minRating !== null) pills.push({ key: 'rating', label: `Rated ${filters.minRating}+`, remove: { minRating: null } })
	if (filters.minVotes !== null || filters.maxVotes !== null) {
		const label =
			filters.maxVotes !== null
				? `${(filters.minVotes ?? 0).toLocaleString()}–${filters.maxVotes.toLocaleString()} votes`
				: `${filters.minVotes?.toLocaleString()}+ votes`
		pills.push({ key: 'votes', label, remove: { minVotes: null, maxVotes: null } })
	}
	if (filters.runtimeMin !== null || filters.runtimeMax !== null) {
		const label =
			filters.runtimeMin !== null && filters.runtimeMax !== null
				? `${filters.runtimeMin}–${filters.runtimeMax} min`
				: filters.runtimeMin !== null
				? `${filters.runtimeMin}+ min`
				: `Up to ${filters.runtimeMax} min`
		pills.push({ key: 'runtime', label, remove: { runtimeMin: null, runtimeMax: null } })
	}
	if (filters.language)
		pills.push({
			key: 'lang',
			label: languages.find(l => l.value === filters.language)?.label ?? filters.language,
			remove: { language: null },
		})
	if (filters.country)
		pills.push({
			key: 'country',
			label: `Made in ${countries.find(c => c.value === filters.country)?.label ?? filters.country}`,
			remove: { country: null },
		})
	const people = (ids: number[], names: Record<number, string>, prefix: string, field: 'cast' | 'crew' | 'companies' | 'keywords') =>
		ids.forEach(id =>
			pills.push({
				key: `${field}${id}`,
				label: `${prefix}${names[id] ?? '…'}`,
				remove: { [field]: ids.filter(x => x !== id) } as Partial<DiscoverFilters>,
			}),
		)
	people(filters.cast, cast, 'With ', 'cast')
	people(filters.crew, crew, 'By ', 'crew')
	people(filters.companies, companies, '', 'companies')
	people(filters.keywords, keywords, 'About ', 'keywords')

	return (
		<Group spacing={8} mb="lg" aria-label="Active filters">
			{pills.map(p => (
				<Pill key={p.key} label={p.label} onRemove={() => onChange({ ...filters, ...p.remove })} />
			))}
			<Button variant="subtle" color="gray" size="xs" onClick={() => onChange({ ...EMPTY_FILTERS, sort: filters.sort })}>
				Clear all
			</Button>
		</Group>
	)
}

export default ActiveFilters

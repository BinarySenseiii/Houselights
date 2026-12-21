import { EntityKind, useEntityNames, useEntitySearch } from '@/features/discover/api'
import { useDebouncedValue } from '@mantine/hooks'
import { Avatar, Group, Loader, MultiSelect, Text } from '@mantine/core'
import React, { forwardRef, useMemo, useRef, useState } from 'react'

interface EntityPickerProps {
	kind: EntityKind
	label: string
	placeholder: string
	value: number[]
	onChange: (ids: number[]) => void
}

interface ItemProps extends React.ComponentPropsWithoutRef<'div'> {
	label: string
	detail?: string
	image?: string | null
}

const Item = forwardRef<HTMLDivElement, ItemProps>(({ label, detail, image, ...others }, ref) => (
	<div ref={ref} {...others}>
		<Group noWrap spacing="sm">
			{image !== undefined && (
				<Avatar src={image} size={28} radius="xl">
					{label.slice(0, 1)}
				</Avatar>
			)}
			<div>
				<Text size="sm">{label}</Text>
				{detail && (
					<Text size="xs" color="dimmed">
						{detail}
					</Text>
				)}
			</div>
		</Group>
	</div>
))
Item.displayName = 'EntityPickerItem'

/** Search TMDB for people, companies or keywords and pick up to ten. Values are TMDB ids. */
const EntityPicker = ({ kind, label, placeholder, value, onChange }: EntityPickerProps) => {
	const [search, setSearch] = useState('')
	const [debounced] = useDebouncedValue(search, 300)
	const results = useEntitySearch(kind, debounced)
	const names = useEntityNames(kind, value)
	// Names of picks made in this session, so a chip keeps its label after the search text changes.
	const picked = useRef<Record<number, string>>({})

	const data = useMemo(() => {
		const options = new Map<string, ItemProps & { value: string }>()
		value.forEach(id => {
			options.set(String(id), { value: String(id), label: picked.current[id] ?? names.data?.[id] ?? 'Loading…' })
		})
		results.data?.forEach(r => {
			if (!options.has(String(r.id))) {
				options.set(String(r.id), {
					value: String(r.id),
					label: r.name,
					detail: r.detail,
					image: kind === 'keyword' ? undefined : r.image,
				})
			}
		})
		return Array.from(options.values())
	}, [value, names.data, results.data, kind])

	return (
		<MultiSelect
			label={label}
			placeholder={value.length ? undefined : placeholder}
			data={data}
			value={value.map(String)}
			onChange={next => {
				next.forEach(id => {
					const option = data.find(o => o.value === id)
					if (option) picked.current[Number(id)] = option.label
				})
				onChange(next.map(Number))
				setSearch('')
			}}
			searchable
			searchValue={search}
			onSearchChange={setSearch}
			// TMDB already ranked the matches; don't filter them again by the typed text.
			filter={(_, selected) => !selected}
			itemComponent={Item}
			nothingFound={debounced.trim().length < 2 ? 'Type at least two letters' : results.isFetching ? 'Searching…' : 'No matches'}
			rightSection={results.isFetching ? <Loader size="xs" color="gray" /> : undefined}
			maxSelectedValues={10}
			clearable
			size="sm"
		/>
	)
}

export default EntityPicker

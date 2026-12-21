import { useAuth } from '@/features/auth/AuthProvider'
import { publishActivity } from '@/features/social/firestore'
import { CollectionFields, createCollection, updateCollection } from '@/features/collections/firestore'
import {
	Collection,
	DESCRIPTION_MAX,
	TITLE_MAX,
	VISIBILITIES,
	VISIBILITY_LABELS,
	Visibility,
	validateTitle,
} from '@/features/collections/types'
import { Button, Group, Modal, Radio, Stack, Text, TextInput, Textarea } from '@mantine/core'
import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

interface CollectionFormModalProps {
	opened: boolean
	onClose: () => void
	/** Edit this collection; leave out to create one. */
	collection?: Collection
	onSaved?: (id: string, fields: CollectionFields) => void
}

const CollectionFormModal = ({ opened, onClose, collection, onSaved }: CollectionFormModalProps) => {
	const { user, profile } = useAuth()
	const [fields, setFields] = useState<CollectionFields>({ title: '', description: '', visibility: 'public' })
	const [error, setError] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)

	useEffect(() => {
		if (!opened) return
		setFields({
			title: collection?.title ?? '',
			description: collection?.description ?? '',
			visibility: collection?.visibility ?? 'public',
		})
		setError(null)
	}, [opened, collection])

	const submit = async (event: React.FormEvent) => {
		event.preventDefault()
		if (!user) return
		const problem = validateTitle(fields.title)
		setError(problem)
		if (problem) return
		setSaving(true)
		try {
			if (collection) {
				await updateCollection(collection.id, fields)
				toast.success('Collection saved')
				onSaved?.(collection.id, fields)
			} else {
				const id = await createCollection(user, profile, fields)
				if (fields.visibility === 'public')
					publishActivity(user, profile, { type: 'collection', subject: fields.title.trim(), href: `/c/${id}` })
				if (onSaved) onSaved(id, fields)
				else toast.success('Collection created')
			}
			onClose()
		} catch (err) {
			console.error(err)
			toast.error('Could not save the collection. Try again.')
		} finally {
			setSaving(false)
		}
	}

	return (
		<Modal opened={opened} onClose={onClose} title={collection ? 'Edit collection' : 'New collection'} centered size="md">
			<form onSubmit={submit}>
				<Stack spacing="md">
					<TextInput
						label="Name"
						placeholder="Rainy Sunday comfort films"
						maxLength={TITLE_MAX}
						value={fields.title}
						onChange={e => {
							const title = e.currentTarget.value
							setFields(f => ({ ...f, title }))
							if (error) setError(null)
						}}
						error={error}
						data-autofocus
					/>
					<Textarea
						label="Description"
						description="Optional. What ties these movies together?"
						autosize
						minRows={2}
						maxRows={5}
						maxLength={DESCRIPTION_MAX}
						value={fields.description}
						onChange={e => {
							const description = e.currentTarget.value
							setFields(f => ({ ...f, description }))
						}}
					/>
					<Radio.Group
						label="Who can see it"
						value={fields.visibility}
						onChange={value => setFields(f => ({ ...f, visibility: value as Visibility }))}
					>
						<Stack spacing={10} mt={6}>
							{VISIBILITIES.map(v => (
								<Radio
									key={v}
									value={v}
									label={
										<div>
											<Text size="sm" fw={600}>
												{VISIBILITY_LABELS[v].label}
											</Text>
											<Text size="xs" color="dimmed">
												{VISIBILITY_LABELS[v].description}
											</Text>
										</div>
									}
								/>
							))}
						</Stack>
					</Radio.Group>
					<Group position="right" mt="xs">
						<Button variant="default" onClick={onClose}>
							Cancel
						</Button>
						<Button type="submit" loading={saving} loaderPosition="center">
							{collection ? 'Save collection' : 'Create collection'}
						</Button>
					</Group>
				</Stack>
			</form>
		</Modal>
	)
}

export default CollectionFormModal

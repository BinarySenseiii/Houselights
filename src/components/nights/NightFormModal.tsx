import { useAuth } from '@/features/auth/AuthProvider'
import { Night, createNight, updateNight } from '@/features/nights/firestore'
import { DEFAULT_NIGHT_TIME, NIGHT_DESCRIPTION_MAX, NIGHT_TITLE_MAX, combineDateTime, splitDateTime, validateNight } from '@/features/nights/logic'
import { ActionIcon, Button, Group, Modal, SimpleGrid, Stack, TextInput, Textarea } from '@mantine/core'
import { DatePickerInput, TimeInput } from '@mantine/dates'
import { useRouter } from 'next/router'
import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { BsCalendar3, BsClock } from 'react-icons/bs'

const startOfToday = () => {
	const d = new Date()
	return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Plans a new movie night, or edits one the user hosts. */
const NightFormModal = ({ opened, onClose, night }: { opened: boolean; onClose: () => void; night?: Night }) => {
	const { user, profile } = useAuth()
	const router = useRouter()
	const [title, setTitle] = useState('')
	const [description, setDescription] = useState('')
	const [day, setDay] = useState<Date | null>(null)
	const [time, setTime] = useState('')
	const timeRef = useRef<HTMLInputElement>(null)
	const [errors, setErrors] = useState<{ title?: string; description?: string; time?: string }>({})
	const [saving, setSaving] = useState(false)

	useEffect(() => {
		if (!opened) return
		setTitle(night?.title ?? '')
		setDescription(night?.description ?? '')
		const parts = splitDateTime(night?.scheduledAt?.toDate() ?? null)
		setDay(parts.day)
		setTime(parts.time)
		setErrors({})
	}, [opened, night])

	const submit = async (e: React.FormEvent) => {
		e.preventDefault()
		if (!user) return
		const scheduledAt = combineDateTime(day, time)
		const next = {
			...validateNight(title, description),
			time: time && !day ? 'Pick a day as well, or clear the time.' : day && !scheduledAt ? 'Enter a time like 20:00.' : undefined,
		}
		setErrors(next)
		if (next.title || next.description || next.time) return
		setSaving(true)
		try {
			const input = { title, description, scheduledAt }
			if (night) {
				await updateNight(night.id, input, night.inviteCode)
				toast.success('Movie night updated')
				onClose()
			} else {
				const id = await createNight(user, profile, input)
				toast.success('Movie night created')
				onClose()
				router.push(`/nights/${id}`)
			}
		} catch (err) {
			console.error(err)
			const denied = (err as { code?: string })?.code === 'permission-denied'
			toast.error(denied ? 'You don’t have permission to save this movie night.' : 'Could not save the movie night. Try again.')
		} finally {
			setSaving(false)
		}
	}

	return (
		<Modal opened={opened} onClose={onClose} title={night ? 'Edit movie night' : 'Plan a movie night'} centered>
			<form onSubmit={submit} noValidate>
				<Stack>
					<TextInput
						label="Name"
						placeholder="Friday horror double bill"
						value={title}
						maxLength={NIGHT_TITLE_MAX}
						onChange={e => {
							const value = e.currentTarget.value
							setTitle(value)
							setErrors(x => ({ ...x, title: undefined }))
						}}
						error={errors.title}
						data-autofocus
					/>
					<SimpleGrid cols={2} spacing="sm" breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
						<DatePickerInput
							label="Day"
							description="Optional for now."
							placeholder="Pick a day"
							value={day}
							onChange={value => {
								setDay(value)
								// A time means nothing without a day, so clearing the day clears both.
								if (!value) setTime('')
								else if (!time) setTime(DEFAULT_NIGHT_TIME)
								setErrors(x => ({ ...x, time: undefined }))
							}}
							minDate={night ? undefined : startOfToday()}
							valueFormat="ddd D MMM YYYY"
							firstDayOfWeek={1}
							clearable
							icon={<BsCalendar3 size={14} />}
							popoverProps={{ withinPortal: true }}
						/>
						<TimeInput
							ref={timeRef}
							label="Start time"
							description="Your local time."
							value={time}
							onChange={e => {
								setTime(e.currentTarget.value)
								setErrors(x => ({ ...x, time: undefined }))
							}}
							error={errors.time}
							rightSection={
								<ActionIcon variant="subtle" onClick={() => timeRef.current?.showPicker?.()} aria-label="Choose a time">
									<BsClock size={14} />
								</ActionIcon>
							}
						/>
					</SimpleGrid>
					<Textarea
						label="Details"
						placeholder="Where you’re meeting, what to bring…"
						autosize
						minRows={2}
						maxLength={NIGHT_DESCRIPTION_MAX}
						value={description}
						onChange={e => {
							const value = e.currentTarget.value
							setDescription(value)
							setErrors(x => ({ ...x, description: undefined }))
						}}
						error={errors.description}
					/>
					<Group position="right">
						<Button variant="default" onClick={onClose} type="button">
							Cancel
						</Button>
						<Button type="submit" loading={saving}>
							{night ? 'Save changes' : 'Create movie night'}
						</Button>
					</Group>
				</Stack>
			</form>
		</Modal>
	)
}

export default NightFormModal

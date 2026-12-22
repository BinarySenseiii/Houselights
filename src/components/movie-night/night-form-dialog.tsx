'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { CalendarDays, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { usePageTransition } from '@/components/layout/page-transition'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/auth-provider'
import {
	DEFAULT_NIGHT_TIME,
	NIGHT_DESCRIPTION_MAX,
	NIGHT_TITLE_MAX,
	combineDateTime,
	splitDateTime,
} from '@/features/movie-night/logic'
import { createNight, nightHref, updateNight, type Night } from '@/features/movie-night/night-repository'

const schema = z.object({
	title: z
		.string()
		.trim()
		.min(1, 'Give the night a name.')
		.max(NIGHT_TITLE_MAX, `Keep the name under ${NIGHT_TITLE_MAX} characters.`),
	description: z.string().trim().max(NIGHT_DESCRIPTION_MAX, `Keep it under ${NIGHT_DESCRIPTION_MAX} characters.`),
	day: z.date().nullable(),
	time: z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time like 20:00.'),
})

type Values = z.infer<typeof schema>

const empty: Values = { title: '', description: '', day: null, time: '' }

/** Plan a new movie night, or edit one you host: name, date and time (both optional), and a note. */
export function NightFormDialog({
	open,
	onOpenChange,
	night,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	night?: Night
}) {
	const { user, profile } = useAuth()
	const { navigate } = usePageTransition()
	const [calendarOpen, setCalendarOpen] = useState(false)
	const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: empty })
	const { errors, isSubmitting } = form.formState
	const day = useWatch({ control: form.control, name: 'day' })

	useEffect(() => {
		if (!open) return
		if (night) {
			const { day: d, time } = splitDateTime(night.scheduledAt?.toDate() ?? null)
			form.reset({ title: night.title, description: night.description, day: d, time })
		} else form.reset(empty)
	}, [open, night, form])

	const onSubmit = form.handleSubmit(async values => {
		if (!user) return
		const scheduledAt = combineDateTime(values.day, values.time)
		try {
			if (night) {
				await updateNight(
					night.id,
					{ title: values.title, description: values.description, scheduledAt },
					night.inviteCode,
				)
				toast.success('Saved')
				onOpenChange(false)
			} else {
				const id = await createNight(user, profile, {
					title: values.title,
					description: values.description,
					scheduledAt,
				})
				onOpenChange(false)
				toast.success('Your movie night is set. Now invite your friends.')
				navigate(nightHref(id))
			}
		} catch (err) {
			console.error(err)
			toast.error(night ? 'Couldn’t save the changes. Try again.' : 'Couldn’t create the movie night. Try again.')
		}
	})

	return (
		<Dialog open={open} onOpenChange={next => !isSubmitting && onOpenChange(next)}>
			<DialogContent className="sm:max-w-lg">
				<form onSubmit={onSubmit} noValidate>
					<DialogHeader>
						<DialogTitle className="font-display text-3xl">
							{night ? 'Edit the night' : 'Plan a movie night'}
						</DialogTitle>
						<DialogDescription>
							{night ? 'Changes show for everyone straight away.' : 'Pick a name now; the date and the film can wait.'}
						</DialogDescription>
					</DialogHeader>
					<FieldGroup className="py-6">
						<Field data-invalid={!!errors.title}>
							<FieldLabel htmlFor="night-title">Name</FieldLabel>
							<Input
								id="night-title"
								placeholder="Friday frights"
								autoComplete="off"
								maxLength={NIGHT_TITLE_MAX}
								aria-invalid={!!errors.title}
								{...form.register('title')}
							/>
							<FieldError errors={[errors.title]} />
						</Field>
						<div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
							<Field>
								<FieldLabel htmlFor="night-day">Day</FieldLabel>
								<Controller
									control={form.control}
									name="day"
									render={({ field }) => (
										<div className="flex gap-1">
											<Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
												<PopoverTrigger asChild>
													<Button
														id="night-day"
														type="button"
														variant="outline"
														className="flex-1 justify-start font-normal"
													>
														<CalendarDays />
														{field.value ? (
															format(field.value, 'EEE d MMM yyyy')
														) : (
															<span className="text-muted-foreground">No date yet</span>
														)}
													</Button>
												</PopoverTrigger>
												<PopoverContent className="w-auto p-0" align="start">
													<Calendar
														mode="single"
														selected={field.value ?? undefined}
														onSelect={value => {
															field.onChange(value ?? null)
															if (value && !form.getValues('time')) form.setValue('time', DEFAULT_NIGHT_TIME)
															setCalendarOpen(false)
														}}
														disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
														autoFocus
													/>
												</PopoverContent>
											</Popover>
											{field.value && (
												<Button
													type="button"
													variant="ghost"
													size="icon"
													aria-label="Clear the date"
													onClick={() => {
														field.onChange(null)
														form.setValue('time', '')
													}}
												>
													<X />
												</Button>
											)}
										</div>
									)}
								/>
							</Field>
							<Field data-invalid={!!errors.time} data-disabled={!day}>
								<FieldLabel htmlFor="night-time">Time</FieldLabel>
								<Input
									id="night-time"
									type="time"
									disabled={!day}
									step={300}
									aria-invalid={!!errors.time}
									{...form.register('time')}
								/>
								<FieldError errors={[errors.time]} />
							</Field>
						</div>
						<Field data-invalid={!!errors.description}>
							<FieldLabel htmlFor="night-description">Note for guests</FieldLabel>
							<Textarea
								id="night-description"
								rows={3}
								placeholder="Bring blankets. Horror theme. Snacks optional, opinions mandatory."
								maxLength={NIGHT_DESCRIPTION_MAX}
								aria-invalid={!!errors.description}
								{...form.register('description')}
							/>
							<FieldDescription>Optional.</FieldDescription>
							<FieldError errors={[errors.description]} />
						</Field>
					</FieldGroup>
					<DialogFooter>
						<Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
							Cancel
						</Button>
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting && <Spinner />}
							{night ? 'Save changes' : 'Create movie night'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}

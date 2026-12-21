import { useAuth } from '@/features/auth/AuthProvider'
import { REPORT_REASONS, ReportInput, ReportReason, submitReport } from '@/features/moderation/firestore'
import { Button, Group, Modal, Radio, Stack, Text, Textarea } from '@mantine/core'
import React, { useState } from 'react'
import toast from 'react-hot-toast'

interface ReportDialogProps {
	opened: boolean
	onClose: () => void
	target: ReportInput
	/** What is being reported, for the title: "review", "comment", "profile"… */
	noun: string
}

const ReportDialog = ({ opened, onClose, target, noun }: ReportDialogProps) => {
	const { user } = useAuth()
	const [reason, setReason] = useState<ReportReason | null>(null)
	const [note, setNote] = useState('')
	const [sending, setSending] = useState(false)

	const send = async () => {
		if (!user || !reason) return
		setSending(true)
		try {
			await submitReport(user, target, reason, note)
			toast.success('Report sent. A moderator will look at it.')
			setReason(null)
			setNote('')
			onClose()
		} catch (err) {
			console.error(err)
			toast.error('Could not send the report. Try again.')
		} finally {
			setSending(false)
		}
	}

	return (
		<Modal opened={opened} onClose={onClose} title={`Report this ${noun}`} centered>
			<Stack spacing="md">
				<Text size="sm" color="dimmed">
					Reports go to ReelRiot’s moderators. The person you report isn’t told who sent it.
				</Text>
				<Radio.Group value={reason ?? ''} onChange={v => setReason(v as ReportReason)} label="What’s wrong?">
					<Stack spacing={10} mt={8}>
						{REPORT_REASONS.map(r => (
							<Radio key={r.value} value={r.value} label={r.label} />
						))}
					</Stack>
				</Radio.Group>
				<Textarea
					label="Anything else"
					description="Optional."
					autosize
					minRows={2}
					maxRows={5}
					maxLength={500}
					value={note}
					onChange={e => setNote(e.currentTarget.value)}
				/>
				<Group position="right">
					<Button variant="default" onClick={onClose}>
						Cancel
					</Button>
					<Button onClick={send} disabled={!reason} loading={sending} loaderPosition="center">
						Send report
					</Button>
				</Group>
			</Stack>
		</Modal>
	)
}

export default ReportDialog

import Meta from '@/components/Seo'
import { timeAgo } from '@/components/social/ActivityItem'
import { EmptyState } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthProvider'
import { REMOVE_LABEL, removeReported } from '@/features/moderation/actions'
import { REPORT_REASONS, Report, openReportsQuery, setReportStatus } from '@/features/moderation/firestore'
import { useIsModerator } from '@/features/moderation/useModerator'
import PageShell from '@/layout/PageShell'
import { Badge, Button, Group, Paper, Skeleton, Stack, Text } from '@mantine/core'
import { onSnapshot } from 'firebase/firestore'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { BsShieldCheck } from 'react-icons/bs'

const reasonLabel = (r: Report['reason']) => REPORT_REASONS.find(x => x.value === r)?.label ?? r

const ReportCard = ({ report }: { report: Report }) => {
	const [busy, setBusy] = useState<'remove' | 'dismiss' | null>(null)
	const act = async (kind: 'remove' | 'dismiss') => {
		setBusy(kind)
		try {
			if (kind === 'remove') await removeReported(report)
			await setReportStatus(report.id, kind === 'remove' ? 'actioned' : 'dismissed')
			toast.success(kind === 'remove' ? 'Removed and closed' : 'Report dismissed')
		} catch (err) {
			console.error(err)
			toast.error('That didn’t work. The content may already be gone; dismiss the report instead.')
			setBusy(null)
		}
	}
	return (
		<Paper p="lg" radius="md" sx={{ background: 'var(--rr-surface)', border: '1px solid var(--rr-line)' }}>
			<Group position="apart" align="flex-start">
				<Group spacing="xs">
					<Badge variant="outline" color="gray" radius="sm">
						{report.targetType}
					</Badge>
					<Text size="sm" fw={600}>
						{reasonLabel(report.reason)}
					</Text>
				</Group>
				{report.createdAt && (
					<Text size="xs" color="dimmed">
						{timeAgo(report.createdAt.toDate())}
					</Text>
				)}
			</Group>
			<Text size="sm" mt="sm" className="whitespace-pre-line break-words" style={{ borderLeft: '2px solid var(--rr-line)', paddingLeft: 12 }}>
				{report.excerpt || '(no text)'}
			</Text>
			{report.note && (
				<Text size="sm" color="dimmed" mt="xs">
					Reporter’s note: {report.note}
				</Text>
			)}
			<Group spacing="xs" mt="md">
				<Button component={Link} href={report.href} variant="default" size="xs" target="_blank">
					Open in context
				</Button>
				<Button color="red" size="xs" onClick={() => act('remove')} loading={busy === 'remove'} disabled={!!busy}>
					{REMOVE_LABEL[report.targetType]}
				</Button>
				<Button variant="subtle" color="gray" size="xs" onClick={() => act('dismiss')} loading={busy === 'dismiss'} disabled={!!busy}>
					Dismiss
				</Button>
			</Group>
		</Paper>
	)
}

export default function ModerationPage() {
	const { user, loading: authLoading } = useAuth()
	const isModerator = useIsModerator()
	const [reports, setReports] = useState<Report[] | null>(null)

	useEffect(() => {
		if (!isModerator) return
		return onSnapshot(
			openReportsQuery(),
			snap =>
				setReports(
					snap.docs
						.map(d => ({ ...(d.data() as Report), id: d.id }))
						.sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0)),
				),
			err => {
				console.error(err)
				setReports([])
			},
		)
	}, [isModerator])

	if (authLoading) return null

	if (!user || !isModerator)
		return (
			<PageShell>
				<Meta title="Moderation" />
				<EmptyState title="Moderators only" body="This page is for ReelRiot’s moderators." />
			</PageShell>
		)

	return (
		<PageShell title="Moderation" description="Open reports, oldest first. Removing content also closes its report.">
			<Meta title="Moderation" />
			{reports === null ? (
				<Skeleton height={140} />
			) : reports.length ? (
				<Stack spacing="md" maw={820}>
					{reports.map(r => (
						<ReportCard key={r.id} report={r} />
					))}
				</Stack>
			) : (
				<EmptyState icon={<BsShieldCheck />} title="Nothing to review" body="New reports appear here as they come in." />
			)}
		</PageShell>
	)
}

import { useAuth } from '@/features/auth/AuthProvider'
import { ReportInput } from '@/features/moderation/firestore'
import { ActionIcon, Menu } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import React, { ReactNode } from 'react'
import { BsFlag, BsThreeDots } from 'react-icons/bs'
import ReportDialog from './ReportDialog'

interface ContentMenuProps {
	label: string
	noun: string
	report?: ReportInput
	/** Extra items, such as Delete or Block. */
	children?: ReactNode
}

/** The "…" menu on a review, reply, discussion or comment. Report is offered on other people's content. */
const ContentMenu = ({ label, noun, report, children }: ContentMenuProps) => {
	const { user } = useAuth()
	const [reporting, { open, close }] = useDisclosure(false)
	const canReport = !!user && !!report && report.targetOwnerUid !== user.uid
	if (!canReport && !children) return null
	return (
		<>
			<Menu position="bottom-end" withinPortal shadow="md" width={200}>
				<Menu.Target>
					<ActionIcon variant="subtle" size="sm" aria-label={label} sx={{ color: 'var(--rr-muted)' }}>
						<BsThreeDots size={15} />
					</ActionIcon>
				</Menu.Target>
				<Menu.Dropdown>
					{children}
					{canReport && (
						<Menu.Item icon={<BsFlag size={13} />} onClick={open}>
							Report {noun}
						</Menu.Item>
					)}
				</Menu.Dropdown>
			</Menu>
			{canReport && report && <ReportDialog opened={reporting} onClose={close} target={report} noun={noun} />}
		</>
	)
}

export default ContentMenu

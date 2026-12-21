import { segmentMentions } from '@/features/community/mentions'
import { Text, TextProps } from '@mantine/core'
import Link from 'next/link'
import React from 'react'

/** Text with @mentions linked to profiles. Line breaks are kept. */
const MentionText = ({ text, ...props }: { text: string } & TextProps) => (
	<Text {...props} className="whitespace-pre-line break-words">
		{segmentMentions(text).map((s, i) =>
			s.type === 'mention' ? (
				<Link key={i} href={`/u/${s.username}`} className="font-semibold no-underline hover:underline" style={{ color: 'var(--rr-chart)' }}>
					{s.value}
				</Link>
			) : (
				<React.Fragment key={i}>{s.value}</React.Fragment>
			),
		)}
	</Text>
)

export default MentionText

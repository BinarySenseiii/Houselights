'use client'

import { Timestamp, onSnapshot } from 'firebase/firestore'
import { useSubscription } from '@/hooks/use-subscription'
import { type InviteInfo } from './invite'
import { inviteDoc } from './night-repository'

/** A night's current invite link, live. `undefined` while loading, `null` when there's none. */
export function useInvite(code: string | null) {
	const invite = useSubscription<InviteInfo | null>(code, emit =>
		onSnapshot(
			inviteDoc(code as string),
			snap => {
				const d = snap.data({ serverTimestamps: 'estimate' })
				emit(
					d
						? {
								code: code as string,
								nightId: String(d.nightId ?? ''),
								title: String(d.title ?? 'Movie night'),
								hostName: String(d.hostName ?? 'Someone'),
								hostUid: String(d.hostUid ?? ''),
								scheduledAt: d.scheduledAt instanceof Timestamp ? d.scheduledAt.toMillis() : null,
								expiresAt: d.expiresAt instanceof Timestamp ? d.expiresAt.toMillis() : 0,
								revoked: !!d.revoked,
							}
						: null,
				)
			},
			() => emit(null),
		),
	)
	return code ? invite : null
}

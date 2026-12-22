import 'server-only'
import { type InviteInfo, isInviteCode } from '@/features/movie-night/invite'

type Value = { stringValue?: string; booleanValue?: boolean; timestampValue?: string; nullValue?: null }

const str = (v?: Value) => v?.stringValue ?? ''
const time = (v?: Value) => (v?.timestampValue ? Date.parse(v.timestampValue) : null)

/**
 * Reads an invite link's preview on the server, so the join page (and the link preview in WhatsApp and other
 * apps) shows the night straight away. The invite is readable by anyone holding its code, so no credentials
 * are needed. Returns null when there's no such invite, and undefined when Firestore couldn't be reached.
 */
export const fetchInvite = async (code: string): Promise<InviteInfo | null | undefined> => {
	const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
	if (!projectId || !isInviteCode(code)) return isInviteCode(code) ? undefined : null
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), 4000)
	try {
		const res = await fetch(
			`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/nightInvites/${code}`,
			{
				signal: controller.signal,
			},
		)
		if (res.status === 404) return null
		if (!res.ok) return undefined
		const { fields = {} } = (await res.json()) as { fields?: Record<string, Value> }
		return {
			code,
			nightId: str(fields.nightId),
			title: str(fields.title) || 'Movie night',
			hostName: str(fields.hostName) || 'Someone',
			hostUid: str(fields.hostUid),
			scheduledAt: time(fields.scheduledAt),
			expiresAt: time(fields.expiresAt) ?? 0,
			revoked: !!fields.revoked?.booleanValue,
		}
	} catch {
		return undefined
	} finally {
		clearTimeout(timer)
	}
}

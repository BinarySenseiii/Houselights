import { NIGHT_MEMBERS_MAX } from './logic'

export type NightRole = 'host' | 'guest' | 'invited' | 'outsider'

export type NightAction =
	| 'see'
	| 'edit'
	| 'delete'
	| 'leave'
	| 'suggest'
	| 'vote'
	| 'chat'
	| 'settle-pick'
	| 'manage-guests'
	| 'manage-invite-link'
	| 'start-screening'
	| 'watch'

interface NightPeople {
	hostUid: string
	members: string[]
	invited: string[]
}

const RULES: Record<NightAction, NightRole[]> = {
	see: ['host', 'guest', 'invited'],
	edit: ['host'],
	delete: ['host'],
	leave: ['guest'],
	suggest: ['host', 'guest'],
	vote: ['host', 'guest'],
	chat: ['host', 'guest'],
	'settle-pick': ['host'],
	'manage-guests': ['host'],
	'manage-invite-link': ['host'],
	'start-screening': ['host'],
	watch: ['host', 'guest'],
}

export const roleIn = (night: NightPeople, uid: string | null | undefined): NightRole => {
	if (!uid) return 'outsider'
	if (night.hostUid === uid) return 'host'
	if (night.members.includes(uid)) return 'guest'
	if (night.invited.includes(uid)) return 'invited'
	return 'outsider'
}

export const isIn = (role: NightRole) => role === 'host' || role === 'guest'

export const can = (role: NightRole, action: NightAction) => RULES[action].includes(role)

export const canControlPlayback = (role: NightRole, everyoneControls: boolean) =>
	role === 'host' || (role === 'guest' && everyoneControls)

export const canRemove = (role: NightRole, item: { addedBy?: string; uid?: string }, uid: string | null | undefined) =>
	role === 'host' || (isIn(role) && !!uid && (item.addedBy ?? item.uid) === uid)

export const countedVotes = <V extends { uid: string }>(night: NightPeople, votes: V[]) =>
	votes.filter(v => isIn(roleIn(night, v.uid)))

export const afkVoters = (night: NightPeople, viewers: { uid: string }[]) =>
	viewers.map(v => v.uid).filter(uid => isIn(roleIn(night, uid)))

export const inviteProblem = (night: NightPeople, uid: string, me: string): string | null => {
	const role = roleIn(night, uid)
	if (isIn(role)) return uid === me ? 'You’re already in this movie night.' : 'They’re already in.'
	if (role === 'invited') return 'They’ve already been invited.'
	if (night.members.length + night.invited.length >= NIGHT_MEMBERS_MAX)
		return `A movie night can have up to ${NIGHT_MEMBERS_MAX} people.`
	return null
}

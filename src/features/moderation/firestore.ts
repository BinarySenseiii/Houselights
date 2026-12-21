import { db } from '@/services/firebase'
import { User } from 'firebase/auth'
import { Timestamp, addDoc, collection, doc, getDoc, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore'

export const REPORT_TARGETS = ['review', 'reply', 'discussion', 'comment', 'profile', 'collection'] as const
export type ReportTarget = (typeof REPORT_TARGETS)[number]

export const REPORT_REASONS = [
	{ value: 'spam', label: 'Spam or advertising' },
	{ value: 'harassment', label: 'Harassment or hate' },
	{ value: 'spoilers', label: 'Unmarked spoilers' },
	{ value: 'inappropriate', label: 'Sexual or violent content' },
	{ value: 'other', label: 'Something else' },
] as const
export type ReportReason = (typeof REPORT_REASONS)[number]['value']

export interface Report {
	id: string
	reporterUid: string
	targetType: ReportTarget
	/** Firestore path of the reported document, e.g. reviews/tt0816692_abc. */
	targetPath: string
	targetOwnerUid: string
	/** Where a moderator opens it in the app. */
	href: string
	excerpt: string
	reason: ReportReason
	note: string
	status: 'open' | 'dismissed' | 'actioned'
	createdAt: Timestamp | null
}

export type ReportInput = Pick<Report, 'targetType' | 'targetPath' | 'targetOwnerUid' | 'href' | 'excerpt'>

export const submitReport = (user: User, input: ReportInput, reason: ReportReason, note: string) =>
	addDoc(collection(db, 'reports'), {
		reporterUid: user.uid,
		...input,
		excerpt: input.excerpt.slice(0, 280),
		reason,
		note: note.trim().slice(0, 500),
		status: 'open',
		createdAt: serverTimestamp(),
	})

export const openReportsQuery = () => query(collection(db, 'reports'), where('status', '==', 'open'), limit(100))

export const setReportStatus = (id: string, status: Report['status']) =>
	updateDoc(doc(db, 'reports', id), { status, resolvedAt: serverTimestamp() })

/** moderators/{uid} exists for moderators. It is created by hand in the Firebase console. */
export const checkModerator = async (uid: string) => {
	try {
		return (await getDoc(doc(db, 'moderators', uid))).exists()
	} catch {
		return false
	}
}

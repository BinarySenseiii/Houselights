import { deleteCollection } from '@/features/collections/firestore'
import { blankComment, deleteDiscussion } from '@/features/community/firestore'
import { profileDoc } from '@/features/profile/firestore'
import { deleteReview } from '@/features/reviews/firestore'
import { db } from '@/services/firebase'
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { Report } from './firestore'

/**
 * What "Remove" does for each kind of content. Threads keep their shape: replies and comments are blanked,
 * a profile loses its bio; reviews, discussions and collections are deleted with what hangs off them.
 */
export const removeReported = async (report: Report) => {
	const parts = report.targetPath.split('/')
	switch (report.targetType) {
		case 'review': {
			const [movieId, uid] = parts[1].split('_')
			return deleteReview(movieId, uid)
		}
		case 'reply':
			return updateDoc(doc(db, report.targetPath), { body: '', deleted: true, updatedAt: serverTimestamp() })
		case 'discussion':
			return deleteDiscussion(parts[1])
		case 'comment':
			return blankComment(parts[1], parts[3])
		case 'collection':
			return deleteCollection(parts[1])
		case 'profile':
			return updateDoc(profileDoc(parts[1]), { bio: '', updatedAt: serverTimestamp() })
	}
}

export const REMOVE_LABEL: Record<Report['targetType'], string> = {
	review: 'Delete review',
	reply: 'Blank reply',
	discussion: 'Delete discussion',
	comment: 'Blank comment',
	collection: 'Delete collection',
	profile: 'Clear bio',
}

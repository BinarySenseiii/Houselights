import { useAuth } from '@/features/auth/AuthProvider'
import { useEffect, useState } from 'react'
import { checkModerator } from './firestore'

export const useIsModerator = () => {
	const { user } = useAuth()
	const [isModerator, setIsModerator] = useState(false)
	useEffect(() => {
		if (!user) return setIsModerator(false)
		let cancelled = false
		checkModerator(user.uid).then(v => !cancelled && setIsModerator(v))
		return () => {
			cancelled = true
		}
	}, [user])
	return isModerator
}

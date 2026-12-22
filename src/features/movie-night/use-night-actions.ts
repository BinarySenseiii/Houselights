'use client'

import { useMemo } from 'react'
import { useAuth } from '@/features/auth/auth-provider'
import { actorFrom } from '@/features/notifications/notification-repository'
import { nightActions, type Me, type Night } from './night-repository'

export function useMe(): Me | null {
	const { user, profile } = useAuth()
	return useMemo(() => (user ? actorFrom(user, profile) : null), [user, profile])
}

export function useNightActions(night: Night | null) {
	const me = useMe()
	return useMemo(() => (night && me ? nightActions(night, me) : null), [night, me])
}

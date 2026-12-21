import { describe, expect, it } from 'vitest'
import { NOTIFICATION_TYPES, PREFERENCE_FOR, normalisePreferences, notificationText } from './types'

describe('notifications', () => {
	it('has a sentence and a preference for every type', () => {
		NOTIFICATION_TYPES.forEach(type => {
			expect(notificationText(type, 'Heat')).toContain('Heat')
			expect(PREFERENCE_FOR[type]).toBeTruthy()
		})
	})
	it('treats missing preferences as on and only false as off', () => {
		expect(normalisePreferences(undefined)).toEqual({ likes: true, replies: true, collections: true })
		expect(normalisePreferences({ likes: false, replies: 'no' })).toEqual({ likes: false, replies: true, collections: true })
	})
})

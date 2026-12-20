import { request, requestActions } from '@/services/api-client'
import { AxiosRequestConfig } from 'axios'
import getConfig from 'next/config'

export const getYtsData = <T>(endpoint: string, config: AxiosRequestConfig = {}) =>
	requestActions.get<T>(request.yts, endpoint, config)

/** The key is only added during server rendering; browsers go through /api/tmdb, which adds it. */
const serverTmdbParams = () => {
	if (typeof window !== 'undefined') return {}
	const key: string | undefined = getConfig()?.serverRuntimeConfig?.tmdbKey
	return key ? { api_key: key } : {}
}

export const getTmdbData = <T>(endpoint: string, config: AxiosRequestConfig = {}) =>
	requestActions.get<T>(request.tmdb, endpoint, {
		...config,
		params: {
			...serverTmdbParams(),
			...config.params,
		},
	})

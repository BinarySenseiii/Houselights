import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'

// YTS moved its API off yts.mx. Docs: https://yts.pw/api
// Override with NEXT_PUBLIC_YTS_API_URL if the mirror changes again.
const YTS_API_BASEURL = process.env.NEXT_PUBLIC_YTS_API_URL || 'https://movies-api.accel.li/api/v2'
const TMDB_API_BASEURL = 'https://api.themoviedb.org/3'

const responseBody = <T>(response: AxiosResponse<T>) => response.data

export const options = {
	headers: { 'content-type': 'application/json' },
}

const createInstance = (baseURL: string, options?: {}) => axios.create({ baseURL, ...options })

export const request = {
	yts: createInstance(YTS_API_BASEURL, options),
	tmdb: createInstance(TMDB_API_BASEURL, options),
}

export const requestActions = {
	get: <T>(instance: AxiosInstance, url: string, config: AxiosRequestConfig = {}) =>
		instance.get<T>(url, config).then(responseBody),

	post: <T>(instance: AxiosInstance, url: string, body: {}) =>
		instance.post<T>(url, body).then(responseBody),
}

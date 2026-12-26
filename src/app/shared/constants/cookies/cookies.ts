export type typeCookie = (typeof cookies)[keyof typeof cookies]

export const cookies = {
	token: 'token',
	refreshToken: 'refreshToken',
	rememberSession: 'rememberSession',
	themeDark: 'themeDark',
	toggleBarCookie: 'toggleBarCookie',
	appearance: 'appearance'
} as const

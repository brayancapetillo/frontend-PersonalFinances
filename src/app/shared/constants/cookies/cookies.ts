export type typeCookie = (typeof cookies)[keyof typeof cookies]

export const cookies = {
	sessionInfo: 'sessionInfo',
	themeDark: 'themeDark',
	toggleBarCookie: 'toggleBarCookie',
	appearance: 'appearance',
	region: 'region',
	firstStepsHidden: 'firstStepsHidden'
} as const

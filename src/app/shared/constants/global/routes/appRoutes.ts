/** Address of every page, for the links and the navigations. */
export const APP_ROUTES = {
	auth: '/auth',
	login: '/auth/login',
	sessionExpired: '/auth/sessionExpired',
	verifyEmail: '/auth/verifyEmail',
	twoFactor: '/auth/twoFactor',
	forgotPassword: '/auth/forgotPassword',
	dashboard: '/dashboard',
	home: '/dashboard/home',
	analytics: '/dashboard/analitycs',
	cards: '/dashboard/cards',
	transactions: '/dashboard/transactions',
	budgets: '/dashboard/budgets',
	goals: '/dashboard/goals',
	settings: '/dashboard/settings'
} as const

import { safeReturnUrl } from './returnUrl'

describe('safeReturnUrl', () => {
	it('should accept the pages of the dashboard, with their parameters', () => {
		for (const url of ['/dashboard', '/dashboard/goals', '/dashboard/settings?section=jobs']) expect(safeReturnUrl(url)).toBe(url)
	})

	it('should send anything else to the dashboard', () => {
		for (const url of [null, '', '//evil.com', 'https://evil.com/dashboard', '/dashboardx', '/auth/login']) {
			expect(safeReturnUrl(url)).withContext(String(url)).toBe('/dashboard')
		}
	})
})

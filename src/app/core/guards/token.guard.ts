import { inject } from '@angular/core'
import { CanActivateFn, Router } from '@angular/router'
import { CookieService } from 'ngx-cookie-service'
// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { cookies } from '@shared/constants/cookies/cookies'

export const tokenGuard: CanActivateFn = () => {
	const cookieService: CookieService = inject(CookieService)
	const router = inject(Router)

	const token: string = cookieService.get(cookies.token)

	if (!token) {
		// TODO: Implement verification token with API
		router.navigate([APP_ROUTES.login])
		return false
	}

	return true
}

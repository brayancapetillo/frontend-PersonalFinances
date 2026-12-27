// - Angular Imports
import { inject } from '@angular/core'
import { ActivatedRouteSnapshot, CanActivateFn, Router, UrlTree } from '@angular/router'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'

// - Util's Imports
import { safeReturnUrl } from '@shared/utils/navigation/returnUrl'

/**
 * Keeps out of the sign in screen whoever already has a session.
 *
 * @param {ActivatedRouteSnapshot} route - Route being opened, which may say where the user was going.
 * @returns {boolean | UrlTree}
 */
export const guestGuard: CanActivateFn = (route: ActivatedRouteSnapshot): boolean | UrlTree => {
	const router: Router = inject(Router)

	return inject(TokenService).hasSession ? router.parseUrl(safeReturnUrl(route.queryParamMap.get('returnUrl'))) : true
}

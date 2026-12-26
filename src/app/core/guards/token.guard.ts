// - Angular Imports
import { inject } from '@angular/core'
import { ActivatedRouteSnapshot, CanActivateFn, RouterStateSnapshot, UrlTree } from '@angular/router'
import { catchError, map, Observable, of } from 'rxjs'

// - Service's Imports
import { SessionService } from '@core/services/auth/session/session.service'
import { TokenService } from '@core/services/auth/token/token.service'

/**
 * Lets in only whoever has a session, renewing it first when it is about time.
 *
 * Whoever does not have one is sent to sign in, and the page they wanted goes
 * with them so they can be taken there afterwards.
 *
 * @param {ActivatedRouteSnapshot} _route - Route being opened.
 * @param {RouterStateSnapshot} state - Where the user is going.
 * @returns {boolean | UrlTree | Observable<boolean | UrlTree>}
 */
export const tokenGuard: CanActivateFn = (
	_route: ActivatedRouteSnapshot,
	state: RouterStateSnapshot
): boolean | UrlTree | Observable<boolean | UrlTree> => {
	const tokenService: TokenService = inject(TokenService)
	const sessionService: SessionService = inject(SessionService)

	if (tokenService.hasAccess) return true
	if (!tokenService.hasSession) return sessionService.end(state.url)

	return sessionService.renew().pipe(
		map(() => true),
		// With the server down the page opens anyway, and says by itself that it could not load
		catchError((error: unknown) => of(sessionService.isRejection(error) ? sessionService.end(state.url) : true))
	)
}

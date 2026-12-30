// - Angular Imports
import { inject } from '@angular/core'
import { ActivatedRouteSnapshot, CanActivateFn, RouterStateSnapshot, UrlTree } from '@angular/router'
import { catchError, from, map, Observable, of, switchMap } from 'rxjs'

// - Service's Imports
import { SessionService } from '@core/services/auth/session/session.service'
import { TokenService } from '@core/services/auth/token/token.service'
import { ConnectionService } from '@core/services/offline/connection.service'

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
	const connection: ConnectionService = inject(ConnectionService)

	if (tokenService.hasAccess) return true
	if (!tokenService.hasSession) return sessionService.end(state.url)

	const renewal = (): Observable<boolean | UrlTree> =>
		sessionService.renew().pipe(
			map(() => true),
			// If the server goes away right now the page opens anyway, with the copy of this device
			catchError((error: unknown) => of(sessionService.isRejection(error) ? sessionService.end(state.url) : true))
		)

	if (connection.isOnline) return renewal()

	// With the server off there is nothing to renew: the copy of this device is what opens
	return from(connection.ready()).pipe(switchMap((isOnline: boolean) => (isOnline ? renewal() : of(true))))
}

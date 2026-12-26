// - Angular Imports
import { inject } from '@angular/core'
import { ActivatedRouteSnapshot, CanDeactivateFn, RouterStateSnapshot } from '@angular/router'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Service's Imports
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'

/**
 * Asks before leaving a page with unsaved changes.
 *
 * When only the parameters change the page stays, so what is at risk is the
 * open section and not the whole page.
 *
 * Going to the sign in screen is never stopped: signing out has already asked,
 * and with an expired session there is no way to save what would be kept.
 *
 * @param {unknown} _component - The page, which is not needed: the forms report by themselves.
 * @param {ActivatedRouteSnapshot} _route - Its route.
 * @param {RouterStateSnapshot} current - Where the user is.
 * @param {RouterStateSnapshot} next - Where they are going.
 * @returns {boolean | Promise<boolean>}
 */
export const unsavedChangesGuard: CanDeactivateFn<unknown> = (
	_component: unknown,
	_route: ActivatedRouteSnapshot,
	current: RouterStateSnapshot,
	next: RouterStateSnapshot
): boolean | Promise<boolean> => {
	if (next.url.startsWith(APP_ROUTES.auth)) return true

	const isSamePage: boolean = current.url.split('?')[0] === next.url.split('?')[0]

	return inject(UnsavedChangesService).canLeave(isSamePage ? 'section' : 'page')
}

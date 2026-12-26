// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { Router } from '@angular/router'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { cookies } from '@shared/constants/cookies/cookies'

// - Service's Imports
import { ProfileService } from '@core/services/api/user/profile.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { UserService } from '@core/services/auth/user/user.service'
import { CookieService } from 'ngx-cookie-service'

/**
 * Paths a token cookie may have been stored under. The refresh used to write
 * them without a path, which leaves them on `/dashboard`, and a cookie can only
 * be deleted from the path it was written on.
 */
const TOKEN_PATHS: readonly string[] = ['/', APP_ROUTES.dashboard]

/**
 * Ends the session. Shared by the sidebar and the settings screen, so both
 * leave the application in the same state.
 */
@Injectable({
	providedIn: 'root'
})
export class SessionService {
	//+===================== SERVICES =====================+\\
	private readonly cookieService: CookieService = inject(CookieService)
	private readonly profileService: ProfileService = inject(ProfileService)
	private readonly userService: UserService = inject(UserService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly router: Router = inject(Router)

	/**
	 * Drops the tokens and everything known about the user, then goes to the
	 * sign in screen. Theme and sidebar preferences belong to the browser, so
	 * they stay.
	 *
	 * It asks first when there are unsaved changes: once the tokens are gone
	 * there is no going back.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async signOut(): Promise<void> {
		if (!(await this.unsavedChanges.canLeave())) return

		for (const path of TOKEN_PATHS) {
			this.cookieService.delete(cookies.token, path)
			this.cookieService.delete(cookies.refreshToken, path)
		}

		this.userService.setUser = { id: 0, name: '' }
		this.profileService.clear()

		this.router.navigate([APP_ROUTES.login])
	}
}

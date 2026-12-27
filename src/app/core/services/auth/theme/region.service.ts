// - Angular Imports
import { DOCUMENT } from '@angular/common'
import { inject, Injectable } from '@angular/core'
import { CookieService } from 'ngx-cookie-service'

// - Constant's Imports
import { cookies } from '@shared/constants/cookies/cookies'
import { APP_REGION } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { region } from '@shared/interfaces/region/region'

/**
 * Language and currency of the application.
 *
 * The texts are put in their place when the application starts, so a change
 * loads the page again instead of keeping every text alive to replace it.
 */
@Injectable({
	providedIn: 'root'
})
export class RegionService {
	//+===================== SERVICES =====================+\\
	private readonly cookieService: CookieService = inject(CookieService)
	private readonly document: Document = inject(DOCUMENT)

	/**
	 * Saves a change and loads the page again with it.
	 *
	 * @public
	 * @param {Partial<region>} changes - Preferences to change.
	 * @returns {void}
	 */
	public update(changes: Partial<region>): void {
		this.cookieService.set(cookies.region, JSON.stringify({ ...APP_REGION, ...changes }), { path: '/', expires: 365 })
		this.document.location.reload()
	}
}

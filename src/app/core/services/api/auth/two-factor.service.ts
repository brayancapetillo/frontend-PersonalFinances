// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of, switchMap } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { disableTwoFactor, twoFactorSetup } from '@shared/interfaces/dtos/auth/twoFactor.dto'

// - Service's Imports
import { ErrorHandlerService } from '@core/services/api/http/error/error-handler.service'
import { ProfileService } from '@core/services/api/user/profile.service'

/**
 * Turns the two-step verification of the signed in user on and off. Whether it
 * is on is part of the profile, which is read again after each change.
 */
@Injectable({
	providedIn: 'root'
})
export class TwoFactorService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly profileService: ProfileService = inject(ProfileService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlTwoFactor: string = `${environment.urlApiPersonalFinances}twoFactor`

	/**
	 * Asks for a secret for the authenticator app. Nothing changes until its
	 * first code is sent.
	 *
	 * @public
	 * @param {string} password - Password of the user.
	 * @returns {Observable<twoFactorSetup | null>} Null when the request fails.
	 */
	public setup(password: string): Observable<twoFactorSetup | null> {
		return this.http.post<successResponse<twoFactorSetup>>(`${this.generalUrlTwoFactor}/setup`, { password }).pipe(
			map((response: successResponse<twoFactorSetup>) => response.data),
			catchError((error: unknown) => this.fail(error, null))
		)
	}

	/**
	 * Turns the verification on.
	 *
	 * @public
	 * @param {string} code - First code of the app.
	 * @returns {Observable<string[]>} The recovery codes, which cannot be read again. Empty when the request fails.
	 */
	public enable(code: string): Observable<string[]> {
		return this.http.post<successResponse<{ recoveryCodes: string[] }>>(`${this.generalUrlTwoFactor}/enable`, { code }).pipe(
			switchMap(({ data }: successResponse<{ recoveryCodes: string[] }>) => this.profileService.load().pipe(map(() => data.recoveryCodes))),
			catchError((error: unknown) => this.fail(error, []))
		)
	}

	/**
	 * Turns the verification off.
	 *
	 * @public
	 * @param {disableTwoFactor} data - The password and a code.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public disable(data: disableTwoFactor): Observable<boolean> {
		return this.http.post<successResponse<null>>(`${this.generalUrlTwoFactor}/disable`, data).pipe(
			switchMap(() => this.profileService.load().pipe(map(() => true))),
			catchError((error: unknown) => this.fail(error, false))
		)
	}

	/**
	 * Says what went wrong and answers with something harmless.
	 *
	 * @private
	 * @param {unknown} error - What the request failed with.
	 * @param {T} fallback - What to answer instead.
	 * @returns {Observable<T>}
	 */
	private fail<T>(error: unknown, fallback: T): Observable<T> {
		this.errorHandleService.errorHandleHttp('error', error, 'twoFactor')

		return of(fallback)
	}
}

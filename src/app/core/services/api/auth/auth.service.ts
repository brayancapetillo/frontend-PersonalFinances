// - Core Angular Imports
import { environment } from '../../../../../environments/environment'
import { inject, Injectable } from '@angular/core'
import { Observable } from 'rxjs'

// - HTTP's Imports
import { HttpClient } from '@angular/common/http'

// - Interface's Imports
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { resetPasswordDTO } from '@shared/interfaces/dtos/auth/accountLink.dto'
import { signUpDTO, signUpResultDTO } from '@shared/interfaces/dtos/auth/signUp.dto'
import { signInDTO } from '@shared/interfaces/dtos/auth/signIn.dto'
import { signInTwoFactorDTO, twoFactorChallengeDTO } from '@shared/interfaces/dtos/auth/twoFactor.dto'

@Injectable({
	providedIn: 'root'
})
export class AuthService {
	private http: HttpClient = inject(HttpClient)

	private generalUrlAuth: string = `${environment.urlApiPersonalFinances}auth`

	public signUp(data: signUpDTO): Observable<successResponse<signUpResultDTO>> {
		return this.http.post<successResponse<signUpResultDTO>>(`${this.generalUrlAuth}/signUp`, data)
	}

	/**
	 * Signs in with a password.
	 *
	 * @public
	 * @param {signInDTO} data - The credentials.
	 * @returns {Observable<successResponse<sessionDTO | twoFactorChallengeDTO>>} The session or, with the two-step verification on, what to come back with the code.
	 */
	public signIn(data: signInDTO): Observable<successResponse<sessionDTO | twoFactorChallengeDTO>> {
		return this.http.post<successResponse<sessionDTO | twoFactorChallengeDTO>>(`${this.generalUrlAuth}/signIn`, data)
	}

	/**
	 * Finishes signing in with a code.
	 *
	 * @public
	 * @param {signInTwoFactorDTO} data - Proof of the first step and the code.
	 * @returns {Observable<successResponse<sessionDTO>>}
	 */
	public signInTwoFactor(data: signInTwoFactorDTO): Observable<successResponse<sessionDTO>> {
		return this.http.post<successResponse<sessionDTO>>(`${this.generalUrlAuth}/signInTwoFactor`, data)
	}

	/**
	 * Renews the session with its cookie, which the browser sends by itself.
	 *
	 * @public
	 * @returns {Observable<successResponse<sessionDTO>>}
	 */
	public refreshToken(): Observable<successResponse<sessionDTO>> {
		return this.http.post<successResponse<sessionDTO>>(`${this.generalUrlAuth}/refreshToken`, null)
	}

	/**
	 * Deletes the cookie of the session.
	 *
	 * @public
	 * @returns {Observable<successResponse<null>>}
	 */
	public signOut(): Observable<successResponse<null>> {
		return this.http.post<successResponse<null>>(`${this.generalUrlAuth}/signOut`, null)
	}

	/**
	 * Asks for another link to confirm an email. The answer never says whether
	 * the account exists.
	 *
	 * @public
	 * @param {string} email - Email of the account.
	 * @returns {Observable<successResponse<null>>}
	 */
	public resendVerification(email: string): Observable<successResponse<null>> {
		return this.http.post<successResponse<null>>(`${this.generalUrlAuth}/resendVerification`, { email })
	}

	/**
	 * Confirms an email.
	 *
	 * @public
	 * @param {string} token - Token that came in the link.
	 * @returns {Observable<successResponse<null>>}
	 */
	public verifyEmail(token: string): Observable<successResponse<null>> {
		return this.http.post<successResponse<null>>(`${this.generalUrlAuth}/verifyEmail`, { token })
	}

	/**
	 * Asks for the link that recovers a password. The answer never says whether
	 * the account exists.
	 *
	 * @public
	 * @param {string} email - Email of the account.
	 * @returns {Observable<successResponse<null>>}
	 */
	public forgotPassword(email: string): Observable<successResponse<null>> {
		return this.http.post<successResponse<null>>(`${this.generalUrlAuth}/forgotPassword`, { email })
	}

	/**
	 * Sets a new password with the link that came by email.
	 *
	 * @public
	 * @param {resetPasswordDTO} data - Token of the link and the new password.
	 * @returns {Observable<successResponse<null>>}
	 */
	public resetPassword(data: resetPasswordDTO): Observable<successResponse<null>> {
		return this.http.post<successResponse<null>>(`${this.generalUrlAuth}/resetPassword`, data)
	}
}

// - Core Angular Imports
import { environment } from '../../../../../environments/environment'
import { inject, Injectable } from '@angular/core'
import { Observable } from 'rxjs'

// - HTTP's Imports
import { HttpClient } from '@angular/common/http'

// - Interface's Imports
import { refreshTokenDTO, tokenSummary } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { resetPasswordDTO } from '@shared/interfaces/dtos/auth/accountLink.dto'
import { signUpDTO, signUpResultDTO } from '@shared/interfaces/dtos/auth/signUp.dto'
import { signInDTO } from '@shared/interfaces/dtos/auth/signIn.dto'

@Injectable({
	providedIn: 'root'
})
export class AuthService {
	private http: HttpClient = inject(HttpClient)

	private generalUrlAuth: string = `${environment.urlApiPersonalFinances}auth`

	public signUp(data: signUpDTO): Observable<successResponse<signUpResultDTO>> {
		return this.http.post<successResponse<signUpResultDTO>>(`${this.generalUrlAuth}/signUp`, data)
	}

	public signIn(data: signInDTO): Observable<successResponse<tokenSummary>> {
		return this.http.post<successResponse<tokenSummary>>(`${this.generalUrlAuth}/signIn`, data)
	}

	public refreshToken(data: refreshTokenDTO): Observable<successResponse<tokenSummary>> {
		return this.http.post<successResponse<tokenSummary>>(`${this.generalUrlAuth}/refreshToken`, data)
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

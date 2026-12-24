// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { BehaviorSubject, catchError, map, Observable, of, tap } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { changePassword, sexOption, updateProfile, userProfile } from '@shared/interfaces/dtos/user/profile.dto'
import { successResponse } from '@shared/interfaces/api/successResponse'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * The signed in user's profile, shared by the settings screen, the navbar and
 * the sidebar.
 *
 * It is kept here rather than read from the access token because the token is
 * a snapshot of the moment the user signed in: after a rename it would keep
 * showing the old name until the next sign in.
 */
@Injectable({
	providedIn: 'root'
})
export class ProfileService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlUser: string = `${environment.urlApiPersonalFinances}user`

	//+===================== SUBJECTS =====================+\\
	private readonly profile$: BehaviorSubject<userProfile | null> = new BehaviorSubject<userProfile | null>(null)
	private readonly loadFailed$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false)

	/**
	 * The profile, or null while it has not been loaded.
	 *
	 * @public
	 * @returns {Observable<userProfile | null>}
	 */
	public get profile(): Observable<userProfile | null> {
		return this.profile$.asObservable()
	}

	/**
	 * Whether the last attempt to read the profile failed, so a screen can tell
	 * "still loading" from "it is not coming".
	 *
	 * @public
	 * @returns {Observable<boolean>}
	 */
	public get loadFailed(): Observable<boolean> {
		return this.loadFailed$.asObservable()
	}

	/**
	 * Reads the profile and shares it with everyone listening.
	 *
	 * @public
	 * @returns {Observable<boolean>} False when the request fails.
	 */
	public load(): Observable<boolean> {
		this.loadFailed$.next(false)

		return this.http.get<successResponse<userProfile>>(`${this.generalUrlUser}/profile`).pipe(
			tap((response: successResponse<userProfile>) => this.profile$.next(response.data)),
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getProfile')
				this.loadFailed$.next(true)
				return of(false)
			})
		)
	}

	/**
	 * Saves the profile and shares the saved version.
	 *
	 * @public
	 * @param {updateProfile} profile - The new values.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public update(profile: updateProfile): Observable<boolean> {
		return this.http.put<successResponse<userProfile>>(`${this.generalUrlUser}/profile`, profile).pipe(
			tap((response: successResponse<userProfile>) => this.profile$.next(response.data)),
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'updateProfile')
				return of(false)
			})
		)
	}

	/**
	 * Changes the picture, or removes it, and shares the result.
	 *
	 * @public
	 * @param {string | null} photo - The picture as a data URL, or null to remove it.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public updatePhoto(photo: string | null): Observable<boolean> {
		return this.http.put<successResponse<userProfile>>(`${this.generalUrlUser}/photo`, { photo: photo }).pipe(
			tap((response: successResponse<userProfile>) => this.profile$.next(response.data)),
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'updatePhoto')
				return of(false)
			})
		)
	}

	/**
	 * The options of the sex field.
	 *
	 * @public
	 * @returns {Observable<sexOption[]>} An empty list when the request fails.
	 */
	public getSexes(): Observable<sexOption[]> {
		return this.http.get<successResponse<sexOption[]>>(`${this.generalUrlUser}/sexes`).pipe(
			map((response: successResponse<sexOption[]>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getSexes')
				return of([] as sexOption[])
			})
		)
	}

	/**
	 * Changes the password.
	 *
	 * @public
	 * @param {changePassword} passwords - The current password and the new one.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public changePassword(passwords: changePassword): Observable<boolean> {
		return this.http.put<successResponse<null>>(`${this.generalUrlUser}/password`, passwords).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'changePassword')
				return of(false)
			})
		)
	}

	/**
	 * Forgets the profile, so the next user to sign in never sees this one.
	 *
	 * @public
	 * @returns {void}
	 */
	public clear(): void {
		this.profile$.next(null)
	}
}

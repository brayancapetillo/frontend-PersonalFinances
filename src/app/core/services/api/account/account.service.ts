// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { registerAccountDTO } from '@shared/interfaces/dtos/account/registerAccountDTO'
import { updateAccountDTO } from '@shared/interfaces/dtos/account/updateAccountDTO'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * Write access to the signed in user's accounts.
 *
 * Reading the whole list lives in UserAPIService, which is where the API puts
 * it (`GET /user/:idUser/accounts`); this service covers creating, changing
 * and removing a single one.
 *
 * Imports the base environment rather than environment.development:
 * angular.json swaps the file for development builds, so importing the
 * development one directly would leave production pointing at localhost.
 */
@Injectable({
	providedIn: 'root'
})
export class AccountService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlAccount: string = `${environment.urlApiPersonalFinances}account`

	/**
	 * Registers a new account.
	 *
	 * @public
	 * @param {registerAccountDTO} account - Payload for the new account.
	 * @returns {Observable<successResponse<Account>>}
	 */
	public registerAccount(account: registerAccountDTO): Observable<successResponse<Account>> {
		return this.http.post<successResponse<Account>>(this.generalUrlAccount, account).pipe(
			map((response: successResponse<Account>) => response),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'registerAccount')
				return of({ success: false, message: 'error desconocido', data: {} as Account })
			})
		)
	}

	/**
	 * Changes an account.
	 *
	 * @public
	 * @param {number} idAccount - Identifier of the account to change.
	 * @param {updateAccountDTO} changes - Only what is different: the balance also moves with every transaction.
	 * @returns {Observable<boolean>} False when the request failed.
	 */
	public updateAccount(idAccount: number, changes: updateAccountDTO): Observable<boolean> {
		return this.http.put<successResponse<Account>>(`${this.generalUrlAccount}/${idAccount}`, changes).pipe(
			map((response: successResponse<Account>) => response.success),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'updateAccount')
				return of(false)
			})
		)
	}

	/**
	 * Removes an account.
	 *
	 * The API answers 204 with no body, so any successful response counts as
	 * done; reading `success` off an empty body would throw. The server checks
	 * that the account belongs to the caller before deleting it.
	 *
	 * @public
	 * @param {number} idAccount - Identifier of the account to remove.
	 * @returns {Observable<boolean>} False when the request failed.
	 */
	public deleteAccount(idAccount: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlAccount}/${idAccount}`).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteAccount')
				return of(false)
			})
		)
	}
}

// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * Read access to the signed in user's own data.
 *
 * Imports the base environment rather than environment.development:
 * angular.json swaps the file for development builds, so importing the
 * development one directly would leave production pointing at localhost.
 */
@Injectable({
	providedIn: 'root'
})
export class UserAPIService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlUser: string = `${environment.urlApiPersonalFinances}user`

	/**
	 * Every account belonging to a user: debit, credit and cash.
	 *
	 * The API includes the bank and accountType relations, which is what lets
	 * the dashboard tell a credit card from a debit account and derive the
	 * balance, the debt and each card's billing cycle without another request.
	 *
	 * @public
	 * @param {number} idUser - Identifier of the signed in user.
	 * @returns {Observable<Account[]>} An empty list when the request fails.
	 */
	public getAccountsUser(idUser: number): Observable<Account[]> {
		return this.http.get<successResponse<Account[]>>(`${this.generalUrlUser}/${idUser}/accounts`).pipe(
			map((response: successResponse<Account[]>) => {
				if (!response.success) {
					throw new Error('Error to get all accounts of user')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getAccountsUser')
				return of([])
			})
		)
	}
}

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

// - Util's Imports
import { nextMonthly } from '@shared/utils/date/schedule'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * A card with the next of its dates instead of the ones it was given.
 *
 * @param {Account} account - Account as the API gives it.
 * @returns {Account}
 */
const withNextDates = (account: Account): Account =>
	account.cutOffDate || account.paymentDueDate
		? { ...account, cutOffDate: nextMonthly(account.cutOffDate), paymentDueDate: nextMonthly(account.paymentDueDate) }
		: account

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
	 * The accounts in use of a user: debit, credit and cash.
	 *
	 * @public
	 * @param {number} idUser - Identifier of the signed in user.
	 * @returns {Observable<Account[]>} An empty list when the request fails.
	 */
	public getAccountsUser(idUser: number): Observable<Account[]> {
		return this.getEveryAccount(idUser).pipe(map((accounts: Account[]) => accounts.filter((account: Account) => !account.isArchived)))
	}

	/**
	 * Every account belonging to a user, with the archived ones.
	 *
	 * The API includes the bank and accountType relations, which is what lets
	 * the dashboard tell a credit card from a debit account and derive the
	 * balance, the debt and each card's billing cycle without another request.
	 *
	 * A card is given its dates once: here they already are the next ones.
	 *
	 * @public
	 * @param {number} idUser - Identifier of the signed in user.
	 * @returns {Observable<Account[]>} An empty list when the request fails.
	 */
	public getEveryAccount(idUser: number): Observable<Account[]> {
		return this.http.get<successResponse<Account[]>>(`${this.generalUrlUser}/${idUser}/accounts`).pipe(
			map((response: successResponse<Account[]>) => {
				if (!response.success) {
					throw new Error('Error to get all accounts of user')
				}
				return response.data.map(withNextDates)
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getAccountsUser')
				return of([])
			})
		)
	}
}

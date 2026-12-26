// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient, HttpParams } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { saveTransfer, transferListItem } from '@shared/interfaces/dtos/transfer/transfer'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * Money moved between two accounts of the signed in user, the payment of a
 * credit card included. It is neither income nor expense, so it lives apart
 * from the transactions.
 */
@Injectable({
	providedIn: 'root'
})
export class TransferService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlTransfer: string = `${environment.urlApiPersonalFinances}transfer`

	/**
	 * Transfers of the signed in user within a period, newest first.
	 *
	 * @public
	 * @param {periodRange} period - Range to look in.
	 * @param {number} limit - How many rows to return.
	 * @returns {Observable<transferListItem[]>} An empty list when the request fails.
	 */
	public getTransfers(period: periodRange, limit: number): Observable<transferListItem[]> {
		const params: HttpParams = new HttpParams().set('from', period.from.toISOString()).set('to', period.to.toISOString()).set('limit', limit)

		return this.http.get<successResponse<transferListItem[]>>(this.generalUrlTransfer, { params }).pipe(
			map((response: successResponse<transferListItem[]>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getTransfers')
				return of([])
			})
		)
	}

	/**
	 * Moves money between two accounts.
	 *
	 * @public
	 * @param {saveTransfer} transfer - What the user decided.
	 * @returns {Observable<transferListItem | null>} The transfer, or null when it was refused.
	 */
	public createTransfer(transfer: saveTransfer): Observable<transferListItem | null> {
		return this.http.post<successResponse<transferListItem>>(this.generalUrlTransfer, transfer).pipe(
			map((response: successResponse<transferListItem>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'createTransfer')
				return of(null)
			})
		)
	}

	/**
	 * Deletes a transfer. Both accounts go back to where they were.
	 *
	 * @public
	 * @param {number} id - Transfer to delete.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public deleteTransfer(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlTransfer}/${id}`).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteTransfer')
				return of(false)
			})
		)
	}
}

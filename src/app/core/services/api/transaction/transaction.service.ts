// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient, HttpParams } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { createTransactionPFDTO } from '@shared/interfaces/dtos/transaction/createTransactionDTO'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { typeRow } from '@shared/interfaces/components/data/table/tablePrimeNg'

// - Model's Imports
import { transaction } from '@shared/models/transaction/transaction'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * Transactions of the signed in user: registering one, and reading them back
 * either as raw rows or already shaped for the shared table.
 *
 * The owner is taken from the access token on the server, so no identifier
 * travels in the query.
 */
@Injectable({
	providedIn: 'root'
})
export class TransactionService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlTransaction: string = `${environment.urlApiPersonalFinances}transaction`

	/**
	 * Registers a new transaction.
	 *
	 * @public
	 * @param {createTransactionPFDTO} transactionPF - Payload for the new transaction.
	 * @returns {Observable<successResponse<transaction>>}
	 */
	public registerTransaction(transactionPF: createTransactionPFDTO): Observable<successResponse<transaction>> {
		return this.http.post<successResponse<transaction>>(this.generalUrlTransaction, transactionPF).pipe(
			map((response: successResponse<transaction>) => response),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'registerAccount')
				return of({ success: false, message: 'error desconocido', data: {} as transaction })
			})
		)
	}

	/**
	 * Transactions of the signed in user within a period, newest first.
	 *
	 * @public
	 * @param {periodRange} period - Range to look in.
	 * @param {number} limit - How many rows to return.
	 * @returns {Observable<transactionListItem[]>} An empty list when the request fails.
	 */
	public getTransactions(period: periodRange, limit: number): Observable<transactionListItem[]> {
		const params: HttpParams = new HttpParams()
			.set('from', period.from.toISOString())
			.set('to', period.to.toISOString())
			.set('limit', limit)
			.set('order', 'desc')

		return this.http.get<successResponse<transactionListItem[]>>(this.generalUrlTransaction, { params }).pipe(
			map((response: successResponse<transactionListItem[]>) => {
				if (!response.success) {
					throw new Error('Error to get the transactions')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getTransactions')
				return of([])
			})
		)
	}

	/**
	 * The same transactions, shaped for the shared table.
	 *
	 * Only these five keys are produced: the table derives its columns from the
	 * keys present in the first row, so this is what decides which columns the
	 * dashboard shows.
	 *
	 * @public
	 * @param {periodRange} period - Range to look in.
	 * @param {number} limit - How many rows to return.
	 * @returns {Observable<Partial<tableTransaction>[]>}
	 */
	public getTransactionsForTable(period: periodRange, limit: number): Observable<Partial<tableTransaction>[]> {
		return this.getTransactions(period, limit).pipe(
			map((items: transactionListItem[]) => items.map((item: transactionListItem) => this.toTableRow(item)))
		)
	}

	/**
	 * Maps one transaction to a table row.
	 *
	 * The amount is signed by direction, so an expense reads as negative and
	 * income as positive. Without that the column is a wall of numbers that
	 * never says which way the money went.
	 *
	 * @private
	 * @param {transactionListItem} item - Transaction returned by the API.
	 * @returns {Partial<tableTransaction>}
	 */
	private toTableRow(item: transactionListItem): Partial<tableTransaction> {
		return {
			transactionDate: { value: new Date(item.transactionDate), typeRow: typeRow.DATE },
			description: { value: item.description, typeRow: typeRow.STRING },
			nameCategory: { value: item.categoryName, typeRow: typeRow.STRING },
			nameAccount: { value: item.accountName, typeRow: typeRow.STRING },
			amount: { value: item.isIncome ? item.amount : -item.amount, typeRow: typeRow.BALANCE }
		}
	}
}

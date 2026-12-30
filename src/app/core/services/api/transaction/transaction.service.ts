// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient, HttpParams } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { createTransactionPFDTO } from '@shared/interfaces/dtos/transaction/createTransactionDTO'
import { conceptUse, renameConcept } from '@shared/interfaces/dtos/transaction/concept'
import { importTransactions, statementHint, statementLine } from '@shared/interfaces/dtos/transaction/importTransactions'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'

// - Model's Imports
import { transaction } from '@shared/models/transaction/transaction'

// - Util's Imports
import { detailedRow } from '@shared/utils/table/transactionCells'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * Transactions of the signed in user: registering, editing and deleting one,
 * and reading them back either as raw rows or already shaped for the shared
 * table.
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
	 * Registers a transaction, or replaces an existing one. Either way the API
	 * corrects the balance of the accounts involved.
	 *
	 * @public
	 * @param {createTransactionPFDTO} transactionPF - What the user decided.
	 * @param {number | null} id - Transaction to replace; null registers a new one.
	 * @returns {Observable<transaction | null>} The saved transaction, or null when it was refused.
	 */
	public save(transactionPF: createTransactionPFDTO, id: number | null): Observable<transaction | null> {
		const request: Observable<successResponse<transaction>> =
			id === null
				? this.http.post<successResponse<transaction>>(this.generalUrlTransaction, transactionPF)
				: this.http.put<successResponse<transaction>>(`${this.generalUrlTransaction}/${id}`, transactionPF)

		return request.pipe(
			map((response: successResponse<transaction>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'saveTransaction')
				return of(null)
			})
		)
	}

	/**
	 * Deletes a transaction. Its account gets back what it moved.
	 *
	 * @public
	 * @param {number} id - Transaction to delete.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public deleteTransaction(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlTransaction}/${id}`).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteTransaction')
				return of(false)
			})
		)
	}

	/**
	 * The concepts the user has written, the most used first.
	 *
	 * @public
	 * @returns {Observable<conceptUse[]>} An empty list when it fails: it is only help to write.
	 */
	public getConcepts(): Observable<conceptUse[]> {
		return this.http.get<successResponse<conceptUse[]>>(`${this.generalUrlTransaction}/concept`).pipe(
			map((response: successResponse<conceptUse[]>) => response.data),
			catchError(() => of([]))
		)
	}

	/**
	 * Gives one name to several concepts of a category, in every month.
	 *
	 * @public
	 * @param {renameConcept} change - The concepts and their new name.
	 * @returns {Observable<number | null>} How many movements have it now; null when it failed.
	 */
	public renameConcept(change: renameConcept): Observable<number | null> {
		return this.http.put<successResponse<number>>(`${this.generalUrlTransaction}/concept`, change).pipe(
			map((response: successResponse<number>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'renameConcept')
				return of(null)
			})
		)
	}

	/**
	 * Compares a bank statement with what the account already has.
	 *
	 * @public
	 * @param {number} idAccount - Account the statement is of.
	 * @param {statementLine[]} lines - What the statement says.
	 * @returns {Observable<statementHint[] | null>} One for each line, in the same order; null when it failed.
	 */
	public previewImport(idAccount: number, lines: statementLine[]): Observable<statementHint[] | null> {
		return this.http.post<successResponse<statementHint[]>>(`${this.generalUrlTransaction}/import/preview`, { idAccount, lines }).pipe(
			map((response: successResponse<statementHint[]>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'importTransactions')
				return of(null)
			})
		)
	}

	/**
	 * Registers the lines of a statement, all of them or none.
	 *
	 * @public
	 * @param {importTransactions} statement - What the user confirmed.
	 * @returns {Observable<number | null>} How many were registered; null when it failed.
	 */
	public importTransactions(statement: importTransactions): Observable<number | null> {
		return this.http.post<successResponse<number>>(`${this.generalUrlTransaction}/import`, statement).pipe(
			map((response: successResponse<number>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'importTransactions')
				return of(null)
			})
		)
	}

	/**
	 * Photo of the receipt of a transaction.
	 *
	 * @public
	 * @param {number} id - Transaction it belongs to.
	 * @returns {Observable<string | null>} The photo, as a data URL; null when it failed.
	 */
	public getReceipt(id: number): Observable<string | null> {
		return this.http.get<successResponse<string>>(this.receiptUrl(id)).pipe(
			map((response: successResponse<string>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'receipt')
				return of(null)
			})
		)
	}

	/**
	 * Stores the photo of the receipt of a transaction, or removes it.
	 *
	 * @public
	 * @param {number} id - Transaction it belongs to.
	 * @param {string | null} image - The photo, as a data URL; null to remove it.
	 * @returns {Observable<boolean>} False when it failed, already reported.
	 */
	public saveReceipt(id: number, image: string | null): Observable<boolean> {
		return (image === null ? this.http.delete(this.receiptUrl(id)) : this.http.put(this.receiptUrl(id), { image })).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'receipt')
				return of(false)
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
	 * @public
	 * @param {periodRange} period - Range to look in.
	 * @param {number} limit - How many rows to return.
	 * @returns {Observable<Partial<tableTransaction>[]>}
	 */
	public getTransactionsForTable(period: periodRange, limit: number): Observable<Partial<tableTransaction>[]> {
		return this.getTransactions(period, limit).pipe(
			map((items: transactionListItem[]) => items.map((item: transactionListItem) => detailedRow(item)))
		)
	}

	/**
	 * Where the photo of a transaction is.
	 *
	 * @private
	 * @param {number} id - Transaction it belongs to.
	 * @returns {string}
	 */
	private receiptUrl(id: number): string {
		return `${this.generalUrlTransaction}/${id}/receipt`
	}
}

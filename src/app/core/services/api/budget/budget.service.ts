// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient, HttpParams } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { budgetOverview, createBudget, updateBudget } from '@shared/interfaces/dtos/budget/budget'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { successResponse } from '@shared/interfaces/api/successResponse'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * The budgets of a period, together with what has been charged against them.
 *
 * The user is taken from the access token on the server, so no identifier
 * travels in the query.
 */
@Injectable({
	providedIn: 'root'
})
export class BudgetService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlBudget: string = `${environment.urlApiPersonalFinances}budget`

	/**
	 * Budgets overlapping a period, with their consumption, and the categories
	 * being spent on without a budget.
	 *
	 * @public
	 * @param {periodRange} period - Range the screen is showing.
	 * @returns {Observable<budgetOverview>} An empty overview when the request fails.
	 */
	public getBudgets(period: periodRange): Observable<budgetOverview> {
		const params: HttpParams = new HttpParams().set('from', period.from.toISOString()).set('to', period.to.toISOString())

		return this.http.get<successResponse<budgetOverview>>(this.generalUrlBudget, { params }).pipe(
			map((response: successResponse<budgetOverview>) => {
				if (!response.success) {
					throw new Error('Error to get the budgets')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getBudgets')
				return of({ budgets: [], unbudgeted: [] })
			})
		)
	}

	/**
	 * Creates a budget.
	 *
	 * @public
	 * @param {createBudget} budget - Category, amount and window.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public createBudget(budget: createBudget): Observable<boolean> {
		return this.http.post<successResponse<unknown>>(this.generalUrlBudget, budget).pipe(
			map((response: successResponse<unknown>) => response.success),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'createBudget')
				return of(false)
			})
		)
	}

	/**
	 * Updates a budget.
	 *
	 * @public
	 * @param {number} id - Budget to update.
	 * @param {updateBudget} budget - Fields to change.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public updateBudget(id: number, budget: updateBudget): Observable<boolean> {
		return this.http.put<successResponse<unknown>>(`${this.generalUrlBudget}/${id}`, budget).pipe(
			map((response: successResponse<unknown>) => response.success),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'updateBudget')
				return of(false)
			})
		)
	}

	/**
	 * Deletes a budget.
	 *
	 * Any 2xx counts as done: the API answers 204, which carries no body to
	 * read a success flag from.
	 *
	 * @public
	 * @param {number} id - Budget to delete.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public deleteBudget(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlBudget}/${id}`, { observe: 'response' }).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteBudget')
				return of(false)
			})
		)
	}
}

// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient, HttpParams } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { balanceProjection } from '@shared/interfaces/dtos/dashboard/balanceProjection'
import { dashboardSummary, periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { successResponse } from '@shared/interfaces/api/successResponse'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * Figures the dashboard cannot derive from the accounts it already has:
 * income and expense totals, the monthly flow series and the breakdown by
 * category.
 *
 * The user is taken from the access token on the server, so no identifier
 * travels in the query.
 */
@Injectable({
	providedIn: 'root'
})
export class SummaryService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlSummary: string = `${environment.urlApiPersonalFinances}summary`

	/**
	 * Totals, category breakdown and monthly flow for a period.
	 *
	 * @public
	 * @param {periodRange} period - Range the dashboard is showing.
	 * @returns {Observable<dashboardSummary>} An empty summary when the request fails.
	 */
	public getSummary(period: periodRange): Observable<dashboardSummary> {
		const params: HttpParams = new HttpParams().set('from', period.from.toISOString()).set('to', period.to.toISOString())

		return this.http.get<successResponse<dashboardSummary>>(this.generalUrlSummary, { params }).pipe(
			map((response: successResponse<dashboardSummary>) => {
				if (!response.success) {
					throw new Error('Error to get the dashboard summary')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getSummary')
				return of(this.emptySummary())
			})
		)
	}

	/**
	 * How much money there will be at the end of the month.
	 *
	 * @public
	 * @returns {Observable<balanceProjection | null>} Null when it failed, already reported.
	 */
	public getProjection(): Observable<balanceProjection | null> {
		return this.http.get<successResponse<balanceProjection>>(`${this.generalUrlSummary}/projection`).pipe(
			map((response: successResponse<balanceProjection>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getProjection')
				return of(null)
			})
		)
	}

	/**
	 * A summary with everything at zero, so a failed request renders an honest
	 * empty state instead of leaving stale figures on screen.
	 *
	 * @private
	 * @returns {dashboardSummary}
	 */
	private emptySummary(): dashboardSummary {
		return {
			totals: { income: 0, expense: 0, net: 0, previousIncome: 0, previousExpense: 0 },
			byCategory: [],
			flow: []
		}
	}
}

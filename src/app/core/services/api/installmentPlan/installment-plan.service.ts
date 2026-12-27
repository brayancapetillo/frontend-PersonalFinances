// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment's Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { createInstallmentPlan, installmentPlan } from '@shared/interfaces/dtos/installmentPlan/installmentPlan'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/** Purchases in monthly installments without interest. */
@Injectable({
	providedIn: 'root'
})
export class InstallmentPlanService {
	//+==================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlPlan: string = `${environment.urlApiPersonalFinances}installmentPlan`

	/**
	 * Purchases of the user, the ones with something left to pay first.
	 *
	 * @public
	 * @returns {Observable<installmentPlan[]>}
	 */
	public getPlans(): Observable<installmentPlan[]> {
		return this.http.get<successResponse<installmentPlan[]>>(this.generalUrlPlan).pipe(
			map((response: successResponse<installmentPlan[]>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getInstallmentPlans')
				return of([])
			})
		)
	}

	/**
	 * Registers a purchase. The installments already due are charged at once.
	 *
	 * @public
	 * @param {createInstallmentPlan} plan - What the user decided.
	 * @returns {Observable<installmentPlan | null>} Null when it failed, already reported.
	 */
	public create(plan: createInstallmentPlan): Observable<installmentPlan | null> {
		return this.http.post<successResponse<installmentPlan>>(this.generalUrlPlan, plan).pipe(
			map((response: successResponse<installmentPlan>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'createInstallmentPlan')
				return of(null)
			})
		)
	}

	/**
	 * Deletes a purchase with all its payments.
	 *
	 * @public
	 * @param {number} id - Purchase to delete.
	 * @returns {Observable<boolean>} False when it failed, already reported.
	 */
	public delete(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlPlan}/${id}`).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteInstallmentPlan')
				return of(false)
			})
		)
	}
}

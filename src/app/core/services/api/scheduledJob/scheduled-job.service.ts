// - Angular Imports
import { inject, Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'

// - Environment Imports
import { environment } from '../../../../../environments/environment'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { saveScheduledJob, scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'

// - Service's Imports
import { ErrorHandlerService } from '../http/error/error-handler.service'

/**
 * The movements the signed in user has scheduled. The server registers them on
 * their day, whether or not the application is open.
 */
@Injectable({
	providedIn: 'root'
})
export class ScheduledJobService {
	//+===================== SERVICES =====================+\\
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly http: HttpClient = inject(HttpClient)

	private readonly generalUrlJob: string = `${environment.urlApiPersonalFinances}scheduledJob`

	/**
	 * Every job of the user, the ones that run sooner first.
	 *
	 * @public
	 * @param {boolean} isSilent - Whether a failure is kept from the user, for whoever asks in the background.
	 * @returns {Observable<scheduledJob[] | null>} Null when the request fails.
	 */
	public getJobs(isSilent: boolean = false): Observable<scheduledJob[] | null> {
		return this.http.get<successResponse<scheduledJob[]>>(this.generalUrlJob).pipe(
			map((response: successResponse<scheduledJob[]>) => response.data),
			catchError((error: unknown) => {
				if (!isSilent) this.errorHandleService.errorHandleHttp('error', error, 'getScheduledJobs')
				return of(null)
			})
		)
	}

	/**
	 * Creates a job, or replaces an existing one.
	 *
	 * @public
	 * @param {saveScheduledJob} job - What the user decided.
	 * @param {number | null} id - Job to replace; null creates one.
	 * @returns {Observable<scheduledJob | null>} The saved job, or null when it was refused.
	 */
	public save(job: saveScheduledJob, id: number | null): Observable<scheduledJob | null> {
		const request: Observable<successResponse<scheduledJob>> =
			id === null
				? this.http.post<successResponse<scheduledJob>>(this.generalUrlJob, job)
				: this.http.put<successResponse<scheduledJob>>(`${this.generalUrlJob}/${id}`, job)

		return request.pipe(
			map((response: successResponse<scheduledJob>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'saveScheduledJob')
				return of(null)
			})
		)
	}

	/**
	 * Pauses or resumes a job.
	 *
	 * @public
	 * @param {number} id - Job to change.
	 * @param {boolean} isActive - Whether it keeps running.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public setActive(id: number, isActive: boolean): Observable<boolean> {
		return this.http.put<successResponse<scheduledJob>>(`${this.generalUrlJob}/${id}/active`, { isActive }).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'saveScheduledJob')
				return of(false)
			})
		)
	}

	/**
	 * Deletes a job. The transactions it already registered stay.
	 *
	 * @public
	 * @param {number} id - Job to delete.
	 * @returns {Observable<boolean>} True when the API accepted it.
	 */
	public deleteJob(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlJob}/${id}`).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteScheduledJob')
				return of(false)
			})
		)
	}
}

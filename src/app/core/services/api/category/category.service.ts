import { inject, Injectable } from '@angular/core'
import { environment } from '../../../../../environments/environment'
import { ErrorHandlerService } from '../http/error/error-handler.service'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'
import { category } from '@shared/models/category/category'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { saveCategory } from '@shared/interfaces/dtos/category/saveCategory'

@Injectable({
	providedIn: 'root'
})
export class CategoryService {
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private http: HttpClient = inject(HttpClient)

	private generalUrlCategory: string = `${environment.urlApiPersonalFinances}category`

	public getCategories(): Observable<category[]> {
		return this.http.get<successResponse<category[]>>(this.generalUrlCategory).pipe(
			map((response: successResponse<category[]>) => {
				if (!response.success) {
					throw new Error('Error to get all categories')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getCategories')
				return of([])
			})
		)
	}

	/**
	 * Creates a category of the user, or changes one.
	 *
	 * @public
	 * @param {saveCategory} values - What the user decided.
	 * @param {number | null} id - Category to change; null to create it.
	 * @returns {Observable<category | null>} Null when it failed, already reported.
	 */
	public save(values: saveCategory, id: number | null): Observable<category | null> {
		const request: Observable<successResponse<category>> =
			id === null
				? this.http.post<successResponse<category>>(this.generalUrlCategory, values)
				: this.http.put<successResponse<category>>(`${this.generalUrlCategory}/${id}`, values)

		return request.pipe(
			map((response: successResponse<category>) => response.data),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'saveCategory')
				return of(null)
			})
		)
	}

	/**
	 * Deletes a category of the user.
	 *
	 * @public
	 * @param {number} id - Category to delete.
	 * @returns {Observable<boolean>} False when it failed, already reported.
	 */
	public delete(id: number): Observable<boolean> {
		return this.http.delete(`${this.generalUrlCategory}/${id}`).pipe(
			map(() => true),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'deleteCategory')
				return of(false)
			})
		)
	}
}

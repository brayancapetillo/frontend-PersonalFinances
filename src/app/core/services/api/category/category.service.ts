import { inject, Injectable } from '@angular/core'
import { environment } from '../../../../../environments/environment'
import { ErrorHandlerService } from '../http/error/error-handler.service'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'
import { category } from '@shared/models/category/category'
import { successResponse } from '@shared/interfaces/api/successResponse'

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
}

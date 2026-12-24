import { inject, Injectable } from '@angular/core'
import { ErrorHandlerService } from '../http/error/error-handler.service'
import { HttpClient } from '@angular/common/http'
import { environment } from '../../../../../environments/environment.development'
import { categoryType } from '@shared/models/categoryType/categoryType'
import { catchError, map, Observable, of } from 'rxjs'
import { successResponse } from '@shared/interfaces/api/successResponse'

@Injectable({
	providedIn: 'root'
})
export class CategoryTypeService {
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private http: HttpClient = inject(HttpClient)

	private generalUrlCategory: string = `${environment.urlApiPersonalFinances}categoryType`

	public getCategoriesType(): Observable<categoryType[]> {
		return this.http.get<successResponse<categoryType[]>>(this.generalUrlCategory).pipe(
			map((response: successResponse<categoryType[]>) => {
				if (!response.success) {
					throw new Error('Error to get all categories type')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getCategoriesType')
				return of([])
			})
		)
	}
}

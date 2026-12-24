import { inject, Injectable } from '@angular/core'
import { ErrorHandlerService } from '../http/error/error-handler.service'
import { HttpClient } from '@angular/common/http'
import { environment } from '../../../../../environments/environment.development'
import { transactionType } from '@shared/models/transactionType/transactionType'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { catchError, map, Observable, of } from 'rxjs'

@Injectable({
	providedIn: 'root'
})
export class TransactionTypeService {
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private http: HttpClient = inject(HttpClient)

	private generalUrlCategory: string = `${environment.urlApiPersonalFinances}transactionType`

	public getTransactionsType(): Observable<transactionType[]> {
		return this.http.get<successResponse<transactionType[]>>(this.generalUrlCategory).pipe(
			map((response: successResponse<transactionType[]>) => {
				if (!response.success) {
					throw new Error('Error to get all transaction type')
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

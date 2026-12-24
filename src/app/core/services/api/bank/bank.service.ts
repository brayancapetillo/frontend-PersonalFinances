import { HttpClient } from '@angular/common/http'
import { inject, Injectable } from '@angular/core'
import { environment } from '../../../../../environments/environment.development'
import { catchError, map, Observable, of } from 'rxjs'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { Bank } from '@shared/models/bank/bank'
import { ErrorHandlerService } from '../http/error/error-handler.service'

@Injectable({
	providedIn: 'root'
})
export class BankService {
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private http: HttpClient = inject(HttpClient)

	private generalUrlBank: string = `${environment.urlApiPersonalFinances}bank`

	public getBanks(): Observable<Bank[]> {
		return this.http.get<successResponse<Bank[]>>(this.generalUrlBank).pipe(
			map((response: successResponse<Bank[]>) => {
				if (!response.success) {
					throw new Error('Error to get all banks')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getBank')
				return of([])
			})
		)
	}
}

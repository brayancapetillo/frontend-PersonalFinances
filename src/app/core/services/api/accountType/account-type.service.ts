import { inject, Injectable } from '@angular/core'
import { environment } from '../../../../../environments/environment.development'
import { HttpClient } from '@angular/common/http'
import { catchError, map, Observable, of } from 'rxjs'
import { AccountType } from '@shared/models/accountType/accountType'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { ErrorHandlerService } from '../http/error/error-handler.service'

@Injectable({
	providedIn: 'root'
})
export class AccountTypeService {
	private readonly errorHandleService: ErrorHandlerService = inject(ErrorHandlerService)
	private http: HttpClient = inject(HttpClient)

	constructor() {}

	private generalUrlBank: string = `${environment.urlApiPersonalFinances}accountType`

	public getAccountsType(): Observable<AccountType[]> {
		return this.http.get<successResponse<AccountType[]>>(this.generalUrlBank).pipe(
			map((response: successResponse<AccountType[]>) => {
				if (!response.success) {
					throw new Error('Error to get all account types')
				}
				return response.data
			}),
			catchError((error: unknown) => {
				this.errorHandleService.errorHandleHttp('error', error, 'getAccountsType')
				return of([])
			})
		)
	}
}

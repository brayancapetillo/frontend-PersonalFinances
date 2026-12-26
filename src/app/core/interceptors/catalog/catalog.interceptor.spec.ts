import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'

import { catalogInterceptor } from './catalog.interceptor'

describe('catalogInterceptor', () => {
	/** What the page receives when the API answers something. */
	const receive = (url: string, data: unknown): unknown => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([catalogInterceptor])), provideHttpClientTesting()] })

		let received: unknown
		TestBed.inject(HttpClient)
			.get<{ data: unknown }>(url)
			.subscribe((body: { data: unknown }) => (received = body.data))
		TestBed.inject(HttpTestingController).expectOne(url).flush({ success: true, data })

		return received
	}

	it('should translate the entries of a catalogue, and leave a brand as it is', () => {
		const data = [{ name: 'Rent/Mortgage', categoryType: { name: 'Fixed Expenses' } }, { name: 'Netflix' }]

		expect(receive('/v/category', data)).toEqual([{ name: 'Renta o hipoteca', categoryType: { name: 'Gastos fijos' } }, { name: 'Netflix' }] as never)
	})

	it('should not touch the names the user wrote', () => {
		const data = [{ name: 'Food', accountType: { name: 'Debit' }, categoryName: 'Food' }]

		expect(receive('/v/user/1/accounts', data)).toEqual([{ name: 'Food', accountType: { name: 'Débito' }, categoryName: 'Comida' }] as never)
	})
})

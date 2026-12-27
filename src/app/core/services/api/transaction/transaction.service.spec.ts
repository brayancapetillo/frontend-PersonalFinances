// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { MessageService } from 'primeng/api'

// - Interface's Imports
import { createTransactionPFDTO } from '@shared/interfaces/dtos/transaction/createTransactionDTO'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

// - Service's Imports
import { TransactionService } from './transaction.service'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

describe('TransactionService', () => {
	const values = { amount: 100 } as createTransactionPFDTO
	const period = { from: new Date(2026, 11, 1), to: new Date(2026, 11, 31) } as periodRange

	let service: TransactionService
	let backend: HttpTestingController

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(TransactionService)
		backend = TestBed.inject(HttpTestingController)
	})

	afterEach(() => backend.verify())

	it('should register a new transaction and replace an existing one', () => {
		service.save(values, null).subscribe()
		backend.expectOne((request) => request.method === 'POST' && request.url.endsWith('/transaction')).flush({ data: {} })

		service.save(values, 7).subscribe()
		backend.expectOne((request) => request.method === 'PUT' && request.url.endsWith('/transaction/7')).flush({ data: {} })
	})

	it('should answer null and say so when the API refuses it', () => {
		const notify: jasmine.Spy = spyOn(TestBed.inject(MessageService), 'add')
		let saved: unknown = 'nothing'

		service.save(values, null).subscribe((answer: unknown) => (saved = answer))
		backend.expectOne(() => true).flush(null, { status: 500, statusText: 'Error' })

		expect(saved).toBeNull()
		expect(notify).toHaveBeenCalled()
	})

	it('should show what goes out as negative and what comes in as positive', () => {
		const item = { amount: 50, transactionDate: '2026-12-20T12:00:00.000Z', description: '', installment: null } as transactionListItem
		let amounts: unknown[] = []

		service.getTransactionsForTable(period, 5).subscribe((rows) => (amounts = rows.map((row) => row.amount?.value)))
		backend
			.expectOne((request) => request.params.get('limit') === '5')
			.flush({
				success: true,
				data: [
					{ ...item, isIncome: false },
					{ ...item, isIncome: true }
				]
			})

		expect(amounts).toEqual([-50, 50])
	})
})

import { ComponentFixture, TestBed } from '@angular/core/testing'
import { of } from 'rxjs'

import { LastMovementsComponent } from './last-movements.component'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { buildMonthPeriod } from '@shared/utils/date/date'
import { provideTesting } from '@testing/provideTesting'

describe('LastMovementsComponent', () => {
	let fixture: ComponentFixture<LastMovementsComponent>
	let service: TransactionService

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [LastMovementsComponent], providers: provideTesting() })
		service = TestBed.inject(TransactionService)
		spyOn(service, 'getTransactions').and.returnValue(of([]))
		spyOn(service, 'getTransactionsForTable').and.returnValue(of([]))
		fixture = TestBed.createComponent(LastMovementsComponent)
		fixture.componentRef.setInput('period', buildMonthPeriod(new Date(2026, 11, 1)))
	})

	it('should ask only for what its view shows', () => {
		fixture.componentRef.setInput('view', 'table')
		fixture.detectChanges()

		expect(service.getTransactionsForTable).toHaveBeenCalledTimes(1)
		expect(service.getTransactions).not.toHaveBeenCalled()
	})

	it('should ask again when the month changes', () => {
		fixture.detectChanges()
		fixture.componentRef.setInput('period', buildMonthPeriod(new Date(2026, 10, 1)))
		fixture.detectChanges()

		expect(service.getTransactions).toHaveBeenCalledTimes(2)
	})

	it('should invite to write the first one in an empty month', () => {
		fixture.detectChanges()

		expect(fixture.nativeElement.textContent).toContain('Registrar el primero')
	})
})

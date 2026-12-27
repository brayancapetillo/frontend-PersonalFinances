// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Component's Imports
import { BalanceProjectionComponent } from './balance-projection.component'

// - Service's Imports
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

// - Util's Imports
import { createCard } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

describe('BalanceProjectionComponent', () => {
	let fixture: ComponentFixture<BalanceProjectionComponent>
	let component: BalanceProjectionComponent
	let backend: HttpTestingController

	const answer = (path: string, data: unknown): void => backend.expectOne((request) => request.url.endsWith(path)).flush({ success: true, data })

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [BalanceProjectionComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		fixture = TestBed.createComponent(BalanceProjectionComponent)
		component = fixture.componentInstance
		component.cards = TestBed.inject(AccountMetricsService).creditCards([
			createCard({ id: 2, creditUsed: 5000, paymentDueDate: new Date(2026, 2, 20) }),
			createCard({ id: 3, creditUsed: 700, paymentDueDate: new Date(2026, 3, 2) }),
			createCard({ id: 4, creditUsed: 700 })
		])
		fixture.detectChanges()
	})

	it('should count only the cards due this month, without the installments to come', () => {
		answer('/summary/projection', { until: '2026-03-31', balance: 1000, projected: 3000, lowest: null, cardCharges: 0, movements: [] })
		answer('/installmentPlan', [{ idAccount: 2, remainingAmount: 4000 }])

		expect(component.cardPayments).toBe(1000)
		expect(component.afterCards).toBe(2000)
		expect(component.change).toBe(2000)
	})

	it('should not show any figure when it could not be worked out', () => {
		backend.expectOne((request) => request.url.endsWith('/summary/projection')).flush(null, { status: 500, statusText: 'Error' })
		answer('/installmentPlan', [])
		fixture.detectChanges()

		expect(component.projection).toBeNull()
		expect(fixture.nativeElement.textContent).not.toContain('$')
	})
})

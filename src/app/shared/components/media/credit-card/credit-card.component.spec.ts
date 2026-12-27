import { ComponentFixture, TestBed } from '@angular/core/testing'

import { CreditCardComponent } from './credit-card.component'
import { provideTesting } from '@testing/provideTesting'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { createAccount } from '@testing/account'

describe('CreditCardComponent', () => {
	let component: CreditCardComponent
	let fixture: ComponentFixture<CreditCardComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CreditCardComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(CreditCardComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('dataAccountCard', TestBed.inject(AccountMetricsService).toAccountCards([createAccount({ name: 'Nómina' })])[0])
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})

	it('should show the name of the account', () => {
		expect(fixture.nativeElement.textContent).toContain('Nómina')
	})
})

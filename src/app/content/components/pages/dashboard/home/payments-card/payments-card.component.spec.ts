import { ComponentFixture, TestBed } from '@angular/core/testing'

import { PaymentsCardComponent } from './payments-card.component'
import { provideTesting } from '@testing/provideTesting'

describe('PaymentsCardComponent', () => {
	let fixture: ComponentFixture<PaymentsCardComponent>

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [PaymentsCardComponent], providers: provideTesting() })
		fixture = TestBed.createComponent(PaymentsCardComponent)
		fixture.componentRef.setInput('cards', [])
	})

	it('should invite to add a card when there is none', () => {
		fixture.detectChanges()

		expect(fixture.nativeElement.textContent).toContain('Agregar tarjeta')
	})

	it('should go back to the first one when the cards change', () => {
		fixture.componentInstance.onPage({ page: 2 })
		fixture.componentRef.setInput('cards', [])
		fixture.detectChanges()

		expect(fixture.componentInstance.page).toBe(0)
	})
})

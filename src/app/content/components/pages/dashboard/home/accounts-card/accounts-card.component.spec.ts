import { ComponentFixture, TestBed } from '@angular/core/testing'

import { AccountsCardComponent } from './accounts-card.component'
import { provideTesting } from '@testing/provideTesting'

describe('AccountsCardComponent', () => {
	let fixture: ComponentFixture<AccountsCardComponent>

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [AccountsCardComponent], providers: provideTesting() })
		fixture = TestBed.createComponent(AccountsCardComponent)
		fixture.componentRef.setInput('cards', [])
	})

	it('should not offer to move a carousel that has nothing to show', () => {
		fixture.detectChanges()

		expect(fixture.nativeElement.querySelectorAll('button.mp-icon-button').length).toBe(1)
	})

	it('should wait for the accounts', () => {
		fixture.componentRef.setInput('isLoading', true)
		fixture.detectChanges()

		expect(fixture.nativeElement.querySelector('p-skeleton')).not.toBeNull()
	})
})

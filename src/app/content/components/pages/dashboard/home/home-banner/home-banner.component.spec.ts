import { ComponentFixture, TestBed } from '@angular/core/testing'

import { HomeBannerComponent } from './home-banner.component'
import { provideTesting } from '@testing/provideTesting'

describe('HomeBannerComponent', () => {
	let fixture: ComponentFixture<HomeBannerComponent>

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [HomeBannerComponent], providers: provideTesting() })
		fixture = TestBed.createComponent(HomeBannerComponent)
		fixture.componentRef.setInput('balance', { amount: 1500, caption: 'En 2 cuentas' })
		fixture.componentRef.setInput('actions', [])
	})

	it('should say what there is', () => {
		fixture.componentRef.setInput('hasAccounts', true)
		fixture.detectChanges()

		expect(fixture.nativeElement.textContent).toContain('1,500.00')
	})

	it('should not say zero to who has no accounts yet', () => {
		fixture.detectChanges()

		expect(fixture.nativeElement.textContent).not.toContain('1,500.00')
		expect(fixture.nativeElement.textContent).toContain('Registra tu primera cuenta')
	})
})

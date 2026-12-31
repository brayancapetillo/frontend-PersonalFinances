import { ComponentFixture, TestBed } from '@angular/core/testing'

import { TabBarComponent } from './tab-bar.component'
import { provideTesting } from '@testing/provideTesting'

describe('TabBarComponent', () => {
	let fixture: ComponentFixture<TabBarComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [TabBarComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(TabBarComponent)
		fixture.detectChanges()
	})

	it('should link the sections of every day, in the order of the menu', () => {
		const links: HTMLAnchorElement[] = [...fixture.nativeElement.querySelectorAll('a')]

		expect(links.map((link: HTMLAnchorElement) => link.getAttribute('href'))).toEqual(['/home', '/cards', '/transactions', '/budgets', '/goals'])
	})
})

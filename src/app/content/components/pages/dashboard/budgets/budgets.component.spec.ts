import { ComponentFixture, TestBed } from '@angular/core/testing'

import { BudgetsComponent } from './budgets.component'
import { provideTesting } from '@testing/provideTesting'

describe('BudgetsComponent', () => {
	let component: BudgetsComponent
	let fixture: ComponentFixture<BudgetsComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [BudgetsComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(BudgetsComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})

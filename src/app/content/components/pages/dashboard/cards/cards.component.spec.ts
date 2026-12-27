import { ComponentFixture, TestBed } from '@angular/core/testing'

import { CardsComponent } from './cards.component'
import { provideTesting } from '@testing/provideTesting'

describe('CardsComponent', () => {
	let component: CardsComponent
	let fixture: ComponentFixture<CardsComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CardsComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(CardsComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})

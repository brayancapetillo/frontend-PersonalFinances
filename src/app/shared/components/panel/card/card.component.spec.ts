import { ComponentFixture, TestBed } from '@angular/core/testing'

import { CardComponent } from './card.component'
import { provideTesting } from '@testing/provideTesting'

describe('CardComponent', () => {
	let component: CardComponent
	let fixture: ComponentFixture<CardComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CardComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(CardComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})

import { ComponentFixture, TestBed } from '@angular/core/testing'

import { HeatMapComponent } from './heat-map.component'
import { provideTesting } from '@testing/provideTesting'

describe('HeatMapComponent', () => {
	let component: HeatMapComponent
	let fixture: ComponentFixture<HeatMapComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [HeatMapComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(HeatMapComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('optionChartHeatMap', [{ date: new Date(), value: 3 }])
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})

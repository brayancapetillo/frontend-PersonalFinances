import { ComponentFixture, TestBed } from '@angular/core/testing'

import { AreaBumpChartComponent } from './area-bump-chart.component'
import { provideTesting } from '@testing/provideTesting'

describe('AreaBumpChartComponent', () => {
	let component: AreaBumpChartComponent
	let fixture: ComponentFixture<AreaBumpChartComponent>

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AreaBumpChartComponent],
			providers: provideTesting()
		}).compileComponents()

		fixture = TestBed.createComponent(AreaBumpChartComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('optionAreaBumChart', { title: 'Saldo', data: [{ title: 'Nómina', value: ['ene', 'feb'], data: [1, 2] }] })
		fixture.detectChanges()
	})

	it('should create', () => {
		expect(component).toBeTruthy()
	})
})

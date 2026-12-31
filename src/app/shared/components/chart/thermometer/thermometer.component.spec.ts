import { ComponentFixture, TestBed } from '@angular/core/testing'

import { ThermometerComponent } from './thermometer.component'

describe('ThermometerComponent', () => {
	let fixture: ComponentFixture<ThermometerComponent>
	const measure = (percent: number | null): HTMLElement => {
		fixture.componentRef.setInput('label', 'Gasto del mes')
		fixture.componentRef.setInput('percent', percent)
		fixture.detectChanges()

		return fixture.nativeElement.querySelector('[role=meter]')
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [ThermometerComponent] })
		fixture = TestBed.createComponent(ThermometerComponent)
	})

	it('should stay inside of the tube when more than everything is gone, and say how much', () => {
		const meter: HTMLElement = measure(108)

		expect(fixture.componentInstance.level).toBe(100)
		expect(fixture.componentInstance.tone).toContain('danger')
		expect(meter.getAttribute('aria-valuetext')).toBe('108%')
	})

	it('should be empty when there is nothing to compare with', () => {
		expect(measure(null).hasAttribute('aria-valuenow')).toBeFalse()
		expect(fixture.componentInstance.level).toBe(0)
	})
})

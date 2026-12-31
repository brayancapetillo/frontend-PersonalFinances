import { ComponentFixture, TestBed } from '@angular/core/testing'

import { RingComponent } from './ring.component'

describe('RingComponent', () => {
	let fixture: ComponentFixture<RingComponent>
	const measure = (percent: number): SVGElement => {
		fixture.componentRef.setInput('label', 'Línea usada')
		fixture.componentRef.setInput('percent', percent)
		fixture.detectChanges()

		return fixture.nativeElement.querySelector('[role=meter]')
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [RingComponent] })
		fixture = TestBed.createComponent(RingComponent)
	})

	it('should say how much is taken', () => {
		expect(measure(28).getAttribute('aria-valuenow')).toBe('28')
	})

	it('should never go around twice', () => {
		expect(measure(140).getAttribute('aria-valuenow')).toBe('100')
		expect(measure(-5).getAttribute('aria-valuenow')).toBe('0')
	})
})

import { ComponentFixture, TestBed } from '@angular/core/testing'

import { SparklineComponent } from './sparkline.component'

describe('SparklineComponent', () => {
	let fixture: ComponentFixture<SparklineComponent>
	const draw = (values: number[]): string => {
		fixture.componentRef.setInput('values', values)
		fixture.detectChanges()

		return fixture.componentInstance.line
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [SparklineComponent] })
		fixture = TestBed.createComponent(SparklineComponent)
	})

	it('should go from the bottom to the top when the figure grows', () => {
		const line: string = draw([10, 50])

		expect(line.startsWith('M0.0 36.0')).toBeTrue()
		expect(line.endsWith('100.0 4.0')).toBeTrue()
	})

	it('should draw a flat line when nothing changes, and nothing with a single figure', () => {
		expect(draw([5, 5])).toContain('100.0 36.0')
		expect(draw([5])).toBe('')
	})
})

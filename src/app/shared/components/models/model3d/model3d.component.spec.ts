// - Angular Imports
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Component's Imports
import { Model3dComponent } from './model3d.component'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

describe('Model3dComponent', () => {
	let fixture: ComponentFixture<Model3dComponent>

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [Model3dComponent], providers: provideTesting() })
		fixture = TestBed.createComponent(Model3dComponent)
	})

	it('should create', () => {
		fixture.detectChanges()

		expect(fixture.componentInstance).toBeTruthy()
	})

	it('should not break the page when the browser has no 3D', () => {
		spyOn(HTMLCanvasElement.prototype, 'getContext').and.returnValue(null)
		const draw: jasmine.Spy = spyOn(window, 'requestAnimationFrame')

		expect(() => fixture.detectChanges()).not.toThrow()
		expect(() => fixture.componentInstance.onResize()).not.toThrow()
		expect(() => fixture.destroy()).not.toThrow()
		expect(draw).not.toHaveBeenCalled()
	})
})

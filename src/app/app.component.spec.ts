// - Angular Imports
import { TestBed } from '@angular/core/testing'

// - Component's Imports
import { AppComponent } from './app.component'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

describe('AppComponent', () => {
	it('should leave the page to the router', () => {
		TestBed.configureTestingModule({ imports: [AppComponent], providers: provideTesting() })
		const fixture = TestBed.createComponent(AppComponent)
		fixture.detectChanges()

		expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull()
	})
})

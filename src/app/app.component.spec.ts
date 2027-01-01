// - Angular Imports
import { TestBed } from '@angular/core/testing'

// - Service's Imports
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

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

	it('should show a notice out of the page, where nothing covers it', () => {
		TestBed.configureTestingModule({ imports: [AppComponent], providers: provideTesting() })
		const fixture = TestBed.createComponent(AppComponent)
		fixture.detectChanges()

		TestBed.inject(ToastMessageService).add('success', 'Guardado', 'Tus datos se actualizaron')
		fixture.detectChanges()

		expect(fixture.nativeElement.querySelector(':scope > p-toast .p-toast-message')?.textContent).toContain('Guardado')
	})
})

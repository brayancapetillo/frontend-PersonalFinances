// - Angular Imports
import { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - Component's Imports
import { TwoFactorComponent } from './two-factor.component'

// - Service's Imports
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

describe('TwoFactorComponent', () => {
	const recoveryCodes: string[] = ['a1b2c-3d4e5', 'f6a7b-8c9d0']

	let fixture: ComponentFixture<TwoFactorComponent>
	let component: TwoFactorComponent
	let backend: HttpTestingController

	const requestTo = (path: string): TestRequest => backend.expectOne((request) => request.url.endsWith(path))

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [TwoFactorComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		fixture = TestBed.createComponent(TwoFactorComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('isEnabled', false)
		fixture.detectChanges()
	})

	it('should stay on the password when it is wrong', () => {
		component.start()
		component.passwordForm.setValue({ password: 'mala' })
		component.askForSetup()
		requestTo('/twoFactor/setup').flush({ message: 'current password is incorrect' }, { status: 400, statusText: 'Bad Request' })

		expect(component.step).toBe('password')
		expect(component.isSending).toBeFalse()
	})

	it('should show the recovery codes once and forget them afterwards', async () => {
		component.start()
		component.passwordForm.setValue({ password: 'Password123#' })
		component.askForSetup()
		requestTo('/twoFactor/setup').flush({ data: { secret: 'ABC', qrCode: 'data:,' } })
		expect(component.step).toBe('scan')

		component.codeForm.setValue({ code: '123 456' })
		component.enable()
		const request: TestRequest = requestTo('/twoFactor/enable')
		expect(request.request.body).toEqual({ code: '123456' })
		request.flush({ data: { recoveryCodes } })
		requestTo('/user/profile').flush({ data: {} })
		fixture.detectChanges()

		expect(fixture.nativeElement.textContent).toContain(recoveryCodes[1])

		// Leaving without saving them has to be asked
		const unsavedChanges: UnsavedChangesService = TestBed.inject(UnsavedChangesService)
		const canLeave: Promise<boolean> = unsavedChanges.canLeave()
		unsavedChanges.answer(false)
		expect(await canLeave).toBeFalse()

		component.close()
		expect(component.recoveryCodes).toEqual([])
		expect(await unsavedChanges.canLeave()).toBeTrue()
	})

	it('should accept a code of the app or a recovery one to turn it off, and nothing else', () => {
		const { code } = component.disableForm.controls

		for (const [value, isValid] of [
			['123456', true],
			['A1B2C-3D4E5', true],
			['12345', false],
			['a1b2c', false]
		] as const) {
			code.setValue(value)
			expect(code.valid).withContext(value).toBe(isValid)
		}
	})
})

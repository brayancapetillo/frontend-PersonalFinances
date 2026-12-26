// - Angular Imports
import { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'

// - Component's Imports
import { LoginComponent } from './login.component'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'
import { createSession } from '@testing/session'

describe('LoginComponent', () => {
	let fixture: ComponentFixture<LoginComponent>
	let component: LoginComponent
	let backend: HttpTestingController
	let navigate: jasmine.Spy
	let navigateByUrl: jasmine.Spy

	const requestTo = (path: string): TestRequest => backend.expectOne((request) => request.url.endsWith(path))

	/** Signs in and waits for the answer of the API. */
	const signIn = async (answer: (request: TestRequest) => void): Promise<void> => {
		component.formLogin.setValue({ email: 'brayan@example.com', password: 'secreta', remember: true })
		const signedIn: Promise<void> = component.login()
		answer(requestTo('/auth/signIn'))
		await signedIn
	}

	beforeEach(() => {
		// The model and the particles are drawn with WebGL and have nothing to do with the forms
		TestBed.configureTestingModule({ imports: [LoginComponent], providers: provideTesting() }).overrideComponent(LoginComponent, {
			set: { template: '', imports: [] }
		})
		backend = TestBed.inject(HttpTestingController)
		navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true)
		navigateByUrl = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true)

		fixture = TestBed.createComponent(LoginComponent)
		component = fixture.componentInstance
	})

	afterEach(() => {
		backend.verify()
		TestBed.inject(TokenService).clear()
	})

	it('should not send an incomplete form', async () => {
		await component.login()

		expect(component.formLogin.controls.email.touched).toBeTrue()
	})

	it('should open the session and go to the home page', async () => {
		await signIn((request: TestRequest) => {
			expect(request.request.body).toEqual({ email: 'brayan@example.com', password: 'secreta', remember: true })
			request.flush({ success: true, message: '', data: createSession() })
		})

		expect(TestBed.inject(TokenService).hasAccess).toBeTrue()
		expect(navigateByUrl).toHaveBeenCalledTimes(1)
	})

	it('should ask for the code instead of opening the session', async () => {
		await signIn((request: TestRequest) => request.flush({ success: true, message: '', data: { twoFactorToken: 'proof' } }))

		expect(TestBed.inject(TokenService).hasSession).toBeFalse()
		expect(navigate).toHaveBeenCalledOnceWith([APP_ROUTES.twoFactor], {
			state: { twoFactorToken: 'proof', isRemembered: true },
			queryParamsHandling: 'preserve'
		})
	})

	it('should stay on the page when the password is wrong', async () => {
		await signIn((request: TestRequest) => request.flush({ message: 'incorrect email or password' }, { status: 403, statusText: 'Forbidden' }))

		expect(navigate).not.toHaveBeenCalled()
		expect(navigateByUrl).not.toHaveBeenCalled()
		expect(component.isSending).toBeFalse()
	})

	it('should ask for the same password twice to register', () => {
		const form = component.formRegister
		form.setValue({ userName: 'Brayan', email: 'brayan@example.com', password: 'Password123#', confirmPassword: 'Password123' })
		expect(form.valid).toBeFalse()

		form.controls.confirmPassword.setValue('Password123#')
		expect(form.valid).toBeTrue()
	})
})

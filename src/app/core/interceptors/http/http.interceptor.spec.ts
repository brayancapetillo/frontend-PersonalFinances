// - Angular Imports
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'

// - PrimeNG Imports
import { MessageService } from 'primeng/api'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Interface's Imports
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'

// - Interceptor's Imports
import { httpInterceptor } from './http.interceptor'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'

/** A session in force. Only the content of its token matters here. */
const createSession = (name: string): sessionDTO => ({
	accessToken: `e30.${btoa(JSON.stringify({ id: 1, name, exp: Math.floor(Date.now() / 1000) + 900 }))}.x`,
	expiresAt: new Date(Date.now() + 9000000).toISOString()
})

describe('httpInterceptor', () => {
	const unauthorized = { status: 401, statusText: 'Unauthorized' }

	let http: HttpClient
	let backend: HttpTestingController
	let tokens: TokenService
	let navigate: jasmine.Spy

	const renewals = (): TestRequest[] => backend.match((request) => request.url.endsWith('/auth/refreshToken'))

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideRouter([]), provideHttpClient(withInterceptors([httpInterceptor])), provideHttpClientTesting(), MessageService]
		})

		http = TestBed.inject(HttpClient)
		backend = TestBed.inject(HttpTestingController)
		tokens = TestBed.inject(TokenService)
		navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true)

		tokens.save(createSession('old'))
	})

	afterEach(() => tokens.clear())

	it('should renew once for all the requests that fail together, and send them again', () => {
		const answers: unknown[] = []
		const session: sessionDTO = createSession('new')

		for (const url of ['/a', '/b', '/c']) http.get(url).subscribe((answer: unknown) => answers.push(answer))
		for (const url of ['/a', '/b', '/c']) backend.expectOne(url).flush(null, unauthorized)

		const [renewal, ...others] = renewals()
		expect(others.length).toBe(0)
		expect(renewal.request.withCredentials).toBeTrue()
		renewal.flush({ success: true, message: '', data: session })

		for (const url of ['/a', '/b', '/c']) {
			const retry: TestRequest = backend.expectOne(url)
			expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${session.accessToken}`)
			retry.flush(url)
		}
		expect(answers).toEqual(['/a', '/b', '/c'])
	})

	it('should end the session once, without insisting, when the renewal is refused', () => {
		for (const url of ['/a', '/b']) http.get(url).subscribe({ error: () => undefined })
		for (const url of ['/a', '/b']) backend.expectOne(url).flush(null, unauthorized)

		renewals()[0].flush(null, unauthorized)

		expect(renewals().length).toBe(0)
		expect(tokens.hasTokens).toBeFalse()
		expect(navigate).toHaveBeenCalledTimes(1)
		expect(navigate.calls.first().args[0].toString()).toContain(APP_ROUTES.sessionExpired)
	})

	it('should keep the session when the server is down', () => {
		http.get('/a').subscribe({ error: () => undefined })
		backend.expectOne('/a').flush(null, unauthorized)
		renewals()[0].error(new ProgressEvent('error'))

		expect(tokens.hasSession).toBeTrue()
		expect(navigate).not.toHaveBeenCalled()
	})
})

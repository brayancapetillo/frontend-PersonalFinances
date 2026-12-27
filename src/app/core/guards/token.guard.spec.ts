// - Angular Imports
import { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { ActivatedRouteSnapshot, convertToParamMap, RouterStateSnapshot, UrlTree } from '@angular/router'
import { firstValueFrom, from, isObservable, of } from 'rxjs'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Guard's Imports
import { guestGuard } from './guest.guard'
import { tokenGuard } from './token.guard'

// - Service's Imports
import { TokenService } from '@core/services/auth/token/token.service'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'
import { createSession } from '@testing/session'

describe('guards of the session', () => {
	let tokens: TokenService
	let backend: HttpTestingController

	const state = { url: APP_ROUTES.goals } as RouterStateSnapshot
	const route = { queryParamMap: convertToParamMap({ returnUrl: APP_ROUTES.goals }) } as ActivatedRouteSnapshot

	/** Opens a page of the dashboard and says what the guard decided. */
	const open = (): Promise<string> => {
		const result = TestBed.runInInjectionContext(() => tokenGuard(route, state))
		const decision = isObservable(result) ? result : result instanceof Promise ? from(result) : of(result)

		return firstValueFrom(decision).then((value: unknown) => String(value))
	}
	const renewal = (): TestRequest => backend.expectOne((request) => request.url.endsWith('/auth/refreshToken'))

	/** Leaves the session as it is after reloading: it can be renewed, but there is no token yet. */
	const reload = (): void => {
		tokens.save(createSession(-1))
		spyOnProperty(tokens, 'hasSession').and.returnValue(true)
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		tokens = TestBed.inject(TokenService)
		backend = TestBed.inject(HttpTestingController)
	})

	afterEach(() => tokens.clear())

	it('should let in whoever has a token in force, without asking the server', async () => {
		tokens.save(createSession())

		expect(await open()).toBe('true')
		backend.expectNone(() => true)
	})

	it('should send a visitor to sign in, and remember where they were going', async () => {
		expect(await open()).toBe(`${APP_ROUTES.login}?returnUrl=${encodeURIComponent(APP_ROUTES.goals)}`)
	})

	it('should renew the session before opening the page', async () => {
		reload()
		const decision: Promise<string> = open()
		renewal().flush({ success: true, message: '', data: createSession() })

		expect(await decision).toBe('true')
		expect(tokens.hasAccess).toBeTrue()
	})

	it('should say that the session expired when the server refuses to renew it', async () => {
		reload()
		const decision: Promise<string> = open()
		renewal().flush(null, { status: 401, statusText: 'Unauthorized' })

		expect(await decision).toContain(APP_ROUTES.sessionExpired)
	})

	it('should open the page anyway when the server is down', async () => {
		reload()
		const decision: Promise<string> = open()
		renewal().error(new ProgressEvent('error'))

		expect(await decision).toBe('true')
	})

	it('should keep out of the sign in screen whoever already has a session', () => {
		const guest = (): boolean | UrlTree => TestBed.runInInjectionContext(() => guestGuard(route, state)) as boolean | UrlTree
		expect(guest()).toBeTrue()

		tokens.save(createSession())
		expect(String(guest())).toBe(APP_ROUTES.goals)
	})
})

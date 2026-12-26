// - Angular Imports
import { TestBed } from '@angular/core/testing'

// - Constant's Imports
import { cookies } from '@shared/constants/cookies/cookies'

// - Interface's Imports
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'

// - Service's Imports
import { CookieOptions, CookieService } from 'ngx-cookie-service'
import { TokenService } from './token.service'

const inSeconds = (seconds: number): number => Math.floor(Date.now() / 1000) + seconds
const createSession = (seconds: number): sessionDTO => ({
	accessToken: `e30.${btoa(JSON.stringify({ id: 7, name: 'Brayan', exp: inSeconds(900) }))}.x`,
	expiresAt: new Date(inSeconds(seconds) * 1000).toISOString()
})

describe('TokenService', () => {
	let service: TokenService
	let jar: Record<string, { value: string; expires: Date | undefined }>

	/** The service as it is after reloading the page. */
	const reload = (): TokenService => TestBed.runInInjectionContext(() => new TokenService())

	beforeEach(() => {
		jar = {}
		const cookieService: Partial<CookieService> = {
			check: (name: string) => name in jar,
			get: (name: string) => jar[name]?.value ?? '',
			delete: (name: string) => delete jar[name],
			set: (name: string, value: string, options?: unknown) =>
				(jar[name] = { value, expires: (options as CookieOptions).expires as Date | undefined })
		}

		TestBed.configureTestingModule({ providers: [{ provide: CookieService, useValue: cookieService }] })
		service = TestBed.inject(TokenService)
	})

	it('should keep a remembered session as long as it can be renewed, also after renewing it', () => {
		service.save(createSession(100), true)
		const renewed: sessionDTO = createSession(9000)
		service.save(renewed)

		expect(jar[cookies.sessionInfo].expires?.toISOString()).toBe(renewed.expiresAt)
	})

	it('should let the browser drop the rest when it closes', () => {
		service.save(createSession(9000), true)
		service.save(createSession(9000), false)

		expect(jar[cookies.sessionInfo].expires).toBeUndefined()
	})

	it('should not leave the token where a script could read it', () => {
		const session: sessionDTO = createSession(9000)
		service.save(session, true)

		expect(service.accessToken).toBe(session.accessToken)
		expect(JSON.stringify(jar)).not.toContain(session.accessToken)
	})

	it('should know after reloading whose session it is and whether it can be renewed', () => {
		service.save(createSession(9000), false)
		expect(reload().hasAccess).toBeFalse()
		expect(reload().hasSession).toBeTrue()
		expect(reload().user).toEqual({ id: 7, name: 'Brayan' })

		service.save(createSession(-1), false)
		expect(reload().hasSession).toBeFalse()
		expect(reload().hasTokens).toBeTrue()
	})

	it('should stop using the token when another tab signs out', () => {
		service.save(createSession(9000), false)
		delete jar[cookies.sessionInfo]

		expect(service.accessToken).toBe('')
		expect(service.hasSession).toBeFalse()
	})

	it('should delete the tokens that older versions left', () => {
		jar['refreshToken'] = { value: 'old', expires: undefined }
		reload()

		expect(jar['refreshToken']).toBeUndefined()
	})
})

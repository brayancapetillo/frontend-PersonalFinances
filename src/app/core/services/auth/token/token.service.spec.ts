// - Angular Imports
import { TestBed } from '@angular/core/testing'

// - Service's Imports
import { CookieOptions, CookieService } from 'ngx-cookie-service'
import { TokenService } from './token.service'

/** Seconds since 1970 a week from now. */
const NEXT_WEEK: number = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60

const tokens = { accessToken: 'access', refreshToken: `x.${btoa(JSON.stringify({ exp: NEXT_WEEK }))}.x` }

describe('TokenService', () => {
	let service: TokenService
	let expiries: Record<string, Date | undefined>

	beforeEach(() => {
		expiries = {}
		const jar: Partial<CookieService> = {
			check: (name: string) => name in expiries,
			delete: (name: string) => delete expiries[name],
			set: (name: string, _value: string, options?: unknown) => (expiries[name] = (options as CookieOptions).expires as Date | undefined)
		}

		TestBed.configureTestingModule({ providers: [{ provide: CookieService, useValue: jar }] })
		service = TestBed.inject(TokenService)
	})

	it('should keep a remembered session as long as its refresh token, also after renewing it', () => {
		service.save(tokens, true)
		service.save(tokens)

		expect(service.isRemembered).toBeTrue()
		expect(expiries['token']?.getTime()).toBe(NEXT_WEEK * 1000)
		expect(expiries['refreshToken']?.getTime()).toBe(NEXT_WEEK * 1000)
	})

	it('should let the browser drop the rest when it closes', () => {
		service.save(tokens, true)
		service.save(tokens, false)

		expect(service.isRemembered).toBeFalse()
		expect(expiries['refreshToken']).toBeUndefined()
	})
})

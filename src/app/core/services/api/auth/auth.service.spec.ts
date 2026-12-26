import { TestBed } from '@angular/core/testing'

import { AuthService } from './auth.service'
import { provideTesting } from '@testing/provideTesting'

describe('AuthService', () => {
	let service: AuthService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(AuthService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

import { TestBed } from '@angular/core/testing'

import { UserAPIService } from './user-api.service'
import { provideTesting } from '@testing/provideTesting'

describe('UserAPIService', () => {
	let service: UserAPIService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(UserAPIService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

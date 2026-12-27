import { TestBed } from '@angular/core/testing'

import { UserService } from './user.service'
import { provideTesting } from '@testing/provideTesting'

describe('UserService', () => {
	let service: UserService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(UserService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

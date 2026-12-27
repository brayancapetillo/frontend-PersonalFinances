import { TestBed } from '@angular/core/testing'

import { AccountService } from './account.service'
import { provideTesting } from '@testing/provideTesting'

describe('AccountService', () => {
	let service: AccountService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(AccountService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

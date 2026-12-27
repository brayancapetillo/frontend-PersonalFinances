import { TestBed } from '@angular/core/testing'

import { AccountTypeService } from './account-type.service'
import { provideTesting } from '@testing/provideTesting'

describe('AccountTypeService', () => {
	let service: AccountTypeService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(AccountTypeService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

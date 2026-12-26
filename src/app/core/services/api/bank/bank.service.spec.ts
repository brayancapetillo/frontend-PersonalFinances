import { TestBed } from '@angular/core/testing'

import { BankService } from './bank.service'
import { provideTesting } from '@testing/provideTesting'

describe('BankService', () => {
	let service: BankService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(BankService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

import { TestBed } from '@angular/core/testing'

import { TransactionTypeService } from './transaction-type.service'
import { provideTesting } from '@testing/provideTesting'

describe('TransactionTypeService', () => {
	let service: TransactionTypeService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(TransactionTypeService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

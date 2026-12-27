import { TestBed } from '@angular/core/testing'

import { ErrorHandlerService } from './error-handler.service'
import { provideTesting } from '@testing/provideTesting'

describe('ErrorHandlerService', () => {
	let service: ErrorHandlerService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(ErrorHandlerService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

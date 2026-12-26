import { TestBed } from '@angular/core/testing'

import { ValidateFormService } from './validate-form.service'
import { provideTesting } from '@testing/provideTesting'

describe('ValidateFormService', () => {
	let service: ValidateFormService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(ValidateFormService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

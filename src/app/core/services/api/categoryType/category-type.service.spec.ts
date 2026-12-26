import { TestBed } from '@angular/core/testing'

import { CategoryTypeService } from './category-type.service'
import { provideTesting } from '@testing/provideTesting'

describe('CategoryTypeService', () => {
	let service: CategoryTypeService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(CategoryTypeService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

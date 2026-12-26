import { TestBed } from '@angular/core/testing'

import { CategoryService } from './category.service'
import { provideTesting } from '@testing/provideTesting'

describe('CategoryService', () => {
	let service: CategoryService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(CategoryService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

import { TestBed } from '@angular/core/testing'

import { ThemeService } from './theme.service'
import { provideTesting } from '@testing/provideTesting'

describe('ThemeService', () => {
	let service: ThemeService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(ThemeService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

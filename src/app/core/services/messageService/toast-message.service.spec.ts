import { TestBed } from '@angular/core/testing'

import { ToastMessageService } from './toast-message.service'
import { provideTesting } from '@testing/provideTesting'

describe('ToastMessageService', () => {
	let service: ToastMessageService

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: provideTesting() })
		service = TestBed.inject(ToastMessageService)
	})

	it('should be created', () => {
		expect(service).toBeTruthy()
	})
})

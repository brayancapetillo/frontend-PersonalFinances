// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Subject } from 'rxjs'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { VoiceEntryComponent } from './voice-entry.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { SpeechService } from '@shared/services/voice/speech.service'

// - Util's Imports
import { createAccount } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

describe('VoiceEntryComponent', () => {
	let fixture: ComponentFixture<VoiceEntryComponent>
	let component: VoiceEntryComponent
	let voice: Subject<string>
	let close: jasmine.Spy

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [VoiceEntryComponent], providers: provideTesting() })
		const backend: HttpTestingController = TestBed.inject(HttpTestingController)
		voice = new Subject<string>()
		spyOn(TestBed.inject(SpeechService), 'listen').and.returnValue(voice)
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')
		TestBed.inject(UserService).setUser = { id: 1, name: 'Brayan' }

		fixture = TestBed.createComponent(VoiceEntryComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		backend.expectOne((request) => request.url.endsWith('/user/1/accounts')).flush({ success: true, data: [createAccount()] })
		backend
			.expectOne((request) => request.url.endsWith('/category'))
			.flush({ success: true, data: [{ id: 2, name: 'Transporte', idCategoryType: 3 }] })
	})

	it('should hand over what it heard, and save nothing', () => {
		component.toggle()
		voice.next('gasté 80')
		voice.next('gasté 80 pesos en uber')
		voice.complete()
		component.confirm()

		expect(component.isListening).toBeFalse()
		expect(close).toHaveBeenCalledOnceWith({
			draft: jasmine.objectContaining({ amount: 80, idCategory: 2, idAccount: 1, description: 'Uber' })
		})
	})

	it('should stop listening when it is asked to, and keep the text', () => {
		component.toggle()
		voice.next('gasté 80')
		component.toggle()

		expect(voice.observed).toBeFalse()
		expect(component.text).toBe('gasté 80')
	})

	it('should offer to type the phrase when it cannot listen', () => {
		component.toggle()
		voice.error('denied')
		expect(component.error).not.toBeNull()

		component.understand('120 de taxi')
		component.confirm()
		expect(close).toHaveBeenCalledTimes(1)
	})

	it('should not go on without a phrase', () => {
		component.confirm()

		expect(close).not.toHaveBeenCalled()
	})
})

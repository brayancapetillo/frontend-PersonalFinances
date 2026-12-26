// - Angular Imports
import { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { TransferFormComponent } from './transfer-form.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

describe('TransferFormComponent', () => {
	let fixture: ComponentFixture<TransferFormComponent>
	let component: TransferFormComponent
	let backend: HttpTestingController
	let close: jasmine.Spy

	const debit = createAccount()
	const card = createCard()
	const sent = (): TestRequest[] => backend.match((request) => request.method === 'POST')

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [TransferFormComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')
		TestBed.inject(UserService).setUser = { id: 1, name: 'Brayan' }

		fixture = TestBed.createComponent(TransferFormComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		backend.expectOne((request) => request.url.endsWith('/user/1/accounts')).flush({ success: true, data: [card, debit] })
		fixture.detectChanges()
	})

	it('should start from an account that holds money, and not offer it as the destination', () => {
		expect(component.form.controls.idFromAccount.value).toBe(debit.id)
		expect(component.destinations).toEqual([card])
	})

	it('should clear the destination when it becomes the origin', () => {
		component.form.controls.idToAccount.setValue(card.id)
		component.form.controls.idFromAccount.setValue(card.id)

		expect(component.form.controls.idToAccount.value).toBe(0)
	})

	it('should not send a transfer without a destination or an amount', () => {
		component.save()

		expect(sent().length).toBe(0)
	})

	it('should pay the whole debt of a card once, however many times it is clicked', () => {
		component.form.controls.idToAccount.setValue(card.id)
		component.payAll()
		component.save()
		component.save()

		const [request, ...others] = sent()
		expect(others.length).toBe(0)
		expect(request.request.body).toEqual(jasmine.objectContaining({ idFromAccount: debit.id, idToAccount: card.id, amount: 800 }))

		request.flush({ success: true, data: { amount: 800, isCardPayment: true, fromAccountName: 'Nómina', toAccountName: 'Oro' } })
		expect(close).toHaveBeenCalledOnceWith({ register: true })
	})

	it('should stay open when the API refuses it', () => {
		component.form.patchValue({ idToAccount: card.id, amount: 10 })
		component.save()
		sent()[0].flush(null, { status: 500, statusText: 'Error' })

		expect(close).not.toHaveBeenCalled()
		expect(component.isSaving).toBeFalse()
	})
})

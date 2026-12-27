// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { AccountFormComponent } from './account-form.component'

// - Model's Imports
import { Bank } from '@shared/models/bank/bank'

// - Util's Imports
import { provideTesting } from '@testing/provideTesting'

const BANKS: Bank[] = [
	{ id: 5, name: 'Banorte' },
	{ id: 17, name: 'Efectivo' }
]
const [DEBIT, CREDIT, CASH] = [
	{ id: 1, name: 'Débito' },
	{ id: 2, name: 'Crédito' },
	{ id: 3, name: 'Efectivo' }
]

describe('AccountFormComponent', () => {
	let component: AccountFormComponent
	let fixture: ComponentFixture<AccountFormComponent>
	let backend: HttpTestingController
	let close: jasmine.Spy

	const open = (): void => {
		TestBed.configureTestingModule({ imports: [AccountFormComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')

		fixture = TestBed.createComponent(AccountFormComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		backend.expectOne((request) => request.url.endsWith('/bank')).flush({ success: true, data: BANKS })
		backend.expectOne((request) => request.url.endsWith('/accountType')).flush({ success: true, data: [DEBIT, CREDIT, CASH] })
		flush()
	}

	/** What the form sends. */
	const send = (): Record<string, unknown> => {
		component.registerAccount()
		const { request } = backend.expectOne(({ method }) => method === 'POST')

		return request.body
	}

	it('should start as a debit account, without anything to save', fakeAsync(() => {
		open()

		expect(component.formCard.controls.accountType.value).toEqual(jasmine.objectContaining({ id: DEBIT.id }))
		expect(component.formCard.dirty).toBeFalse()
	}))

	it('should ask only for what each kind of account has', fakeAsync(() => {
		open()
		const { accountType, bank, balance, creditLimit } = component.formCard.controls

		accountType.setValue(CREDIT)
		expect([bank.enabled, balance.enabled, creditLimit.enabled]).toEqual([true, false, true])
		accountType.setValue(CASH)
		expect([bank.enabled, balance.enabled, creditLimit.enabled]).toEqual([false, true, false])
	}))

	it('should register cash with its own bank and a number nobody has to make up', fakeAsync(() => {
		open()
		component.formCard.patchValue({ accountType: CASH, name: 'Cartera', balance: 300 })
		const body = send()

		expect(body).toEqual(jasmine.objectContaining({ name: 'Cartera', idBank: 17, idAccountType: 3, balance: 300 }))
		expect(body['accountNumber']).toMatch(/^\d{16}$/)
	}))

	it('should register a card with its line, and no balance', fakeAsync(() => {
		open()
		component.formCard.patchValue({
			accountType: CREDIT,
			name: 'Oro',
			bank: BANKS[0],
			numberCard: '4111-2222-3333-4444',
			creditLimit: 20000,
			creditUsed: 5000,
			cutOffDate: new Date(2026, 11, 10),
			paymentDueDate: new Date(2026, 11, 28)
		})
		expect(component.usagePercent).toBe(25)

		expect(send()).toEqual(
			jasmine.objectContaining({ idBank: 5, balance: 0, accountNumber: '4111222233334444', creditLimit: 20000, creditUsed: 5000 })
		)
	}))

	it('should stay open and say what is missing', fakeAsync(() => {
		open()
		component.registerAccount()
		flush()

		backend.expectNone(({ method }) => method === 'POST')
		expect(component.errorOf('name', 'nameAccount')).not.toBe('')
		expect(close).not.toHaveBeenCalled()
	}))
})

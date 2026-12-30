// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { AccountFormComponent } from './account-form.component'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { Bank } from '@shared/models/bank/bank'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

const BANKS: Bank[] = [
	{ id: 5, name: 'Banorte' },
	{ id: 17, name: 'Efectivo' },
	{ id: 18, name: 'Edenred' }
]
const [DEBIT, CREDIT, CASH, VOUCHER] = [
	{ id: 1, name: 'Débito' },
	{ id: 2, name: 'Crédito' },
	{ id: 3, name: 'Efectivo' },
	{ id: 4, name: 'Vales' }
]

describe('AccountFormComponent', () => {
	let component: AccountFormComponent
	let fixture: ComponentFixture<AccountFormComponent>
	let backend: HttpTestingController
	let close: jasmine.Spy

	const open = (account?: Account): void => {
		TestBed.configureTestingModule({ imports: [AccountFormComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		TestBed.inject(DynamicDialogConfig).data = { account }
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')

		fixture = TestBed.createComponent(AccountFormComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		backend.expectOne((request) => request.url.endsWith('/bank')).flush({ success: true, data: BANKS })
		backend.expectOne((request) => request.url.endsWith('/accountType')).flush({ success: true, data: [DEBIT, CREDIT, CASH, VOUCHER] })
		flush()
	}

	/** What the form sends. */
	const send = (expected: string = 'POST'): Record<string, unknown> => {
		component.save()
		const { request } = backend.expectOne(({ method }) => method === expected)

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

	it('should register cash with its own bank and without a number', fakeAsync(() => {
		open()
		component.formCard.patchValue({ accountType: CASH, name: 'Cartera', balance: 300 })
		const body = send()

		expect(body).toEqual(jasmine.objectContaining({ name: 'Cartera', idBank: 17, idAccountType: 3, balance: 300, accountNumber: null }))
	}))

	it('should ask who issues the vouchers, and not insist on their number', fakeAsync(() => {
		open()
		const { accountType, bank } = component.formCard.controls
		bank.setValue(BANKS[0])
		expect(component.banks).toEqual([BANKS[0]])

		accountType.setValue(VOUCHER)
		expect(component.banks).toEqual([BANKS[2]])
		expect(bank.value).toBeNull()

		component.formCard.patchValue({ name: 'Despensa', bank: BANKS[2], balance: 1200 })
		expect(send()).toEqual(jasmine.objectContaining({ idBank: 18, idAccountType: 4, balance: 1200, accountNumber: null }))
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
		component.save()
		flush()

		backend.expectNone(({ method }) => method === 'POST')
		expect(component.errorOf('name', 'nameAccount')).not.toBe('')
		expect(close).not.toHaveBeenCalled()
	}))

	describe('to correct an account', () => {
		const CUT_OFF: Date = new Date(2026, 11, 10)
		const card = (): Account =>
			createCard({
				idBank: 5,
				cutOffDate: CUT_OFF,
				paymentDueDate: new Date(2026, 11, 28)
			})

		it('should start with what the account has, without anything to save', fakeAsync(() => {
			open(card())

			expect(component.formCard.value).toEqual(jasmine.objectContaining({ name: 'Oro', bank: BANKS[0], creditLimit: 2000, cutOffDate: CUT_OFF }))
			expect(component.formCard.valid).toBeTrue()
			expect(component.formCard.dirty).toBeFalse()
			expect(fixture.nativeElement.querySelector('app-choice-field')).toBeNull()
		}))

		it('should send only what changed, and close when it is saved', fakeAsync(() => {
			open(card())
			const paymentDueDate: Date = new Date(2027, 0, 28)
			component.formCard.patchValue({ creditLimit: 45000, paymentDueDate })
			component.save()

			const update = backend.expectOne(({ method, url }) => method === 'PUT' && url.endsWith('/account/2'))
			expect(update.request.body).toEqual({ creditLimit: 45000, paymentDueDate: new Date('2027-01-28T00:00:00.000Z') })
			update.flush({ success: true, data: {} })
			flush()

			expect(close).toHaveBeenCalledOnceWith({ register: true })
		}))

		it('should keep the bank the cash already had', fakeAsync(() => {
			open(createAccount({ idBank: 17, idAccountType: CASH.id, balance: 300, accountNumber: null }))
			component.formCard.patchValue({ balance: 280 })

			expect(send('PUT')).toEqual({ balance: 280 })
		}))

		it('should not get stuck on a balance its movements left below zero', fakeAsync(() => {
			open(createAccount({ idBank: 5, balance: -50 }))
			component.formCard.patchValue({ name: 'Ahorro' })
			expect(component.formCard.valid).toBeTrue()

			component.formCard.patchValue({ balance: -10 })
			expect(component.formCard.controls.balance.errors).toEqual(jasmine.objectContaining({ min: jasmine.anything() }))

			component.formCard.patchValue({ balance: -50 })
			expect(send('PUT')).toEqual({ name: 'Ahorro' })
		}))

		it('should stay open when it could not be saved', fakeAsync(() => {
			open(createAccount({ idBank: 5 }))
			component.formCard.patchValue({ name: 'Ahorro' })
			component.save()
			backend
				.expectOne(({ method }) => method === 'PUT')
				.flush({ message: 'account number is already registered' }, { status: 409, statusText: 'Conflict' })
			flush()

			expect(close).not.toHaveBeenCalled()
			expect(component.isSaving).toBeFalse()
		}))
	})
})

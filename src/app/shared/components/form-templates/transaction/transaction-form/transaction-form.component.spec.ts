// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { TransactionFormComponent } from './transaction-form.component'

// - Interface's Imports
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'

// - Util's Imports
import { createAccount } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

const CATEGORIES = [
	{ id: 1, name: 'Salario', idCategoryType: 1 },
	{ id: 2, name: 'Comida', idCategoryType: 3 }
]
const TYPES = [
	{ id: 1, name: 'Ingresos' },
	{ id: 3, name: 'Gastos variables' }
]
const RECEIPT: string = 'data:image/jpeg;base64,AAAA'

describe('TransactionFormComponent', () => {
	let component: TransactionFormComponent
	let fixture: ComponentFixture<TransactionFormComponent>
	let backend: HttpTestingController
	let close: jasmine.Spy

	const answer = (path: string, data: unknown): void => backend.expectOne((request) => request.url.endsWith(path)).flush({ success: true, data })

	/** Opens the form with what its dialog gives it. */
	const open = (data: { draft?: transactionDraft; transaction?: Partial<transactionListItem>; day?: Date }): void => {
		TestBed.configureTestingModule({ imports: [TransactionFormComponent], providers: provideTesting() })
		TestBed.inject(DynamicDialogConfig).data = data
		TestBed.inject(UserService).setUser = { id: 1, name: 'Brayan' }
		backend = TestBed.inject(HttpTestingController)
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')

		fixture = TestBed.createComponent(TransactionFormComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		answer('/category', CATEGORIES)
		answer('/categoryType', TYPES)
		answer('/transactionType', [{ id: 9, name: 'required' }])
		answer('/user/1/accounts', [createAccount()])
		flush()
	}

	const draft: transactionDraft = { amount: 250, idCategory: 2, idAccount: 1, date: new Date(2026, 2, 5), concept: 'Súper' }

	it('should be ready to confirm with a draft, on its own day', fakeAsync(() => {
		open({ draft })
		const { value, valid, dirty } = component.formTransaction

		expect([valid, dirty]).toEqual([true, true])
		expect(value.categoryType?.id).toBe(3)
		expect(value.transactionDate?.toDateString()).toBe(draft.date.toDateString())
	}))

	it('should start on the day of the calendar it was opened from, without asking to save it', fakeAsync(() => {
		open({ day: new Date(2026, 2, 5) })
		const { value, dirty } = component.formTransaction

		expect(value.transactionDate?.toDateString()).toBe(new Date(2026, 2, 5).toDateString())
		expect(dirty).toBeFalse()
	}))

	it('should say how the account is left, by the type of the category', fakeAsync(() => {
		open({ draft })
		expect([component.isIncome, component.outcome]).toEqual([false, 'Nómina quedará en $750.00'])

		component.formTransaction.controls.category.setValue(CATEGORIES[0])
		expect([component.isIncome, component.outcome]).toEqual([true, 'Nómina quedará en $1,250.00'])
	}))

	it('should offer the concepts of the category, and choose it by the concept', fakeAsync(() => {
		open({})
		answer('/transaction/concept', [
			{ idCategory: 2, concept: 'Tacos', uses: 8, lastUsed: '' },
			{ idCategory: 1, concept: 'Quincena', uses: 2, lastUsed: '' }
		])
		flush()

		expect(component.conceptsFor('')).toEqual(['Tacos', 'Quincena'])
		component.chooseConcept('Tacos')
		expect(component.formTransaction.controls.category.value?.id).toBe(2)
		expect(component.formTransaction.controls.categoryType.value?.id).toBe(3)
		expect(component.conceptsFor('')).toEqual(['Tacos'])
	}))

	it('should save the concept as it was written before, apart from the note', fakeAsync(() => {
		open({ draft: { ...draft, concept: 'tacos ' } })
		answer('/transaction/concept', [{ idCategory: 2, concept: 'Tacos', uses: 8, lastUsed: '' }])
		flush()
		component.formTransaction.controls.description.setValue(' con Juan')
		component.saveTransaction()

		const { body } = backend.expectOne((request) => request.method === 'POST').request
		expect([body.concept, body.description]).toEqual(['Tacos', 'con Juan'])
	}))

	it('should ask for what the draft does not say', fakeAsync(() => {
		open({ draft: { ...draft, amount: null, idAccount: null } })
		component.saveTransaction()
		flush()

		expect(component.formTransaction.valid).toBeFalse()
		backend.expectNone((request) => request.method === 'POST')
	}))

	it('should offer only the categories of the chosen type', fakeAsync(() => {
		open({ draft })
		component.formTransaction.controls.categoryType.setValue(TYPES[0])

		expect(component.category.map(({ id }) => id)).toEqual([1])
		expect(component.formTransaction.controls.category.value).toBeNull()
	}))

	it('should send the photo once the transaction exists', fakeAsync(() => {
		open({ draft })
		component.changeReceipt(RECEIPT)
		component.saveTransaction()

		backend.expectNone((request) => request.url.endsWith('/receipt'))
		backend.expectOne((request) => request.method === 'POST').flush({ success: true, data: { id: 30 } })
		flush()
		const photo = backend.expectOne((request) => request.url.endsWith('/transaction/30/receipt'))
		expect([photo.request.method, photo.request.body]).toEqual(['PUT', { image: RECEIPT }])
		photo.flush({ success: true, data: null })
		flush()

		expect(close).toHaveBeenCalledOnceWith({ register: true })
	}))

	it('should bring the photo it has, and touch it only when it changes', fakeAsync(() => {
		const transaction = {
			id: 30,
			amount: 10,
			idCategory: 2,
			idAccount: 1,
			idTransactionType: 9,
			thirdParties: false,
			transactionDate: new Date(2026, 2, 5).toISOString(),
			concept: '',
			description: '',
			movesBalance: true,
			hasReceipt: true
		}
		open({ transaction })
		answer('/transaction/30/receipt', RECEIPT)
		flush()
		expect(component.receipt).toBe(RECEIPT)

		component.saveTransaction()
		backend.expectOne((request) => request.method === 'PUT').flush({ success: true, data: { id: 30 } })
		flush()
		backend.expectNone((request) => request.url.endsWith('/receipt'))
		expect(close).toHaveBeenCalledTimes(1)
	}))
})

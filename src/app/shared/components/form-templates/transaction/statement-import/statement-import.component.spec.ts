// - Angular Imports
import { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { StatementImportComponent } from './statement-import.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { StatementReaderService } from '@shared/services/files/statement-reader.service'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'
import { provideTesting } from '@testing/provideTesting'

const CATEGORIES = [
	{ id: 1, name: 'Salario', idCategoryType: 1 },
	{ id: 2, name: 'Comida', idCategoryType: 3 },
	{ id: 3, name: 'Transporte', idCategoryType: 3 }
]

const FILE: string[][] = [
	['Fecha', 'Concepto', 'Importe'],
	['01/03/2025', 'WALMART', '-100'],
	['02/03/2025', 'XYZ 01', '-50'],
	['03/03/2025', 'SIN TEXTO', '900']
]

describe('StatementImportComponent', () => {
	let fixture: ComponentFixture<StatementImportComponent>
	let component: StatementImportComponent
	let backend: HttpTestingController
	let read: jasmine.Spy

	const answer = (path: string, data: unknown): void => backend.expectOne((request) => request.url.endsWith(path)).flush({ success: true, data })
	const imports = (): TestRequest[] => backend.match((request) => request.url.endsWith('/transaction/import'))
	const open = (rows: string[][] | string = FILE): void => {
		read.and.resolveTo(rows)
		component.read(new File([], 'estado.csv'))
		flush()
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [StatementImportComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		read = spyOn(TestBed.inject(StatementReaderService), 'read')
		TestBed.inject(UserService).setUser = { id: 1, name: 'Brayan' }

		fixture = TestBed.createComponent(StatementImportComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		answer('/user/1/accounts', [createAccount(), createCard()])
		answer('/category', CATEGORIES)
		answer('/transactionType', [
			{ id: 7, name: 'optional' },
			{ id: 8, name: 'required' }
		])
	})

	it('should leave out the duplicates and suggest a category, first the one used before', fakeAsync(() => {
		open()
		answer('/import/preview', [
			{ isDuplicate: true, idCategory: null, concept: '' },
			{ isDuplicate: false, idCategory: 3, concept: '' },
			{ isDuplicate: false, idCategory: null, concept: '' }
		])

		expect(component.rows.map(({ isSelected, idCategory }) => [isSelected, idCategory])).toEqual([
			[false, 2],
			[true, 3],
			[true, 0]
		])
		expect(component.summary).toEqual({ count: 2, income: 900, expense: 50, withoutCategory: 1 })
	}))

	it('should not import anything without a category, and send the amounts without their sign', fakeAsync(() => {
		open()
		answer('/import/preview', Array(3).fill({ isDuplicate: false, idCategory: null, concept: '' }))
		const close = spyOn(TestBed.inject(DynamicDialogRef), 'close')

		component.save()
		expect(imports().length).toBe(0)

		component.fillCategories(true, 1)
		component.fillCategories(false, 3)
		component.save()
		component.save()

		const [request, ...others] = imports()
		expect(others.length).toBe(0)
		expect(request.request.body).toEqual({
			idAccount: 1,
			idTransactionType: 8,
			movesBalance: false,
			lines: [
				{ day: '2025-03-01', amount: 100, concept: '', description: 'WALMART', idCategory: 2 },
				{ day: '2025-03-02', amount: 50, concept: '', description: 'XYZ 01', idCategory: 3 },
				{ day: '2025-03-03', amount: 900, concept: '', description: 'SIN TEXTO', idCategory: 1 }
			]
		})
		request.flush({ success: true, data: 3 })
		expect(close).toHaveBeenCalledOnceWith({ register: true })
	}))

	it('should say what happens to the balance, also when it is what a card owes', fakeAsync(() => {
		open()
		answer('/import/preview', Array(3).fill({ isDuplicate: false, idCategory: null, concept: '' }))

		expect(component.outcome).toContain('1,000.00')
		component.movesBalance = true
		expect(component.outcome).toContain('1,750.00')
		component.idAccount = 2
		expect(component.outcome).toContain('50.00')
	}))

	it('should ask for the columns it could not find', fakeAsync(() => {
		open([
			['A', 'B'],
			['uno', 'dos']
		])

		expect(component.error).not.toBeNull()
		backend.expectNone((request) => request.url.endsWith('/import/preview'))
	}))

	it('should explain why a file cannot be read', fakeAsync(() => {
		open('oldExcel')

		expect(component.error).toContain('.xlsx')
		expect(component.guess).toBeNull()
	}))
})

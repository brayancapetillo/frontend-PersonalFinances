// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { BudgetFormComponent } from './budget-form.component'

// - Interface's Imports
import { budgetCard, budgetDialogData } from '@shared/interfaces/dtos/budget/budget'

// - Util's Imports
import { buildMonthPeriod } from '@shared/utils/date/date'
import { provideTesting } from '@testing/provideTesting'

describe('BudgetFormComponent', () => {
	let component: BudgetFormComponent
	let backend: HttpTestingController
	let close: jasmine.Spy

	const period = buildMonthPeriod(new Date(2026, 11, 15))

	const open = (data: Partial<budgetDialogData>): void => {
		TestBed.configureTestingModule({ imports: [BudgetFormComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		TestBed.inject(DynamicDialogConfig).data = { period, categories: [{ id: 4, name: 'Comida', idCategoryType: 3 }], ...data }
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')

		const fixture = TestBed.createComponent(BudgetFormComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	}

	it('should budget a category for the month of the screen', () => {
		open({})
		component.save()
		expect([component.errorOf('idCategory'), component.errorOf('amount')]).not.toContain('')

		component.form.setValue({ idCategory: 4, amount: 1540.1 })
		component.save()
		const request = backend.expectOne(({ method }) => method === 'POST')
		expect(request.request.body).toEqual({
			idCategory: 4,
			amount: 1540.1,
			startDate: period.from.toISOString(),
			endDate: period.to.toISOString()
		})
		request.flush({ success: true, data: {} })
		expect(close).toHaveBeenCalledOnceWith({ register: true })
	})

	it('should change only the amount of an existing one', () => {
		open({ categories: [], budget: { id: 9, idCategory: 4, amount: 500, categoryName: 'Comida' } as budgetCard })
		component.form.patchValue({ amount: 650 })
		component.save()

		const { request } = backend.expectOne(({ method, url }) => method === 'PUT' && url.endsWith('/budget/9'))
		expect(request.body).toEqual({ amount: 650 })
	})
})

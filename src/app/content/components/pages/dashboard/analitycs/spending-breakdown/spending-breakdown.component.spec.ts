import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { of } from 'rxjs'

import { SpendingBreakdownComponent } from './spending-breakdown.component'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { buildMonthPeriod } from '@shared/utils/date/date'
import { provideTesting } from '@testing/provideTesting'
import { createMovement } from '@testing/snapshot'

describe('SpendingBreakdownComponent', () => {
	let fixture: ComponentFixture<SpendingBreakdownComponent>
	let component: SpendingBreakdownComponent

	const text = (): string => (fixture.nativeElement as HTMLElement).textContent ?? ''

	beforeEach(async () => {
		await TestBed.configureTestingModule({ imports: [SpendingBreakdownComponent], providers: provideTesting() }).compileComponents()

		fixture = TestBed.createComponent(SpendingBreakdownComponent)
		component = fixture.componentInstance
		fixture.componentRef.setInput('expenses', [
			createMovement({ concept: 'Tacos', amount: 300, categoryName: 'Comida' }),
			createMovement({ concept: 'Pizza', amount: 100, categoryName: 'Comida' }),
			createMovement({ concept: 'Playera', amount: 250, idCategory: 9, categoryName: 'Ropa' })
		])
		fixture.componentRef.setInput('previous', [])
		fixture.componentRef.setInput('period', buildMonthPeriod(new Date(2026, 11, 1)))
		fixture.detectChanges()
	})

	it('should open a category into its concepts, and go back', () => {
		expect(component.rows.map(({ name }) => name)).toEqual(['Comida', 'Ropa'])
		expect(component.total).toBe(650)

		component.open('7')
		fixture.detectChanges()
		expect(component.rows.map(({ name }) => name)).toEqual(['Tacos', 'Pizza'])
		expect(component.slices.map(({ name }) => name)).toEqual(['Tacos', 'Pizza'])
		expect(component.total).toBe(400)
		expect(text()).not.toContain('Ropa')

		component.back()
		expect(component.total).toBe(650)
	})

	it('should lead from a concept to its movements', () => {
		const navigate: jasmine.Spy = spyOn(TestBed.inject(Router), 'navigate')
		component.open('7')
		component.open('tacos')

		expect(navigate).toHaveBeenCalledWith(['/dashboard/transactions'], { queryParams: { month: '2026-12', idCategory: 7, concept: 'Tacos' } })
	})

	it('should keep the category open while it has expenses', () => {
		component.open('7')
		fixture.componentRef.setInput('expenses', [createMovement({ concept: 'Sushi', categoryName: 'Comida' })])
		fixture.detectChanges()
		expect(component.rows.map(({ name }) => name)).toEqual(['Sushi'])

		fixture.componentRef.setInput('expenses', [createMovement({ idCategory: 9, categoryName: 'Ropa' })])
		fixture.detectChanges()
		expect(component.category).toBeNull()
	})

	it('should join the chosen concepts under one name', () => {
		const service: TransactionService = TestBed.inject(TransactionService)
		const [tacos, taco, pizza] = [
			{ idCategory: 7, concept: 'Tacos', uses: 8, lastUsed: '' },
			{ idCategory: 7, concept: 'Taco', uses: 2, lastUsed: '' },
			{ idCategory: 7, concept: 'Pizza', uses: 1, lastUsed: '' }
		]
		spyOn(service, 'getConcepts').and.returnValue(of([tacos, taco, pizza, { ...pizza, idCategory: 9 }]))
		const rename: jasmine.Spy = spyOn(service, 'renameConcept').and.returnValue(of(10))
		const notify: jasmine.Spy = spyOn(TestBed.inject(DataEventsService), 'notify')

		component.open('7')
		component.organize()
		expect(component.concepts.length).toBe(3)

		component.toggle(tacos)
		expect(component.canSave).toBeFalse()
		component.toggle(taco)
		expect(component.name.value).toBe('Tacos')
		expect(component.affected).toBe(10)
		component.save()

		expect(rename).toHaveBeenCalledOnceWith({ idCategory: 7, concepts: ['Tacos', 'Taco'], concept: 'Tacos' })
		expect(notify).toHaveBeenCalled()
		expect(component.isOrganizing).toBeFalse()
	})
})

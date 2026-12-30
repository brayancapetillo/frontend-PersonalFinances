// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { GoalMovementsComponent } from './goal-movements.component'

// - Interface's Imports
import { goalMovementsData } from '@shared/interfaces/dtos/goal/goal'

// - Util's Imports
import { createGoal, createGoalMovement } from '@testing/goal'
import { provideTesting } from '@testing/provideTesting'

describe('GoalMovementsComponent', () => {
	let component: GoalMovementsComponent
	let backend: HttpTestingController
	let close: jasmine.Spy

	const open = (data: goalMovementsData): void => {
		TestBed.configureTestingModule({ imports: [GoalMovementsComponent], providers: provideTesting() })
		backend = TestBed.inject(HttpTestingController)
		TestBed.inject(DynamicDialogConfig).data = data
		close = spyOn(TestBed.inject(DynamicDialogRef), 'close')

		const fixture = TestBed.createComponent(GoalMovementsComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
	}

	const deposit = createGoalMovement({ id: 3, amount: 400 })

	it('should ask why before taking money out, and take it as a negative amount', () => {
		open({ goal: createGoal({ currentAmount: 400, movements: [deposit] }), direction: 'withdrawal' })
		component.form.patchValue({ amount: 150.5 })
		component.save()
		backend.expectNone(({ method }) => method === 'POST')
		expect(component.noteError).not.toBe('')

		component.form.patchValue({ note: ' Una llanta ' })
		component.save()
		const request = backend.expectOne(({ method, url }) => method === 'POST' && url.endsWith('/goal/7/contribution'))
		expect(request.request.body).toEqual(jasmine.objectContaining({ amount: -150.5, note: 'Una llanta' }))
		request.flush({ success: true, data: {} })
		expect(close).toHaveBeenCalledOnceWith({ register: true })
	})

	it('should not let more in or out than what fits', () => {
		open({ goal: createGoal({ currentAmount: 400, targetAmount: 1000 }), direction: 'deposit' })
		component.form.patchValue({ amount: 600 })
		expect(component.amountError).toBe('')
		component.form.patchValue({ amount: 600.01 })
		expect(component.amountError).not.toBe('')

		component.form.patchValue({ direction: 'withdrawal', amount: 400.01 })
		expect(component.amountError).not.toBe('')
	})

	it('should correct a movement without moving its hour, and stay open', () => {
		open({ goal: createGoal({ currentAmount: 400, movements: [deposit] }) })
		component.edit(deposit)
		component.form.patchValue({ amount: 250 })
		expect(component.amountAfter).toBe(250)

		component.save()
		const request = backend.expectOne(({ method, url }) => method === 'PUT' && url.endsWith('/goal/7/contribution/3'))
		expect(request.request.body).toEqual({ amount: 250, note: '', movementDate: deposit.movementDate })
		request.flush({ success: true, data: {} })
		backend
			.expectOne(({ url }) => url.endsWith('/goal'))
			.flush({ success: true, data: [createGoal({ currentAmount: 250, movements: [{ ...deposit, amount: 250 }] })] })

		expect(component.rows.map(({ amount }) => amount)).toEqual([250])
		expect([component.isFormOpen, close.calls.count()]).toEqual([false, 0])
	})

	it('should only read the ones of the account it follows, and the ones the server has not seen', () => {
		open({ goal: createGoal({ movements: [createGoalMovement({ id: 0 })] }) })
		expect(component.rows.map(({ movement }) => movement)).toEqual([undefined])

		TestBed.resetTestingModule()
		open({ goal: createGoal({ idAccount: 5, accountName: 'Ahorro' }) })
		const item = { movesBalance: true, isIncome: true, concept: 'Nómina', idAccount: 5, amount: 900, transactionDate: '2026-12-10T12:00:00.000Z' }
		backend
			.expectOne(({ url }) => url.endsWith('/transaction'))
			.flush({
				success: true,
				data: [
					{ ...item, id: 1 },
					{ ...item, id: 2, idAccount: 9 }
				]
			})
		backend
			.expectOne(({ url }) => url.endsWith('/transfer'))
			.flush({
				success: true,
				data: [{ id: 4, idFromAccount: 5, idToAccount: 9, amount: 100, transferDate: '2026-12-12T12:00:00.000Z', description: 'Renta' }]
			})

		expect(component.rows.map(({ title, amount, movement }) => [title, amount, movement])).toEqual([
			['Renta', -100, undefined],
			['Nómina', 900, undefined]
		])
	})
})

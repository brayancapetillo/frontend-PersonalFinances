// - Angular Imports
import { HttpTestingController } from '@angular/common/http/testing'
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing'

// - PrimeNG Imports
import { DynamicDialogConfig } from 'primeng/dynamicdialog'

// - Component's Imports
import { GoalFormComponent } from './goal-form.component'

// - Interface's Imports
import { goalItem } from '@shared/interfaces/dtos/goal/goal'

// - Util's Imports
import { createAccount, createCard } from '@testing/account'
import { createGoal } from '@testing/goal'
import { provideTesting } from '@testing/provideTesting'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'

describe('GoalFormComponent', () => {
	let component: GoalFormComponent
	let fixture: ComponentFixture<GoalFormComponent>
	let backend: HttpTestingController

	const open = (goal?: goalItem): void => {
		TestBed.configureTestingModule({ imports: [GoalFormComponent], providers: provideTesting() })
		TestBed.inject(UserService).setUser = { id: 1, name: 'Brayan' }
		backend = TestBed.inject(HttpTestingController)
		TestBed.inject(DynamicDialogConfig).data = { goal }

		fixture = TestBed.createComponent(GoalFormComponent)
		component = fixture.componentInstance
		fixture.detectChanges()
		backend
			.expectOne((request) => request.url.endsWith('/accounts'))
			.flush({ success: true, data: [createAccount({ id: 5, name: 'Ahorro', balance: 12000 }), createCard()] })
		flush()
	}

	/** What the form sends. */
	const sent = (method: string): Record<string, unknown> => {
		component.save()

		return backend.expectOne((request) => request.method === method).request.body
	}

	const values = { name: ' Viaje ', targetAmount: 50000, targetDate: '2099-05-31' }

	it('should create a goal with what it already has', fakeAsync(() => {
		open()
		component.form.patchValue({ ...values, currentAmount: 1500 })

		expect(sent('POST')).toEqual({
			name: 'Viaje',
			targetAmount: 50000,
			targetDate: new Date(2099, 4, 31, 23, 59, 59, 999).toISOString(),
			idAccount: null,
			currentAmount: 1500
		})
	}))

	it('should follow an account that holds money, and never a card', fakeAsync(() => {
		open()
		expect(component.accounts.map(({ id }) => id)).toEqual([5])

		component.form.patchValue({ ...values, currentAmount: 1500, source: 'account' })
		component.save()
		backend.expectNone(({ method }) => method === 'POST')
		expect(component.accountError).not.toBe('')

		component.form.patchValue({ idAccount: 5 })
		expect(component.outcome).toContain('$12,000.00')
		expect(sent('POST')).toEqual(jasmine.objectContaining({ idAccount: 5, currentAmount: 0 }))
	}))

	it('should not go below what is saved, unless it starts to follow an account', fakeAsync(() => {
		open(createGoal({ currentAmount: 400 }))
		component.form.patchValue({ targetAmount: 300 })
		component.save()
		backend.expectNone(({ method }) => method === 'PUT')
		expect(component.targetError).toContain('$400.00')

		component.form.patchValue({ source: 'account', idAccount: 5 })
		expect(sent('PUT')).toEqual(jasmine.objectContaining({ targetAmount: 300, idAccount: 5 }))
	}))

	it('should say that a goal keeps what it has when it stops following its account', fakeAsync(() => {
		open(createGoal({ idAccount: 5, accountName: 'Ahorro', currentAmount: 12000 }))
		expect(component.followsAccount).toBeTrue()

		component.form.patchValue({ source: 'own' })
		expect(component.outcome).toContain('Ahorro')
		expect(sent('PUT')).toEqual(jasmine.objectContaining({ idAccount: null }))
	}))
})

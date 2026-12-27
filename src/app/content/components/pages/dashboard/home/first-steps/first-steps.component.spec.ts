import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { of } from 'rxjs'

import { provideTesting } from '@testing/provideTesting'
import { BudgetService } from '@core/services/api/budget/budget.service'
import { ScheduledJobService } from '@core/services/api/scheduledJob/scheduled-job.service'
import { FirstStepsComponent } from './first-steps.component'

describe('FirstStepsComponent', () => {
	let fixture: ComponentFixture<FirstStepsComponent>

	/** Shows the guide to somebody who has what it is told. */
	const show = (hasAccounts: boolean, jobs: unknown[] | null, budgets: unknown[]): void => {
		TestBed.configureTestingModule({ imports: [FirstStepsComponent], providers: provideTesting() })
		spyOn(TestBed.inject(ScheduledJobService), 'getJobs').and.returnValue(of(jobs as never[] | null))
		spyOn(TestBed.inject(BudgetService), 'getBudgets').and.returnValue(of({ budgets: budgets as never[], unbudgeted: [] }))

		fixture = TestBed.createComponent(FirstStepsComponent)
		fixture.componentRef.setInput('hasAccounts', hasAccounts)
		fixture.detectChanges()
	}

	const buttons = (): HTMLButtonElement[] => [...fixture.nativeElement.querySelectorAll('li button')]

	it('should ask a new user for the account before the payroll', () => {
		show(false, [], [])

		expect(buttons().map((button: HTMLButtonElement) => button.disabled)).toEqual([false, true, false])
	})

	it('should tick what is done and open the form of the next step', () => {
		show(true, [], [])
		const navigate: jasmine.Spy = spyOn(TestBed.inject(Router), 'navigate')
		buttons()[0].click()

		expect(fixture.componentInstance.done).toBe(1)
		expect(navigate).toHaveBeenCalledWith(['/dashboard/settings'], { queryParams: { section: 'jobs', action: 'new' } })
	})

	it('should leave when everything is done, and stay away when it does not know', () => {
		show(true, [{}], [{}])
		expect(buttons().length).toBe(0)

		TestBed.resetTestingModule()
		show(true, null, [])
		expect(buttons().length).toBe(0)
	})
})

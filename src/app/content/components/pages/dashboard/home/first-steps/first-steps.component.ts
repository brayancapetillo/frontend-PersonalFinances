// - Angular Imports
import { Component, EventEmitter, inject, Input, OnChanges, OnDestroy, Output } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Router } from '@angular/router'
import { forkJoin, Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCalendarCheck, faCheck, faCreditCard, faHandHoldingDollar, faXmark } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { QUICK_ACTION } from '@shared/constants/global/routes/quickAction'

// - Util's Imports
import { buildMonthPeriod } from '@shared/utils/date/date'

// - Interface's Imports
import { firstStep } from '@shared/interfaces/components/onboarding/firstStep'

// - Service's Imports
import { BudgetService } from '@core/services/api/budget/budget.service'
import { ScheduledJobService } from '@core/services/api/scheduledJob/scheduled-job.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'

/**
 * First steps: what a new user has to do before the dashboard has anything to
 * show. Each step is ticked by what the account really has, so it does not
 * matter where it was done from, and the card leaves on its own at the end.
 *
 * @component
 * @example
 * <app-first-steps [hasAccounts]="hasAccounts" (dismissed)="hideFirstSteps()" />
 */
@Component({
	selector: 'app-first-steps',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule, CardComponent, TooltipModule],
	templateUrl: './first-steps.component.html'
})
export class FirstStepsComponent implements OnChanges, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly budgetService: BudgetService = inject(BudgetService)
	private readonly scheduledJobService: ScheduledJobService = inject(ScheduledJobService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	private readonly router: Router = inject(Router)

	//+================= INPUTS / OUTPUTS =================+\\
	@Input({ required: true }) hasAccounts!: boolean

	/** The user does not want to see it again. */
	@Output() dismissed: EventEmitter<void> = new EventEmitter<void>()

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = { done: faCheck, close: faXmark }

	//+====================== STATE =======================+\\
	/** Empty until it is known what is missing, so nobody sees a guide that is already done. */
	public steps: firstStep[] = []

	private request: Subscription = Subscription.EMPTY

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * Looks at what is missing, again every time the accounts change.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnChanges(): void {
		this.request.unsubscribe()
		this.request = forkJoin({
			jobs: this.scheduledJobService.getJobs(true),
			overview: this.budgetService.getBudgets(buildMonthPeriod(new Date()))
		}).subscribe(({ jobs, overview }) => {
			// Without an answer nothing is known, and asking for a payroll that exists would be worse than silence
			this.steps = jobs === null ? [] : this.build(jobs.length > 0, overview.budgets.length > 0)
		})
	}

	/**
	 * Releases the request.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.request.unsubscribe()
	}

	//&======================= STEPS ======================&\\
	/**
	 * How many steps are done.
	 *
	 * @public
	 * @returns {number}
	 */
	public get done(): number {
		return this.steps.filter((step: firstStep) => step.isDone).length
	}

	/**
	 * Takes the user to where a step is done, with its form already open.
	 *
	 * @public
	 * @param {firstStep} step - Step chosen.
	 * @returns {void}
	 */
	public start(step: firstStep): void {
		const create = { [QUICK_ACTION.param]: QUICK_ACTION.create }

		if (step.id === 'account') this.quickActions.addAccount()
		if (step.id === 'payroll') this.router.navigate([APP_ROUTES.settings], { queryParams: { section: 'jobs', ...create } })
		if (step.id === 'budget') this.router.navigate([APP_ROUTES.budgets], { queryParams: create })
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Writes the steps with what is already done.
	 *
	 * @private
	 * @param {boolean} hasJobs - Whether something is scheduled.
	 * @param {boolean} hasBudgets - Whether there is a budget this month.
	 * @returns {firstStep[]}
	 */
	private build(hasJobs: boolean, hasBudgets: boolean): firstStep[] {
		return [
			{
				id: 'account',
				icon: faCreditCard,
				title: $localize`Agrega tu primera cuenta`,
				detail: $localize`De débito, de crédito o tu efectivo. De ahí sale y ahí llega todo lo demás.`,
				action: $localize`Agregar cuenta`,
				isDone: this.hasAccounts,
				isBlocked: false
			},
			{
				id: 'payroll',
				icon: faCalendarCheck,
				title: $localize`Programa tu nómina`,
				detail: this.hasAccounts
					? $localize`Dinos cuánto y cada cuándo, y se registra sola en su día.`
					: $localize`Primero agrega la cuenta donde la recibes.`,
				action: $localize`Programar nómina`,
				isDone: hasJobs,
				isBlocked: !this.hasAccounts
			},
			{
				id: 'budget',
				icon: faHandHoldingDollar,
				title: $localize`Crea tu primer presupuesto`,
				detail: $localize`Ponle un tope a una categoría y te decimos si vas a llegar a fin de mes.`,
				action: $localize`Crear presupuesto`,
				isDone: hasBudgets,
				isBlocked: false
			}
		]
	}
}

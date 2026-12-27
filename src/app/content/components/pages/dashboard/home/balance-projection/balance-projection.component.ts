// - Angular Imports
import { Component, inject, Input, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { forkJoin, startWith, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faChartLine, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Interface's Imports
import { balanceProjection, projectedMovement } from '@shared/interfaces/dtos/dashboard/balanceProjection'
import { creditCardStatus } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { installmentPlan } from '@shared/interfaces/dtos/installmentPlan/installmentPlan'

// - Service's Imports
import { InstallmentPlanService } from '@core/services/api/installmentPlan/installment-plan.service'
import { SummaryService } from '@core/services/api/summary/summary.service'
import { DataEventsService } from '@core/services/events/data-events.service'

// - Util's Imports
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { roundMoney } from '@shared/utils/format/money'

/** Scheduled movements listed; the rest are counted. */
const MOVEMENTS_SHOWN: number = 4

/**
 * How much money there will be at the end of the month, counting on what is
 * scheduled, and what would be left after paying the cards.
 *
 * @component
 * @example
 * <app-balance-projection [cards]="creditCards" />
 */
@Component({
	selector: 'app-balance-projection',
	standalone: true,
	imports: [CommonModule, RouterLink, FontAwesomeModule, SkeletonModule, CardComponent],
	templateUrl: './balance-projection.component.html'
})
export class BalanceProjectionComponent implements OnInit, OnDestroy {
	//+==================== SERVICES =====================+\\
	private readonly summaryService: SummaryService = inject(SummaryService)
	private readonly installmentPlanService: InstallmentPlanService = inject(InstallmentPlanService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)

	/** Credit cards of the user. */
	@Input() cards: creditCardStatus[] = []

	//+=============== TEMPLATE CONSTANTS ================+\\
	public readonly icons = { projection: faChartLine, warning: faTriangleExclamation }
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly routes = APP_ROUTES

	//+====================== STATE ======================+\\
	public isLoading: boolean = true

	/** Null when it could not be worked out. */
	public projection: balanceProjection | null = null

	private plans: installmentPlan[] = []
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Works it out now and after each change.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.dataEvents.changes
				.pipe(
					startWith(undefined),
					switchMap(() => forkJoin({ projection: this.summaryService.getProjection(), plans: this.installmentPlanService.getPlans() }))
				)
				.subscribe(({ projection, plans }) => {
					this.projection = projection
					this.plans = plans
					this.isLoading = false
				})
		)
	}

	/**
	 * Releases what is still on its way.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&================= TEMPLATE HELPERS ================&\\
	/** The next scheduled movements. */
	public get movements(): projectedMovement[] {
		return this.projection?.movements.slice(0, MOVEMENTS_SHOWN) ?? []
	}

	/** How many scheduled movements are not listed. */
	public get hiddenCount(): number {
		return Math.max((this.projection?.movements.length ?? 0) - MOVEMENTS_SHOWN, 0)
	}

	/** Difference between now and the end of the month. */
	public get change(): number {
		return this.projection === null ? 0 : roundMoney(this.projection.projected - this.projection.balance)
	}

	/**
	 * What is owed on the cards that are due before the month ends. The
	 * installments to come are not part of it: the bank does not ask for them yet.
	 *
	 * @public
	 * @returns {number}
	 */
	public get cardPayments(): number {
		const until: string = this.projection?.until ?? ''

		return roundMoney(
			this.cards
				.filter(({ paymentDueDate }: creditCardStatus) => paymentDueDate !== undefined && toInputDate(paymentDueDate) <= until)
				.reduce((total: number, card: creditCardStatus) => total + Math.max(card.used - this.pendingInstallments(card.account.id), 0), 0)
		)
	}

	/** What would be left after paying the cards. */
	public get afterCards(): number {
		return roundMoney((this.projection?.projected ?? 0) - this.cardPayments)
	}

	/**
	 * A calendar day, to write it in the language of the user.
	 *
	 * @public
	 * @param {string} day - As `yyyy-MM-dd`.
	 * @returns {Date}
	 */
	public toDate(day: string): Date {
		return fromInputDate(day)
	}

	//&===================== PRIVATE =====================&\\
	private pendingInstallments(idAccount: number): number {
		return this.plans
			.filter((plan: installmentPlan) => plan.idAccount === idAccount)
			.reduce((total: number, plan: installmentPlan) => total + plan.remainingAmount, 0)
	}
}

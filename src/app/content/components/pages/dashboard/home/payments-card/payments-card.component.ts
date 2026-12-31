// - Angular Imports
import { Component, inject, Input, OnChanges, ViewChild } from '@angular/core'
import { CommonModule } from '@angular/common'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faAngleLeft, faAngleRight, faCalendarDay, faCreditCard, faPlus } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { Carousel, CarouselModule } from 'primeng/carousel'
import { SkeletonModule } from 'primeng/skeleton'
import { TooltipModule } from 'primeng/tooltip'

// - Directive's Imports
import { RegionNameDirective } from '@shared/directives/region-name.directive'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'

// - Service's Imports
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'

// - Interface's Imports
import { creditCardStatus } from '@shared/interfaces/dtos/dashboard/dashboardSummary'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'

/**
 * What is owed in each credit card and when it has to be paid, one at a time.
 *
 * @component
 * @example
 * <app-payments-card [cards]="creditCards" [isLoading]="isLoadingAccounts" />
 */
@Component({
	selector: 'app-payments-card',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule, CarouselModule, SkeletonModule, TooltipModule, RegionNameDirective, CardComponent],
	templateUrl: './payments-card.component.html'
})
export class PaymentsCardComponent implements OnChanges {
	//+===================== SERVICES =====================+\\
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)

	@ViewChild('carousel') private readonly carousel?: Carousel

	//+====================== INPUT ======================+\\
	@Input({ required: true }) cards: creditCardStatus[] = []
	@Input() isLoading: boolean = false

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly icons = { previous: faAngleLeft, next: faAngleRight, add: faPlus, card: faCreditCard, calendar: faCalendarDay }

	//+====================== STATE ======================+\\
	/** Slide on screen, for the "2 / 3" of the header. */
	public page: number = 0

	//&==================== LIFE CYCLES ====================&\\
	/** New cards start from the first one, like the carousel does. */
	public ngOnChanges(): void {
		this.page = 0
	}

	//&==================== TEMPLATE =======================&\\
	/**
	 * Goes back one card.
	 *
	 * @public
	 * @param {MouseEvent} event - Click that triggered the navigation.
	 * @returns {void}
	 */
	public previous(event: MouseEvent): void {
		this.carousel?.navBackward(event)
	}

	/**
	 * Goes to the next card.
	 *
	 * @public
	 * @param {MouseEvent} event - Click that triggered the navigation.
	 * @returns {void}
	 */
	public next(event: MouseEvent): void {
		this.carousel?.navForward(event)
	}

	/**
	 * Keeps the counter in step with the carousel.
	 *
	 * @public
	 * @param {{ page?: number }} event - Page event emitted by the carousel.
	 * @returns {void}
	 */
	public onPage(event: { page?: number }): void {
		this.page = event.page ?? 0
	}

	/**
	 * Opens the account form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addAccount(): void {
		this.quickActions.addAccount()
	}

	/**
	 * Path to the bank artwork for a payment card, so it carries the same logo
	 * as the plastic in "Mis cuentas".
	 *
	 * @public
	 * @param {creditCardStatus} card - Card being rendered.
	 * @returns {string}
	 */
	public bankImage(card: creditCardStatus): string {
		return `/assets/images/creditCard/${card.details.image}`
	}

	/**
	 * Colour for the due date line of a card.
	 *
	 * Returns a literal class name rather than toggling classes in the template
	 * so Tailwind's scanner always sees the full utility.
	 *
	 * @public
	 * @param {creditCardStatus} card - Card being rendered.
	 * @returns {string}
	 */
	public urgencyClass(card: creditCardStatus): string {
		if (card.urgency === 'soon') return 'text-warning'

		return 'text-base-color-secundary'
	}

	/**
	 * Colour for the credit usage bar: green under half the limit, amber up to
	 * 80 percent, red above it.
	 *
	 * @public
	 * @param {creditCardStatus} card - Card being rendered.
	 * @returns {string}
	 */
	public usageClass(card: creditCardStatus): string {
		return this.accountMetrics.usageClass(card.usagePercent)
	}

	/**
	 * Human wording for how close a card payment is.
	 *
	 * @public
	 * @param {creditCardStatus} card - Card being rendered.
	 * @returns {string}
	 */
	public dueLabel(card: creditCardStatus): string {
		if (card.daysToDue === undefined) return $localize`Sin fecha de pago registrada`
		if (card.daysToDue === 0) return $localize`Se paga hoy`
		if (card.daysToDue === 1) return $localize`Se paga mañana`

		return $localize`Faltan ${card.daysToDue} días`
	}
}

// - Angular Imports
import { Component, inject, Input, ViewChild } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faAngleLeft, faAngleRight, faArrowRight, faPlus, faWallet } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { Carousel, CarouselModule } from 'primeng/carousel'
import { SkeletonModule } from 'primeng/skeleton'
import { TooltipModule } from 'primeng/tooltip'

// - Directive's Imports
import { RegionNameDirective } from '@shared/directives/region-name.directive'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { CreditCardComponent } from '@shared/components/media/credit-card/credit-card.component'

// - Service's Imports
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { dataAccountCard } from '@shared/interfaces/dtos/account/dataAccountCard'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

/**
 * The accounts of the user as a carousel of bank cards.
 *
 * PrimeNG's built in arrows are hidden by the project's carousel theme, so it is
 * moved from the header of the card: next to the name, nobody has to hunt for them.
 *
 * @component
 * @example
 * <app-accounts-card [cards]="accountCards" [isLoading]="isLoadingAccounts" [visible]="2" />
 */
@Component({
	selector: 'app-accounts-card',
	standalone: true,
	imports: [
		CommonModule,
		RouterLink,
		FontAwesomeModule,
		CarouselModule,
		SkeletonModule,
		TooltipModule,
		RegionNameDirective,
		CardComponent,
		CreditCardComponent
	],
	templateUrl: './accounts-card.component.html'
})
export class AccountsCardComponent {
	//+===================== SERVICES =====================+\\
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)

	@ViewChild('carousel') private readonly carousel?: Carousel

	//+====================== INPUT ======================+\\
	@Input({ required: true }) cards: dataAccountCard[] = []
	@Input() isLoading: boolean = false

	/** How many of them fit side by side on a wide screen. */
	@Input() visible: number = 1

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly routes = APP_ROUTES
	public readonly icons = { previous: faAngleLeft, next: faAngleRight, add: faPlus, goTo: faArrowRight, wallet: faWallet }

	/** Below a tablet two would leave each one too narrow to read. */
	public readonly responsive = [{ breakpoint: '768px', numVisible: 1, numScroll: 1 }]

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
	 * Opens the account form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addAccount(): void {
		this.quickActions.addAccount()
	}

	/**
	 * Whether a slide belongs to a credit card, so the footer shows the amount
	 * used against the limit instead of a balance.
	 *
	 * @public
	 * @param {Account} account - Account rendered in the slide.
	 * @returns {boolean}
	 */
	public isCreditAccount(account: Account): boolean {
		return this.accountMetrics.isCredit(account)
	}
}

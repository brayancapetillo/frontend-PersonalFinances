// - Angular Imports
import { Component, inject, OnDestroy, OnInit, ViewChild } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { distinctUntilChanged, filter, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faAngleLeft,
	faAngleRight,
	faArrowRight,
	faArrowTrendDown,
	faArrowTrendUp,
	faCalendarDay,
	faChartColumn,
	faCreditCard,
	faPlus,
	faReceipt,
	faTriangleExclamation,
	faWallet
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { Carousel, CarouselModule } from 'primeng/carousel'
import { DialogService } from 'primeng/dynamicdialog'
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { CreditCardComponent } from '@shared/components/media/credit-card/credit-card.component'
import { DottedBarChartComponent } from '@shared/components/chart/dotted-bar-chart/dotted-bar-chart.component'
import { TableSimpleComponent } from '@shared/components/data/table-simple/table-simple.component'
import { AccountFormComponent } from '@shared/components/form-templates/account/account-form/account-form.component'
import { TransactionFormComponent } from '@shared/components/form-templates/transaction/transaction-form/transaction-form.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { SummaryService } from '@core/services/api/summary/summary.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { TableGeneratorService } from '@shared/services/data/table-generator.service'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { dataAccountCard } from '@shared/interfaces/dtos/account/dataAccountCard'
import {
	categoryExpense,
	creditCardStatus,
	dashboardSummary,
	kpiTile,
	monthlyFlowPoint,
	periodRange
} from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { dataDottedChart } from '@shared/interfaces/components/charts/dataDottedChart'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { dataColumn } from '@shared/interfaces/components/data/table/tablePrimeNg'

// - Constant's Imports
import { TableTransactionColumns, typetableTransaction } from '@shared/constants/global/transaction/transaction'

/** Currency every figure on this screen is expressed in. */
const CURRENCY_CODE: string = 'MXN'

/** Rows shown in the last movements table. */
const LAST_MOVEMENTS: number = 5

/**
 * Dashboard landing screen.
 *
 * Accounts come from `GET /user/:idUser/accounts`, and the balance, the card
 * debt and each card's billing cycle are derived from them without a second
 * request. The period figures come from `GET /summary` and the table from
 * `GET /transaction`; both are scoped to the month the user has selected.
 */
@Component({
	selector: 'app-home',
	standalone: true,
	imports: [
		CommonModule,
		RouterLink,
		FontAwesomeModule,
		CardComponent,
		CreditCardComponent,
		DottedBarChartComponent,
		TableSimpleComponent,
		CarouselModule,
		SkeletonModule,
		ToastModule,
		TooltipModule
	],
	templateUrl: './home.component.html',
	styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly summaryService: SummaryService = inject(SummaryService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly tableGeneratorService: TableGeneratorService = inject(TableGeneratorService)
	private readonly dialogService: DialogService = inject(DialogService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	public readonly icons = {
		previous: faAngleLeft,
		next: faAngleRight,
		add: faPlus,
		goTo: faArrowRight,
		card: faCreditCard,
		calendar: faCalendarDay,
		warning: faTriangleExclamation,
		receipt: faReceipt,
		wallet: faWallet,
		chart: faChartColumn
	}

	/** Fixed length list so the template can repeat a skeleton four times. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3, 4]

	/**
	 * The accounts carousel shows two cards side by side on wide screens and
	 * drops to one below the tablet breakpoint, where two would leave each card
	 * too narrow to read.
	 */
	public readonly accountsResponsive = [{ breakpoint: '768px', numVisible: 1, numScroll: 1 }]

	//+================== VIEW CHILDREN ===================+\\
	@ViewChild('accountsCarousel') private readonly accountsCarousel?: Carousel
	@ViewChild('paymentsCarousel') private readonly paymentsCarousel?: Carousel

	//+====================== STATE =======================+\\
	public isLoadingAccounts: boolean = true
	public isLoadingSummary: boolean = true
	public isLoadingTransactions: boolean = true

	/** Month the whole screen is scoped to. */
	public period!: periodRange

	public accounts: Account[] = []
	public accountCards: dataAccountCard[] = []
	public creditCards: creditCardStatus[] = []
	public kpis: kpiTile[] = []

	public summary: dashboardSummary | null = null
	public categories: categoryExpense[] = []

	/**
	 * Starts empty rather than null: the chart input is required and non
	 * nullable, and an empty series keeps the template free of null checks.
	 */
	public optionChartDotted: dataDottedChart = {
		title: '',
		showLegend: true,
		data: {
			labels: [],
			barSerie: { title: 'Gastos', data: [] },
			lineSerie: { title: 'Ingresos', data: [] }
		}
	}

	public dataTable: Partial<tableTransaction>[] = []
	public columnTable: dataColumn<typetableTransaction>[] = []

	/** Slide currently shown by the payments carousel, for its "2 / 3" counter. */
	public paymentsPage: number = 0

	private idUser: number = 0
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE =====================&\\
	public ngOnInit(): void {
		this.period = this.buildPeriod(new Date())

		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					distinctUntilChanged((previous: signInSummary, current: signInSummary) => previous.id === current.id),
					switchMap((user: signInSummary) => {
						this.idUser = user.id
						this.isLoadingAccounts = true
						return this.userApiService.getAccountsUser(user.id)
					})
				)
				.subscribe((accounts: Account[]) => {
					this.applyAccounts(accounts)
					this.loadPeriodData()
				})
		)
	}

	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&====================== PERIOD ======================&\\
	/**
	 * Whether the screen is showing the month we are currently in. Used to stop
	 * the user paging into the future.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isCurrentPeriod(): boolean {
		const today: Date = new Date()

		return this.period.from.getFullYear() === today.getFullYear() && this.period.from.getMonth() === today.getMonth()
	}

	/**
	 * Moves the dashboard one month back.
	 *
	 * @public
	 * @returns {void}
	 */
	public previousPeriod(): void {
		this.shiftPeriod(-1)
	}

	/**
	 * Moves the dashboard one month forward, never past the current month.
	 *
	 * @public
	 * @returns {void}
	 */
	public nextPeriod(): void {
		if (this.isCurrentPeriod) return

		this.shiftPeriod(1)
	}

	//&======================= DATA =======================&\\
	/**
	 * Whether the user has any account at all. Drives the onboarding state.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasAccounts(): boolean {
		return this.accounts.length > 0
	}

	/**
	 * Reloads everything. Called after an account or a transaction is created,
	 * so the screen reflects the change instead of only logging it.
	 *
	 * @public
	 * @returns {void}
	 */
	public reload(): void {
		if (this.idUser === 0) return

		this.isLoadingAccounts = true
		this.subscriptions.add(
			this.userApiService.getAccountsUser(this.idUser).subscribe((accounts: Account[]) => {
				this.applyAccounts(accounts)
			})
		)
		this.loadPeriodData()
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Opens the transaction form and reloads the screen when one is created.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransaction(): void {
		const reference = this.dialogService.open(TransactionFormComponent, {
			header: 'Nueva transacción',
			styleClass: 'max-w-6xl w-1/2 max-2xl:w-4/6 max-xl:w-10/12 max-lg:w-5/6 max-md:w-11/12 max-sm:w-11/12'
		})

		this.subscriptions.add(
			reference.onClose.subscribe((result: { register: boolean } | undefined) => {
				if (result?.register === true) this.reload()
			})
		)
	}

	/**
	 * Opens the account form and reloads the screen when one is created.
	 *
	 * @public
	 * @returns {void}
	 */
	public addAccount(): void {
		const reference = this.dialogService.open(AccountFormComponent, {
			header: 'Nueva cuenta',
			contentStyle: { height: '100%', overflow: 'auto' },
			styleClass: 'max-w-6xl w-1/2 max-2xl:w-4/6 max-xl:w-10/12 max-lg:w-5/6 max-md:w-11/12 max-sm:w-11/12'
		})

		this.subscriptions.add(
			reference.onClose.subscribe((result: { register: boolean } | undefined) => {
				if (result?.register === true) this.reload()
			})
		)
	}

	//&==================== CAROUSELS =====================&\\
	/**
	 * PrimeNG's built in arrows are hidden by the project's carousel theme, so
	 * navigation is driven from the card header instead. Keeping the controls
	 * next to the heading means the user does not have to hunt for them, and it
	 * leaves the slide itself free of overlay chrome.
	 *
	 * @public
	 * @param {MouseEvent} event - Click that triggered the navigation.
	 * @returns {void}
	 */
	public previousAccount(event: MouseEvent): void {
		this.accountsCarousel?.navBackward(event)
	}

	/**
	 * Advances the accounts carousel.
	 *
	 * @public
	 * @param {MouseEvent} event - Click that triggered the navigation.
	 * @returns {void}
	 */
	public nextAccount(event: MouseEvent): void {
		this.accountsCarousel?.navForward(event)
	}

	/**
	 * Goes back one card in the upcoming payments carousel.
	 *
	 * @public
	 * @param {MouseEvent} event - Click that triggered the navigation.
	 * @returns {void}
	 */
	public previousPayment(event: MouseEvent): void {
		this.paymentsCarousel?.navBackward(event)
	}

	/**
	 * Advances the upcoming payments carousel.
	 *
	 * @public
	 * @param {MouseEvent} event - Click that triggered the navigation.
	 * @returns {void}
	 */
	public nextPayment(event: MouseEvent): void {
		this.paymentsCarousel?.navForward(event)
	}

	/**
	 * Keeps the payments counter in step with the carousel.
	 *
	 * @public
	 * @param {{ page?: number }} event - Page event emitted by the carousel.
	 * @returns {void}
	 */
	public onPaymentsPage(event: { page?: number }): void {
		this.paymentsPage = event.page ?? 0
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

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * Whether a change in a KPI should read as good news.
	 *
	 * @public
	 * @param {kpiTile} tile - Tile being rendered.
	 * @returns {boolean}
	 */
	public isGoodChange(tile: kpiTile): boolean {
		if (tile.percent === null) return true

		return tile.inverse ? tile.percent <= 0 : tile.percent >= 0
	}

	/**
	 * Signed percentage shown next to a KPI, already formatted. Empty when
	 * there is no previous period to compare against.
	 *
	 * @public
	 * @param {kpiTile} tile - Tile being rendered.
	 * @returns {string}
	 */
	public changeLabel(tile: kpiTile): string {
		if (tile.percent === null) return ''

		const sign: string = tile.percent > 0 ? '+' : tile.percent < 0 ? '-' : ''

		return `${sign}${Math.abs(tile.percent)}%`
	}

	/**
	 * Absolute value, so the sign can be rendered separately from the number.
	 *
	 * @public
	 * @param {number} value - Any number.
	 * @returns {number}
	 */
	public absolute(value: number): number {
		return Math.abs(value)
	}

	/**
	 * Share of the period's expenses that a category represents, as a width
	 * percentage for its bar.
	 *
	 * @public
	 * @param {categoryExpense} category - Category being rendered.
	 * @returns {number} 0-100
	 */
	public categoryShare(category: categoryExpense): number {
		const largest: number = this.categories[0]?.amount ?? 0
		if (largest <= 0) return 0

		return Math.round((category.amount / largest) * 100)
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
		if (card.urgency === 'overdue') return 'text-danger'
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
		if (card.usagePercent >= 80) return 'bg-danger'
		if (card.usagePercent >= 50) return 'bg-warning'

		return 'bg-success'
	}

	/**
	 * Human wording for how close a card payment is.
	 *
	 * @public
	 * @param {creditCardStatus} card - Card being rendered.
	 * @returns {string}
	 */
	public dueLabel(card: creditCardStatus): string {
		if (card.daysToDue === undefined) return 'Sin fecha de pago registrada'
		if (card.daysToDue === 0) return 'Se paga hoy'
		if (card.daysToDue === 1) return 'Se paga mañana'

		if (card.daysToDue < 0) {
			const overdue: number = this.absolute(card.daysToDue)
			return `Venció hace ${overdue} ${overdue === 1 ? 'día' : 'días'}`
		}

		return `Faltan ${card.daysToDue} días`
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Stores the accounts and recomputes everything derived from them.
	 *
	 * @private
	 * @param {Account[]} accounts - Accounts returned by the API.
	 * @returns {void}
	 */
	private applyAccounts(accounts: Account[]): void {
		this.accounts = accounts
		this.accountCards = this.accountMetrics.toAccountCards(accounts)
		this.creditCards = this.accountMetrics.creditCards(accounts)
		this.paymentsPage = 0
		this.isLoadingAccounts = false

		this.buildKpis()
	}

	/**
	 * Requests everything that depends on the selected period.
	 *
	 * @private
	 * @returns {void}
	 */
	private loadPeriodData(): void {
		if (this.idUser === 0) return

		this.isLoadingSummary = true
		this.subscriptions.add(
			this.summaryService.getSummary(this.period).subscribe((summary: dashboardSummary) => {
				this.summary = summary
				this.categories = [...summary.byCategory].sort((first: categoryExpense, second: categoryExpense) => second.amount - first.amount)
				this.optionChartDotted = this.buildChart(summary)
				this.isLoadingSummary = false

				this.buildKpis()
			})
		)

		this.isLoadingTransactions = true
		this.subscriptions.add(
			this.transactionService.getTransactionsForTable(this.period, LAST_MOVEMENTS).subscribe((rows: Partial<tableTransaction>[]) => {
				this.dataTable = rows
				this.columnTable = this.tableGeneratorService.generateColumns<tableTransaction, typetableTransaction>(rows, TableTransactionColumns)
				this.isLoadingTransactions = false
			})
		)
	}

	/**
	 * Builds the KPI tiles from the accounts and, when it has arrived, the
	 * period summary.
	 *
	 * @private
	 * @returns {void}
	 */
	private buildKpis(): void {
		const liquid: number = this.accountMetrics.liquidBalance(this.accounts)
		const debt: number = this.accountMetrics.creditDebt(this.accounts)
		const available: number = this.accountMetrics.creditAvailable(this.accounts)
		const liquidAccounts: number = this.accounts.filter((account: Account) => !this.accountMetrics.isCredit(account)).length

		this.kpis = [
			{
				key: 'balance',
				icon: faWallet,
				label: 'Saldo disponible',
				amount: liquid,
				caption: `En ${liquidAccounts} ${liquidAccounts === 1 ? 'cuenta' : 'cuentas'} de débito y efectivo`,
				percent: null,
				inverse: false
			},
			{
				key: 'income',
				icon: faArrowTrendUp,
				label: 'Ingresos del periodo',
				amount: this.summary?.totals.income ?? 0,
				caption: undefined,
				percent: this.percentChange(this.summary?.totals.income, this.summary?.totals.previousIncome),
				inverse: false
			},
			{
				key: 'expense',
				icon: faArrowTrendDown,
				label: 'Gastos del periodo',
				amount: this.summary?.totals.expense ?? 0,
				caption: this.summary !== null ? `Te quedan ${this.money(this.summary.totals.net)} del periodo` : undefined,
				percent: this.percentChange(this.summary?.totals.expense, this.summary?.totals.previousExpense),
				inverse: true
			},
			{
				key: 'debt',
				icon: faCreditCard,
				label: 'Deuda en tarjetas',
				amount: debt,
				caption: `${this.money(available)} de línea disponible`,
				percent: null,
				inverse: true
			}
		]
	}

	/**
	 * Builds the income versus expense chart. A new object is returned on every
	 * call because the chart component redraws on input change.
	 *
	 * @private
	 * @param {dashboardSummary} summary - Summary for the selected period.
	 * @returns {dataDottedChart}
	 */
	private buildChart(summary: dashboardSummary): dataDottedChart {
		return {
			// the card header already carries the heading; repeating it inside the
			// plot duplicated it on screen
			title: '',
			showLegend: true,
			data: {
				labels: summary.flow.map((point: monthlyFlowPoint) => this.monthLabel(point.month)),
				barSerie: { title: 'Gastos', data: summary.flow.map((point: monthlyFlowPoint) => point.expense) },
				lineSerie: { title: 'Ingresos', data: summary.flow.map((point: monthlyFlowPoint) => point.income) }
			}
		}
	}

	/**
	 * Turns the API's YYYY-MM key into a short month name. The API stays
	 * locale agnostic on purpose, so the formatting belongs here.
	 *
	 * @private
	 * @param {string} month - Month key, as YYYY-MM.
	 * @returns {string}
	 */
	private monthLabel(month: string): string {
		const [year, monthNumber] = month.split('-').map(Number)

		return new Date(year, monthNumber - 1, 1).toLocaleDateString('es-MX', { month: 'short' })
	}

	/**
	 * Builds the range for the month a date falls in.
	 *
	 * @private
	 * @param {Date} reference - Any date inside the wanted month.
	 * @returns {periodRange}
	 */
	private buildPeriod(reference: Date): periodRange {
		const from: Date = new Date(reference.getFullYear(), reference.getMonth(), 1, 0, 0, 0, 0)
		const to: Date = new Date(reference.getFullYear(), reference.getMonth() + 1, 0, 23, 59, 59, 999)

		return {
			from: from,
			to: to,
			label: from.toLocaleDateString('es-MX', {
				month: 'long',
				year: 'numeric'
			})
		}
	}

	/**
	 * Moves the period by a number of months and reloads what depends on it.
	 *
	 * @private
	 * @param {number} months - Months to add; negative goes back.
	 * @returns {void}
	 */
	private shiftPeriod(months: number): void {
		this.period = this.buildPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() + months, 1))
		this.loadPeriodData()
	}

	/**
	 * Percentage change between two figures.
	 *
	 * @private
	 * @param {number} current - Figure for the selected period.
	 * @param {number} previous - Figure for the period before it.
	 * @returns {number | null} Null when there is nothing meaningful to compare.
	 */
	private percentChange(current?: number, previous?: number): number | null {
		if (current === undefined || previous === undefined || previous === 0) return null

		return Math.round(((current - previous) / previous) * 1000) / 10
	}

	/**
	 * Formats an amount the same way the template's currency pipe does, for the
	 * places where the figure is embedded in a sentence.
	 *
	 * @private
	 * @param {number} value - Amount to format.
	 * @returns {string}
	 */
	private money(value: number): string {
		return new Intl.NumberFormat('en-US', {
			style: 'currency',
			currency: CURRENCY_CODE,
			currencyDisplay: 'narrowSymbol',
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		}).format(value)
	}
}

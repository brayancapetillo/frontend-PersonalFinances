// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { distinctUntilChanged, filter, Subscription, switchMap } from 'rxjs'
import { CookieService } from 'ngx-cookie-service'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faAngleLeft,
	faAngleRight,
	faArrowRight,
	faArrowRightArrowLeft,
	faArrowsLeftRight,
	faArrowTrendDown,
	faArrowTrendUp,
	faBullseye,
	faChartColumn,
	faCreditCard,
	faMicrophone,
	faPlus,
	faWallet
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { BalanceProjectionComponent } from './balance-projection/balance-projection.component'
import { FirstStepsComponent } from './first-steps/first-steps.component'
import { AccountsCardComponent } from './accounts-card/accounts-card.component'
import { HomeBannerComponent } from './home-banner/home-banner.component'
import { MonthStripComponent } from './month-strip/month-strip.component'
import { LastMovementsComponent } from './last-movements/last-movements.component'
import { PaymentsCardComponent } from './payments-card/payments-card.component'
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'
import { MoneyFlowComponent } from '@shared/components/chart/money-flow/money-flow.component'
import { MonthBarsComponent } from '@shared/components/chart/month-bars/month-bars.component'
import { RingComponent } from '@shared/components/chart/ring/ring.component'
import { SparklineComponent } from '@shared/components/chart/sparkline/sparkline.component'
import { ThermometerComponent } from '@shared/components/chart/thermometer/thermometer.component'

// - Util's Imports
import { formatMoney } from '@shared/utils/format/money'
import { buildMonthPeriod, monthLabel, parseMonthKey } from '@shared/utils/date/date'
import { categoryColor } from '@shared/utils/color/categoryColor'

// - Service's Imports
import { AppearanceService } from '@core/services/auth/theme/appearance.service'
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { SummaryService } from '@core/services/api/summary/summary.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { themeOption } from '@shared/interfaces/appearance/appearance'
import { accountShare } from '@shared/interfaces/components/home/accountShare'
import { quickAction } from '@shared/interfaces/components/home/quickAction'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { dataAccountCard } from '@shared/interfaces/dtos/account/dataAccountCard'
import {
	categoryExpense,
	creditCardStatus,
	dashboardSummary,
	kpiBar,
	kpiTile,
	monthKpi,
	monthlyFlowPoint,
	periodRange
} from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { dataDotted } from '@shared/interfaces/components/charts/dataDottedChart'

// - Constant's Imports
import { cookies } from '@shared/constants/cookies/cookies'
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

/** How many accounts and categories fit beside a figure; the rest are in their own section. */
const SHOWN_ACCOUNTS: number = 3
const SHOWN_CATEGORIES: number = 6

/** A figure of the row at the top: one of the month, or the balance. */
type homeTile = Omit<kpiTile, 'key'> & { key: kpiTile['key'] | 'balance' }

/**
 * Dashboard landing screen.
 *
 * Accounts come from `GET /user/:idUser/accounts`, and the balance, the card
 * debt and each card's billing cycle are derived from them without a second
 * request. The period figures come from `GET /summary` and the table from
 * `GET /transaction`; both are scoped to the month the user has selected.
 *
 * The design says how it is arranged: `original` is how it was born, `classic`
 * goes from the figures to the chart, and `mosaic` is a board of small cards.
 */
@Component({
	selector: 'app-home',
	standalone: true,
	imports: [
		CommonModule,
		RouterLink,
		FontAwesomeModule,
		CardComponent,
		FirstStepsComponent,
		BalanceProjectionComponent,
		AccountsCardComponent,
		PaymentsCardComponent,
		LastMovementsComponent,
		MonthStripComponent,
		HomeBannerComponent,
		CategoryLabelComponent,
		MoneyFlowComponent,
		MonthBarsComponent,
		RingComponent,
		SparklineComponent,
		ThermometerComponent,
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
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly summaryService: SummaryService = inject(SummaryService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly cookieService: CookieService = inject(CookieService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	/** The design in use: it says how the pieces are arranged. It is changed in the settings, so here it never moves. */
	public readonly theme: themeOption = inject(AppearanceService).theme

	public readonly routes = APP_ROUTES

	public readonly icons = {
		previous: faAngleLeft,
		next: faAngleRight,
		add: faPlus,
		goTo: faArrowRight,
		card: faCreditCard,
		chart: faChartColumn
	}

	/** What is done most often, one touch away. */
	public readonly actions: readonly quickAction[] = [
		{ icon: faMicrophone, tone: 'indigo', label: $localize`Por voz`, run: () => this.quickActions.addByVoice() },
		{ icon: faArrowRightArrowLeft, tone: 'aqua', label: $localize`Transferir`, run: () => this.quickActions.addTransfer() },
		{ icon: faCreditCard, tone: 'sky', label: $localize`Cuenta`, run: () => this.quickActions.addAccount() },
		{ icon: faBullseye, tone: 'amber', label: $localize`Meta`, run: () => this.quickActions.addGoal() }
	]

	/** So the bar of a category has the same colour as its name. */
	public readonly categoryColor = categoryColor

	//+====================== STATE =======================+\\
	public isLoadingAccounts: boolean = true
	public isLoadingSummary: boolean = true

	/** Month the whole screen is scoped to. */
	public period!: periodRange

	public accounts: Account[] = []
	public accountCards: dataAccountCard[] = []
	public creditCards: creditCardStatus[] = []
	/** What there is today: it does not depend on the month. */
	public balance: Pick<kpiTile, 'amount' | 'caption' | 'percent'> = { amount: 0, percent: null }
	public accountShares: accountShare[] = []
	public kpis: Record<monthKpi, kpiTile>

	public summary: dashboardSummary | null = null
	public categories: categoryExpense[] = []

	/** Empty and not null: the chart needs something to draw, and the template no checks. */
	public flow: dataDotted = { labels: [], barSerie: { title: '', data: [] }, lineSerie: { title: '', data: [] } }

	private idUser: number = 0

	/** Users of this browser that closed the guide. */
	private hiddenFirstSteps: string[] = this.cookieService.get(cookies.firstStepsHidden).split('.')
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE =====================&\\
	constructor() {
		this.kpis = this.buildKpis()
	}

	public ngOnInit(): void {
		this.period = buildMonthPeriod(new Date())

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
		this.subscriptions.add(this.dataEvents.changes.subscribe(() => this.reload()))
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

	/**
	 * Moves the dashboard to a month.
	 *
	 * @public
	 * @param {periodRange} period - Month to show.
	 * @returns {void}
	 */
	public showPeriod(period: periodRange): void {
		this.period = period
		this.loadPeriodData()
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

	//&=================== FIRST STEPS ====================&\\
	/**
	 * Whether the user asked not to see the guide again.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get areFirstStepsHidden(): boolean {
		return this.hiddenFirstSteps.includes(String(this.idUser))
	}

	/**
	 * Hides the guide for this user. More than one can use the same browser.
	 *
	 * @public
	 * @returns {void}
	 */
	public hideFirstSteps(): void {
		this.hiddenFirstSteps = [...this.hiddenFirstSteps, String(this.idUser)]
		this.cookieService.set(cookies.firstStepsHidden, this.hiddenFirstSteps.join('.'), { path: '/', expires: 365 })
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Opens the transaction form and reloads the screen when one is created.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransaction(): void {
		this.quickActions.addTransaction()
	}

	/**
	 * Opens the account form and reloads the screen when one is created.
	 *
	 * @public
	 * @returns {void}
	 */
	public addAccount(): void {
		this.quickActions.addAccount()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * How much of what came in is gone, in percent. Null when nothing came in.
	 *
	 * @public
	 * @returns {number | null}
	 */
	public get spentPercent(): number | null {
		const { income = 0, expense = 0 } = this.summary?.totals ?? {}

		return income > 0 ? Math.round((expense / income) * 100) : null
	}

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
	 * The figures of the row at the top. The balance leads, unless the banner
	 * already says it.
	 *
	 * @public
	 * @returns {homeTile[]}
	 */
	public get tiles(): homeTile[] {
		const { income, expense, debt }: Record<monthKpi, kpiTile> = this.kpis
		const month: homeTile[] = [income, { ...expense, caption: this.leftLabel }, debt]

		return this.theme.hasBanner
			? month
			: [{ key: 'balance', icon: faWallet, label: $localize`Saldo disponible`, inverse: false, ...this.balance }, ...month]
	}

	/**
	 * The categories where most of it went.
	 *
	 * @public
	 * @returns {categoryExpense[]}
	 */
	public get topCategories(): categoryExpense[] {
		return this.categories.slice(0, SHOWN_CATEGORIES)
	}

	/**
	 * Share of the period's expenses that a category represents.
	 *
	 * @public
	 * @param {categoryExpense} category - Category being rendered.
	 * @returns {number} 0-100
	 */
	public categoryShare(category: categoryExpense): number {
		const total: number = this.summary?.totals.expense ?? 0

		return total > 0 ? Math.round((category.amount / total) * 100) : 0
	}

	/**
	 * Width of the bar of a category, against the biggest one.
	 *
	 * @public
	 * @param {categoryExpense} category - Category being rendered.
	 * @returns {number} 0-100
	 */
	public categoryWidth(category: categoryExpense): number {
		const largest: number = this.categories[0]?.amount ?? 0

		return largest > 0 ? Math.round((category.amount / largest) * 100) : 0
	}

	//&===================== PRIVATE ======================&\\
	/** What is left of the month, in words. */
	private get leftLabel(): string | undefined {
		return this.summary === null ? undefined : $localize`Te quedan ${formatMoney(this.summary.totals.net)} del periodo`
	}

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
		this.isLoadingAccounts = false

		this.buildBalance()
		this.kpis = this.buildKpis()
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
				this.flow = this.buildFlow(summary)
				this.isLoadingSummary = false

				this.kpis = this.buildKpis()
			})
		)
	}

	/**
	 * What there is today, and in which accounts it is.
	 *
	 * @private
	 * @returns {void}
	 */
	private buildBalance(): void {
		const liquid: Account[] = this.accounts.filter((account: Account) => !this.accountMetrics.isCredit(account))
		const amount: number = this.accountMetrics.liquidBalance(this.accounts)

		this.balance = {
			amount,
			percent: null,
			caption: $localize`En ${liquid.length} ${liquid.length === 1 ? $localize`cuenta` : $localize`cuentas`}, sin contar tus tarjetas`
		}
		this.accountShares = liquid
			.map(({ id, name, balance }: Account) => ({
				id,
				name,
				amount: balance,
				percent: amount > 0 ? Math.max(0, Math.min(100, Math.round((balance / amount) * 100))) : 0
			}))
			.sort((first: accountShare, second: accountShare) => second.amount - first.amount)
			.slice(0, SHOWN_ACCOUNTS)
	}

	/**
	 * Builds the figures of the month from the accounts and, when it has
	 * arrived, the period summary.
	 *
	 * @private
	 * @returns {Record<monthKpi, kpiTile>}
	 */
	private buildKpis(): Record<monthKpi, kpiTile> {
		const debt: number = this.accountMetrics.creditDebt(this.accounts)
		const available: number = this.accountMetrics.creditAvailable(this.accounts)
		const months: monthlyFlowPoint[] = this.summary?.flow ?? []

		return {
			income: {
				key: 'income',
				icon: faArrowTrendUp,
				label: $localize`Ingresos del periodo`,
				amount: this.summary?.totals.income ?? 0,
				percent: this.percentChange(this.summary?.totals.income, this.summary?.totals.previousIncome),
				inverse: false,
				trend: months.map(({ income }: monthlyFlowPoint) => income)
			},
			expense: {
				key: 'expense',
				icon: faArrowTrendDown,
				label: $localize`Gastos del periodo`,
				amount: this.summary?.totals.expense ?? 0,
				percent: this.percentChange(this.summary?.totals.expense, this.summary?.totals.previousExpense),
				inverse: true,
				trend: months.map(({ expense }: monthlyFlowPoint) => expense)
			},
			net: {
				key: 'net',
				icon: faArrowsLeftRight,
				label: $localize`Lo que te quedó`,
				amount: this.summary?.totals.net ?? 0,
				caption: $localize`Mes a mes, los últimos ${months.length}`,
				percent: null,
				inverse: false,
				bars: this.netBars(months)
			},
			debt: {
				key: 'debt',
				icon: faCreditCard,
				label: $localize`Deuda en tarjetas`,
				amount: debt,
				caption: $localize`${formatMoney(available)} de línea disponible`,
				percent: null,
				inverse: true,
				meter: debt + available > 0 ? Math.round((debt / (debt + available)) * 100) : 0
			}
		}
	}

	/**
	 * What was left each month as bars, each one against the biggest.
	 *
	 * @private
	 * @param {monthlyFlowPoint[]} months - The months of the summary.
	 * @returns {kpiBar[]}
	 */
	private netBars(months: monthlyFlowPoint[]): kpiBar[] {
		const nets: number[] = months.map(({ income, expense }: monthlyFlowPoint) => income - expense)
		const biggest: number = Math.max(1, ...nets.map(Math.abs))

		return nets.map((net: number, index: number) => ({
			label: `${monthLabel(parseMonthKey(months[index].month))} ${formatMoney(net)}`,
			height: Math.round((Math.abs(net) / biggest) * 100),
			isNegative: net < 0
		}))
	}

	/**
	 * Builds the figures of the income versus expense chart. A new object is
	 * returned on every call because the chart redraws on input change.
	 *
	 * @private
	 * @param {dashboardSummary} summary - Summary for the selected period.
	 * @returns {dataDotted}
	 */
	private buildFlow({ flow }: dashboardSummary): dataDotted {
		return {
			labels: flow.map((point: monthlyFlowPoint) => monthLabel(parseMonthKey(point.month))),
			barSerie: { title: $localize`Gastos`, data: flow.map((point: monthlyFlowPoint) => point.expense) },
			lineSerie: { title: $localize`Ingresos`, data: flow.map((point: monthlyFlowPoint) => point.income) }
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
		this.showPeriod(buildMonthPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() + months, 1)))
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
}

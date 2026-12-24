// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { distinctUntilChanged, filter, forkJoin, Observable, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faCalendarDay,
	faChartLine,
	faCheck,
	faCreditCard,
	faLandmark,
	faLayerGroup,
	faMoneyBillTransfer,
	faPlus,
	faReceipt,
	faSackDollar,
	faTrash,
	faTriangleExclamation,
	faWallet,
	faXmark
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { DialogService } from 'primeng/dynamicdialog'
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { CreditCardComponent } from '@shared/components/media/credit-card/credit-card.component'
import { AreaBumpChartComponent } from '@shared/components/chart/area-bump-chart/area-bump-chart.component'
import { DottedBarChartComponent } from '@shared/components/chart/dotted-bar-chart/dotted-bar-chart.component'
import { HalfDoughnutChartComponent } from '@shared/components/chart/half-doughnut-chart/half-doughnut-chart.component'
import { AccountFormComponent } from '@shared/components/form-templates/account/account-form/account-form.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { AccountService } from '@core/services/api/account/account.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { dataAccountCard } from '@shared/interfaces/dtos/account/dataAccountCard'
import { creditCardStatus, kpiTile, periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { dataAreaBumpChart } from '@shared/interfaces/components/charts/dataAreaBump'
import { dataDottedChart } from '@shared/interfaces/components/charts/dataDottedChart'
import { dataHalfDoughnutChart, typeHalfDough } from '@shared/interfaces/components/charts/dataHalfDoughnutChart'
import { accountsPayload, wealthSlice } from '@shared/interfaces/dtos/account/accountsOverview'

// - Constant's Imports
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'

/** Currency every figure on this screen is expressed in. */
const CURRENCY_CODE: string = 'MXN'

/** Months of history the two time charts cover, including the running one. */
const HISTORY_MONTHS: number = 6

/** Ceiling the API applies to a single page of transactions. */
const PAGE_SIZE: number = 500

/** Accounts shown as their own band in the spend chart. */
const TOP_ACCOUNT_SERIES: number = 4

/**
 * Accounts screen.
 *
 * Answers three things, in this order: what am I worth, where is that money
 * standing, and what is the state of each account. Consumption analysis stays
 * in analitycs; what lives here is everything that is a property of the
 * accounts themselves.
 *
 * Two requests feed it: the accounts, and six months of transactions. The net
 * worth series is reconstructed from those two — see `buildNetWorthChart` for
 * what that assumes.
 */
@Component({
	selector: 'app-cards',
	standalone: true,
	imports: [
		CommonModule,
		RouterLink,
		FontAwesomeModule,
		CardComponent,
		CreditCardComponent,
		AreaBumpChartComponent,
		DottedBarChartComponent,
		HalfDoughnutChartComponent,
		SkeletonModule,
		ToastModule,
		TooltipModule
	],
	templateUrl: './cards.component.html',
	styleUrl: './cards.component.scss'
})
export class CardsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly accountService: AccountService = inject(AccountService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly toastMessageService: ToastMessageService = inject(ToastMessageService)
	private readonly dialogService: DialogService = inject(DialogService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	public readonly icons = {
		add: faPlus,
		movements: faReceipt,
		remove: faTrash,
		confirm: faCheck,
		cancel: faXmark,
		card: faCreditCard,
		wallet: faWallet,
		credit: faMoneyBillTransfer,
		accounts: faLayerGroup,
		calendar: faCalendarDay,
		warning: faTriangleExclamation,
		wealth: faSackDollar,
		distribution: faLandmark,
		trend: faChartLine
	}

	/** Fixed length list so the template can repeat a skeleton. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3]

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	public accounts: Account[] = []
	public accountCards: dataAccountCard[] = []
	public kpis: kpiTile[] = []
	public slices: wealthSlice[] = []

	/** Liquid assets minus what is owed on the cards. */
	public netWorth: number = 0
	public grossAssets: number = 0
	public totalDebt: number = 0

	/**
	 * Billing cycle per credit account, keyed by account id so a card can look
	 * up its own without scanning the list on every change detection pass.
	 */
	public cyclesByAccount = new Map<number, creditCardStatus>()

	/** Share of the gross assets that is owed, as a dial. */
	public dataDebtRatio: dataHalfDoughnutChart = {
		caracter: '%',
		data: [
			{ value: 0, name: 'Deuda', type: typeHalfDough.expenditure },
			{ value: 0, name: 'Patrimonio', type: typeHalfDough.remaining }
		]
	}

	/** Monthly net flow as bars, reconstructed net worth as the line. */
	public dataNetWorth: dataDottedChart = {
		title: '',
		showLegend: true,
		data: { labels: [], barSerie: { title: 'Movimiento del mes', data: [] }, lineSerie: { title: 'Patrimonio', data: [] } }
	}

	/** Expense per account across the history window. */
	public dataSpendByAccount: dataAreaBumpChart = { title: '', data: [] }

	/** True while there is no movement for the history charts to stand on. */
	public historyIsEmpty: boolean = true

	/** Account waiting for the delete to be confirmed, if any. */
	public pendingRemoval: number | null = null

	/** Account currently being deleted, so its button can be disabled. */
	public removingAccount: number | null = null

	private idUser: number = 0
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE =====================&\\
	/**
	 * Resolves the signed in user, then loads the screen.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					distinctUntilChanged((previous: signInSummary, current: signInSummary) => previous.id === current.id),
					switchMap((user: signInSummary) => {
						this.idUser = user.id
						return this.request()
					})
				)
				.subscribe((result: accountsPayload) => this.apply(result))
		)
	}

	/**
	 * Releases every subscription opened by the screen.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&====================== DATA ========================&\\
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
	 * Reloads everything. Called after an account is created or removed, so
	 * the screen reflects the change instead of only logging it.
	 *
	 * @public
	 * @returns {void}
	 */
	public reload(): void {
		if (this.idUser === 0) return

		this.subscriptions.add(this.request().subscribe((result: accountsPayload) => this.apply(result)))
	}

	//&===================== ACTIONS ======================&\\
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

	/**
	 * Arms the delete for an account.
	 *
	 * Removing an account cannot be undone, so the button turns into a yes or
	 * no pair in place rather than firing straight away. A modal would be the
	 * other option; this keeps the question next to the card it is about.
	 *
	 * @public
	 * @param {number} idAccount - Account the user wants to remove.
	 * @returns {void}
	 */
	public askRemove(idAccount: number): void {
		this.pendingRemoval = idAccount
	}

	/**
	 * Drops the armed delete without touching anything.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancelRemove(): void {
		this.pendingRemoval = null
	}

	/**
	 * Removes an account once the user has confirmed it.
	 *
	 * @public
	 * @param {Account} account - Account to remove.
	 * @returns {void}
	 */
	public confirmRemove(account: Account): void {
		if (this.removingAccount !== null) return

		this.removingAccount = account.id

		this.subscriptions.add(
			this.accountService.deleteAccount(account.id).subscribe((removed: boolean) => {
				this.removingAccount = null
				this.pendingRemoval = null

				if (!removed) return

				this.toastMessageService.add('success', 'Cuenta eliminada', `Se eliminó ${account.name}`)
				this.reload()
			})
		)
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * Whether an account is a credit card, which decides what its card shows.
	 *
	 * @public
	 * @param {Account} account - Account rendered in the grid.
	 * @returns {boolean}
	 */
	public isCreditAccount(account: Account): boolean {
		return this.accountMetrics.isCredit(account)
	}

	/**
	 * Billing cycle of a credit account.
	 *
	 * @public
	 * @param {Account} account - Account rendered in the grid.
	 * @returns {creditCardStatus | undefined} Undefined for anything that is not a credit card.
	 */
	public cycleOf(account: Account): creditCardStatus | undefined {
		return this.cyclesByAccount.get(account.id)
	}

	/**
	 * Colour for the due date line of a card.
	 *
	 * Returns a literal class name rather than toggling classes in the
	 * template, so Tailwind's scanner always sees the full utility.
	 *
	 * @public
	 * @param {creditCardStatus} cycle - Cycle being rendered.
	 * @returns {string}
	 */
	public urgencyClass(cycle: creditCardStatus): string {
		if (cycle.urgency === 'overdue') return 'text-danger'
		if (cycle.urgency === 'soon') return 'text-warning'

		return 'text-base-color-secundary'
	}

	/**
	 * Colour for the credit usage bar: green under half the limit, amber up to
	 * 80 percent, red above it.
	 *
	 * @public
	 * @param {creditCardStatus} cycle - Cycle being rendered.
	 * @returns {string}
	 */
	public usageClass(cycle: creditCardStatus): string {
		if (cycle.usagePercent >= 80) return 'bg-danger'
		if (cycle.usagePercent >= 50) return 'bg-warning'

		return 'bg-success'
	}

	/**
	 * Human wording for how close a card payment is.
	 *
	 * @public
	 * @param {creditCardStatus} cycle - Cycle being rendered.
	 * @returns {string}
	 */
	public dueLabel(cycle: creditCardStatus): string {
		if (cycle.daysToDue === undefined) return 'Sin fecha de pago registrada'
		if (cycle.daysToDue === 0) return 'Se paga hoy'
		if (cycle.daysToDue === 1) return 'Se paga mañana'

		if (cycle.daysToDue < 0) {
			const overdue: number = Math.abs(cycle.daysToDue)
			return `Venció hace ${overdue} ${overdue === 1 ? 'día' : 'días'}`
		}

		return `Faltan ${cycle.daysToDue} días`
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Requests the accounts and the history the charts are built from.
	 *
	 * @private
	 * @returns {Observable<accountsPayload>}
	 */
	private request(): Observable<accountsPayload> {
		this.isLoading = true

		const today: Date = new Date()
		const history: periodRange = {
			from: new Date(today.getFullYear(), today.getMonth() - (HISTORY_MONTHS - 1), 1, 0, 0, 0, 0),
			to: new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999),
			label: ''
		}

		return forkJoin({
			accounts: this.userApiService.getAccountsUser(this.idUser),
			history: this.transactionService.getTransactions(history, PAGE_SIZE)
		})
	}

	/**
	 * Recomputes every block from the two responses.
	 *
	 * @private
	 * @param {accountsPayload} result - The two responses.
	 * @returns {void}
	 */
	private apply(result: accountsPayload): void {
		this.accounts = result.accounts
		this.cyclesByAccount = new Map(this.accountMetrics.creditCards(result.accounts).map((cycle: creditCardStatus) => [cycle.account.id, cycle]))
		this.accountCards = this.sortByUrgency(this.accountMetrics.toAccountCards(result.accounts))

		this.grossAssets = this.accountMetrics.liquidBalance(result.accounts)
		this.totalDebt = this.accountMetrics.creditDebt(result.accounts)
		this.netWorth = this.round(this.grossAssets - this.totalDebt)
		this.historyIsEmpty = result.history.length === 0

		this.buildKpis()
		this.slices = this.buildSlices(result.accounts)
		this.dataDebtRatio = this.buildDebtRatio()
		this.dataNetWorth = this.buildNetWorthChart(result.history)
		this.dataSpendByAccount = this.buildSpendByAccount(result.history)

		this.pendingRemoval = null
		this.isLoading = false
	}

	/**
	 * Puts the card that has to be paid soonest first, then everything else.
	 *
	 * This replaces the old separate "credit cards to be paid" block: priority
	 * is expressed by order instead of by repeating the cards in a second
	 * list.
	 *
	 * @private
	 * @param {dataAccountCard[]} cards - Accounts to order.
	 * @returns {dataAccountCard[]}
	 */
	private sortByUrgency(cards: dataAccountCard[]): dataAccountCard[] {
		return [...cards].sort((first: dataAccountCard, second: dataAccountCard) => this.urgencyRank(first) - this.urgencyRank(second))
	}

	/**
	 * Sorting key: days to the payment, with anything that is not a credit
	 * card pushed to the end.
	 *
	 * @private
	 * @param {dataAccountCard} card - Account to rank.
	 * @returns {number}
	 */
	private urgencyRank(card: dataAccountCard): number {
		const cycle: creditCardStatus | undefined = this.cyclesByAccount.get(card.id)

		if (cycle?.daysToDue === undefined) return Number.MAX_SAFE_INTEGER

		return cycle.daysToDue
	}

	/**
	 * Builds the three headline figures from the accounts alone.
	 *
	 * @private
	 * @returns {void}
	 */
	private buildKpis(): void {
		const available: number = this.accountMetrics.creditAvailable(this.accounts)
		const creditCount: number = this.cyclesByAccount.size
		const liquidCount: number = this.accounts.length - creditCount

		this.kpis = [
			{
				key: 'balance',
				icon: this.icons.wallet,
				label: 'Saldo disponible',
				amount: this.grossAssets,
				caption: `En ${liquidCount} ${liquidCount === 1 ? 'cuenta' : 'cuentas'} de débito y efectivo`,
				percent: null,
				inverse: false
			},
			{
				key: 'debt',
				icon: this.icons.card,
				label: 'Deuda en tarjetas',
				amount: this.totalDebt,
				caption: `Repartida en ${creditCount} ${creditCount === 1 ? 'tarjeta' : 'tarjetas'} de crédito`,
				percent: null,
				inverse: true
			},
			{
				key: 'available',
				icon: this.icons.credit,
				label: 'Línea disponible',
				amount: available,
				caption: 'Capacidad de crédito sin usar, no es dinero tuyo',
				percent: null,
				inverse: false
			}
		]
	}

	/**
	 * Splits the money three ways: what is in debit, what is in cash, and what
	 * is owed. Shares are taken over the gross assets, so the debt slice reads
	 * as "this much of what I hold is already spoken for".
	 *
	 * @private
	 * @param {Account[]} accounts - Accounts of the user.
	 * @returns {wealthSlice[]}
	 */
	private buildSlices(accounts: Account[]): wealthSlice[] {
		const debit: number = this.sumBalance(accounts, EAccountType.Debit)
		const cash: number = this.sumBalance(accounts, EAccountType.cash)
		const base: number = this.grossAssets > 0 ? this.grossAssets : 1

		return [
			{ key: 'debit', label: 'En débito', amount: this.round(debit), share: Math.round((debit / base) * 100), colorClass: 'bg-primary-400' },
			{ key: 'cash', label: 'En efectivo', amount: this.round(cash), share: Math.round((cash / base) * 100), colorClass: 'bg-success' },
			{ key: 'debt', label: 'Debes', amount: this.round(this.totalDebt), share: Math.round((this.totalDebt / base) * 100), colorClass: 'bg-danger' }
		]
	}

	/**
	 * Adds up the balance of every account of a given type.
	 *
	 * @private
	 * @param {Account[]} accounts - Accounts of the user.
	 * @param {EAccountType} type - Type to add up.
	 * @returns {number}
	 */
	private sumBalance(accounts: Account[], type: EAccountType): number {
		return accounts
			.filter((account: Account) => account.idAccountType === type)
			.reduce((total: number, account: Account) => total + Number(account.balance ?? 0), 0)
	}

	/**
	 * Share of the gross assets that is owed, as a dial.
	 *
	 * The component prints the percentage of the first slice, so the debt goes
	 * first: the figure in the middle reads as how much of what the user holds
	 * is already committed.
	 *
	 * @private
	 * @returns {dataHalfDoughnutChart}
	 */
	private buildDebtRatio(): dataHalfDoughnutChart {
		return {
			caracter: '%',
			data: [
				{ value: this.round(this.totalDebt), name: 'Deuda', type: typeHalfDough.expenditure },
				{ value: this.round(Math.max(this.netWorth, 0)), name: 'Patrimonio', type: typeHalfDough.remaining }
			]
		}
	}

	/**
	 * Net worth across the history window: bars for what each month moved, a
	 * line for where the net worth stood at the end of it.
	 *
	 * The line is RECONSTRUCTED, not recorded. The model stores only today's
	 * balance, so the series walks backwards from the current net worth,
	 * undoing each month's net flow. That holds only while today's balances
	 * are right and every movement was captured; one missing transaction bends
	 * the whole curve. Storing a monthly closing balance would make it exact,
	 * and is the obvious next step if this chart earns its place.
	 *
	 * @private
	 * @param {transactionListItem[]} history - Movements across the window.
	 * @returns {dataDottedChart}
	 */
	private buildNetWorthChart(history: transactionListItem[]): dataDottedChart {
		const months: Date[] = this.historyMonths()
		const netByMonth: number[] = months.map((month: Date) => this.netFlowOf(history, month))

		// walk backwards: the end of the previous month is this one minus what it moved
		const netWorthByMonth: number[] = new Array<number>(months.length)
		netWorthByMonth[months.length - 1] = this.netWorth

		for (let index = months.length - 2; index >= 0; index--) {
			netWorthByMonth[index] = this.round(netWorthByMonth[index + 1] - netByMonth[index + 1])
		}

		return {
			title: '',
			showLegend: true,
			data: {
				labels: months.map((month: Date) => this.monthLabel(month)),
				barSerie: { title: 'Movimiento del mes', data: netByMonth },
				lineSerie: { title: 'Patrimonio', data: netWorthByMonth }
			}
		}
	}

	/**
	 * Expense per account across the window, one band per account.
	 *
	 * Capped at the busiest few: an area bump turns unreadable once every card
	 * and cash wallet gets its own band.
	 *
	 * @private
	 * @param {transactionListItem[]} history - Movements across the window.
	 * @returns {dataAreaBumpChart}
	 */
	private buildSpendByAccount(history: transactionListItem[]): dataAreaBumpChart {
		const expenses: transactionListItem[] = history.filter((item: transactionListItem) => !item.isIncome)
		const months: Date[] = this.historyMonths()
		const labels: string[] = months.map((month: Date) => this.monthLabel(month))

		const totals = new Map<string, number>()
		for (const item of expenses) {
			totals.set(item.accountName, (totals.get(item.accountName) ?? 0) + item.amount)
		}

		const names: string[] = Array.from(totals.entries())
			.sort((first, second) => second[1] - first[1])
			.slice(0, TOP_ACCOUNT_SERIES)
			.map((entry) => entry[0])

		return {
			title: '',
			data: names.map((name: string) => ({
				title: name,
				value: labels,
				data: months.map((month: Date) => this.expenseOf(expenses, name, month))
			}))
		}
	}

	/**
	 * The months the history charts cover, oldest first.
	 *
	 * @private
	 * @returns {Date[]}
	 */
	private historyMonths(): Date[] {
		const months: Date[] = []
		const today: Date = new Date()

		for (let offset = HISTORY_MONTHS - 1; offset >= 0; offset--) {
			months.push(new Date(today.getFullYear(), today.getMonth() - offset, 1))
		}

		return months
	}

	/**
	 * Money in minus money out for one month.
	 *
	 * @private
	 * @param {transactionListItem[]} history - Movements across the window.
	 * @param {Date} month - Any date inside the wanted month.
	 * @returns {number}
	 */
	private netFlowOf(history: transactionListItem[], month: Date): number {
		const total: number = history
			.filter((item: transactionListItem) => this.isSameMonth(new Date(item.transactionDate), month))
			.reduce((sum: number, item: transactionListItem) => sum + (item.isIncome ? item.amount : -item.amount), 0)

		return this.round(total)
	}

	/**
	 * What one account spent in one month.
	 *
	 * @private
	 * @param {transactionListItem[]} expenses - Expenses across the window.
	 * @param {string} accountName - Account to add up.
	 * @param {Date} month - Any date inside the wanted month.
	 * @returns {number}
	 */
	private expenseOf(expenses: transactionListItem[], accountName: string, month: Date): number {
		const total: number = expenses
			.filter((item: transactionListItem) => item.accountName === accountName && this.isSameMonth(new Date(item.transactionDate), month))
			.reduce((sum: number, item: transactionListItem) => sum + item.amount, 0)

		return this.round(total)
	}

	/**
	 * Short month name for a chart axis.
	 *
	 * @private
	 * @param {Date} month - Month to label.
	 * @returns {string}
	 */
	private monthLabel(month: Date): string {
		return month.toLocaleDateString('es-MX', { month: 'short' })
	}

	/**
	 * Whether two dates fall in the same calendar month.
	 *
	 * @private
	 * @param {Date} first - Left hand date.
	 * @param {Date} second - Right hand date.
	 * @returns {boolean}
	 */
	private isSameMonth(first: Date, second: Date): boolean {
		return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth()
	}

	/**
	 * Rounds to two decimals, so adding floats leaves no trailing noise.
	 *
	 * @private
	 * @param {number} value - Value to round.
	 * @returns {number}
	 */
	private round(value: number): number {
		return Math.round(value * 100) / 100
	}
}

// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, ParamMap, Router } from '@angular/router'
import { distinctUntilChanged, filter, forkJoin, Observable, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faAngleLeft,
	faAngleRight,
	faArrowTrendDown,
	faArrowTrendUp,
	faCalendarDay,
	faFilterCircleXmark,
	faMagnifyingGlass,
	faPlus,
	faReceipt,
	faScaleBalanced
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { FullCalendarComponent } from '@shared/components/data/full-calendar/full-calendar.component'
import { TableSimpleComponent } from '@shared/components/data/table-simple/table-simple.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { CategoryService } from '@core/services/api/category/category.service'
import { TableGeneratorService } from '@shared/services/data/table-generator.service'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { ledgerFilters, ledgerPayload, ledgerTotals, transactionDirection } from '@shared/interfaces/dtos/transaction/ledger'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { dataColumn, typeRow } from '@shared/interfaces/components/data/table/tablePrimeNg'

// - Constant's Imports
import { TableTransactionColumns, typetableTransaction } from '@shared/constants/global/transaction/transaction'

/** Currency every figure on this screen is expressed in. */
const CURRENCY_CODE: string = 'MXN'

/**
 * Column widths for this screen, in rem. The shared ones add up to more than
 * the space left beside the calendar and pushed the amount out of sight.
 */
const COLUMN_WIDTHS: Partial<Record<typetableTransaction, number>> = {
	transactionDate: 9,
	description: 9,
	nameCategory: 7,
	nameAccount: 7,
	amount: 7
}

/** Ceiling the API applies to a single page of transactions. */
const PAGE_SIZE: number = 500

/**
 * Transactions screen: the ledger.
 *
 * Its job is finding and reading movements, so the table is the content and
 * everything else serves it. The filters run in the browser over the month
 * that was fetched, which keeps filtering instant and costs no extra request;
 * the API filters by date only, and the period selector is what drives that.
 *
 * The totals strip recomputes with the filters rather than describing the
 * whole month, so narrowing to one category answers "how much is this
 * costing me" without leaving the screen.
 */
@Component({
	selector: 'app-transactions',
	standalone: true,
	imports: [
		CommonModule,
		FormsModule,
		FontAwesomeModule,
		CardComponent,
		FullCalendarComponent,
		TableSimpleComponent,
		SkeletonModule,
		ToastModule,
		TooltipModule
	],
	templateUrl: './transactions.component.html',
	styleUrl: './transactions.component.scss'
})
export class TransactionsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly router: Router = inject(Router)
	private readonly userService: UserService = inject(UserService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly tableGeneratorService: TableGeneratorService = inject(TableGeneratorService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	public readonly icons = {
		previous: faAngleLeft,
		next: faAngleRight,
		add: faPlus,
		search: faMagnifyingGlass,
		clear: faFilterCircleXmark,
		income: faArrowTrendUp,
		expense: faArrowTrendDown,
		net: faScaleBalanced,
		movements: faReceipt,
		calendar: faCalendarDay
	}

	/** Fixed length list so the template can repeat a skeleton. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3, 4]

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	/** Month the screen is scoped to. */
	public period!: periodRange

	/** Everything the API returned for the period. */
	public movements: transactionListItem[] = []

	/** What survives the filters, newest first. */
	public visible: transactionListItem[] = []

	public totals: ledgerTotals = { income: 0, expense: 0, net: 0, count: 0 }

	public filters: ledgerFilters = { search: '', idAccount: null, idCategory: null, direction: 'all', day: null }

	public accountOptions: Array<{ label: string; value: number }> = []
	public categoryOptions: Array<{ label: string; value: number }> = []

	public dataTable: Partial<tableTransaction>[] = []
	public columnTable: dataColumn<typetableTransaction>[] = []

	/** One marker per day of the month, for the calendar. */
	public calendarEvents: Array<{ title: string; start: string; allDay: boolean; className: string }> = []

	private idUser: number = 0
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE =====================&\\
	/**
	 * Resolves the signed in user, then loads the current month.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.period = this.buildPeriod(new Date())
		this.subscriptions.add(this.route.queryParamMap.subscribe((params: ParamMap) => this.applyParams(params)))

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
				.subscribe((result: ledgerPayload) => this.apply(result))
		)
		this.subscriptions.add(this.dataEvents.changes.subscribe(() => this.reload()))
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

	//&====================== PERIOD ======================&\\
	/**
	 * Whether the screen is showing the month we are currently in. Used to
	 * stop the user paging into the future.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isCurrentPeriod(): boolean {
		const today: Date = new Date()

		return this.period.from.getFullYear() === today.getFullYear() && this.period.from.getMonth() === today.getMonth()
	}

	/**
	 * Moves the ledger one month back.
	 *
	 * @public
	 * @returns {void}
	 */
	public previousPeriod(): void {
		this.shiftPeriod(-1)
	}

	/**
	 * Moves the ledger one month forward, never past the current month.
	 *
	 * @public
	 * @returns {void}
	 */
	public nextPeriod(): void {
		if (this.isCurrentPeriod) return

		this.shiftPeriod(1)
	}

	//&===================== FILTERS ======================&\\
	/**
	 * Whether anything is narrowing the list right now.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get hasFilters(): boolean {
		return (
			this.filters.search.trim() !== '' ||
			this.filters.idAccount !== null ||
			this.filters.idCategory !== null ||
			this.filters.direction !== 'all' ||
			this.filters.day !== null
		)
	}

	/**
	 * The day filter spelled out, in the same locale as the period title so the
	 * two never disagree on the month's name.
	 *
	 * @public
	 * @returns {string}
	 */
	public get dayLabel(): string {
		if (this.filters.day === null) return ''

		return this.filters.day.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
	}

	/**
	 * Recomputes the visible rows. Bound to every filter control.
	 *
	 * @public
	 * @returns {void}
	 */
	public applyFilters(): void {
		this.visible = this.movements.filter((item: transactionListItem) => this.matches(item))
		this.totals = this.totalsOf(this.visible)
		this.buildTable(this.visible)
	}

	/**
	 * Clears every filter at once.
	 *
	 * @public
	 * @returns {void}
	 */
	public clearFilters(): void {
		this.filters = { search: '', idAccount: null, idCategory: null, direction: 'all', day: null }
		this.applyFilters()
	}

	/**
	 * Switches the income / expense toggle.
	 *
	 * @public
	 * @param {transactionDirection} direction - Direction to show.
	 * @returns {void}
	 */
	public setDirection(direction: transactionDirection): void {
		this.filters.direction = direction
		this.applyFilters()
	}

	/**
	 * Narrows the ledger to a single day, or clears it when the same day is
	 * clicked again. This is what the calendar is wired to.
	 *
	 * @public
	 * @param {Date} day - Day the user clicked.
	 * @returns {void}
	 */
	public toggleDay(day: Date): void {
		const same: boolean = this.filters.day !== null && this.isSameDay(this.filters.day, day)

		this.filters.day = same ? null : day
		this.applyFilters()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * Classes for one of the three direction buttons, so the active one reads
	 * as pressed in rather than merely coloured.
	 *
	 * @public
	 * @param {transactionDirection} direction - Button being rendered.
	 * @returns {string}
	 */
	public directionClass(direction: transactionDirection): string {
		return this.filters.direction === direction ? 'mp-segment-option mp-segment-option-active' : 'mp-segment-option'
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Applies what the address asks for: an account, a month or a text to look
	 * for. Cards and the search of the navbar arrive this way.
	 *
	 * The address is cleaned afterwards, so asking twice for the same thing
	 * works twice, even if the filters were changed in between. Anything that
	 * is not valid is ignored instead of filtering everything away.
	 *
	 * @private
	 * @param {ParamMap} params - Parameters of the address.
	 * @returns {void}
	 */
	private applyParams(params: ParamMap): void {
		if (params.keys.length === 0) return

		const idAccount: number = Number(params.get('idAccount'))

		this.filters = {
			search: params.get('search') ?? '',
			idAccount: Number.isInteger(idAccount) && idAccount > 0 ? idAccount : null,
			idCategory: null,
			direction: 'all',
			day: null
		}
		this.period = this.buildPeriod(this.readMonth(params.get('month')))

		this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true })
		this.reload()
	}

	/**
	 * First day of a month written as `yyyy-MM`, or today when it is missing,
	 * is not a month, or has not arrived yet.
	 *
	 * @private
	 * @param {string | null} month - Month of the address.
	 * @returns {Date}
	 */
	private readMonth(month: string | null): Date {
		const today: Date = new Date()
		if (month === null || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return today

		const [year, monthNumber] = month.split('-').map(Number)
		const date: Date = new Date(year, monthNumber - 1, 1)

		return date > today ? today : date
	}

	/**
	 * Requests the month's movements plus the lists the dropdowns need.
	 *
	 * @private
	 * @returns {Observable<ledgerPayload>}
	 */
	private request(): Observable<ledgerPayload> {
		this.isLoading = true

		return forkJoin({
			movements: this.transactionService.getTransactions(this.period, PAGE_SIZE),
			accounts: this.userApiService.getAccountsUser(this.idUser),
			categories: this.categoryService.getCategories()
		})
	}

	/**
	 * Stores the responses and recomputes everything derived from them.
	 *
	 * @private
	 * @param {ledgerPayload} result - The three responses.
	 * @returns {void}
	 */
	private apply(result: ledgerPayload): void {
		this.movements = result.movements
		this.accountOptions = result.accounts.map((account: Account) => ({ label: account.name, value: account.id }))
		this.categoryOptions = result.categories.map((item: category) => ({ label: item.name, value: item.id }))
		this.calendarEvents = this.buildCalendarEvents(result.movements)

		this.applyFilters()
		this.isLoading = false
	}

	/**
	 * Whether a movement survives the current filters.
	 *
	 * @private
	 * @param {transactionListItem} item - Movement to test.
	 * @returns {boolean}
	 */
	private matches(item: transactionListItem): boolean {
		const search: string = this.filters.search.trim().toLowerCase()

		if (search !== '') {
			const haystack: string = `${item.description} ${item.categoryName} ${item.accountName}`.toLowerCase()
			if (!haystack.includes(search)) return false
		}

		if (this.filters.idAccount !== null && item.idAccount !== this.filters.idAccount) return false
		if (this.filters.idCategory !== null && item.idCategory !== this.filters.idCategory) return false
		if (this.filters.direction === 'income' && !item.isIncome) return false
		if (this.filters.direction === 'expense' && item.isIncome) return false
		if (this.filters.day !== null && !this.isSameDay(new Date(item.transactionDate), this.filters.day)) return false

		return true
	}

	/**
	 * Income, expense, net and count over a set of movements.
	 *
	 * @private
	 * @param {transactionListItem[]} items - Movements to add up.
	 * @returns {ledgerTotals}
	 */
	private totalsOf(items: transactionListItem[]): ledgerTotals {
		const income: number = this.round(items.filter((item) => item.isIncome).reduce((sum: number, item) => sum + item.amount, 0))
		const expense: number = this.round(items.filter((item) => !item.isIncome).reduce((sum: number, item) => sum + item.amount, 0))

		return { income: income, expense: expense, net: this.round(income - expense), count: items.length }
	}

	/**
	 * Fills the table from the visible movements.
	 *
	 * Only these five keys are produced: the shared table derives its columns
	 * from the keys present in the first row, so this is what decides which
	 * columns the ledger shows.
	 *
	 * @private
	 * @param {transactionListItem[]} items - Movements to render.
	 * @returns {void}
	 */
	private buildTable(items: transactionListItem[]): void {
		const rows: Partial<tableTransaction>[] = items.map((item: transactionListItem) => ({
			transactionDate: { value: new Date(item.transactionDate), typeRow: typeRow.DATE },
			description: { value: item.description, typeRow: typeRow.STRING },
			nameCategory: { value: item.categoryName, typeRow: typeRow.STRING },
			nameAccount: { value: item.accountName, typeRow: typeRow.STRING },
			amount: { value: item.isIncome ? item.amount : -item.amount, typeRow: typeRow.BALANCE }
		}))

		this.dataTable = rows
		this.columnTable = this.tableGeneratorService
			.generateColumns<tableTransaction, typetableTransaction>(rows, TableTransactionColumns)
			.map((column: dataColumn<typetableTransaction>) => ({ ...column, width: COLUMN_WIDTHS[column.field] ?? column.width }))
	}

	/**
	 * One marker per day that had movement, showing that day's net.
	 *
	 * The calendar is not a second chart of the same thing: it is the way to
	 * reach a day. Clicking one filters the table, so the markers only need to
	 * say which days are worth clicking and in which direction they went.
	 *
	 * @private
	 * @param {transactionListItem[]} items - Movements of the period.
	 * @returns {Array<{ title: string, start: string, allDay: boolean, className: string }>}
	 */
	private buildCalendarEvents(items: transactionListItem[]): Array<{ title: string; start: string; allDay: boolean; className: string }> {
		const perDay = new Map<string, number>()

		for (const item of items) {
			const key: string = this.dayKey(new Date(item.transactionDate))
			perDay.set(key, (perDay.get(key) ?? 0) + (item.isIncome ? item.amount : -item.amount))
		}

		return Array.from(perDay.entries()).map(([day, net]: [string, number]) => ({
			title: this.money(net),
			start: day,
			allDay: true,
			className: net >= 0 ? 'dot-event' : 'dot-event other'
		}))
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

		return { from: from, to: to, label: from.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }) }
	}

	/**
	 * Reloads the period on screen after a change.
	 *
	 * @private
	 * @returns {void}
	 */
	private reload(): void {
		if (this.idUser === 0) return

		this.subscriptions.add(this.request().subscribe((result: ledgerPayload) => this.apply(result)))
	}

	/**
	 * Moves the period by a number of months and reloads it. The day filter is
	 * dropped, since it pointed at a day of the month being left behind.
	 *
	 * @private
	 * @param {number} months - Months to add; negative goes back.
	 * @returns {void}
	 */
	private shiftPeriod(months: number): void {
		if (this.idUser === 0) return

		this.period = this.buildPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() + months, 1))
		this.filters.day = null

		this.subscriptions.add(this.request().subscribe((result: ledgerPayload) => this.apply(result)))
	}

	/**
	 * Whether two dates fall on the same calendar day.
	 *
	 * @private
	 * @param {Date} first - Left hand date.
	 * @param {Date} second - Right hand date.
	 * @returns {boolean}
	 */
	private isSameDay(first: Date, second: Date): boolean {
		return this.dayKey(first) === this.dayKey(second)
	}

	/**
	 * YYYY-MM-DD key for a date, in local time. Built by hand rather than with
	 * toISOString, which would shift the day for anyone behind UTC.
	 *
	 * @private
	 * @param {Date} date - Date to key.
	 * @returns {string}
	 */
	private dayKey(date: Date): string {
		const month: string = String(date.getMonth() + 1).padStart(2, '0')
		const day: string = String(date.getDate()).padStart(2, '0')

		return `${date.getFullYear()}-${month}-${day}`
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

	/**
	 * Compact amount for a calendar marker (20K, -1.5K). A day cell is about
	 * thirty pixels wide: the full figure was cut, and $20,000 read as $20.
	 *
	 * @private
	 * @param {number} value - Amount to format.
	 * @returns {string}
	 */
	private money(value: number): string {
		return new Intl.NumberFormat('en-US', {
			notation: 'compact',
			maximumSignificantDigits: 2
		}).format(value)
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Opens the transaction form and reloads the month when one is created.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransaction(): void {
		this.quickActions.addTransaction()
	}
}

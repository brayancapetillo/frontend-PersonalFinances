// - Angular Imports
import { Component, HostListener, inject, OnDestroy, OnInit, ViewChild } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormControl } from '@angular/forms'
import { ActivatedRoute, ParamMap, Router } from '@angular/router'
import { distinctUntilChanged, filter, forkJoin, Observable, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faAngleLeft,
	faAngleRight,
	faArrowRightArrowLeft,
	faArrowTrendDown,
	faArrowTrendUp,
	faCalendarDay,
	faCheck,
	faCreditCard,
	faFileArrowDown,
	faFileArrowUp,
	faFileExcel,
	faFilePdf,
	faFilterCircleXmark,
	faIcons,
	faImage,
	faMagnifyingGlass,
	faPen,
	faPlus,
	faReceipt,
	faScaleBalanced,
	faTag,
	faTrash,
	faXmark
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { FullCalendarComponent } from '@shared/components/data/full-calendar/full-calendar.component'
import { InputComponent } from '@shared/components/form/input/input.component'
import { InputSelectComponent } from '@shared/components/form/input-select/input-select.component'
import { ReceiptViewerComponent } from '@shared/components/media/receipt-viewer/receipt-viewer.component'
import { TableSimpleComponent } from '@shared/components/data/table-simple/table-simple.component'

// - Util's Imports
import { roundMoney } from '@shared/utils/format/money'
import { buildMonthPeriod, toInputDate } from '@shared/utils/date/date'
import { categoryColor } from '@shared/utils/color/categoryColor'
import { categoryCell } from '@shared/utils/table/transactionCells'
import { conceptKey, movementName, movementNote } from '@shared/utils/text/concept'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { TransferService } from '@core/services/api/transfer/transfer.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { CategoryService } from '@core/services/api/category/category.service'
import { ExportService } from '@shared/services/files/export.service'
import { TableGeneratorService } from '@shared/services/data/table-generator.service'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'
import { ledgerEntry, ledgerFilters, ledgerPayload, ledgerTotals, transactionDirection } from '@shared/interfaces/dtos/transaction/ledger'
import { movementReport, reportRow } from '@shared/interfaces/report/movementReport'
import { calendarDay, calendarMark } from '@shared/interfaces/components/data/calendar/calendarDay'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { dataColumn, typeRow } from '@shared/interfaces/components/data/table/tablePrimeNg'

// - Constant's Imports
import { APP_LOCALE, CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { MAX_PAGE_SIZE } from '@shared/constants/global/api/pagination'
import { TableTransactionColumns, typetableTransaction } from '@shared/constants/global/transaction/transaction'

/**
 * Column widths for this screen, in rem. The shared ones add up to more than
 * the space left beside the calendar and pushed the amount out of sight.
 */
const COLUMN_WIDTHS: Partial<Record<typetableTransaction, number>> = {
	transactionDate: 8,
	concept: 7,
	nameCategory: 6,
	nameAccount: 7,
	amount: 6
}

/** Everything the period has. */
const NO_FILTERS: Readonly<ledgerFilters> = { search: '', idAccount: null, idCategory: null, concept: null, direction: 'all', day: null }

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
		FontAwesomeModule,
		CardComponent,
		FullCalendarComponent,
		InputComponent,
		InputSelectComponent,
		TableSimpleComponent,
		ReceiptViewerComponent,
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
	private readonly transferService: TransferService = inject(TransferService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)
	private readonly tableGeneratorService: TableGeneratorService = inject(TableGeneratorService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	private readonly exportService: ExportService = inject(ExportService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	public readonly icons = {
		previous: faAngleLeft,
		next: faAngleRight,
		add: faPlus,
		search: faMagnifyingGlass,
		account: faCreditCard,
		category: faIcons,
		concept: faTag,
		clear: faFilterCircleXmark,
		income: faArrowTrendUp,
		expense: faArrowTrendDown,
		net: faScaleBalanced,
		movements: faReceipt,
		calendar: faCalendarDay,
		transfer: faArrowRightArrowLeft,
		edit: faPen,
		remove: faTrash,
		confirm: faCheck,
		cancel: faXmark,
		receipt: faImage,
		import: faFileArrowUp,
		export: faFileArrowDown,
		excel: faFileExcel,
		pdf: faFilePdf
	}

	/** Fixed length list so the template can repeat a skeleton. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3, 4]

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	/** Month the screen is scoped to. */
	public period!: periodRange

	/** Everything the API returned for the period, newest first. */
	public entries: ledgerEntry[] = []

	/** What survives the filters, newest first. */
	public visible: ledgerEntry[] = []

	/** Whether the menu of the files is open. */
	public isExportOpen: boolean = false

	/** While a file is being made. */
	public isExporting: boolean = false

	@ViewChild(ReceiptViewerComponent, { static: true }) private readonly receiptViewer!: ReceiptViewerComponent

	/** Row waiting for its delete to be confirmed, if any. */
	public pendingRemoval: ledgerEntry | null = null

	public totals: ledgerTotals = { income: 0, expense: 0, net: 0, count: 0 }

	public filters: ledgerFilters = { ...NO_FILTERS }

	/** The filters that are fields. What they hold goes to `filters`. */
	public readonly controls = {
		search: new FormControl<string>(NO_FILTERS.search, { nonNullable: true }),
		idAccount: new FormControl<number | null>(NO_FILTERS.idAccount),
		idCategory: new FormControl<number | null>(NO_FILTERS.idCategory)
	}

	public accounts: Account[] = []
	public categories: category[] = []

	public dataTable: Partial<tableTransaction>[] = []
	public columnTable: dataColumn<typetableTransaction>[] = []

	/** The days with movement, for the calendar. */
	public calendarDays: calendarDay[] = []

	/** The types of category of the month, to know what each colour means. */
	public calendarLegend: calendarMark[] = []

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
		this.period = buildMonthPeriod(new Date())
		this.subscriptions.add(this.controls.search.valueChanges.subscribe((search: string) => this.changeFilters({ search })))
		this.subscriptions.add(this.controls.idAccount.valueChanges.subscribe((idAccount: number | null) => this.changeFilters({ idAccount })))
		this.subscriptions.add(this.controls.idCategory.valueChanges.subscribe((idCategory: number | null) => this.changeFilters({ idCategory })))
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
			this.filters.concept !== null ||
			this.filters.direction !== 'all' ||
			this.filters.day !== null
		)
	}

	/**
	 * The concept filter spelled out.
	 *
	 * @public
	 * @returns {string} Empty when there is none.
	 */
	public get conceptLabel(): string {
		return this.filters.concept === '' ? $localize`Sin concepto` : (this.filters.concept ?? '')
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

		return this.filters.day.toLocaleDateString(APP_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
	}

	/**
	 * Recomputes the visible rows.
	 *
	 * @public
	 * @returns {void}
	 */
	public applyFilters(): void {
		this.pendingRemoval = null
		this.visible = this.entries.filter((entry: ledgerEntry) => this.matches(entry))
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
		this.setFilters(NO_FILTERS)
		this.applyFilters()
	}

	/**
	 * Switches the income / expense / transfer toggle.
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

	/**
	 * Shows every concept again.
	 *
	 * @public
	 * @returns {void}
	 */
	public clearConcept(): void {
		this.filters.concept = null
		this.applyFilters()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * Classes for one of the direction buttons, so the active one reads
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
	 * Changes some of the filters and what they leave visible.
	 *
	 * @private
	 * @param {Partial<ledgerFilters>} changes - The ones that change.
	 * @returns {void}
	 */
	private changeFilters(changes: Partial<ledgerFilters>): void {
		this.filters = { ...this.filters, ...changes }
		this.applyFilters()
	}

	/**
	 * Replaces every filter, and what its fields show with it.
	 *
	 * @private
	 * @param {ledgerFilters} filters - The new ones.
	 * @returns {void}
	 */
	private setFilters(filters: ledgerFilters): void {
		this.filters = { ...filters }
		this.controls.search.setValue(filters.search, { emitEvent: false })
		this.controls.idAccount.setValue(filters.idAccount, { emitEvent: false })
		this.controls.idCategory.setValue(filters.idCategory, { emitEvent: false })
	}

	/**
	 * Applies what the address asks for: an account, a category, a concept, a
	 * month or a text to look for. Cards, the analysis and the search of the
	 * navbar arrive this way.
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

		const idOf = (name: string): number | null => {
			const id: number = Number(params.get(name))

			return Number.isInteger(id) && id > 0 ? id : null
		}

		this.setFilters({
			...NO_FILTERS,
			search: params.get('search') ?? '',
			idAccount: idOf('idAccount'),
			idCategory: idOf('idCategory'),
			concept: params.get('concept')
		})
		this.period = buildMonthPeriod(this.readMonth(params.get('month')))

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
			movements: this.transactionService.getTransactions(this.period, MAX_PAGE_SIZE),
			transfers: this.transferService.getTransfers(this.period, MAX_PAGE_SIZE),
			// With the archived ones: their movements are here too
			accounts: this.userApiService.getEveryAccount(this.idUser),
			categories: this.categoryService.getCategories()
		})
	}

	/**
	 * Stores the responses and recomputes everything derived from them.
	 *
	 * @private
	 * @param {ledgerPayload} result - The responses.
	 * @returns {void}
	 */
	private apply(result: ledgerPayload): void {
		this.entries = this.toEntries(result.movements, result.transfers)
		this.accounts = result.accounts
		this.categories = result.categories
		this.calendarDays = this.buildCalendarDays(result.movements)
		this.calendarLegend = this.marksOf(result.movements)

		this.applyFilters()
		this.isLoading = false
	}

	/**
	 * Transactions and transfers as a single list, newest first.
	 *
	 * @private
	 * @param {transactionListItem[]} movements - Transactions of the period.
	 * @param {transferListItem[]} transfers - Transfers of the period.
	 * @returns {ledgerEntry[]}
	 */
	private toEntries(movements: transactionListItem[], transfers: transferListItem[]): ledgerEntry[] {
		const entries: ledgerEntry[] = [
			...movements.map((item: transactionListItem): ledgerEntry => ({ kind: 'transaction', item, date: new Date(item.transactionDate) })),
			...transfers.map((item: transferListItem): ledgerEntry => ({ kind: 'transfer', item, date: new Date(item.transferDate) }))
		]

		return entries.sort((first: ledgerEntry, second: ledgerEntry) => second.date.getTime() - first.date.getTime())
	}

	/**
	 * What the text columns say about a row. The search looks in the same words.
	 *
	 * @private
	 * @param {ledgerEntry} entry - Row to describe.
	 * @returns {{ concept: string, note: string, category: string, account: string }}
	 */
	private textsOf(entry: ledgerEntry): { concept: string; note: string; category: string; account: string } {
		if (entry.kind === 'transaction') {
			const { categoryName, accountName, installment } = entry.item
			const name: string = movementName(entry.item) || '—'

			return {
				concept: installment === null ? name : $localize`${name} · pago ${installment.number} de ${installment.months}`,
				note: movementNote(entry.item),
				category: categoryName,
				account: accountName
			}
		}

		return {
			concept: entry.item.description === '' ? '—' : entry.item.description,
			note: '',
			category: entry.item.isCardPayment ? $localize`Pago de tarjeta` : $localize`Transferencia`,
			account: `${entry.item.fromAccountName} → ${entry.item.toAccountName}`
		}
	}

	/**
	 * Whether a row survives the current filters.
	 *
	 * @private
	 * @param {ledgerEntry} entry - Row to test.
	 * @returns {boolean}
	 */
	private matches(entry: ledgerEntry): boolean {
		const search: string = this.filters.search.trim().toLowerCase()

		if (search !== '') {
			const haystack: string = Object.values(this.textsOf(entry)).join(' ').toLowerCase()
			if (!haystack.includes(search)) return false
		}

		if (this.filters.day !== null && !this.isSameDay(entry.date, this.filters.day)) return false

		const { idAccount, idCategory, concept, direction } = this.filters

		if (entry.kind === 'transfer') {
			// It has no category, and it belongs to both of its accounts
			if (idCategory !== null || concept !== null || direction === 'income' || direction === 'expense') return false

			return idAccount === null || entry.item.idFromAccount === idAccount || entry.item.idToAccount === idAccount
		}

		if (idAccount !== null && entry.item.idAccount !== idAccount) return false
		if (idCategory !== null && entry.item.idCategory !== idCategory) return false
		if (concept !== null && conceptKey(entry.item.concept) !== conceptKey(concept)) return false

		return direction === 'all' || direction === (entry.item.isIncome ? 'income' : 'expense')
	}

	/**
	 * Income, expense, net and count over a set of rows. A transfer is counted,
	 * but it is neither income nor expense.
	 *
	 * @private
	 * @param {ledgerEntry[]} entries - Rows to add up.
	 * @returns {ledgerTotals}
	 */
	private totalsOf(entries: ledgerEntry[]): ledgerTotals {
		const items: transactionListItem[] = entries.flatMap((entry: ledgerEntry) => (entry.kind === 'transaction' ? [entry.item] : []))
		const income: number = roundMoney(items.filter((item) => item.isIncome).reduce((sum: number, item) => sum + item.amount, 0))
		const expense: number = roundMoney(items.filter((item) => !item.isIncome).reduce((sum: number, item) => sum + item.amount, 0))

		return { income: income, expense: expense, net: roundMoney(income - expense), count: entries.length }
	}

	/**
	 * Fills the table from the visible rows.
	 *
	 * Only these five keys are produced: the shared table derives its columns
	 * from the keys present in the first row, so this is what decides which
	 * columns the ledger shows.
	 *
	 * @private
	 * @param {ledgerEntry[]} entries - Rows to render.
	 * @returns {void}
	 */
	private buildTable(entries: ledgerEntry[]): void {
		const rows: Partial<tableTransaction>[] = entries.map((entry: ledgerEntry) => {
			const texts = this.textsOf(entry)

			return {
				transactionDate: { value: entry.date, typeRow: typeRow.DATE },
				concept: { value: texts.concept, typeRow: typeRow.STRING, detail: texts.note },
				nameCategory:
					entry.kind === 'transfer'
						? { value: texts.category, typeRow: typeRow.CATEGORY, category: { idCategoryType: null, isOwn: false } }
						: categoryCell(entry.item),
				nameAccount: { value: texts.account, typeRow: typeRow.STRING },
				amount:
					entry.kind === 'transfer'
						? { value: entry.item.amount, typeRow: typeRow.MONEY }
						: { value: entry.item.isIncome ? entry.item.amount : -entry.item.amount, typeRow: typeRow.BALANCE }
			}
		})

		this.dataTable = rows
		this.columnTable = this.tableGeneratorService
			.generateColumns<tableTransaction, typetableTransaction>(rows, TableTransactionColumns)
			.map((column: dataColumn<typetableTransaction>) => ({ ...column, width: COLUMN_WIDTHS[column.field] ?? column.width }))
	}

	/**
	 * The days that had movement: the net of each one, and the colours of the
	 * types of its categories.
	 *
	 * The calendar is not a second chart of the same thing: it is the way to
	 * reach a day. Clicking one filters the table, so the markers only need to
	 * say which days are worth clicking and in which direction they went.
	 *
	 * @private
	 * @param {transactionListItem[]} items - Movements of the period.
	 * @returns {calendarDay[]}
	 */
	private buildCalendarDays(items: transactionListItem[]): calendarDay[] {
		const itemsByDay = new Map<string, transactionListItem[]>()

		for (const item of items) {
			const key: string = toInputDate(new Date(item.transactionDate))
			itemsByDay.set(key, [...(itemsByDay.get(key) ?? []), item])
		}

		return Array.from(itemsByDay.entries()).map(([start, dayItems]: [string, transactionListItem[]]) => {
			const net: number = roundMoney(dayItems.reduce((sum: number, item) => sum + (item.isIncome ? item.amount : -item.amount), 0))

			return { start, title: this.compactAmount(net), isPositive: net >= 0, marks: this.marksOf(dayItems) }
		})
	}

	/**
	 * The types of category of some movements, once each and the ones with more
	 * money first.
	 *
	 * @private
	 * @param {transactionListItem[]} items - Movements to look at.
	 * @returns {calendarMark[]}
	 */
	private marksOf(items: transactionListItem[]): calendarMark[] {
		const marks = new Map<number, calendarMark & { total: number }>()

		for (const { idCategoryType, categoryTypeName, amount } of items) {
			marks.set(idCategoryType, {
				name: categoryTypeName,
				color: categoryColor(idCategoryType),
				total: (marks.get(idCategoryType)?.total ?? 0) + amount
			})
		}

		return Array.from(marks.values())
			.sort((first, second) => second.total - first.total)
			.map(({ name, color }) => ({ name, color }))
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

		this.period = buildMonthPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() + months, 1))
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
		return toInputDate(first) === toInputDate(second)
	}

	/**
	 * Compact amount for a calendar marker (20K, -1.5K). A day cell is about
	 * thirty pixels wide: the full figure was cut, and $20,000 read as $20.
	 *
	 * Not in `APP_LOCALE`, which writes 20 k: the space does not fit in the cell.
	 *
	 * @private
	 * @param {number} value - Amount to format.
	 * @returns {string}
	 */
	private compactAmount(value: number): string {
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

	/**
	 * Opens the form of a new transaction on a day of the calendar. A day that
	 * has not come has no movements yet: those are scheduled.
	 *
	 * @public
	 * @param {Date} day - Day it happened.
	 * @returns {void}
	 */
	public addTransactionOn(day: Date): void {
		if (toInputDate(day) > toInputDate(new Date())) {
			this.toastMessage.add(
				'info',
				$localize`Ese día todavía no llega`,
				$localize`Para dejarlo listo desde ahora, créalo en Configuración, en Programados.`
			)
			return
		}

		this.quickActions.addTransactionOn(day)
	}

	/**
	 * Opens the transfer form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransfer(): void {
		this.quickActions.addTransfer()
	}

	/**
	 * Opens the import of a bank statement.
	 *
	 * @public
	 * @returns {void}
	 */
	public importStatement(): void {
		this.quickActions.importStatement()
	}

	/**
	 * Shows the photo of the receipt of a row.
	 *
	 * @public
	 * @param {transactionListItem} item - Transaction it belongs to.
	 * @returns {void}
	 */
	public viewReceipt(item: transactionListItem): void {
		this.subscriptions.add(
			this.transactionService.getReceipt(item.id).subscribe((image: string | null) => {
				if (image !== null) this.receiptViewer.open(image)
			})
		)
	}

	/**
	 * Downloads what is on screen, with the filters it has.
	 *
	 * @public
	 * @param {'excel' | 'pdf'} format - Kind of file.
	 * @returns {Promise<void>}
	 */
	public async export(format: 'excel' | 'pdf'): Promise<void> {
		this.isExportOpen = false
		if (this.isExporting) return

		this.isExporting = true
		try {
			const report: movementReport = this.buildReport()
			await (format === 'excel' ? this.exportService.toExcel(report) : this.exportService.toPdf(report))
		} catch {
			this.toastMessage.add('error', $localize`No se pudo crear el archivo`, $localize`Revisa tu conexión e inténtalo de nuevo.`)
		} finally {
			this.isExporting = false
		}
	}

	/**
	 * Closes the menu of the files when the user goes elsewhere.
	 *
	 * @public
	 * @param {Event} event - Click on the page.
	 * @returns {void}
	 */
	@HostListener('document:click', ['$event'])
	public closeExport(event: Event): void {
		if (!this.isExportOpen || (event.target as Element).closest('[data-export-menu]') !== null) return

		this.isExportOpen = false
	}

	/**
	 * Closes the menu of the files with the keyboard.
	 *
	 * @public
	 * @returns {void}
	 */
	@HostListener('document:keydown.escape')
	public closeExportByKey(): void {
		this.isExportOpen = false
	}

	/**
	 * What is on screen, ready to go to a file.
	 *
	 * @private
	 * @returns {movementReport}
	 */
	private buildReport(): movementReport {
		const { income, expense, net, count } = this.totals
		const month: string = toInputDate(this.period.from).slice(0, 7)

		return {
			title: $localize`Movimientos de ${this.period.label}`,
			detail: [$localize`Movimientos: ${count}`, ...this.filterLabels()].join(' · '),
			fileName: $localize`movimientos-${month}`,
			rows: this.visible.map((entry: ledgerEntry): reportRow => {
				const isIncome: boolean = entry.kind === 'transaction' && entry.item.isIncome

				return {
					...this.textsOf(entry),
					date: entry.date,
					amount: entry.kind === 'transfer' || isIncome ? entry.item.amount : -entry.item.amount,
					kind: entry.kind === 'transfer' ? 'transfer' : isIncome ? 'income' : 'expense'
				}
			}),
			income,
			expense,
			net
		}
	}

	/**
	 * The filters in use, in words, so the file says what it leaves out.
	 *
	 * @private
	 * @returns {string[]}
	 */
	private filterLabels(): string[] {
		const { search, idAccount, idCategory, direction } = this.filters
		const directions: Record<transactionDirection, string> = {
			all: '',
			income: $localize`Ingresos`,
			expense: $localize`Gastos`,
			transfer: $localize`Transferencias`
		}

		return [
			this.accounts.find(({ id }: Account) => id === idAccount)?.name ?? '',
			this.categories.find(({ id }: category) => id === idCategory)?.name ?? '',
			this.conceptLabel,
			directions[direction],
			this.dayLabel,
			search.trim() === '' ? '' : `"${search.trim()}"`
		].filter((label: string) => label !== '')
	}

	/**
	 * Opens the form with a transaction of the table.
	 *
	 * @public
	 * @param {transactionListItem} item - Transaction to edit.
	 * @returns {void}
	 */
	public edit(item: transactionListItem): void {
		this.quickActions.editTransaction(item)
	}

	/**
	 * Asks to confirm a delete, or takes the question back.
	 *
	 * @public
	 * @param {ledgerEntry | null} entry - Row to delete; null to keep it.
	 * @returns {void}
	 */
	public askRemove(entry: ledgerEntry | null): void {
		this.pendingRemoval = entry
	}

	/**
	 * Deletes a transaction or a transfer, and gives the accounts back what it
	 * moved.
	 *
	 * @public
	 * @param {ledgerEntry} entry - Row to delete.
	 * @returns {void}
	 */
	public confirmRemove(entry: ledgerEntry): void {
		this.pendingRemoval = null

		const isTransfer: boolean = entry.kind === 'transfer'
		const request: Observable<boolean> = isTransfer
			? this.transferService.deleteTransfer(entry.item.id)
			: this.transactionService.deleteTransaction(entry.item.id)

		this.subscriptions.add(
			request.subscribe((done: boolean) => {
				if (!done) return

				this.toastMessage.add(
					'success',
					isTransfer ? $localize`Transferencia eliminada` : $localize`Transacción eliminada`,
					this.removalDetail(entry)
				)
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * What a delete did to the balances.
	 *
	 * @private
	 * @param {ledgerEntry} entry - Row that was deleted.
	 * @returns {string}
	 */
	private removalDetail(entry: ledgerEntry): string {
		if (entry.kind === 'transfer') return $localize`Los saldos de ${entry.item.fromAccountName} y ${entry.item.toAccountName} se corrigieron.`
		if (!entry.item.movesBalance) return $localize`Se registró sin cambiar el saldo de la cuenta, así que sigue igual.`

		return $localize`El saldo de ${entry.item.accountName} se corrigió.`
	}
}

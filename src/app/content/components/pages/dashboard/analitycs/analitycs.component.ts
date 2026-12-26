// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { distinctUntilChanged, filter, forkJoin, Observable, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faAngleLeft,
	faAngleRight,
	faArrowRight,
	faArrowTrendDown,
	faArrowTrendUp,
	faBuildingColumns,
	faCalendarDay,
	faChartPie,
	faPiggyBank,
	faReceipt,
	faTag
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'
import { ToastModule } from 'primeng/toast'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { DottedBarChartComponent } from '@shared/components/chart/dotted-bar-chart/dotted-bar-chart.component'
import { DoubleBarChartComponent } from '@shared/components/chart/double-bar-chart/double-bar-chart.component'
import { HalfDoughnutChartComponent } from '@shared/components/chart/half-doughnut-chart/half-doughnut-chart.component'
import { HeatMapComponent } from '@shared/components/chart/heat-map/heat-map.component'
import { SimpleGaugeChartComponent } from '@shared/components/chart/simple-gauge-chart/simple-gauge-chart.component'
import { TableSimpleComponent } from '@shared/components/data/table-simple/table-simple.component'

// - Service's Imports
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { SummaryService } from '@core/services/api/summary/summary.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { TableGeneratorService } from '@shared/services/data/table-generator.service'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { dashboardSummary, monthlyFlowPoint, periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { dataDottedChart } from '@shared/interfaces/components/charts/dataDottedChart'
import { dataDBarChart } from '@shared/interfaces/components/charts/dataDBarChart'
import { dataHalfDoughnutChart, typeHalfDough } from '@shared/interfaces/components/charts/dataHalfDoughnutChart'
import { dataHeatMapChart } from '@shared/interfaces/components/charts/dataHeatMapChart'
import { colorsChart, dataSimpleGauge } from '@shared/interfaces/components/charts/simpleGaugeChart'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { dataColumn, typeRow } from '@shared/interfaces/components/data/table/tablePrimeNg'
import { analyticsPayload, analyticsTile, breakdownRow } from '@shared/interfaces/dtos/dashboard/analytics'

// - Constant's Imports
import { TableTransactionColumns, typetableTransaction } from '@shared/constants/global/transaction/transaction'

/** Currency every figure on this screen is expressed in. */
const CURRENCY_CODE: string = 'MXN'

/** Ceiling the API applies to a single page of transactions. */
const PAGE_SIZE: number = 500

/** Rows listed under "los movimientos más grandes". */
const TOP_MOVEMENTS: number = 5

/** Breakdown rows shown before the list is cut off. */
const TOP_BREAKDOWN: number = 6

/** Saving at least this share of the income reads as healthy. */
const SAVINGS_HEALTHY_RATE: number = 20

const SAVINGS_HEALTHY_COLOR: colorsChart = '#0bd18a'
const SAVINGS_TIGHT_COLOR: colorsChart = '#f6c234'
const SAVINGS_NEGATIVE_COLOR: colorsChart = '#ff8787'

/**
 * Analytics screen.
 *
 * Home answers "how am I doing right now". This screen answers "where is the
 * money going, and is that changing". It reads the period summary and the
 * period's transactions, then derives the rest in the browser: the savings
 * rate, the daily average, the split by category and by account, and how each
 * of those moved against the month before.
 *
 * Nothing here needs an endpoint that does not exist. The comparison against
 * the previous period costs one extra transaction request rather than a new
 * API, which keeps the screen shippable today.
 */
@Component({
	selector: 'app-analitycs',
	standalone: true,
	imports: [
		CommonModule,
		RouterLink,
		FontAwesomeModule,
		CardComponent,
		DottedBarChartComponent,
		DoubleBarChartComponent,
		HalfDoughnutChartComponent,
		HeatMapComponent,
		SimpleGaugeChartComponent,
		TableSimpleComponent,
		SkeletonModule,
		ToastModule,
		TooltipModule
	],
	templateUrl: './analitycs.component.html',
	styleUrl: './analitycs.component.scss'
})
export class AnalitycsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly userService: UserService = inject(UserService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly summaryService: SummaryService = inject(SummaryService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly tableGeneratorService: TableGeneratorService = inject(TableGeneratorService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE

	public readonly icons = {
		previous: faAngleLeft,
		next: faAngleRight,
		goTo: faArrowRight,
		savings: faPiggyBank,
		daily: faCalendarDay,
		movements: faReceipt,
		biggest: faArrowTrendDown,
		income: faArrowTrendUp,
		category: faTag,
		account: faBuildingColumns,
		chart: faChartPie
	}

	/** Fixed length list so the template can repeat a skeleton four times. */
	public readonly skeletonSlots: readonly number[] = [1, 2, 3, 4]

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	/** Month the whole screen is scoped to. */
	public period!: periodRange

	public tiles: analyticsTile[] = []
	public byAccount: breakdownRow[] = []

	public dataTable: Partial<tableTransaction>[] = []
	public columnTable: dataColumn<typetableTransaction>[] = []

	/**
	 * Starts empty rather than null: the chart input is required and non
	 * nullable, and an empty series keeps the template free of null checks.
	 */
	public optionChartDotted: dataDottedChart = {
		title: '',
		showLegend: true,
		data: { labels: [], barSerie: { title: 'Gastos', data: [] }, lineSerie: { title: 'Ingresos', data: [] } }
	}

	/** Share of the month's income already spent, and what is left of it. */
	public dataHalfDoughnut: dataHalfDoughnutChart = {
		caracter: '%',
		data: [
			{ value: 0, name: 'Gastado', type: typeHalfDough.expenditure },
			{ value: 0, name: 'Disponible', type: typeHalfDough.remaining }
		]
	}

	/** Savings rate as a dial: how much of the income survived the month. */
	public dataSavingsGauge: dataSimpleGauge = { icon: faPiggyBank, maxvalue: 1, value: 0, color: SAVINGS_HEALTHY_COLOR }

	/** Expense per category, this period against the previous one. */
	public dataCategoryBars: dataDBarChart = { title: '', showLegend: true, data: [] }

	/** One entry per day of the period, so the calendar has no gaps. */
	public dataHeatMap: dataHeatMapChart[] = []

	/** True when the period produced no movement at all. */
	public isEmpty: boolean = false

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

		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					distinctUntilChanged((previous: signInSummary, current: signInSummary) => previous.id === current.id),
					switchMap((user: signInSummary) => {
						this.idUser = user.id
						return this.requestPeriod()
					})
				)
				.subscribe((result: analyticsPayload) => this.applyPeriod(result))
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
	 * Moves the screen one month back.
	 *
	 * @public
	 * @returns {void}
	 */
	public previousPeriod(): void {
		this.shiftPeriod(-1)
	}

	/**
	 * Moves the screen one month forward, never past the current month.
	 *
	 * @public
	 * @returns {void}
	 */
	public nextPeriod(): void {
		if (this.isCurrentPeriod) return

		this.shiftPeriod(1)
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * Whether a movement in a breakdown row should read as good news. Spending
	 * less than last month is good, so the sign is inverted here.
	 *
	 * @public
	 * @param {breakdownRow} row - Row being rendered.
	 * @returns {boolean}
	 */
	public isGoodChange(row: breakdownRow): boolean {
		return row.percent === null || row.percent <= 0
	}

	/**
	 * Signed percentage shown next to a breakdown row, already formatted.
	 * Empty when the category did not exist in the previous period.
	 *
	 * @public
	 * @param {breakdownRow} row - Row being rendered.
	 * @returns {string}
	 */
	public changeLabel(row: breakdownRow): string {
		if (row.percent === null) return ''

		const sign: string = row.percent > 0 ? '+' : row.percent < 0 ? '-' : ''

		return `${sign}${Math.abs(row.percent)}%`
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Requests everything the screen needs for the selected period: the
	 * summary, this period's transactions and the previous period's, which is
	 * what makes the comparison columns possible.
	 *
	 * @private
	 * @returns {Observable<analyticsPayload>}
	 */
	private requestPeriod(): Observable<analyticsPayload> {
		this.isLoading = true

		const previous: periodRange = this.buildPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() - 1, 1))

		return forkJoin({
			summary: this.summaryService.getSummary(this.period),
			current: this.transactionService.getTransactions(this.period, PAGE_SIZE),
			previous: this.transactionService.getTransactions(previous, PAGE_SIZE)
		})
	}

	/**
	 * Recomputes every block from the three responses.
	 *
	 * @private
	 * @param {analyticsPayload} result - The three responses.
	 * @returns {void}
	 */
	private applyPeriod(result: analyticsPayload): void {
		const expenses: transactionListItem[] = result.current.filter((item: transactionListItem) => !item.isIncome)
		const previousExpenses: transactionListItem[] = result.previous.filter((item: transactionListItem) => !item.isIncome)

		this.tiles = this.buildTiles(result.summary, result.current, expenses)
		this.byAccount = this.buildBreakdown(
			expenses,
			previousExpenses,
			(item: transactionListItem) => String(item.idAccount),
			(item: transactionListItem) => item.accountName
		)
		this.optionChartDotted = this.buildChart(result.summary)
		this.dataHalfDoughnut = this.buildHalfDoughnut(result.summary)
		this.dataSavingsGauge = this.buildSavingsGauge(result.summary)
		this.dataCategoryBars = this.buildCategoryBars(expenses, previousExpenses)
		this.dataHeatMap = this.buildHeatMap(expenses)
		this.buildTable(expenses)

		this.isEmpty = result.current.length === 0
		this.isLoading = false
	}

	/**
	 * Builds the four headline figures.
	 *
	 * @private
	 * @param {dashboardSummary} summary - Summary for the period.
	 * @param {transactionListItem[]} all - Every movement of the period.
	 * @param {transactionListItem[]} expenses - Only the movements that spend money.
	 * @returns {analyticsTile[]}
	 */
	private buildTiles(summary: dashboardSummary, all: transactionListItem[], expenses: transactionListItem[]): analyticsTile[] {
		const income: number = summary.totals.income
		const expense: number = summary.totals.expense
		const savingsRate: number = income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0
		const biggest: transactionListItem | undefined = [...expenses].sort((first, second) => second.amount - first.amount)[0]

		return [
			{
				key: 'savings',
				icon: this.icons.savings,
				label: 'Tasa de ahorro',
				value: `${savingsRate}%`,
				caption: income > 0 ? `${this.money(income - expense)} de ${this.money(income)}` : 'Sin ingresos en el periodo'
			},
			{
				key: 'daily',
				icon: this.icons.daily,
				label: 'Gasto diario promedio',
				value: this.money(expense / this.daysElapsed()),
				caption: `Sobre ${this.daysElapsed()} día(s) del periodo`
			},
			{
				key: 'movements',
				icon: this.icons.movements,
				label: 'Movimientos',
				value: `${all.length}`,
				caption: `${all.length - expenses.length} ingreso(s) y ${expenses.length} gasto(s)`
			},
			{
				key: 'biggest',
				icon: this.icons.biggest,
				label: 'Gasto más grande',
				value: biggest !== undefined ? this.money(biggest.amount) : this.money(0),
				caption: biggest !== undefined ? `${biggest.categoryName} · ${biggest.description}` : 'Sin gastos registrados'
			}
		]
	}

	/**
	 * Groups expenses by a key, works out each share of the total, and
	 * compares every group against the same group in the previous period.
	 *
	 * Written generically because the category split and the account split are
	 * the same calculation over a different key.
	 *
	 * @private
	 * @param {transactionListItem[]} current - Expenses of the selected period.
	 * @param {transactionListItem[]} previous - Expenses of the period before it.
	 * @param {(item: transactionListItem) => string} keyOf - Groups the rows.
	 * @param {(item: transactionListItem) => string} labelOf - Names the group.
	 * @returns {breakdownRow[]} Largest first.
	 */
	private buildBreakdown(
		current: transactionListItem[],
		previous: transactionListItem[],
		keyOf: (item: transactionListItem) => string,
		labelOf: (item: transactionListItem) => string
	): breakdownRow[] {
		const total: number = current.reduce((sum: number, item: transactionListItem) => sum + item.amount, 0)
		const previousTotals = new Map<string, number>()

		for (const item of previous) {
			previousTotals.set(keyOf(item), (previousTotals.get(keyOf(item)) ?? 0) + item.amount)
		}

		const rows = new Map<string, breakdownRow>()

		for (const item of current) {
			const key: string = keyOf(item)
			const existing: breakdownRow | undefined = rows.get(key)

			if (existing !== undefined) {
				existing.amount += item.amount
				continue
			}

			rows.set(key, { key: key, label: labelOf(item), amount: item.amount, share: 0, percent: null })
		}

		return Array.from(rows.values())
			.map((row: breakdownRow) => ({
				...row,
				amount: this.round(row.amount),
				share: total > 0 ? Math.round((row.amount / total) * 100) : 0,
				percent: this.percentChange(row.amount, previousTotals.get(row.key))
			}))
			.sort((first: breakdownRow, second: breakdownRow) => second.amount - first.amount)
			.slice(0, TOP_BREAKDOWN)
	}

	/**
	 * Builds the income versus expense chart from the monthly series.
	 *
	 * @private
	 * @param {dashboardSummary} summary - Summary for the period.
	 * @returns {dataDottedChart}
	 */
	private buildChart(summary: dashboardSummary): dataDottedChart {
		return {
			// the card header already carries the heading; repeating it inside the
			// plot would duplicate it on screen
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
	 * Splits the month's income into what has been spent and what is left.
	 *
	 * The component expects exactly two slices and prints the share of the
	 * first one in the middle, so "gastado" has to come first for the figure
	 * to read as the percentage of the income already used.
	 *
	 * @private
	 * @param {dashboardSummary} summary - Summary for the period.
	 * @returns {dataHalfDoughnutChart}
	 */
	private buildHalfDoughnut(summary: dashboardSummary): dataHalfDoughnutChart {
		const income: number = summary.totals.income
		const expense: number = summary.totals.expense

		return {
			caracter: '%',
			data: [
				{ value: this.round(expense), name: 'Gastado', type: typeHalfDough.expenditure },
				{ value: this.round(Math.max(income - expense, 0)), name: 'Disponible', type: typeHalfDough.remaining }
			]
		}
	}

	/**
	 * Savings rate as a dial: what survived the month out of what came in.
	 *
	 * A month that spent more than it earned would need a negative needle,
	 * which the gauge cannot draw, so it bottoms out at zero and turns red
	 * instead. The colour is the honest signal there.
	 *
	 * @private
	 * @param {dashboardSummary} summary - Summary for the period.
	 * @returns {dataSimpleGauge}
	 */
	private buildSavingsGauge(summary: dashboardSummary): dataSimpleGauge {
		const income: number = summary.totals.income
		const net: number = summary.totals.net
		const rate: number = income > 0 ? (net / income) * 100 : 0

		return {
			icon: faPiggyBank,
			maxvalue: this.round(Math.max(income, 1)),
			value: this.round(Math.max(net, 0)),
			color: rate < 0 ? SAVINGS_NEGATIVE_COLOR : rate < SAVINGS_HEALTHY_RATE ? SAVINGS_TIGHT_COLOR : SAVINGS_HEALTHY_COLOR
		}
	}

	/**
	 * Expense per category as paired bars: this period against the previous
	 * one.
	 *
	 * Both series carry the same label array so the bars line up; a category
	 * that did not exist last month simply shows a zero next to it, which is
	 * the comparison the user wants to see rather than a missing bar.
	 *
	 * @private
	 * @param {transactionListItem[]} current - Expenses of the selected period.
	 * @param {transactionListItem[]} previous - Expenses of the period before it.
	 * @returns {dataDBarChart}
	 */
	private buildCategoryBars(current: transactionListItem[], previous: transactionListItem[]): dataDBarChart {
		const currentTotals: Map<string, number> = this.totalsByLabel(current, (item: transactionListItem) => item.categoryName)
		const previousTotals: Map<string, number> = this.totalsByLabel(previous, (item: transactionListItem) => item.categoryName)

		const labels: string[] = Array.from(currentTotals.entries())
			.sort((first, second) => second[1] - first[1])
			.slice(0, TOP_BREAKDOWN)
			.map((entry) => entry[0])

		return {
			title: '',
			showLegend: true,
			data: [
				{ title: 'Este mes', value: labels, data: labels.map((label: string) => this.round(currentTotals.get(label) ?? 0)) },
				{ title: 'Mes anterior', value: labels, data: labels.map((label: string) => this.round(previousTotals.get(label) ?? 0)) }
			]
		}
	}

	/**
	 * Expense per day of the period, for the calendar heat map.
	 *
	 * Every day is emitted, including the ones with no movement: the component
	 * takes the calendar range from the data it receives, so skipping empty
	 * days would shrink the calendar to the first and last day that had a
	 * purchase.
	 *
	 * @private
	 * @param {transactionListItem[]} expenses - Expenses of the period.
	 * @returns {dataHeatMapChart[]}
	 */
	private buildHeatMap(expenses: transactionListItem[]): dataHeatMapChart[] {
		const perDay = new Map<number, number>()

		for (const item of expenses) {
			const day: number = new Date(item.transactionDate).getDate()
			perDay.set(day, (perDay.get(day) ?? 0) + item.amount)
		}

		const days: dataHeatMapChart[] = []
		const lastDay: number = this.period.to.getDate()

		for (let day = 1; day <= lastDay; day++) {
			days.push({
				date: new Date(this.period.from.getFullYear(), this.period.from.getMonth(), day),
				value: this.round(perDay.get(day) ?? 0)
			})
		}

		return days
	}

	/**
	 * Adds up amounts grouped by a label.
	 *
	 * @private
	 * @param {transactionListItem[]} items - Movements to add up.
	 * @param {(item: transactionListItem) => string} labelOf - Groups the rows.
	 * @returns {Map<string, number>}
	 */
	private totalsByLabel(items: transactionListItem[], labelOf: (item: transactionListItem) => string): Map<string, number> {
		const totals = new Map<string, number>()

		for (const item of items) {
			const label: string = labelOf(item)
			totals.set(label, (totals.get(label) ?? 0) + item.amount)
		}

		return totals
	}

	/**
	 * Fills the table with the largest expenses of the period.
	 *
	 * @private
	 * @param {transactionListItem[]} expenses - Expenses of the period.
	 * @returns {void}
	 */
	private buildTable(expenses: transactionListItem[]): void {
		const rows: Partial<tableTransaction>[] = [...expenses]
			.sort((first: transactionListItem, second: transactionListItem) => second.amount - first.amount)
			.slice(0, TOP_MOVEMENTS)
			.map((item: transactionListItem) => ({
				transactionDate: { value: new Date(item.transactionDate), typeRow: typeRow.DATE },
				description: { value: item.description, typeRow: typeRow.STRING },
				nameCategory: { value: item.categoryName, typeRow: typeRow.STRING },
				nameAccount: { value: item.accountName, typeRow: typeRow.STRING },
				amount: { value: -item.amount, typeRow: typeRow.BALANCE }
			}))

		this.dataTable = rows
		this.columnTable = this.tableGeneratorService.generateColumns<tableTransaction, typetableTransaction>(rows, TableTransactionColumns)
	}

	/**
	 * Days of the period that have actually happened. For the running month
	 * that is today's date, otherwise the whole month; dividing a part month's
	 * spend by its full length would understate the daily average.
	 *
	 * @private
	 * @returns {number} Never below one, so it is safe to divide by.
	 */
	private daysElapsed(): number {
		if (!this.isCurrentPeriod) return this.period.to.getDate()

		return Math.max(new Date().getDate(), 1)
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

		this.subscriptions.add(this.requestPeriod().subscribe((result: analyticsPayload) => this.applyPeriod(result)))
	}

	/**
	 * Moves the period by a number of months and reloads it.
	 *
	 * @private
	 * @param {number} months - Months to add; negative goes back.
	 * @returns {void}
	 */
	private shiftPeriod(months: number): void {
		if (this.idUser === 0) return

		this.period = this.buildPeriod(new Date(this.period.from.getFullYear(), this.period.from.getMonth() + months, 1))
		this.subscriptions.add(this.requestPeriod().subscribe((result: analyticsPayload) => this.applyPeriod(result)))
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
	 * Percentage change between two figures.
	 *
	 * @private
	 * @param {number} current - Figure for the selected period.
	 * @param {number | undefined} previous - Figure for the period before it.
	 * @returns {number | null} Null when there is nothing meaningful to compare.
	 */
	private percentChange(current: number, previous?: number): number | null {
		if (previous === undefined || previous === 0) return null

		return Math.round(((current - previous) / previous) * 1000) / 10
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
	 * Formats an amount the same way the template's currency pipe does, for
	 * the places where the figure is embedded in a sentence.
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

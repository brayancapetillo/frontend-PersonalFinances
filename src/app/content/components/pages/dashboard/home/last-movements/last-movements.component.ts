// - Angular Imports
import { Component, inject, Input, OnChanges, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faArrowRight, faPlus, faReceipt } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'

// - Component's Imports
import { CardComponent } from '@shared/components/panel/card/card.component'
import { TableSimpleComponent } from '@shared/components/data/table-simple/table-simple.component'

// - Util's Imports
import { movementName } from '@shared/utils/text/concept'
import { categoryColor } from '@shared/utils/color/categoryColor'

// - Service's Imports
import { DataEventsService } from '@core/services/events/data-events.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'
import { TableGeneratorService } from '@shared/services/data/table-generator.service'

// - Interface's Imports
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { tableTransaction } from '@shared/interfaces/components/data/table/tableTransaction'
import { dataColumn } from '@shared/interfaces/components/data/table/tablePrimeNg'

// - Constant's Imports
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { TableTransactionColumns, typetableTransaction } from '@shared/constants/global/transaction/transaction'

/** How many are shown in each view: a list can be scrolled inside of its card, and a table takes the page. */
const SHOWN: Record<movementsView, number> = { list: 12, table: 8 }

/** Column widths, in rem: the shared ones add up to more than the card has. */
const COLUMN_WIDTHS: Partial<Record<typetableTransaction, number>> = {
	transactionDate: 7,
	concept: 7.5,
	nameCategory: 9.5,
	nameAccount: 7.5,
	idTransactionType: 6,
	amount: 6
}

/** A narrow list, or a table with every column. */
export type movementsView = 'list' | 'table'

/**
 * The last movements of a month.
 *
 * @component
 * @example
 * <app-last-movements [period]="period" view="table" />
 */
@Component({
	selector: 'app-last-movements',
	standalone: true,
	imports: [CommonModule, RouterLink, FontAwesomeModule, SkeletonModule, CardComponent, TableSimpleComponent],
	templateUrl: './last-movements.component.html'
})
export class LastMovementsComponent implements OnInit, OnChanges, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly tableGeneratorService: TableGeneratorService = inject(TableGeneratorService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)

	//+====================== INPUT ======================+\\
	/** Month they belong to. */
	@Input({ required: true }) period!: periodRange
	@Input() view: movementsView = 'list'

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly routes = APP_ROUTES
	public readonly icons = { add: faPlus, goTo: faArrowRight, receipt: faReceipt }

	/** So the mark of a movement has the colour of its category. */
	public readonly categoryColor = categoryColor

	//+====================== STATE ======================+\\
	public isLoading: boolean = true
	public movements: transactionListItem[] = []
	public rows: Partial<tableTransaction>[] = []
	public columns: dataColumn<typetableTransaction>[] = []

	/** Only the last request counts: the months can be passed faster than they arrive. */
	private request: Subscription = new Subscription()
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	public ngOnInit(): void {
		this.subscriptions.add(this.dataEvents.changes.subscribe(() => this.load()))
	}

	public ngOnChanges(): void {
		this.load()
	}

	public ngOnDestroy(): void {
		this.request.unsubscribe()
		this.subscriptions.unsubscribe()
	}

	//&==================== TEMPLATE =======================&\\
	/**
	 * What a movement is called in the list.
	 *
	 * @public
	 * @param {transactionListItem} movement - One of the last movements.
	 * @returns {string} Its category when nobody said what it was.
	 */
	public nameOf(movement: transactionListItem): string {
		return movementName(movement) || movement.categoryName
	}

	/**
	 * Opens the transaction form.
	 *
	 * @public
	 * @returns {void}
	 */
	public addTransaction(): void {
		this.quickActions.addTransaction()
	}

	//&===================== PRIVATE ======================&\\
	/** Asks for the movements of the month, in the shape its view needs. */
	private load(): void {
		this.request.unsubscribe()
		this.isLoading = true

		if (this.view === 'table') {
			this.request = this.transactionService.getTransactionsForTable(this.period, SHOWN.table).subscribe((rows: Partial<tableTransaction>[]) => {
				this.rows = rows
				this.columns = this.tableGeneratorService
					.generateColumns<tableTransaction, typetableTransaction>(rows, TableTransactionColumns)
					.map((column: dataColumn<typetableTransaction>) => ({ ...column, width: COLUMN_WIDTHS[column.field] ?? column.width }))
				this.isLoading = false
			})

			return
		}

		this.request = this.transactionService.getTransactions(this.period, SHOWN.list).subscribe((movements: transactionListItem[]) => {
			this.movements = movements
			this.isLoading = false
		})
	}
}

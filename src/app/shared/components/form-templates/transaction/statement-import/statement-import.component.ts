// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { filter, forkJoin, Subscription, switchMap, take } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faFileArrowUp } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'
import { SkeletonModule } from 'primeng/skeleton'

// - Component's Imports
import { SelectFieldComponent } from '@shared/components/form/select-field/select-field.component'

// - Constant's Imports
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { APP_REGION, CURRENCY_CODE } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { statementHint, statementLine } from '@shared/interfaces/dtos/transaction/importTransactions'
import { statementField, statementGuess } from '@shared/interfaces/statement/statement'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'
import { transactionType } from '@shared/models/transactionType/transactionType'

// - Service's Imports
import { CategoryService } from '@core/services/api/category/category.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { TransactionTypeService } from '@core/services/api/transactionType/transaction-type.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { statementError, StatementReaderService } from '@shared/services/files/statement-reader.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

// - Util's Imports
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { formatMoney, roundMoney } from '@shared/utils/format/money'
import { findCategory } from '@shared/utils/voice/spokenTransaction'
import { areColumnsReady, guessStatement, readLines } from '@shared/utils/statement/statement'

/** Lines the server compares and stores at once. */
const MAX_LINES: number = 500

/** Lines shown at first: a table of hundreds of lists of categories is slow to draw. */
const LINES_PER_PAGE: number = 50

const ERROR_TEXTS: Record<statementError, string> = {
	oldExcel: $localize`Es un Excel antiguo (.xls). Ábrelo y guárdalo como .xlsx o CSV.`,
	tooLarge: $localize`El archivo pesa más de 5 MB. Descarga un periodo más corto.`,
	unreadable: $localize`No se pudo leer el archivo. Debe ser un CSV o un Excel (.xlsx), no un PDF.`
}

/** A line of the statement, with what the user decided about it. */
interface importRow extends statementLine {
	isSelected: boolean
	isDuplicate: boolean
	/** What the user called it the last time; empty when it is new. */
	concept: string
	/** 0 while it has none. */
	idCategory: number
}

/** What an account will hold after importing. */
interface importSummary {
	count: number
	income: number
	expense: number
	withoutCategory: number
}

/**
 * Brings the movements of a bank statement. It finds the columns, leaves out
 * the movements the account already has and suggests a category for the rest;
 * the user reviews it all before anything is saved.
 *
 * @component
 */
@Component({
	selector: 'app-statement-import',
	standalone: true,
	imports: [CommonModule, FormsModule, FontAwesomeModule, SelectFieldComponent, SkeletonModule],
	templateUrl: './statement-import.component.html'
})
export class StatementImportComponent implements OnInit, OnDestroy {
	//+==================== SERVICES =====================+\\
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly statementReader: StatementReaderService = inject(StatementReaderService)
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly transactionTypeService: TransactionTypeService = inject(TransactionTypeService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+=============== TEMPLATE CONSTANTS ================+\\
	public readonly fileIcon = faFileArrowUp
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly fields: ReadonlyArray<{ id: statementField; label: string }> = [
		{ id: 'day', label: $localize`Fecha` },
		{ id: 'description', label: $localize`Descripción` },
		{ id: 'amount', label: $localize`Monto con signo` },
		{ id: 'charge', label: $localize`Cargos` },
		{ id: 'deposit', label: $localize`Abonos` }
	]

	//+====================== STATE ======================+\\
	public isLoading: boolean = true
	public isReading: boolean = false
	public isSaving: boolean = false

	public accounts: Account[] = []
	public incomeCategories: category[] = []
	public expenseCategories: category[] = []

	public idAccount: number = 0
	public fileName: string = ''
	public error: string | null = null

	/** What was understood of the file; null while there is none. */
	public guess: statementGuess | null = null

	/** The columns of the file, to say which one is each field. */
	public columnOptions: { value: number; label: string }[] = []

	/** Whether the file writes the charges as positive. */
	public isInverted: boolean = false

	/** Whether importing also changes the balance of the account. */
	public movesBalance: boolean = false

	public rows: importRow[] = []

	/** How many rows are drawn. */
	public visibleCount: number = LINES_PER_PAGE

	public summary: importSummary = { count: 0, income: 0, expense: 0, withoutCategory: 0 }

	private types: transactionType[] = []
	private preview: Subscription = Subscription.EMPTY
	private readonly subscriptions: Subscription = new Subscription()

	constructor() {
		this.unsavedChanges.watch(() => this.rows.length > 0, 'dialog')
	}

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Brings the accounts and the categories to choose from.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					take(1),
					switchMap((user: signInSummary) =>
						forkJoin({
							accounts: this.userApiService.getAccountsUser(user.id),
							categories: this.categoryService.getCategories(),
							types: this.transactionTypeService.getTransactionsType()
						})
					)
				)
				.subscribe(({ accounts, categories, types }) => {
					this.accounts = accounts
					this.idAccount = accounts[0]?.id ?? 0
					this.incomeCategories = categories.filter((item: category) => isIncomeCategoryType(item.idCategoryType))
					this.expenseCategories = categories.filter((item: category) => !isIncomeCategoryType(item.idCategoryType))
					this.types = types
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
		this.preview.unsubscribe()
		this.subscriptions.unsubscribe()
	}

	//&====================== FILE =======================&\\
	/**
	 * Reads the file the user chose.
	 *
	 * @public
	 * @param {Event} event - Change of the file input.
	 * @returns {void}
	 */
	public choose(event: Event): void {
		const input: HTMLInputElement = event.target as HTMLInputElement
		const file: File | undefined = input.files?.[0]
		// So the same file can be chosen again
		input.value = ''
		if (file !== undefined) this.read(file)
	}

	/**
	 * Reads the file the user dropped.
	 *
	 * @public
	 * @param {DragEvent} event - The drop.
	 * @returns {void}
	 */
	public drop(event: DragEvent): void {
		event.preventDefault()
		const file: File | undefined = event.dataTransfer?.files[0]
		if (file !== undefined) this.read(file)
	}

	/**
	 * Works out what a file has.
	 *
	 * @public
	 * @param {File} file - Bank statement.
	 * @returns {Promise<void>}
	 */
	public async read(file: File): Promise<void> {
		this.isReading = true
		this.error = null
		this.guess = null
		this.rows = []
		this.fileName = file.name

		const content: string[][] | statementError = await this.statementReader.read(file)
		this.isReading = false

		if (typeof content === 'string') {
			this.error = ERROR_TEXTS[content]
			return
		}

		this.guess = guessStatement(content, (position: number) => $localize`Columna ${position}`)
		this.columnOptions = [{ value: -1, label: $localize`No tiene` }, ...this.guess.headers.map((label: string, value: number) => ({ value, label }))]
		this.isInverted = false
		this.refresh()
	}

	/**
	 * Says what a column is.
	 *
	 * @public
	 * @param {statementField} field - What it is.
	 * @param {number} column - Which one; -1 for none.
	 * @returns {void}
	 */
	public setColumn(field: statementField, column: number): void {
		if (this.guess === null) return

		const columns = { ...this.guess.columns, [field]: column }
		// An amount with its sign and one column for each side do not go together
		if (field === 'amount' && column >= 0) columns.charge = columns.deposit = -1
		if ((field === 'charge' || field === 'deposit') && column >= 0) columns.amount = -1

		this.guess = { ...this.guess, columns }
		this.refresh()
	}

	/**
	 * Reads the lines again and asks the server what it knows about them. Bound
	 * to everything that changes them.
	 *
	 * @public
	 * @returns {void}
	 */
	public refresh(): void {
		this.preview.unsubscribe()
		this.rows = []
		this.error = null
		this.visibleCount = LINES_PER_PAGE
		this.summarize()

		if (this.guess === null) return
		if (!areColumnsReady(this.guess.columns)) {
			this.error = $localize`Elige qué columna es la fecha y cuál el monto.`
			return
		}

		const lines: statementLine[] = readLines(this.guess.rows, {
			columns: this.guess.columns,
			isDayFirstUsual: APP_REGION.language === 'es',
			isInverted: this.isInverted,
			today: toInputDate(new Date())
		})
		if (lines.length === 0) {
			this.error = $localize`No se encontraron movimientos con esas columnas.`
			return
		}
		if (lines.length > MAX_LINES) {
			this.error = $localize`Tiene ${lines.length} movimientos y el máximo son ${MAX_LINES}. Descarga un periodo más corto.`
			return
		}

		this.isReading = true
		this.preview = this.transactionService.previewImport(this.idAccount, lines).subscribe((hints: statementHint[] | null) => {
			this.isReading = false
			if (hints === null) return

			this.rows = lines.map((line: statementLine, index: number) => ({
				...line,
				isDuplicate: hints[index].isDuplicate,
				isSelected: !hints[index].isDuplicate,
				concept: hints[index].concept,
				// First what the user did before, then what the text says
				idCategory: hints[index].idCategory ?? findCategory(line.description, this.categoriesFor(line.amount)) ?? 0
			}))
			this.summarize()
		})
	}

	//&====================== ROWS =======================&\\
	/**
	 * Categories a row can have: money in and money out do not share them.
	 *
	 * @public
	 * @param {number} amount - Amount of the row, with its sign.
	 * @returns {category[]}
	 */
	public categoriesFor(amount: number): category[] {
		return amount > 0 ? this.incomeCategories : this.expenseCategories
	}

	/**
	 * Gives a category to every row of one side that has none.
	 *
	 * @public
	 * @param {boolean} isIncome - Which side.
	 * @param {number} idCategory - Category to give.
	 * @returns {void}
	 */
	public fillCategories(isIncome: boolean, idCategory: number): void {
		for (const row of this.rows) {
			if (row.idCategory === 0 && row.amount > 0 === isIncome) row.idCategory = idCategory
		}
		this.summarize()
	}

	/**
	 * Whether any chosen row of a side is still without a category.
	 *
	 * @public
	 * @param {boolean} isIncome - Which side.
	 * @returns {boolean}
	 */
	public isMissingCategory(isIncome: boolean): boolean {
		return this.rows.some((row: importRow) => row.isSelected && row.idCategory === 0 && row.amount > 0 === isIncome)
	}

	/**
	 * Chooses every row, or none.
	 *
	 * @public
	 * @param {boolean} isSelected - Whether to choose them.
	 * @returns {void}
	 */
	public selectAll(isSelected: boolean): void {
		for (const row of this.rows) row.isSelected = isSelected
		this.summarize()
	}

	/** Whether every row is chosen. */
	public get areAllSelected(): boolean {
		return this.rows.length > 0 && this.summary.count === this.rows.length
	}

	/** How many rows the account already has. */
	public get duplicateCount(): number {
		return this.rows.filter((row: importRow) => row.isDuplicate).length
	}

	/**
	 * Adds up the chosen rows. Bound to every control of the table.
	 *
	 * @public
	 * @returns {void}
	 */
	public summarize(): void {
		const chosen: importRow[] = this.rows.filter((row: importRow) => row.isSelected)
		const sum = (isIncome: boolean): number =>
			roundMoney(chosen.reduce((total: number, row: importRow) => (row.amount > 0 === isIncome ? total + Math.abs(row.amount) : total), 0))

		this.summary = {
			count: chosen.length,
			income: sum(true),
			expense: sum(false),
			withoutCategory: chosen.filter((row: importRow) => row.idCategory === 0).length
		}
	}

	/**
	 * Draws more rows.
	 *
	 * @public
	 * @returns {void}
	 */
	public showMore(): void {
		this.visibleCount += LINES_PER_PAGE
	}

	/**
	 * Day of a row, to write it in the language of the user.
	 *
	 * @public
	 * @param {string} day - Calendar day, as `yyyy-MM-dd`.
	 * @returns {Date}
	 */
	public toDate(day: string): Date {
		return fromInputDate(day)
	}

	/**
	 * What happens to the balance of the account.
	 *
	 * @public
	 * @returns {string}
	 */
	public get outcome(): string {
		const account: Account | undefined = this.accounts.find((item: Account) => item.id === this.idAccount)
		if (account === undefined) return ''

		const isCredit: boolean = this.accountMetrics.isCredit(account)
		const current: number = Number((isCredit ? account.creditUsed : account.balance) ?? 0)
		const delta: number = this.movesBalance ? this.summary.income - this.summary.expense : 0
		const amount: string = formatMoney(roundMoney(isCredit ? current - delta : current + delta))

		if (!this.movesBalance) {
			return isCredit ? $localize`${account.name} seguirá debiendo ${amount}.` : $localize`${account.name} seguirá en ${amount}.`
		}

		return isCredit ? $localize`${account.name} quedará debiendo ${amount}.` : $localize`${account.name} quedará en ${amount}.`
	}

	//&====================== SAVE =======================&\\
	/**
	 * Registers the chosen rows.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.isSaving || this.summary.count === 0 || this.summary.withoutCategory > 0) return

		this.isSaving = true
		this.subscriptions.add(
			this.transactionService
				.importTransactions({
					idAccount: this.idAccount,
					idTransactionType: (this.types.find((type: transactionType) => type.name === 'required') ?? this.types[0]).id,
					movesBalance: this.movesBalance,
					lines: this.rows
						.filter((row: importRow) => row.isSelected)
						.map(({ day, amount, concept, description, idCategory }: importRow) => ({
							day,
							amount: Math.abs(amount),
							concept,
							description,
							idCategory
						}))
				})
				.subscribe((count: number | null) => {
					this.isSaving = false
					if (count === null) return

					this.toastMessage.add('success', $localize`Estado de cuenta importado`, $localize`Movimientos registrados: ${count}.`)
					this.dialog.close({ register: true })
				})
		)
	}
}

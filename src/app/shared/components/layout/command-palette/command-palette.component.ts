// - Angular Imports
import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, inject, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core'
import { CommonModule, DatePipe } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { forkJoin, Subscription } from 'rxjs'

// -FontAwesome imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import {
	faArrowRightArrowLeft,
	faArrowTrendDown,
	faArrowTrendUp,
	faBell,
	faCalendarCheck,
	faFileArrowUp,
	faIcons,
	faLock,
	faMagnifyingGlass,
	faMicrophone,
	faPalette,
	faPlus,
	faWallet
} from '@fortawesome/free-solid-svg-icons'

// - Constant's Imports
import { APP_LOCALE } from '@shared/constants/global/locale/locale'
import { MAX_PAGE_SIZE } from '@shared/constants/global/api/pagination'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { DASHBOARD_SECTIONS } from '@shared/constants/global/dashboard/dashboardSections'

// - Util's Imports
import { formatMoney } from '@shared/utils/format/money'
import { movementName } from '@shared/utils/text/concept'

// - Interface's Imports
import { searchGroup, searchResult } from '@shared/interfaces/components/navbar/navbar'
import { sidebarRoute } from '@shared/interfaces/components/sidebar/sidebar'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

/** Months of transactions the search looks in, counting the current one. */
const SEARCH_MONTHS: number = 12

/** Transactions listed for one search, so they do not bury the rest. */
const MAX_TRANSACTIONS: number = 6

/** Letters needed before accounts and transactions are searched. */
const MIN_LETTERS: number = 2

/**
 * Search of the whole application: jumps to a screen, runs an action, or finds
 * an account or a transaction.
 *
 * It is opened from the navbar or with Ctrl + K, and is worked entirely from
 * the keyboard: arrows to move, Enter to choose and Escape to leave.
 *
 * @component
 * @example
 * <app-command-palette [idUser]="1" (closed)="close()" />
 */
@Component({
	selector: 'app-command-palette',
	standalone: true,
	imports: [CommonModule, FormsModule, FontAwesomeModule],
	templateUrl: './command-palette.component.html'
})
export class CommandPaletteComponent implements OnInit, AfterViewInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly router: Router = inject(Router)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)

	private readonly datePipe: DatePipe = new DatePipe(APP_LOCALE)

	//+===================== INPUTS =====================+\\
	/** The signed in user, whose accounts are searched. */
	@Input({ required: true }) idUser!: number

	//+====================== OUTPUT =====================+\\
	/** The search asked to be closed. */
	@Output() closed = new EventEmitter<void>()

	@ViewChild('searchInput') private readonly searchInput!: ElementRef<HTMLInputElement>

	//+====================== STATE =======================+\\
	public readonly searchIcon = faMagnifyingGlass

	public query: string = ''
	public groups: searchGroup[] = []
	public isLoading: boolean = true

	/** Result the Enter key would choose. */
	public activeId: string = ''

	private readonly sections: searchResult[] = this.buildSections()
	private readonly actions: searchResult[] = this.buildActions()
	private accounts: searchResult[] = []
	private transactions: searchResult[] = []

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFECYCLE =====================&\\
	/**
	 * Shows the screens and actions at once, and loads what else can be found.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.search()

		const today: Date = new Date()

		this.subscriptions.add(
			forkJoin({
				accounts: this.userApiService.getAccountsUser(this.idUser),
				transactions: this.transactionService.getTransactions(
					{ from: new Date(today.getFullYear(), today.getMonth() - SEARCH_MONTHS + 1, 1), to: today, label: '' },
					MAX_PAGE_SIZE
				)
			}).subscribe(({ accounts, transactions }: { accounts: Account[]; transactions: transactionListItem[] }) => {
				this.accounts = accounts.map((account: Account) => this.toAccountResult(account))
				this.transactions = transactions.map((item: transactionListItem) => this.toTransactionResult(item))
				this.isLoading = false
				this.search()
			})
		)
	}

	/**
	 * Leaves the cursor in the search box.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngAfterViewInit(): void {
		// One turn later: the field that loses the focus belongs to a screen Angular has already checked
		setTimeout(() => this.searchInput.nativeElement.focus())
	}

	/**
	 * Releases every subscription opened by the search.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&====================== SEARCH ======================&\\
	/**
	 * Recomputes the results. Without anything typed it lists the screens and
	 * the actions, so opening it is already useful.
	 *
	 * @public
	 * @returns {void}
	 */
	public search(): void {
		const words: string[] = this.normalize(this.query).split(' ').filter(Boolean)
		const hasEnough: boolean = words.join('').length >= MIN_LETTERS

		this.groups = [
			{ name: $localize`Acciones`, results: this.filter(this.actions, words) },
			{ name: $localize`Ir a`, results: this.filter(this.sections, words) },
			{ name: $localize`Cuentas`, results: hasEnough ? this.filter(this.accounts, words) : [] },
			{
				name: $localize`Transacciones`,
				results: hasEnough ? this.byTitleFirst(this.filter(this.transactions, words), words).slice(0, MAX_TRANSACTIONS) : []
			}
		].filter((group: searchGroup) => group.results.length > 0)

		const results: searchResult[] = this.results

		// The chosen one is kept when the slower results arrive below it
		if (!results.some((result: searchResult) => result.id === this.activeId)) this.activeId = results[0]?.id ?? ''
	}

	/**
	 * Every result on screen, in reading order.
	 *
	 * @public
	 * @returns {searchResult[]}
	 */
	public get results(): searchResult[] {
		return this.groups.flatMap((group: searchGroup) => group.results)
	}

	/**
	 * Closes the search and runs a result.
	 *
	 * @public
	 * @param {searchResult} result - Result that was chosen.
	 * @returns {void}
	 */
	public choose(result: searchResult): void {
		this.closed.emit()
		result.run()
	}

	/**
	 * Handles the keyboard. Tab is held because there is nothing else to focus:
	 * letting it through would move the cursor to the page behind.
	 *
	 * @public
	 * @param {KeyboardEvent} event - Key that was pressed.
	 * @returns {void}
	 */
	@HostListener('keydown', ['$event'])
	public onKeydown(event: KeyboardEvent): void {
		switch (event.key) {
			case 'ArrowDown':
				event.preventDefault()
				this.move(1)
				break
			case 'ArrowUp':
				event.preventDefault()
				this.move(-1)
				break
			case 'Enter': {
				event.preventDefault()
				const active: searchResult | undefined = this.results.find((result: searchResult) => result.id === this.activeId)
				if (active !== undefined) this.choose(active)
				break
			}
			case 'Escape':
				event.preventDefault()
				event.stopPropagation()
				this.closed.emit()
				break
			case 'Tab':
				event.preventDefault()
				break
		}
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Moves the selection, going around at the ends.
	 *
	 * @private
	 * @param {number} step - Places to move; negative goes up.
	 * @returns {void}
	 */
	private move(step: number): void {
		const results: searchResult[] = this.results
		if (results.length === 0) return

		const current: number = results.findIndex((result: searchResult) => result.id === this.activeId)

		this.activeId = results[(current + step + results.length) % results.length].id

		document.getElementById(this.activeId)?.scrollIntoView({ block: 'nearest' })
	}

	/**
	 * Results that contain every word, in any order.
	 *
	 * @private
	 * @param {searchResult[]} results - Results to look in.
	 * @param {string[]} words - Normalised words.
	 * @returns {searchResult[]}
	 */
	private filter(results: searchResult[], words: string[]): searchResult[] {
		return results.filter((result: searchResult) => words.every((word: string) => result.haystack.includes(word)))
	}

	/**
	 * Puts first the results named like what was typed. The rest match by their
	 * account, category or amount, which is rarely what the user had in mind.
	 *
	 * @private
	 * @param {searchResult[]} results - Results to sort.
	 * @param {string[]} words - Normalised words.
	 * @returns {searchResult[]}
	 */
	private byTitleFirst(results: searchResult[], words: string[]): searchResult[] {
		const isNamed = (result: searchResult): boolean => words.every((word: string) => this.normalize(result.title).includes(word))

		return [...results.filter(isNamed), ...results.filter((result: searchResult) => !isNamed(result))]
	}

	/**
	 * Lower case and without accents, so "analisis" finds "Análisis".
	 *
	 * @private
	 * @param {string} text - Text to normalise.
	 * @returns {string}
	 */
	private normalize(text: string): string {
		return text
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.trim()
	}

	/**
	 * The screens of the dashboard.
	 *
	 * @private
	 * @returns {searchResult[]}
	 */
	private buildSections(): searchResult[] {
		return DASHBOARD_SECTIONS.map((section: sidebarRoute) => ({
			id: `search-section-${section.routeLink}`,
			icon: section.icon,
			title: section.name,
			detail: '',
			haystack: this.normalize(section.name),
			run: () => this.router.navigate([APP_ROUTES.dashboard, section.routeLink])
		}))
	}

	/**
	 * What can be done without going to a screen first.
	 *
	 * @private
	 * @returns {searchResult[]}
	 */
	private buildActions(): searchResult[] {
		return [
			{
				id: 'search-action-transaction',
				icon: faPlus,
				title: $localize`Nueva transacción`,
				detail: $localize`Registrar un ingreso o un gasto`,
				haystack: this.normalize($localize`nueva transacción agregar registrar ingreso gasto movimiento`),
				run: () => this.quickActions.addTransaction()
			},
			{
				id: 'search-action-voice',
				icon: faMicrophone,
				title: $localize`Registrar con voz`,
				detail: $localize`Di qué pagaste y se llena el formulario`,
				haystack: this.normalize($localize`registrar con voz hablar dictar micrófono transacción gasto ingreso`),
				run: () => this.quickActions.addByVoice()
			},
			{
				id: 'search-action-import',
				icon: faFileArrowUp,
				title: $localize`Importar estado de cuenta`,
				detail: $localize`Traer los movimientos de un CSV o Excel del banco`,
				haystack: this.normalize($localize`importar estado de cuenta banco csv excel subir archivo movimientos`),
				run: () => this.quickActions.importStatement()
			},
			{
				id: 'search-action-transfer',
				icon: faArrowRightArrowLeft,
				title: $localize`Transferir entre cuentas`,
				detail: $localize`Mover dinero o pagar una tarjeta`,
				haystack: this.normalize($localize`nueva transferencia transferir mover dinero entre cuentas pagar pago tarjeta retiro`),
				run: () => this.quickActions.addTransfer()
			},
			{
				id: 'search-action-account',
				icon: faPlus,
				title: $localize`Nueva cuenta`,
				detail: $localize`Agregar una cuenta o una tarjeta`,
				haystack: this.normalize($localize`nueva cuenta agregar tarjeta banco`),
				run: () => this.quickActions.addAccount()
			},
			{
				id: 'search-action-jobs',
				icon: faCalendarCheck,
				title: $localize`Movimientos programados`,
				detail: $localize`Configuración · Programados`,
				haystack: this.normalize($localize`movimientos programados programar nómina quincena renta suscripción automático recurrente jobs`),
				run: () => this.router.navigate([APP_ROUTES.settings], { queryParams: { section: 'jobs' } })
			},
			{
				id: 'search-action-categories',
				icon: faIcons,
				title: $localize`Mis categorías`,
				detail: $localize`Configuración · Categorías`,
				haystack: this.normalize($localize`mis categorías propias crear nueva categoría`),
				run: () => this.router.navigate([APP_ROUTES.settings], { queryParams: { section: 'categories' } })
			},
			{
				id: 'search-action-notices',
				icon: faBell,
				title: $localize`Avisos e instalación`,
				detail: $localize`Configuración · Aplicación`,
				haystack: this.normalize($localize`avisos notificaciones instalar aplicación app teléfono celular`),
				run: () => this.router.navigate([APP_ROUTES.settings], { queryParams: { section: 'application' } })
			},
			{
				id: 'search-action-password',
				icon: faLock,
				title: $localize`Cambiar contraseña`,
				detail: $localize`Configuración · Seguridad`,
				haystack: this.normalize($localize`cambiar contraseña seguridad password`),
				run: () => this.router.navigate([APP_ROUTES.settings], { queryParams: { section: 'security' } })
			},
			{
				id: 'search-action-appearance',
				icon: faPalette,
				title: $localize`Cambiar apariencia`,
				detail: $localize`Configuración · Apariencia`,
				haystack: this.normalize($localize`cambiar apariencia tema oscuro claro color tamaño texto`),
				run: () => this.router.navigate([APP_ROUTES.settings], { queryParams: { section: 'appearance' } })
			}
		]
	}

	/**
	 * An account, which leads to its transactions.
	 *
	 * @private
	 * @param {Account} account - Account to list.
	 * @returns {searchResult}
	 */
	private toAccountResult(account: Account): searchResult {
		const bank: string = this.accountMetrics.bankNameOf(account)

		return {
			id: `search-account-${account.id}`,
			icon: faWallet,
			title: account.name,
			detail: $localize`${bank} · Ver sus movimientos`,
			haystack: this.normalize(`${account.name} ${bank}`),
			run: () => this.router.navigate([APP_ROUTES.transactions], { queryParams: { idAccount: account.id } })
		}
	}

	/**
	 * A transaction, which leads to its month with the search already typed.
	 *
	 * @private
	 * @param {transactionListItem} item - Transaction to list.
	 * @returns {searchResult}
	 */
	private toTransactionResult(item: transactionListItem): searchResult {
		const date: Date = new Date(item.transactionDate)
		const title: string = movementName(item) || item.categoryName
		const amount: string = formatMoney(item.isIncome ? item.amount : -item.amount)

		return {
			id: `search-transaction-${item.id}`,
			icon: item.isIncome ? faArrowTrendUp : faArrowTrendDown,
			title: title,
			detail: `${amount} · ${item.accountName} · ${this.datePipe.transform(date, 'd MMM y')}`,
			haystack: this.normalize(`${item.concept ?? ''} ${item.description} ${item.categoryName} ${item.accountName} ${item.amount}`),
			run: () =>
				this.router.navigate([APP_ROUTES.transactions], {
					queryParams: { month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, search: title }
				})
		}
	}
}

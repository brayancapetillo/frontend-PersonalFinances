// - Angular Imports
import { Component, ElementRef, inject, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms'
import { ActivatedRoute } from '@angular/router'
import { distinctUntilChanged, filter, forkJoin, Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faArrowTrendDown, faArrowTrendUp, faCheck, faPen, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'

// - Component's Imports
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'
import { DateFieldComponent } from '@shared/components/form/date-field/date-field.component'
import { MoneyFieldComponent } from '@shared/components/form/money-field/money-field.component'
import { SelectFieldComponent } from '@shared/components/form/select-field/select-field.component'

// - Constant's Imports
import { APP_LOCALE, CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { QUICK_ACTION } from '@shared/constants/global/routes/quickAction'
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { JOB_FREQUENCIES, PAYROLL_TEMPLATE, nameTransactionTypes } from '@shared/constants/global/scheduledJob/scheduledJob'

// - Util's Imports
import { toInputDate } from '@shared/utils/date/date'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { jobFrequency, saveScheduledJob, scheduledJob } from '@shared/interfaces/dtos/scheduledJob/scheduledJob'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'
import { transactionType } from '@shared/models/transactionType/transactionType'

// - Service's Imports
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { CategoryService } from '@core/services/api/category/category.service'
import { ScheduledJobService } from '@core/services/api/scheduledJob/scheduled-job.service'
import { TransactionTypeService } from '@core/services/api/transactionType/transaction-type.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { QuickActionsService } from '@shared/services/actions/quick-actions.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

/** Day of a month that stands for its last one, in the shorter ones. */
const LAST_MONTH_DAY: number = 31

/**
 * Scheduled movements: a payroll, a rent, a subscription. The user says how
 * much and how often once, and the server registers each one on its day.
 *
 * @component
 * @example
 * <app-scheduled-jobs />
 */
@Component({
	selector: 'app-scheduled-jobs',
	standalone: true,
	imports: [
		CommonModule,
		FormsModule,
		ReactiveFormsModule,
		FontAwesomeModule,
		SkeletonModule,
		CategoryLabelComponent,
		DateFieldComponent,
		MoneyFieldComponent,
		SelectFieldComponent
	],
	templateUrl: './scheduled-jobs.component.html'
})
export class ScheduledJobsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly transactionTypeService: TransactionTypeService = inject(TransactionTypeService)
	private readonly scheduledJobService: ScheduledJobService = inject(ScheduledJobService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly quickActions: QuickActionsService = inject(QuickActionsService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = {
		income: faArrowTrendUp,
		expense: faArrowTrendDown,
		edit: faPen,
		remove: faTrash,
		confirm: faCheck,
		cancel: faXmark
	}

	public readonly frequencies = JOB_FREQUENCIES
	public readonly limits = FIELD_LIMITS
	public readonly currencyCode: string = CURRENCY_CODE

	/** Days a monthly job can choose. */
	public readonly monthDays: ReadonlyArray<{ value: number; label: string }> = Array.from(
		{ length: LAST_MONTH_DAY },
		(_: unknown, index: number) => ({
			value: index + 1,
			label: index + 1 === LAST_MONTH_DAY ? $localize`31 (o el último día)` : String(index + 1)
		})
	)

	//+======================= FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		isIncome: [true],
		name: ['', [Validators.required, Validators.maxLength(FIELD_LIMITS.name), Validators.pattern(/\S/)]],
		amount: [0, [Validators.required, Validators.min(FIELD_LIMITS.minAmount), Validators.max(FIELD_LIMITS.amount)]],
		idAccount: [0, Validators.min(1)],
		idCategory: [0, Validators.min(1)],
		idTransactionType: [0, Validators.min(1)],
		frequency: ['semimonthly' as jobFrequency],
		dayOfMonth: [1],
		startDate: ['', Validators.required],
		advanceWeekend: [true]
	})

	//+====================== STATE =======================+\\
	public isLoading: boolean = true

	/** Whether the jobs could not be read. */
	public hasFailed: boolean = false

	public jobs: scheduledJob[] = []
	public accounts: Account[] = []
	public categories: category[] = []
	public types: transactionType[] = []

	public isFormOpen: boolean = false
	public isSaving: boolean = false

	/** Job in the form; null when it is a new one. */
	public editingId: number | null = null

	/** Job waiting for the delete to be confirmed, if any. */
	public pendingRemoval: number | null = null

	private idUser: number = 0
	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		// Opening another section of the settings destroys this one, so it is lost before the page is
		this.unsavedChanges.watch(() => this.isFormOpen && this.form.dirty, 'section')
	}

	/**
	 * Loads the jobs and the lists of the form, and loads them again after a
	 * change: a new account made from the navbar has to appear in the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.userService.getUser
				.pipe(
					filter((user: signInSummary) => user.id > 0),
					distinctUntilChanged((previous: signInSummary, current: signInSummary) => previous.id === current.id)
				)
				.subscribe((user: signInSummary) => {
					this.idUser = user.id
					this.load()
				})
		)
		this.subscriptions.add(this.dataEvents.changes.subscribe(() => this.load()))
	}

	/**
	 * Releases every subscription opened by the component.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	/**
	 * Reads everything the section shows.
	 *
	 * @public
	 * @returns {void}
	 */
	public load(): void {
		if (this.idUser === 0) return

		this.subscriptions.add(
			forkJoin({
				jobs: this.scheduledJobService.getJobs(),
				accounts: this.userApiService.getAccountsUser(this.idUser),
				categories: this.categoryService.getCategories(),
				types: this.transactionTypeService.getTransactionsType()
			}).subscribe(({ jobs, accounts, categories, types }) => {
				this.hasFailed = jobs === null
				this.jobs = jobs ?? []
				this.accounts = accounts
				this.categories = categories
				this.types = nameTransactionTypes(types)

				// Only on arrival: every change loads this again
				const isNew: boolean = this.isLoading && this.route.snapshot.queryParamMap.get(QUICK_ACTION.param) === QUICK_ACTION.create
				this.isLoading = false
				if (isNew) this.openForm(true)
			})
		)
	}

	//&======================= FORM =======================&\\
	/**
	 * Opens the form for a new job.
	 *
	 * @public
	 * @param {boolean} isPayroll - Whether it starts filled in as a payroll.
	 * @returns {void}
	 */
	public openForm(isPayroll: boolean = false): void {
		// A job needs an account to move, so that comes first
		if (this.accounts.length === 0) {
			this.addAccount()
			return
		}

		// Money comes and goes from a debit account far more often than from a card
		const account: Account = this.accounts.find((item: Account) => !this.accountMetrics.isCredit(item)) ?? this.accounts[0]

		this.editingId = null
		this.form.reset({
			isIncome: true,
			name: isPayroll ? PAYROLL_TEMPLATE.name : '',
			amount: isPayroll ? PAYROLL_TEMPLATE.amount : 0,
			idAccount: account.id,
			idCategory: isPayroll ? (this.categories.find((item: category) => item.name === catalogLabel(PAYROLL_TEMPLATE.categoryName))?.id ?? 0) : 0,
			idTransactionType: this.types[0]?.id ?? 0,
			frequency: PAYROLL_TEMPLATE.frequency,
			dayOfMonth: 1,
			startDate: this.today,
			advanceWeekend: isPayroll && PAYROLL_TEMPLATE.advanceWeekend
		})
		this.showForm()
	}

	/**
	 * Opens the form with an existing job.
	 *
	 * @public
	 * @param {scheduledJob} job - Job to edit.
	 * @returns {void}
	 */
	public edit(job: scheduledJob): void {
		this.editingId = job.id
		this.form.reset({ ...job, dayOfMonth: job.dayOfMonth ?? 1 })
		this.showForm()
	}

	/**
	 * Name of a button of a job for a screen reader, which finds the same three in every row.
	 *
	 * @public
	 * @param {'toggle' | 'edit' | 'remove'} button - Button to name.
	 * @param {string} name - Name of the job.
	 * @returns {string}
	 */
	public jobLabel(button: 'toggle' | 'edit' | 'remove', name: string): string {
		if (button === 'edit') return $localize`Editar ${name}`
		if (button === 'remove') return $localize`Eliminar ${name}`

		return $localize`Registrar ${name} automáticamente`
	}

	/**
	 * Changes whether a weekend is moved to the Friday before.
	 *
	 * @public
	 * @returns {void}
	 */
	public toggleAdvanceWeekend(): void {
		const { advanceWeekend } = this.form.controls

		advanceWeekend.setValue(!advanceWeekend.value)
		advanceWeekend.markAsDirty()
	}

	/**
	 * Closes the form without saving.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeForm(): void {
		this.isFormOpen = false
		this.editingId = null
	}

	/**
	 * Changes between income and expense. The category is cleared because each
	 * direction has its own.
	 *
	 * @public
	 * @param {boolean} isIncome - Direction of the money.
	 * @returns {void}
	 */
	public setDirection(isIncome: boolean): void {
		if (this.form.controls.isIncome.value === isIncome) return

		this.form.patchValue({ isIncome, idCategory: 0 })
		this.form.markAsDirty()
	}

	/**
	 * Saves the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.form.invalid || this.isSaving) {
			this.form.markAllAsTouched()
			return
		}

		const { isIncome, ...values } = this.form.getRawValue()

		const job: saveScheduledJob = {
			...values,
			// How necessary an income is means nothing, but the API asks for it
			idTransactionType: isIncome ? this.types[0].id : values.idTransactionType,
			name: values.name.trim(),
			dayOfMonth: values.frequency === 'monthly' ? values.dayOfMonth : null,
			advanceWeekend: this.canAdvanceWeekend && values.advanceWeekend
		}

		this.isSaving = true

		this.subscriptions.add(
			this.scheduledJobService.save(job, this.editingId).subscribe((saved: scheduledJob | null) => {
				this.isSaving = false
				if (saved === null) return

				this.toastMessage.add('success', $localize`Movimiento programado`, this.savedMessage(saved))
				this.closeForm()
				this.dataEvents.notify()
			})
		)
	}

	/**
	 * Categories of the direction that is chosen.
	 *
	 * @public
	 * @returns {category[]}
	 */
	public get visibleCategories(): category[] {
		return this.categories.filter((item: category) => isIncomeCategoryType(item.idCategoryType) === this.form.controls.isIncome.value)
	}

	/**
	 * Whether the days of the job can fall on a weekend by accident. A weekly
	 * one always falls on the day the user picked.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get canAdvanceWeekend(): boolean {
		return ['semimonthly', 'monthly'].includes(this.form.controls.frequency.value)
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Opens the account form, for whoever has none yet.
	 *
	 * @public
	 * @returns {void}
	 */
	public addAccount(): void {
		this.quickActions.addAccount()
	}

	/**
	 * Pauses or resumes a job.
	 *
	 * @public
	 * @param {scheduledJob} job - Job to change.
	 * @returns {void}
	 */
	public toggle(job: scheduledJob): void {
		this.subscriptions.add(
			this.scheduledJobService.setActive(job.id, !job.isActive).subscribe((done: boolean) => {
				if (done) this.dataEvents.notify()
			})
		)
	}

	/**
	 * Asks to confirm a delete, or takes the question back.
	 *
	 * @public
	 * @param {number | null} id - Job to delete; null to keep it.
	 * @returns {void}
	 */
	public askRemove(id: number | null): void {
		this.pendingRemoval = id
	}

	/**
	 * Deletes a job.
	 *
	 * @public
	 * @param {scheduledJob} job - Job to delete.
	 * @returns {void}
	 */
	public confirmRemove(job: scheduledJob): void {
		this.pendingRemoval = null

		this.subscriptions.add(
			this.scheduledJobService.deleteJob(job.id).subscribe((done: boolean) => {
				if (!done) return

				this.toastMessage.add(
					'success',
					$localize`Programado eliminado`,
					$localize`${job.name} ya no se registrará. Lo que ya se registró se conserva.`
				)
				if (this.editingId === job.id) this.closeForm()
				this.dataEvents.notify()
			})
		)
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * When a job repeats, in words.
	 *
	 * @public
	 * @param {scheduledJob} job - Job to describe.
	 * @returns {string}
	 */
	public frequencyLabel(job: scheduledJob): string {
		const weekday: string = this.toDate(job.startDate).toLocaleDateString(APP_LOCALE, { weekday: 'long' })
		const weekend: string = job.advanceWeekend ? $localize`, o el viernes anterior si cae en fin de semana` : ''

		switch (job.frequency) {
			case 'semimonthly':
				return $localize`El 15 y el último día del mes${weekend}`
			case 'monthly':
				return $localize`El día ${job.dayOfMonth} de cada mes${weekend}`
			case 'biweekly':
				return $localize`Cada 14 días, en ${weekday}`
			case 'weekly':
				return $localize`Cada ${weekday}`
		}
	}

	/**
	 * A calendar day as a local date, so it is not read as UTC and shown a day
	 * early.
	 *
	 * @public
	 * @param {string} day - Day as `yyyy-MM-dd`.
	 * @returns {Date}
	 */
	public toDate(day: string): Date {
		const [year, month, date] = day.split('-').map(Number)

		return new Date(year, month - 1, date)
	}

	/**
	 * Today, as the date input writes it.
	 *
	 * @public
	 * @returns {string}
	 */
	public get today(): string {
		return toInputDate(new Date())
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Shows the form and brings it into view: it sits above the list, and with
	 * many jobs the button that opened it can be far below.
	 *
	 * @private
	 * @returns {void}
	 */
	private showForm(): void {
		this.isFormOpen = true

		setTimeout(() => this.host.nativeElement.querySelector('form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
	}

	/**
	 * What happens next with a job that was just saved.
	 *
	 * @private
	 * @param {scheduledJob} job - Saved job.
	 * @returns {string}
	 */
	private savedMessage(job: scheduledJob): string {
		const next: string | undefined = job.upcoming[0]

		if (next === undefined) return $localize`${job.name} quedó guardado en pausa.`
		if (next === this.today) return $localize`${job.name} se registra hoy, en menos de un minuto.`

		return $localize`${job.name} se registrará el ${this.toDate(next).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'long' })}.`
	}
}

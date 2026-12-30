// - Angular Imports
import { Component, ElementRef, inject, Input, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { forkJoin, startWith, Subscription, switchMap } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCheck, faPlus, faTags, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { SkeletonModule } from 'primeng/skeleton'

// - Component's Imports
import { CategoryLabelComponent } from '@shared/components/data/category-label/category-label.component'
import { DateFieldComponent } from '@shared/components/form/date-field/date-field.component'
import { MoneyFieldComponent } from '@shared/components/form/money-field/money-field.component'
import { SelectFieldComponent } from '@shared/components/form/select-field/select-field.component'
import { CardComponent } from '@shared/components/panel/card/card.component'

// - Constant's Imports
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'
import { INSTALLMENT_MONTHS } from '@shared/constants/global/installmentPlan/installmentPlan'
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'
import { nameTransactionTypes } from '@shared/constants/global/scheduledJob/scheduledJob'

// - Interface's Imports
import { installmentPlan } from '@shared/interfaces/dtos/installmentPlan/installmentPlan'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'
import { transactionType } from '@shared/models/transactionType/transactionType'

// - Service's Imports
import { CategoryService } from '@core/services/api/category/category.service'
import { InstallmentPlanService } from '@core/services/api/installmentPlan/installment-plan.service'
import { TransactionTypeService } from '@core/services/api/transactionType/transaction-type.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

// - Util's Imports
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { formatMoney, roundMoney } from '@shared/utils/format/money'

/**
 * Purchases in monthly installments without interest: how each one goes, what
 * they add up to every month, and the form of a new one.
 *
 * @component
 * @example
 * <app-installment-plans [accounts]="accounts" />
 */
@Component({
	selector: 'app-installment-plans',
	standalone: true,
	imports: [
		CommonModule,
		ReactiveFormsModule,
		FontAwesomeModule,
		SkeletonModule,
		CardComponent,
		CategoryLabelComponent,
		DateFieldComponent,
		MoneyFieldComponent,
		SelectFieldComponent
	],
	templateUrl: './installment-plans.component.html'
})
export class InstallmentPlansComponent implements OnInit, OnDestroy {
	//+==================== SERVICES =====================+\\
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly planService: InstallmentPlanService = inject(InstallmentPlanService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly transactionTypeService: TransactionTypeService = inject(TransactionTypeService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	/** Accounts of the user; only the credit cards are offered. */
	@Input() set accounts(accounts: Account[]) {
		this.cards = accounts.filter((account: Account) => this.accountMetrics.isCredit(account))
	}

	//+=============== TEMPLATE CONSTANTS ================+\\
	public readonly icons = { plans: faTags, add: faPlus, remove: faTrash, confirm: faCheck, cancel: faXmark }
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly months = INSTALLMENT_MONTHS
	public readonly limits = FIELD_LIMITS

	/** Nothing can be bought in the future. */
	public readonly today: string = toInputDate(new Date())

	//+====================== FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		description: ['', [Validators.required, Validators.maxLength(FIELD_LIMITS.name), Validators.pattern(/\S/)]],
		totalAmount: [null as number | null, [Validators.required, Validators.min(FIELD_LIMITS.minAmount), Validators.max(FIELD_LIMITS.amount)]],
		months: [12],
		idAccount: [0, Validators.min(1)],
		idCategory: [0, Validators.min(1)],
		idTransactionType: [0, Validators.min(1)],
		purchaseDate: [this.today, Validators.required],
		paidBefore: [0, [Validators.required, Validators.min(0)]]
	})

	//+====================== STATE ======================+\\
	public isLoading: boolean = true
	public isFormOpen: boolean = false
	public isSaving: boolean = false

	/** Purchase waiting for its delete to be confirmed. */
	public pendingRemoval: number | null = null

	public cards: Account[] = []
	public plans: installmentPlan[] = []
	public categories: category[] = []
	public types: transactionType[] = []

	private readonly subscriptions: Subscription = new Subscription()

	constructor() {
		this.unsavedChanges.watch(() => this.isFormOpen && this.form.dirty)
	}

	//&==================== LIFECYCLE ====================&\\
	/**
	 * Brings the purchases now and after each change.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		this.subscriptions.add(
			this.dataEvents.changes
				.pipe(
					startWith(undefined),
					switchMap(() =>
						forkJoin({
							plans: this.planService.getPlans(),
							categories: this.categoryService.getCategories(),
							types: this.transactionTypeService.getTransactionsType()
						})
					)
				)
				.subscribe(({ plans, categories, types }) => {
					this.plans = plans
					this.categories = categories.filter((item: category) => !isIncomeCategoryType(item.idCategoryType))
					this.types = nameTransactionTypes(types)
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
		this.subscriptions.unsubscribe()
	}

	//&====================== FORM =======================&\\
	/**
	 * Opens the form of a new purchase.
	 *
	 * @public
	 * @returns {void}
	 */
	public openForm(): void {
		this.pendingRemoval = null
		this.form.reset({ idAccount: this.cards[0]?.id ?? 0, idTransactionType: this.types[0]?.id ?? 0 })
		this.isFormOpen = true
		// The form is not in the page yet
		setTimeout(() => this.host.nativeElement.querySelector('form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
	}

	/**
	 * Closes the form without saving.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeForm(): void {
		this.isFormOpen = false
	}

	/**
	 * Registers the purchase.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.form.invalid || this.hasTooManyPaid || this.isSaving) {
			this.form.markAllAsTouched()
			return
		}

		const { totalAmount, description, ...values } = this.form.getRawValue()

		this.isSaving = true
		this.subscriptions.add(
			this.planService
				.create({ ...values, totalAmount: totalAmount ?? 0, description: description.trim() })
				.subscribe((saved: installmentPlan | null) => {
					this.isSaving = false
					if (saved === null) return

					this.toastMessage.add(
						'success',
						$localize`Compra a meses registrada`,
						$localize`Cada mes se registrará un pago de ${formatMoney(saved.monthlyAmount)}.`
					)
					this.closeForm()
					this.dataEvents.notify()
				})
		)
	}

	/** Whether it says that every payment was already made. */
	public get hasTooManyPaid(): boolean {
		return this.form.controls.paidBefore.value >= this.form.controls.months.value
	}

	/**
	 * What the purchase will do, while the form is being filled in.
	 *
	 * @public
	 * @returns {string}
	 */
	public get outcome(): string {
		const { totalAmount, months, paidBefore } = this.form.getRawValue()
		if (totalAmount === null || totalAmount <= 0 || this.hasTooManyPaid) return ''

		const monthly: number = Math.floor((totalAmount * 100) / months) / 100
		const debt: number = roundMoney(totalAmount - monthly * paidBefore)

		return $localize`${months} pagos de ${formatMoney(monthly)}. Tu tarjeta deberá ${formatMoney(debt)} más desde hoy.`
	}

	//&===================== REMOVAL =====================&\\
	/**
	 * Asks to confirm a delete, or takes the question back.
	 *
	 * @public
	 * @param {number | null} id - Purchase to delete; null to keep it.
	 * @returns {void}
	 */
	public askRemove(id: number | null): void {
		this.pendingRemoval = id
	}

	/**
	 * Deletes a purchase with its payments, and gives the card its debt back.
	 *
	 * @public
	 * @param {installmentPlan} plan - Purchase to delete.
	 * @returns {void}
	 */
	public confirmRemove(plan: installmentPlan): void {
		this.pendingRemoval = null
		this.subscriptions.add(
			this.planService.delete(plan.id).subscribe((done: boolean) => {
				if (!done) return

				this.toastMessage.add(
					'success',
					$localize`Compra a meses eliminada`,
					$localize`Se quitaron sus pagos y la deuda que agregó a ${plan.accountName}.`
				)
				this.dataEvents.notify()
			})
		)
	}

	//&================= TEMPLATE HELPERS ================&\\
	/** What all the purchases charge each month. */
	public get monthlyTotal(): number {
		return this.sum((plan: installmentPlan) => (plan.nextChargeDate === null ? 0 : plan.monthlyAmount))
	}

	/** What is left to pay of all of them. */
	public get remainingTotal(): number {
		return this.sum((plan: installmentPlan) => plan.remainingAmount)
	}

	/**
	 * How much of a purchase was already charged.
	 *
	 * @public
	 * @param {installmentPlan} plan - The purchase.
	 * @returns {number} From 0 to 100.
	 */
	public progressOf(plan: installmentPlan): number {
		return Math.round((plan.chargedCount / plan.months) * 100)
	}

	/**
	 * What the button to delete does, for the screen readers.
	 *
	 * @public
	 * @param {string} name - Name of the purchase.
	 * @returns {string}
	 */
	public removeLabel(name: string): string {
		return $localize`Eliminar ${name}`
	}

	/**
	 * A calendar day, to write it in the language of the user.
	 *
	 * @public
	 * @param {string} day - As `yyyy-MM-dd`.
	 * @returns {Date}
	 */
	public toDate(day: string): Date {
		return fromInputDate(day)
	}

	//&===================== PRIVATE =====================&\\
	private sum(valueOf: (plan: installmentPlan) => number): number {
		return roundMoney(this.plans.reduce((total: number, plan: installmentPlan) => total + valueOf(plan), 0))
	}
}

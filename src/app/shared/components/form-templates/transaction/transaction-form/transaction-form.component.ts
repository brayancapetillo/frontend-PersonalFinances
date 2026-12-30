import { CommonModule } from '@angular/common'
import { Component, ElementRef, inject, OnInit, OnDestroy } from '@angular/core'
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'
import { transactionType } from '@shared/models/transactionType/transactionType'
import { InputNumberComponent } from '../../../form/input-number/input-number.component'
import {
	faArrowTrendDown,
	faArrowTrendUp,
	faBusinessTime,
	faComment,
	faCreditCard,
	faIcons,
	faLayerGroup,
	faTag
} from '@fortawesome/free-solid-svg-icons'
import { InputSelectComponent } from '../../../form/input-select/input-select.component'
import { categoryType } from '@shared/models/categoryType/categoryType'
import { InputDateComponent } from '../../../form/input-date/input-date.component'
import { InputComponent } from '../../../form/input/input.component'
import { InputSuggestComponent } from '../../../form/input-suggest/input-suggest.component'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { firstValueFrom, Subscription } from 'rxjs'
import { CategoryService } from '@core/services/api/category/category.service'
import { CategoryTypeService } from '@core/services/api/categoryType/category-type.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { TransactionTypeService } from '@core/services/api/transactionType/transaction-type.service'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'
import { createTransactionPFDTO } from '@shared/interfaces/dtos/transaction/createTransactionDTO'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { conceptKey, knownConcept, suggestConcepts } from '@shared/utils/text/concept'
import { conceptUse } from '@shared/interfaces/dtos/transaction/concept'
import { ChoiceFieldComponent } from '@shared/components/form/choice-field/choice-field.component'
import { FormFieldComponent } from '@shared/components/form/form-field/form-field.component'
import { ReceiptFieldComponent } from '@shared/components/form/receipt-field/receipt-field.component'
import { choiceOption } from '@shared/interfaces/components/form/choiceOption'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { isIncomeCategoryType } from '@shared/constants/enums/categoryType/enumCategoryType'
import { controlSelector } from '@shared/types/forms/errorControl'
import { showFirstError } from '@shared/utils/forms/showFirstError'
import { transaction } from '@shared/models/transaction/transaction'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'
import { TRANSACTION_TYPE_LABELS } from '@shared/constants/global/scheduledJob/scheduledJob'

/**
 * Form of a transaction. It registers a new one, or edits the one its dialog
 * was opened with. With a draft, what is already known comes filled in and the
 * user confirms it.
 *
 * @component
 * @example
 * dialogService.open(TransactionFormComponent, { data: { transaction } })
 */
@Component({
	selector: 'app-transaction-form',
	standalone: true,
	imports: [
		CommonModule,
		ReactiveFormsModule,
		FontAwesomeModule,
		ChoiceFieldComponent,
		FormFieldComponent,
		InputNumberComponent,
		InputSelectComponent,
		InputDateComponent,
		InputComponent,
		InputSuggestComponent,
		ReceiptFieldComponent
	],
	templateUrl: './transaction-form.component.html',
	styleUrl: './transaction-form.component.scss'
})
export class TransactionFormComponent implements OnInit, OnDestroy {
	//+============= SERVICES =============+\\
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)
	private readonly messagePNG: ToastMessageService = inject(ToastMessageService)
	private readonly refDinamicDialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly dialogConfig: DynamicDialogConfig<{ transaction?: transactionListItem; draft?: transactionDraft; day?: Date }> =
		inject(DynamicDialogConfig)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)

	private readonly transactionTypeService: TransactionTypeService = inject(TransactionTypeService)
	private readonly categoryTypeService: CategoryTypeService = inject(CategoryTypeService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly categoryService: CategoryService = inject(CategoryService)
	private readonly userAPIService: UserAPIService = inject(UserAPIService)
	private readonly userService: UserService = inject(UserService)

	//+============== FORMS ===============+\\
	public formTransaction = this.formBuilder.nonNullable.group({
		amount: this.formBuilder.control<number | null>(null, [
			Validators.required,
			Validators.min(FIELD_LIMITS.minAmount),
			Validators.max(FIELD_LIMITS.amount)
		]),
		categoryType: this.formBuilder.control<categoryType | null>(null, Validators.required),
		category: this.formBuilder.control<category | null>(null, Validators.required),
		account: this.formBuilder.control<Account | null>(null, Validators.required),
		transactionDate: this.formBuilder.control<Date | null>(this.firstDate(), Validators.required),
		TransactionType: this.formBuilder.control<transactionType | null>(null, Validators.required),
		thirdParties: this.formBuilder.nonNullable.control<boolean>(false),
		concept: this.formBuilder.control<string | null>(null, Validators.maxLength(FIELD_LIMITS.name)),
		description: this.formBuilder.control<string | null>(null, Validators.maxLength(FIELD_LIMITS.note))
	})

	private CategorySubscription!: Subscription
	private CategoryTypeSubscription!: Subscription
	private userSubscription!: Subscription

	//+============== ICONS FOR FORM ===============+\\
	public icons = {
		income: faArrowTrendUp,
		expense: faArrowTrendDown,
		categoryType: faLayerGroup,
		category: faIcons,
		account: faCreditCard,
		transactionDate: faBusinessTime,
		concept: faTag,
		description: faComment
	}

	//+================ CATEGORY ===================+\\
	public category: category[] = []
	public categoryCopy: category[] = []

	//+============== CATTEGORY TYPE ================+\\
	public categoryType: categoryType[] = []

	//+=============== ACOUNTS USER =================+\\
	public accountsUser: Account[] = []

	//+============ TRANSACTION TYPES ==============+\\
	public transactionType: transactionType[] = []

	/** The same ones, as the options of their field. */
	public necessities: choiceOption<transactionType>[] = []

	//+================ CONCEPTS ===================+\\
	/** What the user has written before, the most used first. */
	private concepts: conceptUse[] = []

	//+================== STATE ====================+\\
	/** Transaction being edited, if any. */
	public readonly editing: transactionListItem | undefined = this.dialogConfig.data?.transaction

	/** End of today: the balance changes right away, so what has not happened yet is a scheduled movement. */
	public readonly lastDay: Date = new Date(new Date().setHours(23, 59, 59, 999))

	public isSaving: boolean = false

	/** Photo of the receipt, as a data URL. */
	public receipt: string | null = null

	/** Whether the photo is another one, or was removed. */
	public isReceiptChanged: boolean = false

	/** While the photo it already had is on its way. */
	public isLoadingReceipt: boolean = false

	//+============= DATA USER ACTIVE ===============+\\
	private userData!: signInSummary

	constructor() {
		this.unsavedChanges.watch(() => this.formTransaction.dirty || this.isReceiptChanged, 'dialog')
	}

	public async ngOnInit(): Promise<void> {
		this.loadComponent()
	}

	private async loadComponent(): Promise<void> {
		try {
			this.getUserData()
			this.initFormSubscriptions()
			void this.loadConcepts()
			await Promise.all([this.loadCategories(), this.loadCategoriesType(), this.loadTransactionsType(), this.loadAccountsUser()])
			if (this.editing !== undefined) this.fillForm(this.editing)
			if (this.dialogConfig.data?.draft !== undefined) this.fillDraft(this.dialogConfig.data.draft)
		} catch (error: unknown) {
			this.messagePNG.add('warn', $localize`No se pudo cargar el formulario.`, $localize`Inténtalo de nuevo más tarde.`)
		}
	}

	/**
	 * Fills the form with an existing transaction. The selects hold whole
	 * objects, so it needs the lists already loaded.
	 *
	 * @private
	 * @param {transactionListItem} item - Transaction to edit.
	 * @returns {void}
	 */
	private fillForm(item: transactionListItem): void {
		this.formTransaction.patchValue({
			amount: item.amount,
			category: this.categoryCopy.find((option: category) => option.id === item.idCategory) ?? null,
			account: this.accountsUser.find((option: Account) => option.id === item.idAccount) ?? null,
			transactionDate: new Date(item.transactionDate),
			TransactionType: this.transactionType.find((option: transactionType) => option.id === item.idTransactionType) ?? null,
			thirdParties: item.thirdParties,
			concept: item.concept,
			description: item.description
		})
		if (item.hasReceipt) this.loadReceipt(item.id)
	}

	/**
	 * Fills the form with what is known of a new transaction. What is missing
	 * stays empty, and nothing is saved until the user says so.
	 *
	 * @private
	 * @param {transactionDraft} draft - What is known.
	 * @returns {void}
	 */
	private fillDraft(draft: transactionDraft): void {
		this.formTransaction.patchValue({
			amount: draft.amount,
			category: this.categoryCopy.find((option: category) => option.id === draft.idCategory) ?? null,
			account: this.accountsUser.find((option: Account) => option.id === draft.idAccount) ?? null,
			transactionDate: fromInputDate(toInputDate(draft.date)),
			TransactionType: this.transactionType.find((option: transactionType) => option.name === TRANSACTION_TYPE_LABELS['required']) ?? null,
			concept: draft.concept
		})
		this.formTransaction.markAsDirty()
	}

	/**
	 * Brings the photo the transaction already has.
	 *
	 * @private
	 * @param {number} id - Transaction it belongs to.
	 * @returns {Promise<void>}
	 */
	private async loadReceipt(id: number): Promise<void> {
		this.isLoadingReceipt = true
		const image: string | null = await firstValueFrom(this.transactionService.getReceipt(id))
		this.isLoadingReceipt = false
		if (!this.isReceiptChanged) this.receipt = image
	}

	/**
	 * Keeps the new photo until the transaction is saved.
	 *
	 * @public
	 * @param {string | null} image - The photo, as a data URL; null to remove it.
	 * @returns {void}
	 */
	public changeReceipt(image: string | null): void {
		this.receipt = image
		this.isReceiptChanged = true
	}

	/**
	 * Closes the form. If there is something unsaved, it is asked first.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancel(): void {
		this.refDinamicDialog.close()
	}

	/**
	 * Says whether the movement is on behalf of someone else, or not anymore.
	 *
	 * @public
	 * @returns {void}
	 */
	public toggleThirdParties(): void {
		const { thirdParties } = this.formTransaction.controls
		thirdParties.setValue(!thirdParties.value)
		thirdParties.markAsDirty()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * What to write under a field.
	 *
	 * @public
	 * @param {keyof typeof this.formTransaction.controls} name - The field.
	 * @returns {string} Empty when there is nothing wrong with it.
	 */
	public errorOf(name: controlSelector & keyof typeof this.formTransaction.controls): string {
		return this.validateForm.messageOf(this.formTransaction.controls[name], name)
	}

	/**
	 * What to offer while the concept is typed: the ones of its category, or all
	 * of them while there is none.
	 *
	 * @public
	 * @param {string} typed - What is written so far.
	 * @returns {string[]}
	 */
	public readonly conceptsFor = (typed: string): string[] =>
		suggestConcepts(this.concepts, typed, this.formTransaction.controls.category.value?.id ?? null)

	/**
	 * Fills the category a concept usually has, when it was chosen first.
	 *
	 * @public
	 * @param {string} concept - The one that was chosen.
	 * @returns {void}
	 */
	public chooseConcept(concept: string): void {
		const { category } = this.formTransaction.controls
		if (category.value !== null) return

		const usual: conceptUse | undefined = this.concepts.find((item: conceptUse) => conceptKey(item.concept) === conceptKey(concept))
		category.setValue(this.categoryCopy.find(({ id }) => id === usual?.idCategory) ?? null)
	}

	/**
	 * Whether the money comes in, by the chosen type.
	 *
	 * @public
	 * @returns {boolean | null} Null while there is no type.
	 */
	public get isIncome(): boolean | null {
		const type: categoryType | null = this.formTransaction.controls.categoryType.value

		return type === null ? null : isIncomeCategoryType(type.id)
	}

	/**
	 * How the account is left, to check it before saving. Not when editing: its
	 * balance already has the movement as it was.
	 *
	 * @public
	 * @returns {string} Empty until the account, the amount and the type are there.
	 */
	public get outcome(): string {
		const { amount, account } = this.formTransaction.controls
		if (this.editing !== undefined || this.isIncome === null || account.value === null || !amount.value) return ''

		return this.accountMetrics.outcomeOf(account.value, this.isIncome ? amount.value : -amount.value)
	}

	/**
	 * Day the form starts with: the one it was opened for, at noon, or now.
	 *
	 * @private
	 * @returns {Date}
	 */
	private firstDate(): Date {
		return fromInputDate(toInputDate(this.dialogConfig.data?.day ?? new Date()))
	}

	private getUserData(): void {
		this.userSubscription = this.userService.getUser.subscribe({
			next: (userData: signInSummary) => {
				this.userData = userData
			},
			error: () => {
				this.messagePNG.add('error', $localize`No se pudieron obtener tus datos.`, $localize`Inténtalo de nuevo más tarde.`)
			}
		})
	}

	private async loadConcepts(): Promise<void> {
		this.concepts = await firstValueFrom(this.transactionService.getConcepts())
	}

	private async loadCategories(): Promise<void> {
		this.category = await firstValueFrom(this.categoryService.getCategories())
		this.categoryCopy = this.category
	}

	private async loadCategoriesType(): Promise<void> {
		this.categoryType = await firstValueFrom(this.categoryTypeService.getCategoriesType())
	}

	private async loadTransactionsType(): Promise<void> {
		const types: transactionType[] = await firstValueFrom(this.transactionTypeService.getTransactionsType())

		// They are seeded in English
		this.transactionType = types.map((type: transactionType) => ({ ...type, name: TRANSACTION_TYPE_LABELS[type.name] ?? type.name }))
		this.necessities = this.transactionType.map((type: transactionType) => ({ value: type, label: type.name }))
	}

	private async loadAccountsUser(): Promise<void> {
		const accounts: Account[] = await firstValueFrom(this.userAPIService.getEveryAccount(this.userData.id))

		// The one it already had stays, even if it was archived later
		this.accountsUser = accounts.filter(({ id, isArchived }: Account) => !isArchived || id === this.editing?.idAccount)
	}

	private initFormSubscriptions(): void {
		this.CategorySubscription = this.formTransaction.controls.category.valueChanges.subscribe(() => {
			this.updateSelectCategory()
		})

		this.CategoryTypeSubscription = this.formTransaction.controls.categoryType.valueChanges.subscribe(() => {
			this.updateSelectCategoryType()
		})
	}

	private updateSelectCategory(): void {
		const valueCategory: category | null = this.formTransaction.controls.category.value
		if (!valueCategory) return

		const categoryTypeToPatch = this.categoryType.find((item: categoryType) => item.id === valueCategory.idCategoryType) ?? null
		this.formTransaction.controls.categoryType.patchValue(categoryTypeToPatch, { emitEvent: false })
	}

	private updateSelectCategoryType(): void {
		const valueCategoryType: categoryType | null = this.formTransaction.controls.categoryType.value
		const valueCategory: category | null = this.formTransaction.controls.category.value

		if (!valueCategoryType) return
		this.category = this.categoryCopy.filter((item: category) => item.idCategoryType === valueCategoryType.id)

		if (!valueCategory) return
		const categoryToPatch = valueCategory.idCategoryType === valueCategoryType.id ? valueCategory : null

		this.formTransaction.controls.category.patchValue(categoryToPatch)
	}

	/**
	 * Registers the transaction, or saves the changes of the one being edited.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async saveTransaction(): Promise<void> {
		if (this.isSaving) return

		if (this.formTransaction.invalid) {
			this.formTransaction.markAllAsTouched()
			showFirstError(this.host.nativeElement)
			return
		}

		const { amount, category, account, transactionDate, TransactionType, thirdParties, concept, description } = this.formTransaction.controls

		const values: createTransactionPFDTO = {
			amount: amount.value ?? 0,
			transactionDate: transactionDate.value ?? new Date(),
			thirdParties: thirdParties.value,
			concept: knownConcept(this.concepts, concept.value, category.value?.id ?? 0),
			description: (description.value ?? '').trim(),
			idCategory: category.value?.id ?? 0,
			idAccount: account.value?.id ?? 0,
			idTransactionType: TransactionType.value?.id ?? 0
		}

		this.isSaving = true
		const saved: transaction | null = await firstValueFrom(this.transactionService.save(values, this.editing?.id ?? null))
		// The photo needs the transaction to exist; if it fails, the transaction is already saved
		if (saved !== null && this.hasReceiptToSave) await firstValueFrom(this.transactionService.saveReceipt(saved.id, this.receipt))
		this.isSaving = false

		if (saved === null) return

		if (this.editing === undefined) {
			this.messagePNG.add('success', $localize`Transacción registrada`, $localize`El saldo de ${account.value?.name} ya la incluye.`)
		} else {
			this.messagePNG.add('success', $localize`Transacción actualizada`, $localize`Los cambios se guardaron.`)
		}
		this.refDinamicDialog.close({ register: true })
	}

	/**
	 * Whether the photo has to be sent: a new one, or without the one it had.
	 *
	 * @private
	 * @returns {boolean}
	 */
	private get hasReceiptToSave(): boolean {
		return this.isReceiptChanged && (this.receipt !== null || this.editing?.hasReceipt === true)
	}

	ngOnDestroy(): void {
		if (this.CategorySubscription) {
			this.CategorySubscription.unsubscribe()
		}

		if (this.CategoryTypeSubscription) {
			this.CategoryTypeSubscription.unsubscribe()
		}

		if (this.userSubscription) {
			this.userSubscription.unsubscribe()
		}
	}
}

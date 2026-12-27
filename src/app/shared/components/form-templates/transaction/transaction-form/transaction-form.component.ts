import { Component, inject, OnInit, OnDestroy } from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { Account } from '@shared/models/account/account'
import { category } from '@shared/models/category/category'
import { transactionType } from '@shared/models/transactionType/transactionType'
import { InputNumberComponent } from '../../../form/input-number/input-number.component'
import {
	faBusinessTime,
	faCircleExclamation,
	faComment,
	faCreditCard,
	faIcons,
	faLayerGroup,
	faMoneyBill,
	faUsers
} from '@fortawesome/free-solid-svg-icons'
import { InputSelectComponent } from '../../../form/input-select/input-select.component'
import { categoryType } from '@shared/models/categoryType/categoryType'
import { InputDateComponent } from '../../../form/input-date/input-date.component'
import { InputComponent } from '../../../form/input/input.component'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { firstValueFrom, Subscription } from 'rxjs'
import { CategoryService } from '@core/services/api/category/category.service'
import { CategoryTypeService } from '@core/services/api/categoryType/category-type.service'
import { ToastModule } from 'primeng/toast'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { TransactionTypeService } from '@core/services/api/transactionType/transaction-type.service'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'
import { createTransactionPFDTO } from '@shared/interfaces/dtos/transaction/createTransactionDTO'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { ReceiptFieldComponent } from '@shared/components/form/receipt-field/receipt-field.component'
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
	imports: [ReactiveFormsModule, InputNumberComponent, InputSelectComponent, InputDateComponent, InputComponent, ReceiptFieldComponent, ToastModule],
	templateUrl: './transaction-form.component.html',
	styleUrl: './transaction-form.component.scss'
})
export class TransactionFormComponent implements OnInit, OnDestroy {
	//+============= SERVICES =============+\\
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)
	private readonly messagePNG: ToastMessageService = inject(ToastMessageService)
	private readonly refDinamicDialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly dialogConfig: DynamicDialogConfig<{ transaction?: transactionListItem; draft?: transactionDraft }> = inject(DynamicDialogConfig)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)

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
		transactionDate: this.formBuilder.control<Date | null>(null, Validators.required),
		TransactionType: this.formBuilder.control<transactionType | null>(null, Validators.required),
		thirdParties: this.formBuilder.control<{ value: boolean; name: string } | null>(null, Validators.required),
		description: this.formBuilder.control<string | null>(null)
	})

	private CategorySubscription!: Subscription
	private CategoryTypeSubscription!: Subscription
	private userSubscription!: Subscription

	//+============== ICONS FOR FORM ===============+\\
	public icons = {
		amount: faMoneyBill,
		categoryType: faLayerGroup,
		category: faIcons,
		account: faCreditCard,
		transactionDate: faBusinessTime,
		TransactionType: faCircleExclamation,
		thirdParties: faUsers,
		description: faComment
	}

	//+================ CATEGORY ===================+\\
	public category: category[] = []
	public categoryCopy: category[] = []

	//+============== CATTEGORY TYPE ================+\\
	public categoryType: categoryType[] = []

	//+=============== ACOUNTS USER =================+\\
	public accountsUser: Account[] = []

	//+============== THIRD PARTIES ================+\\
	public thirdParties: { value: boolean; name: string }[] = [
		{ value: true, name: $localize`Sí` },
		{ value: false, name: $localize`No` }
	]
	//+============ TRANSACTION TYPES ==============+\\
	public transactionType: transactionType[] = []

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
			thirdParties: this.thirdParties.find((option: { value: boolean; name: string }) => option.value === item.thirdParties) ?? null,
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
			transactionDate: toInputDate(draft.date) === toInputDate(new Date()) ? new Date() : fromInputDate(toInputDate(draft.date)),
			TransactionType: this.transactionType.find((option: transactionType) => option.name === TRANSACTION_TYPE_LABELS['required']) ?? null,
			thirdParties: this.thirdParties.find((option: { value: boolean; name: string }) => !option.value) ?? null,
			description: draft.description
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
	}

	private async loadAccountsUser(): Promise<void> {
		this.accountsUser = await firstValueFrom(this.userAPIService.getAccountsUser(this.userData.id))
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
			this.validateRegisterTransactionForm()
			return
		}

		const { amount, category, account, transactionDate, TransactionType, thirdParties, description } = this.formTransaction.controls

		const values: createTransactionPFDTO = {
			amount: amount.value ?? 0,
			transactionDate: transactionDate.value ?? new Date(),
			thirdParties: thirdParties.value?.value ?? false,
			description: description.value ?? '',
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

	private validateRegisterTransactionForm(): void {
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.amount, 'amount')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.categoryType, 'categoryType')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.category, 'category')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.account, 'account')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.transactionDate, 'transactionDate')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.TransactionType, 'TransactionType')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.thirdParties, 'thirdParties')
		this.validateForm.notifyErrorFormControl('error', this.formTransaction.controls.description, 'description')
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

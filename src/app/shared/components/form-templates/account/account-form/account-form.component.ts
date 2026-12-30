// - Angular Imports
import { CommonModule } from '@angular/common'
import { Component, ElementRef, inject, OnDestroy, OnInit } from '@angular/core'
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms'
import { firstValueFrom, Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'
import {
	faBasketShopping,
	faBuildingColumns,
	faBusinessTime,
	faCalendarDays,
	faCoins,
	faCreditCard,
	faHashtag,
	faMoneyBillWave,
	faSignature,
	faWallet
} from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { ChoiceFieldComponent } from '@shared/components/form/choice-field/choice-field.component'
import { FormFieldComponent } from '@shared/components/form/form-field/form-field.component'
import { InputComponent } from '@shared/components/form/input/input.component'
import { InputDateComponent } from '@shared/components/form/input-date/input-date.component'
import { InputMaskComponent } from '@shared/components/form/input-mask/input-mask.component'
import { InputNumberComponent } from '@shared/components/form/input-number/input-number.component'
import { InputSelectComponent } from '@shared/components/form/input-select/input-select.component'
import { CreditCardComponent } from '@shared/components/media/credit-card/credit-card.component'

// - Constant's Imports
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'
import { isVoucherIssuer } from '@shared/constants/global/account/voucherIssuers'
import { catalogLabel } from '@shared/constants/global/catalog/catalogLabels'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { choiceOption } from '@shared/interfaces/components/form/choiceOption'
import { dataAccountCard } from '@shared/interfaces/dtos/account/dataAccountCard'
import { registerAccountDTO } from '@shared/interfaces/dtos/account/registerAccountDTO'
import { updateAccountDTO } from '@shared/interfaces/dtos/account/updateAccountDTO'
import { controlSelector } from '@shared/types/forms/errorControl'

// - Model's Imports
import { Account } from '@shared/models/account/account'
import { AccountType } from '@shared/models/accountType/accountType'
import { Bank } from '@shared/models/bank/bank'

// - Util's Imports
import { toApiDay } from '@shared/utils/date/schedule'
import { showFirstError } from '@shared/utils/forms/showFirstError'

// - Service's Imports
import { AccountService } from '@core/services/api/account/account.service'
import { AccountTypeService } from '@core/services/api/accountType/account-type.service'
import { BankService } from '@core/services/api/bank/bank.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'

/** Name of the bank the catalogue keeps for what is in no bank. */
const CASH_BANK: string = catalogLabel('Efectivo')

/** Digits of an account number, the ones the API asks for. */
const ACCOUNT_NUMBER_LENGTH: number = 16

/** What is asked only for some kinds of account. The rest is asked for all of them. */
const FIELDS_BY_KIND: Record<
	EAccountType,
	ReadonlyArray<'bank' | 'numberCard' | 'balance' | 'creditUsed' | 'creditLimit' | 'cutOffDate' | 'paymentDueDate'>
> = {
	[EAccountType.Debit]: ['bank', 'numberCard', 'balance'],
	[EAccountType.Credit]: ['bank', 'numberCard', 'creditUsed', 'creditLimit', 'cutOffDate', 'paymentDueDate'],
	[EAccountType.cash]: ['balance'],
	[EAccountType.voucher]: ['bank', 'numberCard', 'balance']
}

/** Icon and use of each kind, by its identifier. */
const KIND_DETAILS: Record<EAccountType, Pick<choiceOption<AccountType>, 'icon' | 'hint'>> = {
	[EAccountType.Debit]: { icon: faWallet, hint: $localize`Nómina, ahorro o inversión` },
	[EAccountType.Credit]: { icon: faCreditCard, hint: $localize`Con fecha de corte y de pago` },
	[EAccountType.cash]: { icon: faMoneyBillWave, hint: $localize`Lo que traes en la cartera` },
	[EAccountType.voucher]: { icon: faBasketShopping, hint: $localize`Despensa, comida o gasolina` }
}

/**
 * Form of an account, for a new one or to correct it. The kind comes first because
 * it decides the rest: a card has a limit and its dates, cash has neither bank
 * nor number, and vouchers have an issuer instead of a bank. That is also why it cannot be changed later.
 *
 * @component
 * @example
 * dialogService.open(AccountFormComponent, { header: 'Nueva cuenta' })
 * dialogService.open(AccountFormComponent, { header: 'Editar cuenta', data: { account } })
 */
@Component({
	selector: 'app-account-form',
	standalone: true,
	imports: [
		CommonModule,
		ReactiveFormsModule,
		FontAwesomeModule,
		ChoiceFieldComponent,
		CreditCardComponent,
		FormFieldComponent,
		InputComponent,
		InputDateComponent,
		InputMaskComponent,
		InputNumberComponent,
		InputSelectComponent
	],
	templateUrl: './account-form.component.html',
	styleUrl: './account-form.component.scss'
})
export class AccountFormComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly dialogConfig: DynamicDialogConfig<{ account?: Account }> = inject(DynamicDialogConfig)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly accountTypeService: AccountTypeService = inject(AccountTypeService)
	private readonly accountService: AccountService = inject(AccountService)
	private readonly bankService: BankService = inject(BankService)
	private readonly host: ElementRef<HTMLElement> = inject(ElementRef)

	//+======================= FORM =======================+\\
	public readonly formCard = new FormGroup({
		name: new FormControl<string | null>(null, [Validators.required, Validators.minLength(3)]),
		accountType: new FormControl<AccountType | null>(null, Validators.required),
		bank: new FormControl<Bank | null>(null, Validators.required),
		numberCard: new FormControl<string | null>(null, [Validators.required, Validators.minLength(ACCOUNT_NUMBER_LENGTH), Validators.maxLength(20)]),
		balance: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
		creditUsed: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
		creditLimit: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
		cutOffDate: new FormControl<Date | null>(null, Validators.required),
		paymentDueDate: new FormControl<Date | null>(null, Validators.required)
	})

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = {
		name: faSignature,
		bank: faBuildingColumns,
		numberCard: faHashtag,
		creditUsed: faCoins,
		creditLimit: faWallet,
		cutOffDate: faCalendarDays,
		paymentDueDate: faBusinessTime
	}

	//+====================== STATE =======================+\\
	/** Every bank and issuer. */
	private catalog: Bank[] = []

	/** Where the chosen kind of account can be: a bank, or an issuer of vouchers. */
	public banks: Bank[] = []
	public accountKinds: choiceOption<AccountType>[] = []
	public isSaving: boolean = false

	/** The account that is being corrected; undefined for a new one. */
	public readonly editing: Account | undefined = this.dialogConfig.data?.account

	/** The account as it would look with what is written. */
	public preview: dataAccountCard = this.buildPreview()

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.formCard.dirty, 'dialog')
	}

	/**
	 * Loads the lists, and starts from the account to correct or from the kind most of them are.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async ngOnInit(): Promise<void> {
		this.subscriptions.add(this.formCard.controls.accountType.valueChanges.subscribe(() => this.askByKind()))
		this.subscriptions.add(this.formCard.valueChanges.subscribe(() => (this.preview = this.buildPreview())))

		try {
			const [banks, types] = await Promise.all([
				firstValueFrom(this.bankService.getBanks()),
				firstValueFrom(this.accountTypeService.getAccountsType())
			])

			this.catalog = banks
			this.accountKinds = types.map((type: AccountType) => ({ value: type, label: type.name, ...KIND_DETAILS[type.id as EAccountType] }))
			this.formCard.controls.accountType.setValue(
				types.find(({ id }: AccountType) => id === (this.editing?.idAccountType ?? EAccountType.Debit)) ?? null
			)
			if (this.editing !== undefined) this.fillForm(this.editing)
		} catch {
			this.toastMessage.add('warn', $localize`No se pudo cargar el formulario.`, $localize`Inténtalo de nuevo más tarde.`)
		}
	}

	/**
	 * Releases every subscription opened by the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Saves the account and closes the dialog.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async save(): Promise<void> {
		if (this.isSaving) return

		if (this.formCard.invalid) {
			this.formCard.markAllAsTouched()
			showFirstError(this.host.nativeElement)
			return
		}

		this.isSaving = true

		try {
			const isSaved: boolean = this.editing === undefined ? await this.registerAccount() : await this.updateAccount(this.editing)
			if (isSaved) this.dialog.close({ register: true })
		} catch {
			this.toastMessage.add('warn', $localize`No se pudo guardar la cuenta.`, $localize`Inténtalo de nuevo más tarde.`)
		} finally {
			this.isSaving = false
		}
	}

	/**
	 * Closes the form. If there is something unsaved, it is asked first.
	 *
	 * @public
	 * @returns {void}
	 */
	public cancel(): void {
		this.dialog.close()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * What to write under a field.
	 *
	 * @public
	 * @param {keyof typeof this.formCard.controls} name - The field.
	 * @param {controlSelector} messages - Which messages to use, when they do not have the name of the field.
	 * @returns {string} Empty when there is nothing wrong with it.
	 */
	public errorOf(name: keyof typeof this.formCard.controls, messages: controlSelector = name as controlSelector): string {
		return this.validateForm.messageOf(this.formCard.controls[name], messages)
	}

	/**
	 * Icon of the chosen kind.
	 *
	 * @public
	 * @returns {IconDefinition | null} Null until the list arrives.
	 */
	public get kindIcon(): IconDefinition | null {
		return this.kind === null ? null : (KIND_DETAILS[this.kind].icon ?? null)
	}

	/**
	 * Whether it is a credit card.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public accountTypeIsCredit(): boolean {
		return this.kind === EAccountType.Credit
	}

	/**
	 * Whether it is money in hand, which is in no bank.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isCash(): boolean {
		return this.kind === EAccountType.cash
	}

	/**
	 * Whether it is a card of vouchers, whose bank is who issues it.
	 *
	 * @public
	 * @returns {boolean}
	 */
	public get isVoucher(): boolean {
		return this.kind === EAccountType.voucher
	}

	/** Who has the account. */
	public get bankLabel(): string {
		return this.isVoucher ? $localize`Emisor` : $localize`Banco`
	}

	/** What to choose as who has the account. */
	public get bankPlaceholder(): string {
		return this.isVoucher ? $localize`Elige quién los emite` : $localize`Elige un banco`
	}

	/** How to write the number, and whether it can be left out. */
	public get numberHint(): string {
		return this.isVoucher ? $localize`Opcional, 16 dígitos` : $localize`16 dígitos`
	}

	/**
	 * How much of the line is used.
	 *
	 * @public
	 * @returns {number | null} Null until both figures are there.
	 */
	public get usagePercent(): number | null {
		const { creditUsed, creditLimit } = this.formCard.getRawValue()

		return creditUsed === null || !creditLimit ? null : Math.round((creditUsed / creditLimit) * 100)
	}

	/**
	 * Width of the bar of the line, which cannot leave its track.
	 *
	 * @public
	 * @returns {number}
	 */
	public get usageWidth(): number {
		return Math.min(Math.max(this.usagePercent ?? 0, 0), 100)
	}

	/**
	 * Colour of the bar of the line, the same one the card will have.
	 *
	 * @public
	 * @returns {string}
	 */
	public get usageClass(): string {
		return this.accountMetrics.usageClass(this.usageWidth)
	}

	//&===================== PRIVATE ======================&\\
	/** The chosen kind; null until the list arrives. */
	private get kind(): EAccountType | null {
		return this.formCard.controls.accountType.value?.id ?? null
	}

	/**
	 * Creates the account.
	 *
	 * @private
	 * @returns {Promise<boolean>} False when the request failed.
	 */
	private async registerAccount(): Promise<boolean> {
		const response: successResponse<Account> = await firstValueFrom(this.accountService.registerAccount(this.toDTO()))
		if (response.success) this.toastMessage.add('success', $localize`Cuenta registrada`, $localize`Ya puedes usarla en tus movimientos.`)

		return response.success
	}

	/**
	 * Corrects the account.
	 *
	 * @private
	 * @param {Account} account - The account, as it was when the form was opened.
	 * @returns {Promise<boolean>} False when the request failed.
	 */
	private async updateAccount(account: Account): Promise<boolean> {
		const isSaved: boolean = await firstValueFrom(this.accountService.updateAccount(account.id, this.changesOf(account)))
		if (isSaved) this.toastMessage.add('success', $localize`Cuenta actualizada`, $localize`Los cambios se guardaron.`)

		return isSaved
	}

	/**
	 * Fills the form with an existing account. The bank is a whole object, so it
	 * needs the list already loaded.
	 *
	 * @private
	 * @param {Account} account - Account to correct.
	 * @returns {void}
	 */
	private fillForm(account: Account): void {
		const { balance, creditUsed } = this.formCard.controls
		balance.setValidators([Validators.required, this.notBelowZero(account.balance)])
		creditUsed.setValidators([Validators.required, this.notBelowZero(account.creditUsed)])

		this.formCard.patchValue({
			name: account.name,
			bank: this.banks.find(({ id }: Bank) => id === account.idBank) ?? null,
			numberCard: account.accountNumber,
			balance: account.balance,
			creditUsed: account.creditUsed ?? null,
			creditLimit: account.creditLimit ?? null,
			cutOffDate: account.cutOffDate ?? null,
			paymentDueDate: account.paymentDueDate ?? null
		})
	}

	/**
	 * Refuses a figure below zero, unless it is the one the account already had:
	 * its movements can leave it there, and the rest still has to be correctable.
	 *
	 * @private
	 * @param {number | undefined} current - The figure of the account.
	 * @returns {(control: AbstractControl) => ValidationErrors | null}
	 */
	private notBelowZero(current: number | undefined): (control: AbstractControl) => ValidationErrors | null {
		return (control: AbstractControl) => (control.value === current ? null : Validators.min(0)(control))
	}

	/**
	 * Leaves only the fields the chosen kind has, and the banks it can be in.
	 * The others keep what they had, in case the user goes back.
	 *
	 * @private
	 * @returns {void}
	 */
	private askByKind(): void {
		const asked: ReadonlySet<string> = new Set(this.kind === null ? [] : FIELDS_BY_KIND[this.kind])

		for (const field of Object.values(FIELDS_BY_KIND).flat()) {
			const control: AbstractControl = this.formCard.controls[field]
			if (asked.has(field)) control.enable({ emitEvent: false })
			else control.disable({ emitEvent: false })
		}

		const { bank, numberCard } = this.formCard.controls
		this.banks = this.catalog.filter((item: Bank) => item.name !== CASH_BANK && isVoucherIssuer(item) === this.isVoucher)
		if (bank.value !== null && !this.banks.includes(bank.value)) bank.setValue(null, { emitEvent: false })

		// Not everybody has the card of the vouchers at hand, and nothing depends on its number
		if (this.isVoucher) numberCard.removeValidators(Validators.required)
		else numberCard.addValidators(Validators.required)
		numberCard.updateValueAndValidity({ emitEvent: false })

		this.formCard.updateValueAndValidity()
	}

	/**
	 * What is written, as the API wants it. A field that is not asked for its
	 * kind of account is not sent.
	 *
	 * @private
	 * @returns {registerAccountDTO}
	 */
	private toDTO(): registerAccountDTO {
		// Without the disabled ones
		const { name, accountType, bank, numberCard, balance, creditUsed, creditLimit, cutOffDate, paymentDueDate } = this.formCard.value
		const accountBank: Bank | null | undefined = this.isCash ? this.catalog.find((item: Bank) => item.name === CASH_BANK) : bank

		return {
			name: name ?? '',
			idBank: accountBank?.id ?? 0,
			idAccountType: accountType?.id ?? 0,
			balance: balance ?? this.editing?.balance ?? 0,
			accountNumber: (numberCard ?? '').replace(/\D/g, '') || null,
			creditUsed: creditUsed ?? undefined,
			creditLimit: creditLimit ?? undefined,
			cutOffDate: cutOffDate ? toApiDay(cutOffDate) : undefined,
			paymentDueDate: paymentDueDate ? toApiDay(paymentDueDate) : undefined
		}
	}

	/**
	 * What is different from the account. Only that is sent: its balance may have
	 * moved since the form was opened, and sending it back would undo it.
	 *
	 * @private
	 * @param {Account} account - The account, as it was when the form was opened.
	 * @returns {updateAccountDTO}
	 */
	private changesOf(account: Account): updateAccountDTO {
		const isSame = (written: unknown, current: unknown): boolean =>
			written instanceof Date ? current instanceof Date && written.getTime() === toApiDay(current).getTime() : written === current

		return Object.fromEntries(
			Object.entries(this.toDTO()).filter(([field, value]) => value !== undefined && !isSame(value, account[field as keyof registerAccountDTO]))
		)
	}

	/**
	 * The account as it would look with what is written.
	 *
	 * @private
	 * @returns {dataAccountCard}
	 */
	private buildPreview(): dataAccountCard {
		const { name, bank, accountType } = this.formCard.getRawValue()
		const cashBank: Bank | undefined = this.catalog.find((item: Bank) => item.name === CASH_BANK)
		const accountBank: Bank | undefined = this.isCash || bank === null ? cashBank : bank

		return this.accountMetrics.toAccountCards([
			{
				id: 0,
				idUser: 0,
				name: name?.trim() || $localize`Tu cuenta`,
				idBank: accountBank?.id ?? 0,
				bank: accountBank,
				idAccountType: accountType?.id ?? 0,
				accountType: accountType ?? undefined,
				balance: 0,
				accountNumber: null,
				createdAt: new Date(),
				updatedAt: new Date()
			}
		])[0]
	}
}

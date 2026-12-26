// -Core Angular imports
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms'
import { Component, inject, OnInit, OnDestroy } from '@angular/core'

// -PrimeNG UI components imports
import { InputMaskModule } from 'primeng/inputmask'
import { CalendarModule } from 'primeng/calendar'
import { DropdownModule } from 'primeng/dropdown'

// -FontAwesome imports
import {
	faBuildingColumns,
	faBusinessTime,
	faCalendarDays,
	faCoins,
	faCreditCard,
	faHashtag,
	faScaleBalanced,
	faSignature,
	faWallet
} from '@fortawesome/free-solid-svg-icons'

// -Custom components and shared modules imports
import { InputNumberComponent } from '@shared/components/form/input-number/input-number.component'
import { InputSelectComponent } from '@shared/components/form/input-select/input-select.component'
import { InputDateComponent } from '@shared/components/form/input-date/input-date.component'
import { InputMaskComponent } from '@shared/components/form/input-mask/input-mask.component'
import { InputComponent } from '@shared/components/form/input/input.component'

// -Model's imports
import { AccountType } from '@shared/models/accountType/accountType'
import { Bank } from '@shared/models/bank/bank'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { BankService } from '@core/services/api/bank/bank.service'
import { firstValueFrom, Subscription } from 'rxjs'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { AccountTypeService } from '@core/services/api/accountType/account-type.service'
import { EAccountType } from '@shared/constants/enums/accountType/enumAccountType'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'
import { registerAccountDTO } from '@shared/interfaces/dtos/account/registerAccountDTO'
import { successResponse } from '@shared/interfaces/api/successResponse'
import { Account } from '@shared/models/account/account'
import { AccountService } from '@core/services/api/account/account.service'
import { DynamicDialogRef } from 'primeng/dynamicdialog'

// -Service's imports

@Component({
	selector: 'app-account-form',
	standalone: true,
	imports: [
		InputComponent,
		ReactiveFormsModule,
		DropdownModule,
		InputMaskModule,
		InputMaskComponent,
		CalendarModule,
		InputNumberComponent,
		InputDateComponent,
		InputSelectComponent
	],
	templateUrl: './account-form.component.html',
	styleUrl: './account-form.component.scss'
})
export class AccountFormComponent implements OnInit, OnDestroy {
	//+============= SERVICES =============+\\
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)
	private readonly messagePNG: ToastMessageService = inject(ToastMessageService)
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly refDinamicDialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)

	private readonly accountTypeService: AccountTypeService = inject(AccountTypeService)
	private readonly accountService: AccountService = inject(AccountService)
	private readonly bankService: BankService = inject(BankService)

	//+============== FORMS ===============+\\
	public formCard = this.formBuilder.nonNullable.group({
		name: new FormControl<string | null>(null, [Validators.required, Validators.minLength(3)]),
		bank: new FormControl<Bank | null>(null, Validators.required),
		accountType: new FormControl<AccountType | null>(null, Validators.required),
		numberCard: new FormControl<string | null>(null, [Validators.required, Validators.minLength(16), Validators.maxLength(20)]),
		balance: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
		creditUsed: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
		creditLimit: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
		cutOffDate: this.formBuilder.control<Date | null>(null, [Validators.required, Validators.min(0)]),
		paymentDueDate: this.formBuilder.control<Date | null>(null, [Validators.required, Validators.min(0)])
	})

	private accountTypeSubscription!: Subscription

	//+============== ICONS FOR FORM ===============+\\
	public icons = {
		name: faSignature,
		bank: faBuildingColumns,
		accountType: faCreditCard,
		numberCard: faHashtag,
		balance: faScaleBalanced,
		creditUsed: faCoins,
		creditLimit: faWallet,
		cutOffDate: faCalendarDays,
		paymentDueDate: faBusinessTime
	}

	//+================== BANKS =====================+\\
	public banks: Bank[] = []

	//+=============== ACCOUNT TYPES ================+\\
	public accountsType: AccountType[] = []

	constructor() {
		this.unsavedChanges.watch(() => this.formCard.dirty, 'dialog')
	}

	async ngOnInit(): Promise<void> {
		await this.loadComponent()
	}

	private async loadComponent(): Promise<void> {
		try {
			this.initFormSubscriptions()
			await Promise.all([this.loadBanks(), this.loadAccountsType()])
		} catch (error: unknown) {
			this.messagePNG.add('warn', $localize`No se pudo cargar el formulario.`, $localize`Inténtalo de nuevo más tarde.`)
		}
	}

	private async loadBanks(): Promise<void> {
		this.banks = await firstValueFrom(this.bankService.getBanks())
	}

	private async loadAccountsType(): Promise<void> {
		this.accountsType = await firstValueFrom(this.accountTypeService.getAccountsType())
	}

	private initFormSubscriptions(): void {
		this.accountTypeSubscription = this.formCard.controls.accountType.valueChanges.subscribe(() => {
			this.updateValidatorsBasedOnAccountType()
		})
	}

	private updateValidatorsBasedOnAccountType(): void {
		const isCredit = this.accountTypeIsCredit()
		const controls: FormControl[] = [
			this.formCard.controls.creditUsed,
			this.formCard.controls.creditLimit,
			this.formCard.controls.cutOffDate,
			this.formCard.controls.paymentDueDate
		]

		controls.forEach((control) => {
			isCredit ? control.enable() : (control.disable(), control.setValue(null))
			control.updateValueAndValidity()
		})
	}

	public accountTypeIsCredit(): boolean {
		return this.formCard.controls.accountType.value?.id === EAccountType.Credit
	}

	public async registerAccount(): Promise<void> {
		if (this.formCard.invalid) {
			this.validateFormAccount()
			return
		}

		const { name, bank, accountType, balance, numberCard, creditUsed, creditLimit, cutOffDate, paymentDueDate } = this.formCard.controls

		try {
			const registerAccount: registerAccountDTO = {
				name: name.value ?? '',
				idBank: bank.value?.id ?? 0,
				idAccountType: accountType.value?.id ?? 0,
				balance: balance.value ?? 0,
				accountNumber: this.cleanNumberCard(numberCard),
				creditUsed: creditUsed.value ?? undefined,
				creditLimit: creditLimit.value ?? undefined,
				cutOffDate: cutOffDate.value ?? undefined,
				paymentDueDate: paymentDueDate.value ?? undefined
			}

			const resRegisterAccount: successResponse<Account> = await firstValueFrom(this.accountService.registerAccount(registerAccount))

			if (resRegisterAccount.success) {
				this.messagePNG.add('success', $localize`Cuenta registrada`, $localize`Ya puedes usarla en tus movimientos.`)
				this.refDinamicDialog.close({ register: true })
			}
		} catch (error) {
			this.messagePNG.add('warn', $localize`No se pudo crear la cuenta.`, $localize`Inténtalo de nuevo más tarde.`)
		}
	}

	private cleanNumberCard(controlNumberCard: FormControl<string | null>): string {
		return controlNumberCard.value !== null ? controlNumberCard.value.replace(/-/g, '') : ''
	}

	private validateFormAccount(): void {
		this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.name, 'nameAccount')
		this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.bank, 'bank')
		this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.accountType, 'accountType')
		this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.numberCard, 'numberCard')
		this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.balance, 'balance')
		if (this.accountTypeIsCredit()) {
			this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.creditUsed, 'creditUsed')
			this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.creditLimit, 'creditLimit')
			this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.cutOffDate, 'cutOffDate')
			this.validateForm.notifyErrorFormControl('warn', this.formCard.controls.paymentDueDate, 'paymentDueDate')
		}
	}

	ngOnDestroy(): void {
		if (this.accountTypeSubscription) {
			this.accountTypeSubscription.unsubscribe()
		}
	}
}

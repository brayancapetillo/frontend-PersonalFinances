// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { filter, Subscription, switchMap, take } from 'rxjs'

// - PrimeNG Imports
import { DynamicDialogRef } from 'primeng/dynamicdialog'
import { SkeletonModule } from 'primeng/skeleton'

// - Constant's Imports
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Util's Imports
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { formatMoney, roundMoney } from '@shared/utils/format/money'

// - Interface's Imports
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Service's Imports
import { TransferService } from '@core/services/api/transfer/transfer.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

/**
 * Form that moves money between two accounts of the user. Paying a credit card
 * is a transfer too: the money leaves one account and the debt goes down.
 *
 * @component
 * @example
 * dialogService.open(TransferFormComponent, { header: 'Nueva transferencia' })
 */
@Component({
	selector: 'app-transfer-form',
	standalone: true,
	imports: [ReactiveFormsModule, SkeletonModule],
	templateUrl: './transfer-form.component.html'
})
export class TransferFormComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly transferService: TransferService = inject(TransferService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly limits = FIELD_LIMITS

	/** Last day that can be chosen: the balances change right away. */
	public readonly today: string = toInputDate(new Date())

	//+======================= FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		idFromAccount: [0, Validators.min(1)],
		idToAccount: [0, Validators.min(1)],
		amount: [null as number | null, [Validators.required, Validators.min(FIELD_LIMITS.minAmount), Validators.max(FIELD_LIMITS.amount)]],
		transferDate: [this.today, Validators.required],
		description: ['', Validators.maxLength(FIELD_LIMITS.name)]
	})

	//+====================== STATE =======================+\\
	public isLoading: boolean = true
	public isSaving: boolean = false

	public accounts: Account[] = []

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.form.dirty, 'dialog')
	}

	/**
	 * Loads the accounts and starts from the one money usually leaves.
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
					switchMap((user: signInSummary) => this.userApiService.getAccountsUser(user.id))
				)
				.subscribe((accounts: Account[]) => {
					this.accounts = accounts
					this.form.patchValue({ idFromAccount: accounts.find((item: Account) => !this.accountMetrics.isCredit(item))?.id ?? 0 })
					this.isLoading = false
				})
		)

		this.subscriptions.add(
			this.form.controls.idFromAccount.valueChanges.subscribe((id: number) => {
				// It is no longer among the options of the other select
				if (id === this.form.controls.idToAccount.value) this.form.controls.idToAccount.setValue(0)
			})
		)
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

	//&======================= FORM =======================&\\
	/**
	 * Saves the transfer and closes the dialog.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.form.invalid || this.isSaving) {
			this.form.markAllAsTouched()
			return
		}

		const { amount, transferDate, description, ...accounts } = this.form.getRawValue()

		this.isSaving = true

		this.subscriptions.add(
			this.transferService
				.createTransfer({ ...accounts, amount: amount ?? 0, transferDate: fromInputDate(transferDate), description: description.trim() })
				.subscribe((saved: transferListItem | null) => {
					this.isSaving = false
					if (saved === null) return

					this.toastMessage.add(
						'success',
						saved.isCardPayment ? $localize`Pago registrado` : $localize`Transferencia registrada`,
						$localize`${formatMoney(saved.amount)} de ${saved.fromAccountName} a ${saved.toAccountName}.`
					)
					this.dialog.close({ register: true })
				})
		)
	}

	/**
	 * Writes the whole debt of the card as the amount.
	 *
	 * @public
	 * @returns {void}
	 */
	public payAll(): void {
		this.form.controls.amount.setValue(this.debt)
		this.form.controls.amount.markAsDirty()
	}

	//&================= TEMPLATE HELPERS =================&\\
	/**
	 * Accounts the money can go to: any but the one it leaves.
	 *
	 * @public
	 * @returns {Account[]}
	 */
	public get destinations(): Account[] {
		return this.accounts.filter((item: Account) => item.id !== this.form.controls.idFromAccount.value)
	}

	/**
	 * What is owed on the destination, zero when it is not a card.
	 *
	 * @public
	 * @returns {number}
	 */
	public get debt(): number {
		const account: Account | undefined = this.find(this.form.controls.idToAccount.value)

		return account !== undefined && this.accountMetrics.isCredit(account) ? roundMoney(Number(account.creditUsed ?? 0)) : 0
	}

	/**
	 * The debt, written for the button that pays all of it.
	 *
	 * @public
	 * @returns {string}
	 */
	public get debtLabel(): string {
		return formatMoney(this.debt)
	}

	/**
	 * How each account is left, to check it before saving.
	 *
	 * @public
	 * @returns {string[]} Empty until both accounts and the amount are there.
	 */
	public get outcome(): string[] {
		const { idFromAccount, idToAccount, amount } = this.form.getRawValue()
		const from: Account | undefined = this.find(idFromAccount)
		const to: Account | undefined = this.find(idToAccount)

		if (from === undefined || to === undefined || amount === null || this.form.controls.amount.invalid) return []

		return [this.describe(from, -amount), this.describe(to, amount)]
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * How an account is left after money enters or leaves it.
	 *
	 * @private
	 * @param {Account} account - Account that changes.
	 * @param {number} delta - Money that enters (positive) or leaves (negative).
	 * @returns {string}
	 */
	private describe(account: Account, delta: number): string {
		if (!this.accountMetrics.isCredit(account))
			return $localize`${account.name} quedará en ${formatMoney(roundMoney(Number(account.balance) + delta))}`

		const debt: number = roundMoney(Number(account.creditUsed ?? 0) - delta)
		if (debt < 0) return $localize`${account.name} quedará con ${formatMoney(-debt)} a favor`

		return debt === 0 ? $localize`${account.name} quedará sin deuda` : $localize`${account.name} quedará debiendo ${formatMoney(debt)}`
	}

	/**
	 * One of the accounts of the user.
	 *
	 * @private
	 * @param {number} id - Identifier of the account.
	 * @returns {Account | undefined}
	 */
	private find(id: number): Account | undefined {
		return this.accounts.find((item: Account) => item.id === id)
	}
}

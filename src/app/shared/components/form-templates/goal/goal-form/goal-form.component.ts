// - Angular Imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { AbstractControl, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms'
import { filter, Observable, Subscription, switchMap, take } from 'rxjs'

// - FontAwesome Imports
import { faLink, faPiggyBank } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Component's Imports
import { ChoiceFieldComponent } from '@shared/components/form/choice-field/choice-field.component'
import { DateFieldComponent } from '@shared/components/form/date-field/date-field.component'
import { FormFieldComponent } from '@shared/components/form/form-field/form-field.component'
import { MoneyFieldComponent } from '@shared/components/form/money-field/money-field.component'
import { SelectFieldComponent } from '@shared/components/form/select-field/select-field.component'

// - Constant's Imports
import { MS_PER_DAY } from '@shared/constants/global/date/date'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Interface's Imports
import { choiceOption } from '@shared/interfaces/components/form/choiceOption'
import { signInSummary } from '@shared/interfaces/dtos/auth/signIn.dto'
import { goalItem } from '@shared/interfaces/dtos/goal/goal'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Util's Imports
import { endOfInputDate, toInputDate } from '@shared/utils/date/date'
import { formatMoney } from '@shared/utils/format/money'

// - Service's Imports
import { GoalService } from '@core/services/api/goal/goal.service'
import { UserAPIService } from '@core/services/api/user/user-api.service'
import { UserService } from '@core/services/auth/user/user.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { AccountMetricsService } from '@shared/services/finance/account-metrics.service'

/** Where what a goal holds comes from. */
type goalSource = 'own' | 'account'

/**
 * Form of a savings goal, for a new one or to correct it. It either has its own
 * deposits and withdrawals, or follows an account and advances by itself with
 * its balance.
 *
 * @component
 * @example
 * dialogService.open(GoalFormComponent, { header: 'Nueva meta' })
 * dialogService.open(GoalFormComponent, { header: 'Editar meta', data: { goal } })
 */
@Component({
	selector: 'app-goal-form',
	standalone: true,
	imports: [ReactiveFormsModule, ChoiceFieldComponent, DateFieldComponent, FormFieldComponent, MoneyFieldComponent, SelectFieldComponent],
	templateUrl: './goal-form.component.html'
})
export class GoalFormComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly dialogConfig: DynamicDialogConfig<{ goal?: goalItem }> = inject(DynamicDialogConfig)
	private readonly goalService: GoalService = inject(GoalService)
	private readonly userService: UserService = inject(UserService)
	private readonly userApiService: UserAPIService = inject(UserAPIService)
	private readonly accountMetrics: AccountMetricsService = inject(AccountMetricsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly limits = FIELD_LIMITS
	public readonly tomorrow: string = toInputDate(new Date(Date.now() + MS_PER_DAY))

	public readonly sources: ReadonlyArray<choiceOption<goalSource>> = [
		{ value: 'own', label: $localize`Yo registro lo que aparto`, hint: $localize`Con abonos y retiros`, icon: faPiggyBank },
		{ value: 'account', label: $localize`Sigue a una cuenta`, hint: $localize`Avanza sola con su saldo`, icon: faLink }
	]

	//+====================== STATE =======================+\\
	/** The goal that is being corrected; undefined for a new one. */
	public readonly editing: goalItem | undefined = this.dialogConfig.data?.goal

	/** Accounts a goal can follow. What a card has is a debt, not savings. */
	public accounts: Account[] = []
	public isLoading: boolean = true
	public isSaving: boolean = false

	/** Whether it was sent with something wrong. Until then a field that was only visited says nothing. */
	private hasTried: boolean = false
	private readonly subscriptions: Subscription = new Subscription()

	//+======================= FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		name: [this.editing?.name ?? '', [Validators.required, Validators.maxLength(FIELD_LIMITS.name), Validators.pattern(/\S/)]],
		targetAmount: [
			this.editing?.targetAmount ?? (null as number | null),
			[Validators.required, Validators.min(FIELD_LIMITS.minAmount), Validators.max(FIELD_LIMITS.amount)]
		],
		targetDate: [this.editing === undefined ? '' : toInputDate(new Date(this.editing.targetDate)), Validators.required],
		source: new FormControl<goalSource | null>(this.editing?.idAccount ? 'account' : 'own'),
		idAccount: [this.editing?.idAccount ?? 0],
		/** What it starts with */
		currentAmount: [null as number | null]
	})

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.form.dirty, 'dialog')
	}

	/**
	 * Loads the accounts the goal can follow.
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
					this.accounts = accounts.filter((account: Account) => !this.accountMetrics.isCredit(account))
					this.isLoading = false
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

	//&===================== ACTIONS ======================&\\
	/**
	 * Saves the goal and closes the dialog.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.isSaving) return

		if (this.form.invalid || this.targetError !== '' || this.isMissingAccount || this.currentError !== '') {
			this.hasTried = true
			return
		}

		const { name, targetAmount, targetDate, idAccount, currentAmount } = this.form.getRawValue()
		const values = {
			name: name.trim(),
			targetAmount: targetAmount ?? 0,
			targetDate: endOfInputDate(targetDate).toISOString(),
			idAccount: this.followsAccount ? idAccount : null
		}
		const request: Observable<boolean> =
			this.editing === undefined
				? this.goalService.createGoal({ ...values, currentAmount: this.followsAccount ? 0 : (currentAmount ?? 0) })
				: this.goalService.updateGoal(this.editing.id, values)

		this.isSaving = true
		this.subscriptions.add(
			request.subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				if (this.editing === undefined) {
					this.toastMessage.add('success', $localize`Meta creada`, $localize`Se registró la meta ${values.name}.`)
				} else {
					this.toastMessage.add('success', $localize`Meta actualizada`, $localize`Se actualizó ${values.name}.`)
				}
				this.dialog.close({ register: true })
			})
		)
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
	/** Whether it advances with the balance of an account. */
	public get followsAccount(): boolean {
		return this.form.controls.source.value === 'account'
	}

	/** What is wrong with the name; empty while nothing is. */
	public get nameError(): string {
		return this.isWrong(this.form.controls.name) ? $localize`Ponle un nombre para reconocerla.` : ''
	}

	/** What is wrong with the target; empty while nothing is. */
	public get targetError(): string {
		const { targetAmount } = this.form.controls
		if (this.isWrong(targetAmount)) return $localize`Debe ser mayor a 0 y menor a un millón.`

		const isBelowSaved: boolean = this.editing !== undefined && !this.editing.idAccount && !this.followsAccount
		if (isBelowSaved && targetAmount.value !== null && targetAmount.value < this.editing!.currentAmount) {
			return $localize`No puede ser menor a los ${formatMoney(this.editing!.currentAmount)} que ya llevas.`
		}

		return ''
	}

	/** What is wrong with the deadline; empty while nothing is. */
	public get dateError(): string {
		return this.isWrong(this.form.controls.targetDate) ? $localize`Elige una fecha.` : ''
	}

	/** What is wrong with the account; empty while nothing is. */
	public get accountError(): string {
		return this.hasTried && this.isMissingAccount ? $localize`Elige una cuenta.` : ''
	}

	/** What is wrong with what it starts with; empty while nothing is. */
	public get currentError(): string {
		const { currentAmount, targetAmount } = this.form.getRawValue()
		const isOver: boolean = !this.followsAccount && targetAmount !== null && (currentAmount ?? 0) > targetAmount

		return isOver ? $localize`Lo ya ahorrado no puede superar el objetivo.` : ''
	}

	/**
	 * What will happen to what the goal holds, for the chosen source.
	 *
	 * @public
	 * @returns {string} Empty when there is nothing to say.
	 */
	public get outcome(): string {
		if (!this.followsAccount) {
			return this.editing?.idAccount ? $localize`Dejará de seguir a ${this.editing.accountName ?? ''} y se quedará con lo que tiene hoy.` : ''
		}
		if (this.account === undefined) return $localize`Sirve si esa cuenta es solo para ahorrar.`

		return $localize`Hoy tiene ${formatMoney(this.account.balance)}. Cada movimiento de la cuenta cambia también la meta.`
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Whether to say what is wrong with a field: only once something was written
	 * in it or the form was sent. Otherwise the message would move the button
	 * that is being pressed just for leaving the first field.
	 *
	 * @private
	 * @param {AbstractControl} control - The field.
	 * @returns {boolean}
	 */
	private isWrong(control: AbstractControl): boolean {
		return control.invalid && ((control.touched && control.dirty) || this.hasTried)
	}

	/** Whether it has to follow an account that is not chosen. */
	private get isMissingAccount(): boolean {
		return this.followsAccount && this.account === undefined
	}

	/** The chosen account. */
	private get account(): Account | undefined {
		return this.accounts.find(({ id }: Account) => id === this.form.controls.idAccount.value)
	}
}

// - Angular Imports
import { CurrencyPipe, DatePipe, NgClass } from '@angular/common'
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { AbstractControl, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms'
import { forkJoin, map, Observable, of, Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCheck, faLink, faMinus, faPenToSquare, faPlus, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'
import { SkeletonModule } from 'primeng/skeleton'
import { TooltipModule } from 'primeng/tooltip'

// - Component's Imports
import { ChoiceFieldComponent } from '@shared/components/form/choice-field/choice-field.component'
import { DateFieldComponent } from '@shared/components/form/date-field/date-field.component'
import { FormFieldComponent } from '@shared/components/form/form-field/form-field.component'
import { MoneyFieldComponent } from '@shared/components/form/money-field/money-field.component'

// - Constant's Imports
import { MAX_PAGE_SIZE } from '@shared/constants/global/api/pagination'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'
import { CURRENCY_CODE } from '@shared/constants/global/locale/locale'

// - Interface's Imports
import { choiceOption } from '@shared/interfaces/components/form/choiceOption'
import { periodRange } from '@shared/interfaces/dtos/dashboard/dashboardSummary'
import { goalDirection, goalItem, goalMovement, goalMovementRow, goalMovementsData } from '@shared/interfaces/dtos/goal/goal'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'
import { transferListItem } from '@shared/interfaces/dtos/transfer/transfer'

// - Util's Imports
import { fromInputDate, toInputDate } from '@shared/utils/date/date'
import { formatMoney, roundMoney } from '@shared/utils/format/money'

// - Service's Imports
import { GoalService } from '@core/services/api/goal/goal.service'
import { TransactionService } from '@core/services/api/transaction/transaction.service'
import { TransferService } from '@core/services/api/transfer/transfer.service'
import { DataEventsService } from '@core/services/events/data-events.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/** Months of movements of an account that are shown. */
const ACCOUNT_MONTHS: number = 6

/**
 * What went in and out of a goal. Its own movements can be added, corrected and
 * removed here, and a withdrawal always says why. The ones of a goal that
 * follows an account are the ones of the account, and are only read.
 *
 * @component
 * @example
 * dialogService.open(GoalMovementsComponent, { header: 'Movimientos de la meta', data: { goal } })
 * dialogService.open(GoalMovementsComponent, { header: 'Retirar de la meta', data: { goal, direction: 'withdrawal' } })
 */
@Component({
	selector: 'app-goal-movements',
	standalone: true,
	imports: [
		CurrencyPipe,
		DatePipe,
		NgClass,
		ReactiveFormsModule,
		FontAwesomeModule,
		SkeletonModule,
		TooltipModule,
		ChoiceFieldComponent,
		DateFieldComponent,
		FormFieldComponent,
		MoneyFieldComponent
	],
	templateUrl: './goal-movements.component.html'
})
export class GoalMovementsComponent implements OnInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly dialog: DynamicDialogRef = inject(DynamicDialogRef)
	private readonly dialogConfig: DynamicDialogConfig<goalMovementsData> = inject(DynamicDialogConfig)
	private readonly goalService: GoalService = inject(GoalService)
	private readonly transactionService: TransactionService = inject(TransactionService)
	private readonly transferService: TransferService = inject(TransferService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly currencyCode: string = CURRENCY_CODE
	public readonly limits = FIELD_LIMITS
	public readonly today: string = toInputDate(new Date())
	public readonly icons = {
		deposit: faPlus,
		withdrawal: faMinus,
		edit: faPenToSquare,
		remove: faTrash,
		confirm: faCheck,
		cancel: faXmark,
		account: faLink
	}

	public readonly directions: ReadonlyArray<choiceOption<goalDirection>> = [
		{ value: 'deposit', label: $localize`Abono` },
		{ value: 'withdrawal', label: $localize`Retiro` }
	]

	//+====================== STATE =======================+\\
	public goal: goalItem = this.dialogConfig.data!.goal

	/** Whether it was opened for one movement, and closes once it is saved. */
	public readonly isSingle: boolean = this.dialogConfig.data!.direction !== undefined

	public rows: goalMovementRow[] = []
	public isLoading: boolean = false
	public isSaving: boolean = false
	public isFormOpen: boolean = this.isSingle

	/** Movement that is being corrected; undefined for a new one. */
	public editing: goalMovement | undefined

	/** Movement awaiting confirmation to be deleted, if any. */
	public pendingRemoval: goalMovement | undefined

	/** Whether it was sent with something wrong. Until then a field that was only visited says nothing. */
	private hasTried: boolean = false
	private readonly subscriptions: Subscription = new Subscription()

	//+======================= FORM =======================+\\
	public readonly form = this.formBuilder.nonNullable.group({
		direction: new FormControl<goalDirection | null>(this.dialogConfig.data!.direction ?? 'deposit'),
		amount: [null as number | null, [Validators.required, Validators.min(FIELD_LIMITS.minAmount), Validators.max(FIELD_LIMITS.amount)]],
		day: [this.today, Validators.required],
		note: ['', Validators.maxLength(FIELD_LIMITS.goalNote)]
	})

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		this.unsavedChanges.watch(() => this.isFormOpen && this.form.dirty, 'dialog')
	}

	/**
	 * Lists the movements, unless it was opened to register only one.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnInit(): void {
		if (this.isSingle) return

		this.isLoading = this.isLinked
		this.subscriptions.add(this.requestRows().subscribe((rows: goalMovementRow[]) => this.show(rows)))
	}

	/**
	 * Releases every subscription opened by the window.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&======================= FORM =======================&\\
	/**
	 * Opens the form of a new movement.
	 *
	 * @public
	 * @param {goalDirection} direction - Which way the money moves.
	 * @returns {void}
	 */
	public add(direction: goalDirection): void {
		this.openForm({ direction, amount: null, day: this.today, note: '' })
	}

	/**
	 * Opens the form with a movement to correct.
	 *
	 * @public
	 * @param {goalMovement} movement - The movement.
	 * @returns {void}
	 */
	public edit(movement: goalMovement): void {
		this.openForm(
			{
				direction: movement.amount < 0 ? 'withdrawal' : 'deposit',
				amount: Math.abs(movement.amount),
				day: toInputDate(new Date(movement.movementDate)),
				note: movement.note
			},
			movement
		)
	}

	/**
	 * Closes the form, or the window when it was opened only for it.
	 *
	 * @public
	 * @returns {void}
	 */
	public closeForm(): void {
		if (this.isSingle) {
			this.dialog.close()
			return
		}

		this.isFormOpen = false
		this.editing = undefined
	}

	/**
	 * Saves the movement of the form.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.isSaving) return

		this.hasTried = true
		if (this.form.invalid || this.amountError !== '' || this.noteError !== '') return

		const { amount, day, note } = this.form.getRawValue()
		const values = { amount: (this.isWithdrawal ? -1 : 1) * (amount ?? 0), note: note.trim(), movementDate: this.dateOf(day) }

		this.isSaving = true
		this.subscriptions.add(
			this.goalService.saveMovement(this.goal.id, values, this.editing?.id ?? null).subscribe((done: boolean) => {
				this.isSaving = false
				if (!done) return

				const title: string =
					this.editing !== undefined
						? $localize`Movimiento corregido`
						: this.isWithdrawal
							? $localize`Retiro registrado`
							: $localize`Abono registrado`
				this.toastMessage.add('success', title, $localize`${formatMoney(Math.abs(values.amount))} en ${this.goal.name}.`)

				if (this.isSingle) {
					this.dialog.close({ register: true })
					return
				}
				this.closeForm()
				this.refresh()
			})
		)
	}

	//&===================== REMOVAL ======================&\\
	/**
	 * Asks for confirmation before deleting a movement, or drops it.
	 *
	 * @public
	 * @param {goalMovement} [movement] - The movement; undefined to keep them all.
	 * @returns {void}
	 */
	public askRemove(movement?: goalMovement): void {
		this.pendingRemoval = movement
	}

	/**
	 * Deletes a movement, and what it did to the goal.
	 *
	 * @public
	 * @param {goalMovement} movement - The movement.
	 * @returns {void}
	 */
	public confirmRemove(movement: goalMovement): void {
		this.pendingRemoval = undefined
		this.subscriptions.add(
			this.goalService.deleteMovement(this.goal.id, movement.id).subscribe((done: boolean) => {
				if (!done) return

				this.toastMessage.add('success', $localize`Movimiento eliminado`, $localize`La meta quedó como antes de él.`)
				if (this.editing?.id === movement.id) this.closeForm()
				this.refresh()
			})
		)
	}

	//&================= TEMPLATE HELPERS =================&\\
	/** Whether the goal follows an account. */
	public get isLinked(): boolean {
		return !!this.goal.idAccount
	}

	/** Whether the form takes money out. */
	public get isWithdrawal(): boolean {
		return this.form.controls.direction.value === 'withdrawal'
	}

	/** Share of the target, as a percentage that fits in its bar. */
	public get progress(): number {
		return Math.min(Math.round((this.goal.currentAmount / this.goal.targetAmount) * 100), 100)
	}

	/** What the goal would hold with what is written. */
	public get amountAfter(): number {
		const amount: number = this.form.controls.amount.value ?? 0

		return roundMoney(this.goal.currentAmount - (this.editing?.amount ?? 0) + (this.isWithdrawal ? -amount : amount))
	}

	/** What is wrong with the amount; empty while nothing is. */
	public get amountError(): string {
		const { amount } = this.form.controls
		if (this.isWrong(amount)) return $localize`Debe ser mayor a 0 y menor a un millón.`
		if (amount.value === null) return ''
		if (this.amountAfter < 0) return $localize`La meta no puede quedar en menos de cero.`
		// Correcting one down is always fine, even in a goal that already has more than its target
		if (this.amountAfter > this.goal.targetAmount && this.amountAfter > this.goal.currentAmount) return $localize`Supera lo que falta para la meta.`

		return ''
	}

	/** What is wrong with the reason; empty while nothing is. */
	public get noteError(): string {
		return this.isWithdrawal && this.hasTried && this.form.controls.note.value.trim() === '' ? $localize`Escribe por qué lo retiras.` : ''
	}

	/** How the goal is left, to check it before saving. */
	public get outcome(): string {
		return this.form.controls.amount.value === null || this.amountError !== ''
			? $localize`Hoy tiene ${formatMoney(this.goal.currentAmount)}.`
			: $localize`La meta quedará en ${formatMoney(this.amountAfter)}.`
	}

	/**
	 * Name of a button, for whoever cannot see beside what it is.
	 *
	 * @public
	 * @param {'edit' | 'remove'} button - The button.
	 * @param {string} title - The movement.
	 * @returns {string}
	 */
	public buttonLabel(button: 'edit' | 'remove', title: string): string {
		return button === 'edit' ? $localize`Editar ${title}` : $localize`Eliminar ${title}`
	}

	//&===================== PRIVATE ======================&\\
	/**
	 * Shows the form with the given values, without anything to save.
	 *
	 * @private
	 * @param {ReturnType<typeof this.form.getRawValue>} values - What it starts with.
	 * @param {goalMovement} [movement] - Movement to correct.
	 * @returns {void}
	 */
	private openForm(values: ReturnType<typeof this.form.getRawValue>, movement?: goalMovement): void {
		this.pendingRemoval = undefined
		this.editing = movement
		this.hasTried = false
		this.form.reset(values)
		this.isFormOpen = true
	}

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

	/**
	 * When the movement happened. A corrected one keeps its hour while its day
	 * does not change.
	 *
	 * @private
	 * @param {string} day - The chosen day.
	 * @returns {string}
	 */
	private dateOf(day: string): string {
		const previous: string | undefined = this.editing?.movementDate

		return previous !== undefined && toInputDate(new Date(previous)) === day ? previous : fromInputDate(day).toISOString()
	}

	/**
	 * Asks for the goal again after a change, and tells the screens behind.
	 *
	 * @private
	 * @returns {void}
	 */
	private refresh(): void {
		this.dataEvents.notify()
		this.subscriptions.add(
			this.goalService.getGoals().subscribe((goals: goalItem[]) => {
				this.goal = goals.find(({ id }: goalItem) => id === this.goal.id) ?? this.goal
				this.show(this.ownRows())
			})
		)
	}

	/** Puts the movements on the screen. */
	private show(rows: goalMovementRow[]): void {
		this.rows = rows
		this.isLoading = false
	}

	/** The movements of the goal, or the ones of the account it follows. */
	private requestRows(): Observable<goalMovementRow[]> {
		if (!this.isLinked) return of(this.ownRows())

		const now: Date = new Date()
		const period: periodRange = { from: new Date(now.getFullYear(), now.getMonth() - ACCOUNT_MONTHS, now.getDate()), to: now, label: '' }

		return forkJoin({
			transactions: this.transactionService.getTransactions(period, MAX_PAGE_SIZE),
			transfers: this.transferService.getTransfers(period, MAX_PAGE_SIZE)
		}).pipe(map(({ transactions, transfers }) => this.accountRows(transactions, transfers)))
	}

	/** The movements of the goal. */
	private ownRows(): goalMovementRow[] {
		return this.goal.movements.map((movement: goalMovement, index: number) => ({
			key: `${movement.id}-${index}`,
			date: movement.movementDate,
			title: movement.note || this.titleOf(movement),
			amount: movement.amount,
			// Without an identifier the server does not know it yet
			movement: movement.id === 0 ? undefined : movement
		}))
	}

	/** What a movement is called when nobody wrote it. */
	private titleOf({ kind, amount }: goalMovement): string {
		if (kind === 'opening') return $localize`Ya ahorrado`
		if (kind === 'adjustment') return $localize`Ajuste al dejar de seguir una cuenta`

		return amount < 0 ? $localize`Retiro` : $localize`Abono`
	}

	/**
	 * The movements of the account the goal follows, the newest first.
	 *
	 * @private
	 * @param {transactionListItem[]} transactions - Transactions of the user.
	 * @param {transferListItem[]} transfers - Transfers of the user.
	 * @returns {goalMovementRow[]}
	 */
	private accountRows(transactions: transactionListItem[], transfers: transferListItem[]): goalMovementRow[] {
		const { idAccount } = this.goal

		return [
			...transactions
				.filter((item: transactionListItem) => item.idAccount === idAccount && item.movesBalance)
				.map((item: transactionListItem) => ({
					key: `transaction-${item.id}`,
					date: item.transactionDate,
					title: item.concept || item.description || item.categoryName,
					amount: item.isIncome ? item.amount : -item.amount
				})),
			...transfers
				.filter((item: transferListItem) => item.idFromAccount === idAccount || item.idToAccount === idAccount)
				.map((item: transferListItem) => ({
					key: `transfer-${item.id}`,
					date: item.transferDate,
					title: item.description || `${item.fromAccountName} → ${item.toAccountName}`,
					amount: item.idToAccount === idAccount ? item.amount : -item.amount
				}))
		].sort((first: goalMovementRow, second: goalMovementRow) => Date.parse(second.date) - Date.parse(first.date))
	}
}

// - Angular Imports
import { inject, Injectable, Type } from '@angular/core'
import { take, takeUntil } from 'rxjs'

// - PrimeNG Imports
import { DialogService, DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Model's Imports
import { Account } from '@shared/models/account/account'

// - Interface's Imports
import { budgetDialogData } from '@shared/interfaces/dtos/budget/budget'
import { goalDirection, goalItem, goalMovementsData } from '@shared/interfaces/dtos/goal/goal'
import { transactionDraft } from '@shared/interfaces/dtos/transaction/transactionDraft'
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

// - Service's Imports
import { DataEventsService } from '@core/services/events/data-events.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'

/** Width of the form dialogs at each screen size. */
const DIALOG_CLASS: string = 'max-w-6xl w-1/2 max-2xl:w-4/6 max-xl:w-10/12 max-lg:w-5/6 max-md:w-11/12 max-sm:w-11/12'

/** For the ones with a single thing to do */
const SMALL_DIALOG_CLASS: string = 'w-full max-w-lg max-sm:w-11/12'

/**
 * Opens the forms that register something, from wherever they are asked for,
 * and announces the change once it is saved.
 *
 * The forms are loaded when they are first opened: the navbar is part of the
 * initial download and they are not needed to paint it.
 */
@Injectable({
	providedIn: 'root'
})
export class QuickActionsService {
	//+===================== SERVICES =====================+\\
	private readonly dialogService: DialogService = inject(DialogService)
	private readonly dataEvents: DataEventsService = inject(DataEventsService)
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)

	/** Whether a form is already open, so a second click does not stack another one. */
	private isOpen: boolean = false

	/**
	 * Opens the form of a new transaction.
	 *
	 * @public
	 * @param {transactionDraft} draft - What is already known of it.
	 * @returns {Promise<void>}
	 */
	public async addTransaction(draft?: transactionDraft): Promise<void> {
		await this.openTransaction({
			header: draft === undefined ? $localize`Nueva transacción` : $localize`Confirma la transacción`,
			data: { draft }
		})
	}

	/**
	 * Opens the form of a new transaction that happened on a given day.
	 *
	 * @public
	 * @param {Date} day - Day it happened.
	 * @returns {Promise<void>}
	 */
	public async addTransactionOn(day: Date): Promise<void> {
		await this.openTransaction({ header: $localize`Nueva transacción`, data: { day } })
	}

	/**
	 * Listens to a transaction, and opens the form with what it understood.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addByVoice(): Promise<void> {
		await this.open(
			async () => (await import('@shared/components/form-templates/transaction/voice-entry/voice-entry.component')).VoiceEntryComponent,
			{ header: $localize`Registrar con voz`, styleClass: SMALL_DIALOG_CLASS }
		)
	}

	/**
	 * Brings the movements of a bank statement.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async importStatement(): Promise<void> {
		await this.open(
			async () =>
				(await import('@shared/components/form-templates/transaction/statement-import/statement-import.component')).StatementImportComponent,
			{ header: $localize`Importar estado de cuenta` }
		)
	}

	/**
	 * Opens the transaction form with an existing one.
	 *
	 * @public
	 * @param {transactionListItem} transaction - Transaction to edit.
	 * @returns {Promise<void>}
	 */
	public async editTransaction(transaction: transactionListItem): Promise<void> {
		await this.openTransaction({ header: $localize`Editar transacción`, data: { transaction } })
	}

	/**
	 * Opens the form that moves money between two accounts of the user.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addTransfer(): Promise<void> {
		await this.open(
			async () => (await import('@shared/components/form-templates/transfer/transfer-form/transfer-form.component')).TransferFormComponent,
			{ header: $localize`Nueva transferencia` }
		)
	}

	/**
	 * Opens the form of a new account.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addAccount(): Promise<void> {
		await this.openAccount({ header: $localize`Nueva cuenta` })
	}

	/**
	 * Opens the account form with an existing one.
	 *
	 * @public
	 * @param {Account} account - Account to edit.
	 * @returns {Promise<void>}
	 */
	public async editAccount(account: Account): Promise<void> {
		await this.openAccount({ header: $localize`Editar cuenta`, data: { account } })
	}

	/**
	 * Opens the form of a new goal.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addGoal(): Promise<void> {
		await this.openGoal({ header: $localize`Nueva meta` })
	}

	/**
	 * Opens the goal form with an existing one.
	 *
	 * @public
	 * @param {goalItem} goal - Goal to edit.
	 * @returns {Promise<void>}
	 */
	public async editGoal(goal: goalItem): Promise<void> {
		await this.openGoal({ header: $localize`Editar meta`, data: { goal } })
	}

	/**
	 * Opens the movements of a goal, or registers one of them.
	 *
	 * @public
	 * @param {goalMovementsData} data - The goal, and which way the money moves when it is only one.
	 * @returns {Promise<void>}
	 */
	public async openGoalMovements(data: goalMovementsData): Promise<void> {
		const headers: Record<goalDirection, string> = { deposit: $localize`Abonar a la meta`, withdrawal: $localize`Retirar de la meta` }

		await this.open(
			async () => (await import('@shared/components/form-templates/goal/goal-movements/goal-movements.component')).GoalMovementsComponent,
			{ header: data.direction === undefined ? $localize`Movimientos de la meta` : headers[data.direction], styleClass: SMALL_DIALOG_CLASS, data }
		)
	}

	/**
	 * Opens the form of a budget, for a new one or to correct its amount.
	 *
	 * @public
	 * @param {budgetDialogData} data - The month, the categories that can have one, and the budget to correct.
	 * @returns {Promise<void>}
	 */
	public async openBudget(data: budgetDialogData): Promise<void> {
		await this.open(async () => (await import('@shared/components/form-templates/budget/budget-form/budget-form.component')).BudgetFormComponent, {
			header: data.budget === undefined ? $localize`Nuevo presupuesto` : $localize`Editar presupuesto`,
			styleClass: SMALL_DIALOG_CLASS,
			data
		})
	}

	/**
	 * Loads the goal form, for a new one or to edit it.
	 *
	 * @private
	 * @param {DynamicDialogConfig} config - Options of the dialog.
	 * @returns {Promise<void>}
	 */
	private async openGoal(config: DynamicDialogConfig): Promise<void> {
		await this.open(async () => (await import('@shared/components/form-templates/goal/goal-form/goal-form.component')).GoalFormComponent, {
			styleClass: SMALL_DIALOG_CLASS,
			...config
		})
	}

	/**
	 * Loads the account form, for a new one or to edit it.
	 *
	 * @private
	 * @param {DynamicDialogConfig} config - Options of the dialog.
	 * @returns {Promise<void>}
	 */
	private async openAccount(config: DynamicDialogConfig): Promise<void> {
		await this.open(
			async () => (await import('@shared/components/form-templates/account/account-form/account-form.component')).AccountFormComponent,
			{ contentStyle: { height: '100%', overflow: 'auto' }, ...config }
		)
	}

	/**
	 * Loads the transaction form, for a new one or to edit it.
	 *
	 * @private
	 * @param {DynamicDialogConfig} config - Options of the dialog.
	 * @returns {Promise<void>}
	 */
	private async openTransaction(config: DynamicDialogConfig): Promise<void> {
		await this.open(
			async () =>
				(await import('@shared/components/form-templates/transaction/transaction-form/transaction-form.component')).TransactionFormComponent,
			config
		)
	}

	/**
	 * Loads a form, shows it in a dialog and waits for it to close.
	 *
	 * @private
	 * @param {() => Promise<Type<unknown>>} load - Loads the form component.
	 * @param {DynamicDialogConfig} config - Options of the dialog.
	 * @returns {Promise<void>}
	 */
	private async open(load: () => Promise<Type<unknown>>, config: DynamicDialogConfig): Promise<void> {
		if (this.isOpen) return

		this.isOpen = true

		try {
			const form: Type<unknown> = await load()

			const dialog: DynamicDialogRef = this.dialogService.open(form, { styleClass: DIALOG_CLASS, ...config })

			this.protect(dialog)

			dialog.onClose.pipe(take(1)).subscribe((result: { register?: boolean; draft?: transactionDraft } | undefined) => {
				this.isOpen = false
				if (result?.register === true) this.dataEvents.notify()
				if (result?.draft !== undefined) this.addTransaction(result.draft)
			})
		} catch (error) {
			this.isOpen = false
			throw error
		}
	}

	/**
	 * Makes a dialog ask before it closes with unsaved changes. The cross and
	 * the Escape key both go through its `close`, without a result; a saved form
	 * closes with one, and then there is nothing to ask.
	 *
	 * @private
	 * @param {DynamicDialogRef} dialog - Dialog that was just opened.
	 * @returns {void}
	 */
	private protect(dialog: DynamicDialogRef): void {
		const close = dialog.close.bind(dialog)

		dialog.close = async (result?: unknown): Promise<void> => {
			if (result !== undefined || (await this.unsavedChanges.canLeave('dialog'))) close(result)
		}

		// It hangs from the document and not from the page, so it has to be told that the page is gone
		this.unsavedChanges.discarded.pipe(takeUntil(dialog.onClose)).subscribe(() => close())
	}
}

// - Angular Imports
import { inject, Injectable, Type } from '@angular/core'
import { take, takeUntil } from 'rxjs'

// - PrimeNG Imports
import { DialogService, DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog'

// - Interface's Imports
import { transactionListItem } from '@shared/interfaces/dtos/transaction/transactionListItem'

// - Service's Imports
import { DataEventsService } from '@core/services/events/data-events.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'

/** Width of the form dialogs at each screen size. */
const DIALOG_CLASS: string = 'max-w-6xl w-1/2 max-2xl:w-4/6 max-xl:w-10/12 max-lg:w-5/6 max-md:w-11/12 max-sm:w-11/12'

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
	 * Opens the transaction form.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addTransaction(): Promise<void> {
		await this.openTransaction({ header: $localize`Nueva transacción` })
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
	 * Opens the account form.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addAccount(): Promise<void> {
		await this.open(
			async () => (await import('@shared/components/form-templates/account/account-form/account-form.component')).AccountFormComponent,
			{ header: $localize`Nueva cuenta`, contentStyle: { height: '100%', overflow: 'auto' } }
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

			const dialog: DynamicDialogRef = this.dialogService.open(form, { ...config, styleClass: DIALOG_CLASS })

			this.protect(dialog)

			dialog.onClose.pipe(take(1)).subscribe((result: { register: boolean } | undefined) => {
				this.isOpen = false
				if (result?.register === true) this.dataEvents.notify()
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

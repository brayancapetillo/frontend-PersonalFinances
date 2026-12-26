// - Angular Imports
import { inject, Injectable, Type } from '@angular/core'
import { take } from 'rxjs'

// - PrimeNG Imports
import { DialogService, DynamicDialogConfig } from 'primeng/dynamicdialog'

// - Service's Imports
import { DataEventsService } from '@core/services/events/data-events.service'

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

	/** Whether a form is already open, so a second click does not stack another one. */
	private isOpen: boolean = false

	/**
	 * Opens the transaction form.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async addTransaction(): Promise<void> {
		await this.open(
			async () =>
				(await import('@shared/components/form-templates/transaction/transaction-form/transaction-form.component')).TransactionFormComponent,
			{ header: 'Nueva transacción' }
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
			{ header: 'Nueva cuenta', contentStyle: { height: '100%', overflow: 'auto' } }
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

			this.dialogService
				.open(form, { ...config, styleClass: DIALOG_CLASS })
				.onClose.pipe(take(1))
				.subscribe((result: { register: boolean } | undefined) => {
					this.isOpen = false
					if (result?.register === true) this.dataEvents.notify()
				})
		} catch (error) {
			this.isOpen = false
			throw error
		}
	}
}

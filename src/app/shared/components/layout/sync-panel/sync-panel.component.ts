// - Angular Imports
import { Component, inject, Input } from '@angular/core'
import { CommonModule } from '@angular/common'

// - FontAwesome Imports
import { FontAwesomeModule, IconDefinition } from '@fortawesome/angular-fontawesome'
import { faCircleCheck, faCircleExclamation, faClock, faCloudArrowUp, faRotate, faRotateRight, faTrash } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { TooltipModule } from 'primeng/tooltip'

// - Constant's Imports
import { refusalText } from '@shared/constants/global/offline/refusalTexts'

// - Interface's Imports
import { pendingOperation, syncStatus } from '@shared/interfaces/offline/offline'

// - Service's Imports
import { SyncService } from '@core/services/offline/sync.service'

/**
 * How this device is with the server: what is waiting to be sent, and what was
 * not accepted. The button that opens it belongs to the navbar.
 *
 * @component
 * @example
 * <app-sync-panel [status]="status" />
 */
@Component({
	selector: 'app-sync-panel',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule, TooltipModule],
	templateUrl: './sync-panel.component.html'
})
export class SyncPanelComponent {
	private readonly sync: SyncService = inject(SyncService)

	@Input({ required: true }) status!: syncStatus

	public readonly icons: Record<string, IconDefinition> = {
		waiting: faClock,
		refused: faCircleExclamation,
		done: faCircleCheck,
		offline: faCloudArrowUp,
		again: faRotate,
		retry: faRotateRight,
		discard: faTrash
	}

	/** While it looks for the server because the user asked. */
	public isLooking: boolean = false

	/** Whether there is nothing to tell. */
	public get isSettled(): boolean {
		return this.status.pending.length === 0 && this.status.refused.length === 0
	}

	/**
	 * Why a change was not accepted, in words.
	 *
	 * @public
	 * @param {pendingOperation} operation - The change.
	 * @returns {string}
	 */
	public reasonOf(operation: pendingOperation): string {
		return refusalText(operation)
	}

	/**
	 * Looks for the server and sends what is waiting.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async tryNow(): Promise<void> {
		if (this.isLooking) return

		this.isLooking = true
		try {
			await this.sync.tryNow()
		} finally {
			this.isLooking = false
		}
	}

	/**
	 * Sends again a change that was not accepted.
	 *
	 * @public
	 * @param {pendingOperation} operation - The change.
	 * @returns {void}
	 */
	public retry(operation: pendingOperation): void {
		void this.sync.retry(operation.key)
	}

	/**
	 * Gives up a change that was not accepted.
	 *
	 * @public
	 * @param {pendingOperation} operation - The change.
	 * @returns {void}
	 */
	public discard(operation: pendingOperation): void {
		void this.sync.discard(operation.key)
	}
}

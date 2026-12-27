// - Angular Imports
import { AfterViewInit, Component, ElementRef, inject, OnDestroy, ViewChild } from '@angular/core'
import { delay, Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faPenToSquare } from '@fortawesome/free-solid-svg-icons'

// - Service's Imports
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'

/**
 * The question asked before losing what was typed.
 *
 * It is a native `<dialog>`: the browser places it over everything, the forms
 * that are dialogs themselves included, and keeps the keyboard inside.
 *
 * @component
 * @example
 * <app-unsaved-changes-dialog />
 */
@Component({
	selector: 'app-unsaved-changes-dialog',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './unsaved-changes-dialog.component.html',
	styleUrl: './unsaved-changes-dialog.component.scss'
})
export class UnsavedChangesDialogComponent implements AfterViewInit, OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly unsavedChanges: UnsavedChangesService = inject(UnsavedChangesService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icon = faPenToSquare

	@ViewChild('dialog') private readonly dialog!: ElementRef<HTMLDialogElement>

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	/**
	 * Opens and closes with the question.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngAfterViewInit(): void {
		this.subscriptions.add(
			// One turn later: the Escape that closes a form dialog would close this one too, before it is seen
			this.unsavedChanges.isAsking.pipe(delay(0)).subscribe((isAsking: boolean) => {
				if (isAsking) this.dialog.nativeElement.showModal()
				else this.dialog.nativeElement.close()
			})
		)
	}

	/**
	 * Releases the subscription.
	 *
	 * @public
	 * @returns {void}
	 */
	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Answers the question.
	 *
	 * @public
	 * @param {boolean} isLeaving - Whether the user goes on without saving.
	 * @returns {void}
	 */
	public answer(isLeaving: boolean): void {
		this.unsavedChanges.answer(isLeaving)
	}

	/**
	 * Escape means staying, the answer that loses nothing.
	 *
	 * @public
	 * @param {Event} event - The request to close the dialog.
	 * @returns {void}
	 */
	public stay(event: Event): void {
		event.preventDefault()
		this.answer(false)
	}
}

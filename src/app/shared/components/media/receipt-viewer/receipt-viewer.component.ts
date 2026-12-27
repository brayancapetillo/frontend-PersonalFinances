// - Angular Imports
import { Component, ElementRef, ViewChild } from '@angular/core'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'

/**
 * The photo of a receipt, large, over whatever is on screen.
 *
 * @component
 * @example
 * <app-receipt-viewer #viewer />
 * viewer.open(image)
 */
@Component({
	selector: 'app-receipt-viewer',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './receipt-viewer.component.html'
})
export class ReceiptViewerComponent {
	@ViewChild('dialog', { static: true }) private readonly dialog!: ElementRef<HTMLDialogElement>

	public readonly closeIcon = faXmark

	/** The photo on screen, as a data URL. */
	public image: string | null = null

	/**
	 * Shows a photo.
	 *
	 * @public
	 * @param {string} image - The photo, as a data URL.
	 * @returns {void}
	 */
	public open(image: string): void {
		this.image = image
		this.dialog.nativeElement.showModal()
	}

	/**
	 * Goes back to what was under it.
	 *
	 * @public
	 * @returns {void}
	 */
	public close(): void {
		this.dialog.nativeElement.close()
	}
}

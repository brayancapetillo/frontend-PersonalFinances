// - Angular Imports
import { Component, EventEmitter, inject, Input, Output } from '@angular/core'
import { CommonModule } from '@angular/common'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCamera, faTrash } from '@fortawesome/free-solid-svg-icons'

// - Component's Imports
import { ReceiptViewerComponent } from '@shared/components/media/receipt-viewer/receipt-viewer.component'

// - Service's Imports
import { ToastMessageService } from '@core/services/messageService/toast-message.service'
import { ImageService } from '@shared/services/files/image.service'

/**
 * Field with the photo of a receipt. On a phone it offers the camera.
 *
 * @component
 * @example
 * <app-receipt-field [image]="receipt" (imageChange)="receipt = $event" />
 */
@Component({
	selector: 'app-receipt-field',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule, ReceiptViewerComponent],
	templateUrl: './receipt-field.component.html'
})
export class ReceiptFieldComponent {
	//+==================== SERVICES =====================+\\
	private readonly imageService: ImageService = inject(ImageService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	/** The photo, as a data URL; null while there is none. */
	@Input() image: string | null = null

	/** While the photo it already had is on its way. */
	@Input() isLoading: boolean = false

	@Output() readonly imageChange: EventEmitter<string | null> = new EventEmitter<string | null>()

	public readonly icons = { camera: faCamera, remove: faTrash }

	/** While the photo is being reduced. */
	public isReading: boolean = false

	/**
	 * Reduces the chosen photo and hands it over.
	 *
	 * @public
	 * @param {Event} event - Change of the file input.
	 * @returns {Promise<void>}
	 */
	public async choose(event: Event): Promise<void> {
		const input: HTMLInputElement = event.target as HTMLInputElement
		const file: File | undefined = input.files?.[0]
		// So the same file can be chosen again
		input.value = ''
		if (file === undefined) return

		this.isReading = true
		try {
			this.imageChange.emit(await this.imageService.toReceiptPhoto(file))
		} catch {
			this.toastMessage.add('error', $localize`No se pudo leer la imagen`, $localize`Prueba con una foto en formato JPG, PNG o WebP.`)
		} finally {
			this.isReading = false
		}
	}
}

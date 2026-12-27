// - Angular Imports
import { Component, inject } from '@angular/core'
import { AsyncPipe } from '@angular/common'
import { Observable } from 'rxjs'

// - Service's Imports
import { UpdateService } from '@core/services/pwa/update.service'

/**
 * Tells that there is a new version, and leaves the user to choose when to
 * open it: they may be in the middle of something.
 *
 * @component
 */
@Component({
	selector: 'app-update-notice',
	standalone: true,
	imports: [AsyncPipe],
	templateUrl: './update-notice.component.html'
})
export class UpdateNoticeComponent {
	private readonly updateService: UpdateService = inject(UpdateService)

	public readonly isReady$: Observable<boolean> = this.updateService.isReady

	/**
	 * Opens the new version.
	 *
	 * @public
	 * @returns {void}
	 */
	public update(): void {
		this.updateService.reload()
	}

	/**
	 * Leaves it for later.
	 *
	 * @public
	 * @returns {void}
	 */
	public postpone(): void {
		this.updateService.postpone()
	}
}

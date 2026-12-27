// - Angular Imports
import { Component, inject } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Observable } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCreditCard, faDownload, faScaleUnbalanced, faCalendarCheck } from '@fortawesome/free-solid-svg-icons'

// - Service's Imports
import { InstallService, installState } from '@core/services/pwa/install.service'
import { NoticeService, noticeState } from '@core/services/pwa/notice.service'

/**
 * The application in this device: installing it, and the notices that arrive
 * with it closed.
 *
 * @component
 */
@Component({
	selector: 'app-application',
	standalone: true,
	imports: [CommonModule, FontAwesomeModule],
	templateUrl: './application.component.html'
})
export class ApplicationComponent {
	private readonly installService: InstallService = inject(InstallService)
	private readonly noticeService: NoticeService = inject(NoticeService)

	public readonly installIcon = faDownload

	/** What the notices tell. */
	public readonly topics = [
		{ icon: faCreditCard, text: $localize`Pagos de tarjeta que vencen en 3 días, mañana u hoy` },
		{ icon: faScaleUnbalanced, text: $localize`Presupuestos al 80% y los que te pasaste` },
		{ icon: faCalendarCheck, text: $localize`Programados que se registraron ese día` }
	]

	public readonly install$: Observable<installState> = this.installService.state
	public readonly notices$: Observable<noticeState> = this.noticeService.state

	/** While the browser asks for permission. */
	public isChanging: boolean = false

	/**
	 * Installs the application.
	 *
	 * @public
	 * @returns {void}
	 */
	public install(): void {
		this.installService.install()
	}

	/**
	 * Turns the notices on or off in this browser.
	 *
	 * @public
	 * @param {noticeState} state - How they are now.
	 * @returns {Promise<void>}
	 */
	public async toggleNotices(state: noticeState): Promise<void> {
		if (this.isChanging) return

		this.isChanging = true
		await (state === 'on' ? this.noticeService.disable() : this.noticeService.enable())
		this.isChanging = false
	}
}

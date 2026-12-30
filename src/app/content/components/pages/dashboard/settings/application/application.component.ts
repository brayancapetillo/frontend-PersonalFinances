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
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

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
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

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

	/** While a test notice is on its way. */
	public isTesting: boolean = false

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
	 * Sends a notice to see that they arrive.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async testNotices(): Promise<void> {
		if (this.isTesting) return

		this.isTesting = true
		const sent: number | null = await this.noticeService.test()
		this.isTesting = false

		if (sent === null) return
		if (sent > 0)
			this.toastMessage.add('success', $localize`Aviso enviado`, $localize`Debe llegarte en unos segundos. Prueba también con la aplicación cerrada.`)
		else this.toastMessage.add('warn', $localize`No se pudo entregar`, $localize`Apaga los avisos y vuelve a encenderlos en este dispositivo.`)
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

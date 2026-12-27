// -Core Angular imports
import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { ActivatedRoute } from '@angular/router'
import { Subscription, takeWhile, timer } from 'rxjs'

// -PrimeNG UI components imports
import { ToastModule } from 'primeng/toast'

// -Custom components and shared modules imports
import { InformationCardComponent } from '@shared/components/messages/information/information-card/information-card.component'

// -Interface's imports
import { IinformationCard } from '@shared/interfaces/components/messages/informationCard'
import { verifyEmailState } from '@shared/interfaces/dtos/auth/accountLink.dto'

// -Constant's imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'

// -Service's imports
import { AuthService } from '@core/services/api/auth/auth.service'
import { ErrorHandlerService } from '@core/services/api/http/error/error-handler.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/** Seconds before the email can be asked for again. The API waits the same. */
const RESEND_SECONDS: number = 60

/**
 * Component responsible for handling email verification.
 *
 * After signing up it says that the email is on its way and can send it again.
 * When it is opened from the link of that email, it confirms the address.
 */
@Component({
	selector: 'app-verify-email',
	standalone: true,
	imports: [InformationCardComponent, ToastModule],
	templateUrl: './verify-email.component.html',
	styleUrl: './verify-email.component.scss'
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
	//+============= SERVICES =============+\\
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly authService: AuthService = inject(AuthService)
	private readonly errorHandler: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+============== GLOBAL ==============+\\
	public information: IinformationCard = this.card(
		$localize`Verificación de correo electrónico`,
		$localize`Te enviamos un enlace al registrarte. Ábrelo para confirmar tu correo y poder entrar.`
	)

	/** Address to send the email to again; empty when this page does not know it. */
	public email: string = ''

	/** Whether there is nothing left to confirm. */
	public isDone: boolean = false

	/** Seconds left to be able to ask for another email. */
	public secondsLeft: number = 0

	private readonly subscriptions: Subscription = new Subscription()

	/**
	 * Confirms the address when the page comes from the email. Otherwise it says
	 * where the email was sent.
	 */
	ngOnInit(): void {
		const token: string | null = this.route.snapshot.queryParamMap.get('token')
		if (token !== null) {
			this.verify(token)
			return
		}

		const { email, isSent }: Partial<verifyEmailState> = history.state ?? {}
		if (!email) return

		this.email = email
		if (isSent) this.wait()

		this.information = isSent
			? this.card(
					$localize`Verificación de correo electrónico`,
					$localize`¡Todo está casi listo! Enviamos un correo a ${this.codifyEmail(email)}. Abre el enlace que trae para confirmar que es tuyo y poder entrar. Si no lo ves, busca en tu carpeta de spam.`
				)
			: this.card(
					$localize`No pudimos enviarte el correo`,
					$localize`Tu cuenta ya existe, pero falló el envío a ${this.codifyEmail(email)}. Espera un momento y vuelve a intentarlo.`
				)
	}

	ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	/**
	 * Asks for another email.
	 *
	 * @public
	 * @returns {void}
	 */
	public resend(): void {
		this.wait()

		this.subscriptions.add(
			this.authService.resendVerification(this.email).subscribe({
				next: () =>
					this.toastMessage.add('success', $localize`Correo en camino`, $localize`Puede tardar unos minutos. Solo funciona el último enlace.`),
				error: (error: unknown) => this.errorHandler.errorHandleHttp('warn', error, 'sendAccountLink')
			})
		)
	}

	/**
	 * Confirms the address with the token of the link.
	 *
	 * @private
	 * @param {string} token - Token that came in the link.
	 * @returns {void}
	 */
	private verify(token: string): void {
		this.information = this.card($localize`Confirmando tu correo…`, $localize`Solo toma un momento.`)

		this.subscriptions.add(
			this.authService.verifyEmail(token).subscribe({
				next: () => {
					this.isDone = true
					this.information = this.card($localize`¡Correo confirmado!`, $localize`Tu cuenta está lista. Inicia sesión para empezar.`)
				},
				error: (error: unknown) => {
					if (error instanceof HttpErrorResponse && error.status === clientErrorStatusCodes.BAD_REQUEST) {
						this.information = this.card(
							$localize`Este enlace ya no funciona`,
							$localize`Venció o te enviamos otro después. Inicia sesión con tu correo y tu contraseña, y te mandaremos uno nuevo.`
						)
						return
					}

					this.information = this.card(
						$localize`No pudimos confirmar tu correo`,
						$localize`El enlace sigue siendo válido. Recarga la página en unos minutos.`
					)
					this.errorHandler.errorHandleHttp('warn', error, 'verifyEmail')
				}
			})
		)
	}

	/**
	 * Counts down until another email can be asked for.
	 *
	 * @private
	 * @returns {void}
	 */
	private wait(): void {
		this.subscriptions.add(
			timer(0, 1000)
				.pipe(takeWhile((second: number) => second <= RESEND_SECONDS))
				.subscribe((second: number) => (this.secondsLeft = RESEND_SECONDS - second))
		)
	}

	/**
	 * Builds the card of the page.
	 *
	 * @private
	 * @param {string} title - What happened.
	 * @param {string} description - What to do about it.
	 * @returns {IinformationCard}
	 */
	private card(title: string, description: string): IinformationCard {
		return { title, description, img: 'mail.png', textButton: $localize`Iniciar sesión`, link: APP_ROUTES.login }
	}

	/**
	 * Encodes the provided email address by partially masking the personal identifier.
	 *
	 * @private
	 * @param {string} email - The email address to encode.
	 * @returns The encoded email address, where a portion of the personal identifier
	 * is replaced with `⋄` characters.
	 */
	private codifyEmail(email: string): string {
		if (!email.includes('@')) {
			return email
		}

		const [personalEmail, domain] = email.split('@')
		if (!personalEmail || !domain) {
			return email
		}

		const visiblePartLength = Math.floor(personalEmail.length / 3)
		const maskedPart = '⋄'.repeat(personalEmail.length - visiblePartLength)

		return personalEmail.slice(0, visiblePartLength) + maskedPart + '@' + domain
	}
}

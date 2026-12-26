// - Angular Imports
import { Component, inject } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { finalize } from 'rxjs'

// - FontAwesome Imports
import { faHourglassEnd, faShieldHalved } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { ToastModule } from 'primeng/toast'

// - Component's Imports
import { MessagePageComponent } from '@shared/components/messages/message-page/message-page.component'

// - Interface's Imports
import { successResponse } from '@shared/interfaces/api/successResponse'
import { sessionDTO } from '@shared/interfaces/dtos/auth/tokenSumary.dto'
import { twoFactorState } from '@shared/interfaces/dtos/auth/twoFactor.dto'

// - Constant's Imports
import { APP_CODE, RECOVERY_CODE } from '@shared/constants/global/forms/codePatterns'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'

// - Util's Imports
import { safeReturnUrl } from '@shared/utils/navigation/returnUrl'

// - Service's Imports
import { AuthService } from '@core/services/api/auth/auth.service'
import { ErrorHandlerService } from '@core/services/api/http/error/error-handler.service'
import { UserService } from '@core/services/auth/user/user.service'

/**
 * Second step of signing in: asks for the code of the authenticator app, or for
 * one of the recovery codes.
 *
 * It only works for whoever comes from the sign in screen, which hands over the
 * proof that the password was right.
 *
 * @component
 */
@Component({
	selector: 'app-two-factor-sign-in',
	standalone: true,
	imports: [MessagePageComponent, ReactiveFormsModule, RouterLink, ToastModule],
	templateUrl: './two-factor-sign-in.component.html'
})
export class TwoFactorSignInComponent {
	//+===================== SERVICES =====================+\\
	private readonly authService: AuthService = inject(AuthService)
	private readonly errorHandler: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly userService: UserService = inject(UserService)
	private readonly route: ActivatedRoute = inject(ActivatedRoute)
	private readonly router: Router = inject(Router)

	/** What the sign in screen handed over. */
	private readonly signIn: Partial<twoFactorState> = history.state ?? {}

	//+================ TEMPLATE CONSTANTS ================+\\
	/** What to write, with the application at hand or without it. */
	public readonly details = {
		app: $localize`Escribe el código de 6 números que muestra tu aplicación de autenticación.`,
		recovery: $localize`Escribe uno de los códigos de respaldo que guardaste al activar la verificación. Cada uno sirve una sola vez.`
	}

	public readonly icons = { ask: faShieldHalved, expired: faHourglassEnd }
	public readonly routes = APP_ROUTES

	//+======================= FORM =======================+\\
	public readonly form = inject(FormBuilder).nonNullable.group({ code: ['', [Validators.required, Validators.pattern(APP_CODE)]] })

	//+====================== STATE =======================+\\
	/** Whether the password has to be typed again. */
	public isExpired: boolean = !this.signIn.twoFactorToken
	public isRecovery: boolean = false
	public isSending: boolean = false

	//&===================== ACTIONS ======================&\\
	/**
	 * Sends the code and opens the session.
	 *
	 * @public
	 * @returns {void}
	 */
	public send(): void {
		if (this.form.invalid || this.isSending || !this.signIn.twoFactorToken) {
			this.form.markAllAsTouched()
			return
		}

		this.isSending = true

		this.authService
			.signInTwoFactor({ twoFactorToken: this.signIn.twoFactorToken, code: this.form.getRawValue().code.trim() })
			.pipe(finalize(() => (this.isSending = false)))
			.subscribe({
				next: ({ data }: successResponse<sessionDTO>) => {
					this.userService.setUserByToken(data, this.signIn.isRemembered)

					// Going back should not lead to a code that was already used
					this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')), { replaceUrl: true })
				},
				error: (error: unknown) => {
					this.form.reset()
					if (error instanceof HttpErrorResponse && error.status === clientErrorStatusCodes.UNAUTHORIZED) this.isExpired = true
					else this.errorHandler.errorHandleHttp('warn', error, 'signInTwoFactor')
				}
			})
	}

	/**
	 * Changes between the code of the app and a recovery one.
	 *
	 * @public
	 * @returns {void}
	 */
	public toggleRecovery(): void {
		this.isRecovery = !this.isRecovery

		this.form.controls.code.setValidators([Validators.required, Validators.pattern(this.isRecovery ? RECOVERY_CODE : APP_CODE)])
		this.form.reset()
	}

	/**
	 * What to write under the field, once the user has been there.
	 *
	 * @public
	 * @returns {string}
	 */
	public get message(): string {
		const { code } = this.form.controls
		if (code.valid || !code.touched) return ''

		return this.isRecovery ? $localize`Son 10 letras y números, como a1b2c-3d4e5.` : $localize`Son 6 números.`
	}
}

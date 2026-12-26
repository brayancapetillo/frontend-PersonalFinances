// - Angular Imports
import { Component, inject } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { finalize } from 'rxjs'

// - FontAwesome Imports
import { faCircleCheck, faKey, faLinkSlash } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { ToastModule } from 'primeng/toast'

// - Component's Imports
import { PasswordRulesComponent } from '@shared/components/form/password-rules/password-rules.component'
import { MessagePageComponent } from '@shared/components/messages/message-page/message-page.component'

// - Constant's Imports
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'
import { clientErrorStatusCodes } from '@shared/constants/http/clientErroStatusCode'

// - Validator's Imports
import { passwordMatchValidator, passwordValidator } from '@shared/validators/forms/passwordValidator'

// - Service's Imports
import { AuthService } from '@core/services/api/auth/auth.service'
import { ErrorHandlerService } from '@core/services/api/http/error/error-handler.service'
import { SessionService } from '@core/services/auth/session/session.service'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'

/**
 * Where the link that recovers a password leads: it asks for the new one.
 *
 * @component
 */
@Component({
	selector: 'app-reset-password',
	standalone: true,
	imports: [MessagePageComponent, PasswordRulesComponent, ReactiveFormsModule, RouterLink, ToastModule],
	templateUrl: './reset-password.component.html'
})
export class ResetPasswordComponent {
	//+===================== SERVICES =====================+\\
	private readonly authService: AuthService = inject(AuthService)
	private readonly errorHandler: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly sessionService: SessionService = inject(SessionService)
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)

	/** Proves that whoever opened the page received the email. */
	private readonly token: string = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? ''

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = { ask: faKey, done: faCircleCheck, invalid: faLinkSlash }
	public readonly routes = APP_ROUTES
	public readonly limits = FIELD_LIMITS

	//+======================= FORM =======================+\\
	public readonly form = inject(FormBuilder).nonNullable.group(
		{ password: ['', [Validators.required, passwordValidator]], confirmPassword: ['', Validators.required] },
		{ validators: passwordMatchValidator }
	)

	//+====================== STATE =======================+\\
	public state: 'asking' | 'done' | 'invalid' = this.token === '' ? 'invalid' : 'asking'
	public isSending: boolean = false

	//&===================== ACTIONS ======================&\\
	/**
	 * Sets the new password.
	 *
	 * @public
	 * @returns {void}
	 */
	public save(): void {
		if (this.form.invalid || this.isSending) {
			this.form.markAllAsTouched()
			return
		}

		this.isSending = true

		this.authService
			.resetPassword({ token: this.token, password: this.form.getRawValue().password })
			.pipe(finalize(() => (this.isSending = false)))
			.subscribe({
				next: () => {
					// The API closed every session, the one of this browser included
					this.sessionService.clear()
					this.state = 'done'
				},
				error: (error: unknown) => {
					if (error instanceof HttpErrorResponse && error.status === clientErrorStatusCodes.BAD_REQUEST) this.state = 'invalid'
					else this.errorHandler.errorHandleHttp('warn', error, 'resetPassword')
				}
			})
	}

	/**
	 * What to write under the first field.
	 *
	 * @public
	 * @returns {string}
	 */
	public get passwordMessage(): string {
		return this.validateForm.messageOf(this.form.controls.password, 'password')
	}

	/**
	 * What to write under the second one, once the user has been there.
	 *
	 * @public
	 * @returns {string}
	 */
	public get confirmMessage(): string {
		return this.validateForm.confirmMessageOf(this.form)
	}
}

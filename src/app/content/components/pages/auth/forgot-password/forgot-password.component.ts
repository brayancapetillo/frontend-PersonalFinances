// - Angular Imports
import { Component, inject } from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { RouterLink } from '@angular/router'
import { finalize } from 'rxjs'

// - FontAwesome Imports
import { faEnvelopeOpenText, faKey } from '@fortawesome/free-solid-svg-icons'

// - PrimeNG Imports
import { ToastModule } from 'primeng/toast'

// - Component's Imports
import { MessagePageComponent } from '@shared/components/messages/message-page/message-page.component'

// - Constant's Imports
import { APP_ROUTES } from '@shared/constants/global/routes/appRoutes'

// - Service's Imports
import { AuthService } from '@core/services/api/auth/auth.service'
import { ErrorHandlerService } from '@core/services/api/http/error/error-handler.service'
import { ValidateFormService } from '@shared/services/forms/validate-form.service'

/**
 * Asks for the email of an account and sends the link that recovers its
 * password.
 *
 * @component
 */
@Component({
	selector: 'app-forgot-password',
	standalone: true,
	imports: [MessagePageComponent, ReactiveFormsModule, RouterLink, ToastModule],
	templateUrl: './forgot-password.component.html'
})
export class ForgotPasswordComponent {
	//+===================== SERVICES =====================+\\
	private readonly authService: AuthService = inject(AuthService)
	private readonly errorHandler: ErrorHandlerService = inject(ErrorHandlerService)
	private readonly validateForm: ValidateFormService = inject(ValidateFormService)

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = { ask: faKey, sent: faEnvelopeOpenText }
	public readonly routes = APP_ROUTES

	//+======================= FORM =======================+\\
	public readonly form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]] })

	//+====================== STATE =======================+\\
	public isSending: boolean = false
	public isSent: boolean = false

	//&===================== ACTIONS ======================&\\
	/**
	 * Asks for the link.
	 *
	 * @public
	 * @returns {void}
	 */
	public send(): void {
		if (this.form.invalid || this.isSending) {
			this.form.markAllAsTouched()
			return
		}

		this.isSending = true

		this.authService
			.forgotPassword(this.form.getRawValue().email)
			.pipe(finalize(() => (this.isSending = false)))
			.subscribe({
				next: () => (this.isSent = true),
				error: (error: unknown) => this.errorHandler.errorHandleHttp('warn', error, 'sendAccountLink')
			})
	}

	/**
	 * What to write under the field.
	 *
	 * @public
	 * @returns {string}
	 */
	public get message(): string {
		return this.validateForm.messageOf(this.form.controls.email, 'email')
	}
}

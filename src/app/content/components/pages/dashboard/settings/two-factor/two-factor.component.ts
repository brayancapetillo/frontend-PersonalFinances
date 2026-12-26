// - Angular Imports
import { Component, inject, Input, OnDestroy } from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { Subscription } from 'rxjs'

// - FontAwesome Imports
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome'
import { faCopy, faDownload, faShieldHalved } from '@fortawesome/free-solid-svg-icons'

// - Interface's Imports
import { twoFactorSetup } from '@shared/interfaces/dtos/auth/twoFactor.dto'

// - Constant's Imports
import { APP_CODE, RECOVERY_CODE } from '@shared/constants/global/forms/codePatterns'
import { FIELD_LIMITS } from '@shared/constants/global/forms/fieldLimits'

// - Service's Imports
import { TwoFactorService } from '@core/services/api/auth/two-factor.service'
import { UnsavedChangesService } from '@core/services/forms/unsaved-changes.service'
import { ToastMessageService } from '@core/services/messageService/toast-message.service'

/** What the card is asking for. */
type twoFactorStep = 'idle' | 'password' | 'scan' | 'codes' | 'disable'

/** Name of the file with the recovery codes. */
const CODES_FILE: string = 'codigos-de-respaldo.txt'

/**
 * Card that turns the two-step verification on and off, one step at a time:
 * the password, the QR code for the authenticator app and the recovery codes.
 *
 * @component
 */
@Component({
	selector: 'app-two-factor',
	standalone: true,
	imports: [FontAwesomeModule, ReactiveFormsModule],
	templateUrl: './two-factor.component.html'
})
export class TwoFactorComponent implements OnDestroy {
	//+===================== SERVICES =====================+\\
	private readonly formBuilder: FormBuilder = inject(FormBuilder)
	private readonly twoFactorService: TwoFactorService = inject(TwoFactorService)
	private readonly toastMessage: ToastMessageService = inject(ToastMessageService)

	//+====================== INPUTS ======================+\\
	/** Whether the verification is on. */
	@Input({ required: true }) public isEnabled: boolean = false

	/** Whether the passwords of the screen are shown as text. */
	@Input() public isPasswordVisible: boolean = false

	//+================ TEMPLATE CONSTANTS ================+\\
	public readonly icons = { shield: faShieldHalved, copy: faCopy, download: faDownload }
	public readonly limits = FIELD_LIMITS

	//+====================== FORMS =======================+\\
	public readonly passwordForm = this.formBuilder.nonNullable.group({ password: ['', Validators.required] })
	public readonly codeForm = this.formBuilder.nonNullable.group({ code: ['', [Validators.required, Validators.pattern(APP_CODE)]] })
	public readonly disableForm = this.formBuilder.nonNullable.group({
		password: ['', Validators.required],
		code: ['', [Validators.required, Validators.pattern(new RegExp(`${APP_CODE.source}|${RECOVERY_CODE.source}`, 'i'))]]
	})

	//+====================== STATE =======================+\\
	public step: twoFactorStep = 'idle'
	public setup: twoFactorSetup | null = null
	public recoveryCodes: string[] = []
	public isSending: boolean = false

	private readonly subscriptions: Subscription = new Subscription()

	//&==================== LIFE CYCLES ====================&\\
	constructor() {
		// The recovery codes are not shown again
		inject(UnsavedChangesService).watch(() => this.step === 'codes')
	}

	public ngOnDestroy(): void {
		this.subscriptions.unsubscribe()
	}

	//&===================== ACTIONS ======================&\\
	/**
	 * Starts turning it on, or off when it is on.
	 *
	 * @public
	 * @returns {void}
	 */
	public start(): void {
		this.step = this.isEnabled ? 'disable' : 'password'
	}

	/**
	 * Goes back to the beginning and forgets what was typed.
	 *
	 * @public
	 * @returns {void}
	 */
	public close(): void {
		this.step = 'idle'
		this.setup = null
		this.recoveryCodes = []

		for (const form of [this.passwordForm, this.codeForm, this.disableForm]) form.reset()
	}

	/**
	 * Sends the password and shows the QR code.
	 *
	 * @public
	 * @returns {void}
	 */
	public askForSetup(): void {
		if (this.passwordForm.invalid || this.isSending) return

		this.isSending = true
		this.subscriptions.add(
			this.twoFactorService.setup(this.passwordForm.getRawValue().password).subscribe((setup: twoFactorSetup | null) => {
				this.isSending = false
				if (setup === null) return

				this.passwordForm.reset()
				this.setup = setup
				this.step = 'scan'
			})
		)
	}

	/**
	 * Sends the first code of the app and shows the recovery codes.
	 *
	 * @public
	 * @returns {void}
	 */
	public enable(): void {
		if (this.codeForm.invalid || this.isSending) return

		this.isSending = true
		this.subscriptions.add(
			this.twoFactorService.enable(this.codeForm.getRawValue().code.replace(/\s/g, '')).subscribe((codes: string[]) => {
				this.isSending = false
				if (codes.length === 0) return

				this.close()
				this.recoveryCodes = codes
				this.step = 'codes'
			})
		)
	}

	/**
	 * Turns it off.
	 *
	 * @public
	 * @returns {void}
	 */
	public disable(): void {
		if (this.disableForm.invalid || this.isSending) return

		const { password, code } = this.disableForm.getRawValue()

		this.isSending = true
		this.subscriptions.add(
			this.twoFactorService.disable({ password, code: code.trim() }).subscribe((done: boolean) => {
				this.isSending = false
				if (!done) return

				this.close()
				this.toastMessage.add('success', $localize`Verificación desactivada`, $localize`Para entrar solo te pediremos tu contraseña.`)
			})
		)
	}

	/**
	 * Copies the recovery codes.
	 *
	 * @public
	 * @returns {Promise<void>}
	 */
	public async copyCodes(): Promise<void> {
		try {
			await navigator.clipboard.writeText(this.recoveryCodes.join('\n'))
			this.toastMessage.add('success', $localize`Códigos copiados`, $localize`Pégalos en un lugar seguro.`)
		} catch {
			this.toastMessage.add('error', $localize`No se pudieron copiar`, $localize`Descárgalos o anótalos a mano.`)
		}
	}

	/**
	 * Downloads the recovery codes as a text file.
	 *
	 * @public
	 * @returns {void}
	 */
	public downloadCodes(): void {
		const link: HTMLAnchorElement = document.createElement('a')
		link.href = URL.createObjectURL(new Blob([this.recoveryCodes.join('\r\n')], { type: 'text/plain' }))
		link.download = CODES_FILE
		link.click()

		URL.revokeObjectURL(link.href)
	}
}
